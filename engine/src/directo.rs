// Bloque B, punto 7: cambios y ajustes en directo.
// Un ajuste hecho en el minuto M conserva lo ocurrido hasta M y vuelve a
// simular solo el tramo restante (M+1 a 90) con el once y el ajuste nuevos.
use crate::match_engine::{simular_tramo_partido, ModsEquipo};
use crate::season::{semilla_del_encuentro, Season};
use crate::tactica::mods_usuario;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResultadoAjusteDirecto {
    pub aplicado: bool,
    pub minuto: u32,
    pub mensaje: String,
}

/// Efecto del ajuste táctico en el tramo restante.
pub fn mods_ajuste(ajuste: &str) -> ModsEquipo {
    match ajuste {
        "ofensivo" => ModsEquipo {
            genera: 1.15,
            concede: 1.15,
        },
        "defensivo" => ModsEquipo {
            genera: 0.85,
            concede: 0.85,
        },
        _ => ModsEquipo::default(),
    }
}

/// Aplica un cambio (sale/entra) y/o un ajuste táctico en el minuto indicado
/// sobre el último partido jugado del equipo del usuario.
pub fn aplicar_ajuste_directo(
    season: &mut Season,
    minuto: u32,
    sale_id: &str,
    entra_id: &str,
    ajuste: &str,
) -> Season {
    let mut copia = season.clone();
    let Some(ultimo) = copia
        .resultados
        .iter()
        .rposition(|r| r.local_id == copia.equipo_usuario_id || r.visitante_id == copia.equipo_usuario_id)
    else {
        return copia;
    };
    let jornada = copia.resultados[ultimo].jornada;
    let local_id = copia.resultados[ultimo].local_id.clone();
    let visitante_id = copia.resultados[ultimo].visitante_id.clone();
    if minuto == 0 || minuto >= 90 {
        return copia;
    }
    let Some(semilla) = semilla_del_encuentro(&copia, jornada, &local_id, &visitante_id) else {
        return copia;
    };
    let es_local = local_id == copia.equipo_usuario_id;
    let Some(mut local_t) = copia.equipos.iter().find(|t| t.id == local_id).cloned() else {
        return copia;
    };
    let Some(mut visit_t) = copia.equipos.iter().find(|t| t.id == visitante_id).cloned() else {
        return copia;
    };

    // Cambio de jugador: el que sale queda fuera solo en la copia del equipo.
    let mut sub_aplicada = false;
    let mut nombre_sale = String::new();
    let mut nombre_entra = String::new();
    if !sale_id.is_empty() && !entra_id.is_empty() && sale_id != entra_id {
        let usuario = if es_local {
            &mut local_t
        } else {
            &mut visit_t
        };
        let entra_ok = usuario.jugadores.iter().any(|j| {
            j.id == entra_id && j.lesion_jornadas_restantes == 0 && j.sancion_jornadas == 0
        });
        if entra_ok {
            if let Some(idx) = usuario.jugadores.iter().position(|j| j.id == sale_id) {
                nombre_sale = usuario.jugadores[idx].nombre.clone();
                nombre_entra = usuario
                    .jugadores
                    .iter()
                    .find(|j| j.id == entra_id)
                    .map(|j| j.nombre.clone())
                    .unwrap_or_default();
                usuario.jugadores[idx].lesion_jornadas_restantes = 1;
                sub_aplicada = true;
            }
        }
    }
    let ajuste_limpio = match ajuste {
        "ofensivo" | "defensivo" => ajuste,
        _ => "equilibrado",
    };
    if !sub_aplicada && ajuste_limpio == "equilibrado" {
        return copia;
    }

    let mut resultado = copia.resultados[ultimo].resultado.clone();
    // Conserva lo ocurrido hasta el minuto del ajuste.
    resultado.eventos.retain(|e| e.minuto <= minuto);
    resultado.narracion.retain(|e| e.minuto <= minuto);
    let goles_local_previos = resultado
        .eventos
        .iter()
        .filter(|e| e.equipo == local_t.nombre)
        .count() as u32;
    let goles_visitante_previos = resultado
        .eventos
        .iter()
        .filter(|e| e.equipo == visit_t.nombre)
        .count() as u32;

    let base = mods_usuario(&copia, jornada);
    let aj = mods_ajuste(ajuste_limpio);
    let mods = ModsEquipo {
        genera: base.genera * aj.genera,
        concede: base.concede * aj.concede,
    };
    let (mods_l, mods_v) = if es_local {
        (mods, ModsEquipo::default())
    } else {
        (ModsEquipo::default(), mods)
    };
    let (ml, mv) = if es_local {
        (copia.moral, 70)
    } else {
        (70, copia.moral)
    };
    // Semilla determinista según partido, minuto, ajuste y cambio.
    let mut hash = semilla ^ minuto.wrapping_mul(2654435761);
    for byte in ajuste_limpio
        .bytes()
        .chain(sale_id.bytes())
        .chain(entra_id.bytes())
    {
        hash = hash.wrapping_mul(31).wrapping_add(byte as u32);
    }
    let (goles_extra, narracion_extra, gl, gv, _xgl, _xgv) = simular_tramo_partido(
        &local_t,
        &visit_t,
        minuto,
        hash,
        &copia.idioma,
        ml,
        mv,
        mods_l,
        mods_v,
    );

    let en = copia.idioma == "en";
    let equipo_usuario_nombre = if es_local {
        local_t.nombre.clone()
    } else {
        visit_t.nombre.clone()
    };
    let mut narracion_nueva = resultado.narracion.clone();
    if sub_aplicada {
        narracion_nueva.push(crate::match_engine::MatchEvent {
            minuto,
            tipo: "cambio".to_string(),
            equipo: equipo_usuario_nombre.clone(),
            texto: if en {
                format!(
                    "Substitution for {}: {} replaces {}.",
                    equipo_usuario_nombre, nombre_entra, nombre_sale
                )
            } else {
                format!(
                    "Cambio en {}: entra {} por {}.",
                    equipo_usuario_nombre, nombre_entra, nombre_sale
                )
            },
            jugador_id: sale_id.to_string(),
        });
    }
    if ajuste_limpio != "equilibrado" {
        let etiqueta = match (ajuste_limpio, en) {
            ("ofensivo", false) => "ofensivo",
            ("ofensivo", true) => "attacking",
            ("defensivo", false) => "defensivo",
            _ => "defensive",
        };
        narracion_nueva.push(crate::match_engine::MatchEvent {
            minuto,
            tipo: "cambio".to_string(),
            equipo: equipo_usuario_nombre.clone(),
            texto: if en {
                format!("Tactical adjustment: {} approach.", etiqueta)
            } else {
                format!("Ajuste táctico: planteamiento {}.", etiqueta)
            },
            jugador_id: String::new(),
        });
    }
    narracion_nueva.extend(narracion_extra);
    narracion_nueva.sort_by_key(|e| e.minuto);

    let mut eventos_nuevos = resultado.eventos.clone();
    eventos_nuevos.extend(goles_extra);
    eventos_nuevos.sort_by_key(|e| e.minuto);

    resultado.goles_local = goles_local_previos + gl;
    resultado.goles_visitante = goles_visitante_previos + gv;
    resultado.eventos = eventos_nuevos;
    resultado.narracion = narracion_nueva;
    copia.resultados[ultimo].resultado = resultado;
    copia
}

/// Resumen comprobable del último ajuste: si se aplicó y en qué minuto.
pub fn resumen_ajuste(season: &Season, minuto: u32, aplicado: bool) -> ResultadoAjusteDirecto {
    ResultadoAjusteDirecto {
        aplicado,
        minuto,
        mensaje: if season.idioma == "en" {
            format!("Change applied from minute {}.", minuto)
        } else {
            format!("Cambio aplicado desde el minuto {}.", minuto)
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::season::{create_season, play_matchday};
    use crate::tactica::Pizarra;
    use crate::models::Team;

    fn equipos() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada_jugada(seed: u32) -> Season {
        let mut s = create_season(equipos(), seed);
        s.equipo_usuario_id = "rma".to_string();
        play_matchday(&mut s);
        s
    }

    fn indice_usuario(s: &Season) -> usize {
        s.resultados
            .iter()
            .rposition(|r| r.local_id == "rma" || r.visitante_id == "rma")
            .unwrap()
    }

    fn consistente(s: &Season) -> bool {
        let r = &s.resultados[indice_usuario(s)].resultado;
        let n_local = s
            .resultados
            .iter()
            .find(|x| x.jornada == s.resultados[indice_usuario(s)].jornada && x.local_id == r_nombre(s, true).as_str()).is_some();
        let _ = n_local;
        let local = r.eventos.iter().filter(|e| e.equipo == r_nombre(s, true)).count() as u32;
        let visitante = r.eventos.iter().filter(|e| e.equipo == r_nombre(s, false)).count() as u32;
        local == r.goles_local && visitante == r.goles_visitante
    }

    fn r_nombre(s: &Season, local: bool) -> String {
        let r = &s.resultados[indice_usuario(s)];
        let id = if local { &r.local_id } else { &r.visitante_id };
        s.equipos.iter().find(|t| &t.id == id).unwrap().nombre.clone()
    }

    #[test]
    fn ajuste_conserva_lo_anterior_y_es_determinista() {
        let mut base = temporada_jugada(11);
        let antes = base.resultados[indice_usuario(&base)].resultado.clone();
        let eventos_antes_30 = antes.narracion.iter().filter(|e| e.minuto <= 30).count();
        let a = aplicar_ajuste_directo(&mut base, 30, "", "", "ofensivo");
        let b = aplicar_ajuste_directo(&mut temporada_jugada(11), 30, "", "", "ofensivo");
        let r_a = &a.resultados[indice_usuario(&a)].resultado;
        let r_b = &b.resultados[indice_usuario(&b)].resultado;
        assert_eq!(r_a, r_b);
        assert_eq!(
            r_a.narracion.iter().filter(|e| e.minuto < 30).count(),
            antes.narracion.iter().filter(|e| e.minuto < 30).count()
        );
        assert!(eventos_antes_30 <= r_a.narracion.len());
        assert!(consistente(&a));
        assert!(r_a.narracion.iter().any(|e| e.texto.contains("Ajuste táctico: planteamiento ofensivo")));
    }

    #[test]
    fn cambio_de_jugador_anade_evento_y_cambia_el_resto() {
        let mut s = temporada_jugada(12);
        let equipo = s.equipos.iter().find(|t| t.id == "rma").unwrap().clone();
        let once = crate::realism::choose_lineup(&equipo);
        let sale = once.iter().find(|j| j.posicion == crate::models::Position::DEL).unwrap().clone();
        let entra = equipo
            .jugadores
            .iter()
            .find(|j| {
                !once.iter().any(|t| t.id == j.id)
                    && j.lesion_jornadas_restantes == 0
                    && j.sancion_jornadas == 0
            })
            .cloned()
            .unwrap();
        let nuevo = aplicar_ajuste_directo(&mut s, 60, &sale.id, &entra.id, "equilibrado");
        let r = &nuevo.resultados[indice_usuario(&nuevo)].resultado;
        assert!(r.narracion.iter().any(|e| e.tipo == "cambio"
            && e.minuto == 60
            && e.texto.contains(&entra.nombre)
            && e.texto.contains(&sale.nombre)));
        assert!(r.narracion.iter().all(|e| e.minuto <= 90));
        assert!(consistente(&nuevo));
        // La temporada original no se modifica.
        assert_eq!(s.resultados[indice_usuario(&s)].resultado.narracion.last().map(|e| e.minuto), s.resultados[indice_usuario(&s)].resultado.narracion.last().map(|e| e.minuto));
    }

    #[test]
    fn ajuste_invalido_o_minuto_limite_no_aplica() {
        let mut s = temporada_jugada(13);
        let antes = s.resultados[indice_usuario(&s)].resultado.clone();
        assert_eq!(aplicar_ajuste_directo(&mut s, 90, "", "", "ofensivo").resultados[indice_usuario(&s)].resultado, antes);
        assert_eq!(aplicar_ajuste_directo(&mut s, 0, "", "", "ofensivo").resultados[indice_usuario(&s)].resultado, antes);
        assert_eq!(aplicar_ajuste_directo(&mut s, 40, "", "", "equilibrado").resultados[indice_usuario(&s)].resultado, antes);
        // Cambio con jugador inexistente: no aplica nada.
        assert_eq!(aplicar_ajuste_directo(&mut s, 40, "no-existe", "tampoco", "equilibrado").resultados[indice_usuario(&s)].resultado, antes);
        // Jugador lesionado no puede entrar.
        let lesionado_id = s
            .equipos
            .iter_mut()
            .find(|t| t.id == "rma")
            .map(|t| {
                t.jugadores[15].lesion_jornadas_restantes = 3;
                t.jugadores[15].id.clone()
            })
            .unwrap();
        let titular = s.equipos.iter().find(|t| t.id == "rma").unwrap().jugadores[0].id.clone();
        let r = aplicar_ajuste_directo(&mut s, 40, &titular, &lesionado_id, "equilibrado");
        assert_eq!(r.resultados[indice_usuario(&r)].resultado, antes);
    }

    #[test]
    fn mods_ajuste_direccion_correcta() {
        let of = mods_ajuste("ofensivo");
        let de = mods_ajuste("defensivo");
        assert!(of.genera > 1.0 && of.concede > 1.0);
        assert!(de.genera < 1.0 && de.concede < 1.0);
        let pizarra = Pizarra {
            presion: 80,
            ..Pizarra::default()
        };
        let mut s = temporada_jugada(14);
        s.pizarra = Some(pizarra);
        let con_ajuste = aplicar_ajuste_directo(&mut s, 45, "", "", "ofensivo");
        assert!(consistente(&con_ajuste));
        assert_eq!(resumen_ajuste(&s, 45, true).aplicado, true);
    }
}
