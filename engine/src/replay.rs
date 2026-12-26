// Bloque B, punto 8: repetición 2D de goles y ocasiones clave.
// Los datos de la repetición son deterministas a partir de la narración del
// partido (tipo, minuto, jugador) y de la semilla base de la temporada.
use crate::models::{Position, Team};
use crate::realism;
use crate::season::Season;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Punto {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JugadorReplay {
    pub x: f64,
    pub y: f64,
    pub equipo: u8,
    pub nombre: String,
    pub dorsal: u32,
    pub posicion: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MomentoReplay {
    pub indice: usize,
    pub minuto: u32,
    pub tipo: String,
    pub equipo: String,
    pub jugador: String,
    pub goles_local: u32,
    pub goles_visitante: u32,
    pub descripcion: String,
    pub camino: Vec<Punto>,
    pub jugadores: Vec<JugadorReplay>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReplayPartido {
    pub jornada: u32,
    pub local_nombre: String,
    pub local_corto: String,
    pub local_color: String,
    pub visitante_nombre: String,
    pub visitante_corto: String,
    pub visitante_color: String,
    pub momentos: Vec<MomentoReplay>,
}

struct Rng(u64);

impl Rng {
    fn new(seed: u32) -> Self {
        Self(((seed as u64) << 32) ^ (seed as u64) ^ 0x9e37_79b9_7f4a_7c15)
    }
    fn next_f64(&mut self) -> f64 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.0 = x;
        ((x >> 11) as f64) / ((1u64 << 53) as f64)
    }
    fn rango(&mut self, min: f64, max: f64) -> f64 {
        min + self.next_f64() * (max - min)
    }
}

fn redondear(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

fn base_x(posicion: Position) -> f64 {
    match posicion {
        Position::POR => 5.0,
        Position::DEF => 20.0,
        Position::MED => 40.0,
        Position::DEL => 60.0,
    }
}

fn posiciones_equipo(
    once: &[crate::models::Player],
    es_local: bool,
    ataca: bool,
    rng: &mut Rng,
) -> Vec<JugadorReplay> {
    let mut resultado = Vec::new();
    let dir = if es_local { 1.0 } else { -1.0 };
    for posicion in [Position::POR, Position::DEF, Position::MED, Position::DEL] {
        let grupo: Vec<_> = once.iter().filter(|j| j.posicion == posicion).collect();
        let n = grupo.len();
        for (i, jugador) in grupo.iter().enumerate() {
            let mut x = base_x(posicion);
            if !es_local {
                x = 100.0 - x;
            }
            if posicion != Position::POR {
                if ataca {
                    x += 12.0 * dir;
                } else {
                    x -= 6.0 * dir;
                }
            }
            let x = (x + rng.rango(-2.0, 2.0)).clamp(4.0, 96.0);
            let y = if posicion == Position::POR {
                32.0
            } else {
                (10.0 + (i as f64 + 1.0) * 44.0 / (n as f64 + 1.0) + rng.rango(-3.0, 3.0))
                    .clamp(6.0, 58.0)
            };
            resultado.push(JugadorReplay {
                x: redondear(x),
                y: redondear(y),
                equipo: if es_local { 0 } else { 1 },
                nombre: jugador.nombre.clone(),
                dorsal: jugador.dorsal,
                posicion: format!("{:?}", jugador.posicion),
            });
        }
    }
    resultado
}

fn camino_balon(rng: &mut Rng, hacia_derecha: bool, es_gol: bool, es_penalti: bool) -> Vec<Punto> {
    let mut puntos = Vec::new();
    if es_penalti {
        // Tiro desde el punto de penalti hacia la portería.
        let x_penal = if hacia_derecha { 89.0 } else { 11.0 };
        let x_fin = if hacia_derecha { 98.5 } else { 1.5 };
        let y_fin = 32.0 + rng.rango(-9.0, 9.0);
        for i in 0..4 {
            let t = i as f64 / 3.0;
            let x = x_penal + (x_fin - x_penal) * t;
            let y = 32.0 + (y_fin - 32.0) * t + if i == 1 { rng.rango(-2.0, 2.0) } else { 0.0 };
            puntos.push(Punto {
                x: redondear(x),
                y: redondear(y.clamp(20.0, 44.0)),
            });
        }
        return puntos;
    }
    let y_base = rng.rango(12.0, 52.0);
    let inicio = rng.rango(42.0, 56.0);
    let fin = if es_gol { 49.0 } else { 44.0 };
    let pasos = 6;
    for i in 0..pasos {
        let t = i as f64 / (pasos - 1) as f64;
        let rel_x = inicio + (fin - inicio) * t;
        let curva = (t * std::f64::consts::PI).sin() * rng.rango(-9.0, 9.0);
        let y_objetivo = if i == pasos - 1 {
            32.0 + rng.rango(-8.0, 8.0)
        } else {
            y_base + curva * (1.0 - t)
        };
        let x = if hacia_derecha { rel_x } else { 100.0 - rel_x };
        puntos.push(Punto {
            x: redondear(x.clamp(3.0, 97.0)),
            y: redondear(y_objetivo.clamp(7.0, 57.0)),
        });
    }
    let x_fin = if es_gol { 98.5 } else { 93.0 };
    let y_fin = if es_gol {
        32.0 + rng.rango(-7.0, 7.0)
    } else {
        rng.rango(20.0, 44.0)
    };
    puntos.push(Punto {
        x: redondear(if hacia_derecha { x_fin } else { 100.0 - x_fin }),
        y: redondear(y_fin.clamp(20.0, 44.0)),
    });
    puntos
}

fn nombre_jugador(equipos: &[Team], id: &str) -> String {
    equipos
        .iter()
        .flat_map(|t| t.jugadores.iter())
        .find(|j| j.id == id)
        .map(|j| j.nombre.clone())
        .unwrap_or_default()
}

/// Construye la repetición 2D del último partido jugado del equipo del usuario.
pub fn replay_partido(season: &Season) -> Option<ReplayPartido> {
    let historial = season
        .resultados
        .iter()
        .rev()
        .find(|r| r.local_id == season.equipo_usuario_id || r.visitante_id == season.equipo_usuario_id)?;
    let local = season.equipos.iter().find(|t| t.id == historial.local_id)?;
    let visitante = season
        .equipos
        .iter()
        .find(|t| t.id == historial.visitante_id)?;
    let narracion = &historial.resultado.narracion;

    // Recorre la narración en orden para saber el marcador en cada momento.
    let mut gl = 0u32;
    let mut gv = 0u32;
    let mut candidatos: Vec<(usize, usize, u32, u32)> = Vec::new(); // (indice, tipo_prio, gl, gv)
    for (i, evento) in narracion.iter().enumerate() {
        if evento.tipo == "gol" {
            if evento.equipo == local.nombre {
                gl += 1;
            } else if evento.equipo == visitante.nombre {
                gv += 1;
            }
        }
        let prioridad = match evento.tipo.as_str() {
            "gol" => 0,
            "penalti" => 1,
            "ocasion" => 2,
            _ => continue,
        };
        candidatos.push((i, prioridad, gl, gv));
    }
    // Todos los goles y penaltis; después ocasiones hasta un máximo de 10.
    let mut elegidos: Vec<(usize, usize, u32, u32)> = candidatos
        .iter()
        .filter(|c| c.1 <= 1)
        .take(10)
        .copied()
        .collect();
    let cupo = 10usize.saturating_sub(elegidos.len());
    let ocasiones: Vec<_> = candidatos.iter().filter(|c| c.1 == 2).copied().collect();
    if cupo > 0 && !ocasiones.is_empty() {
        let paso = (ocasiones.len() as f64 / cupo as f64).max(1.0);
        for k in 0..cupo {
            let idx = ((k as f64) * paso).floor() as usize;
            if let Some(o) = ocasiones.get(idx) {
                elegidos.push(*o);
            }
        }
    }
    elegidos.sort_by_key(|c| c.0);
    elegidos.dedup_by_key(|c| c.0);

    let once_local = realism::choose_lineup(local);
    let once_visitante = realism::choose_lineup(visitante);
    let mut momentos = Vec::new();
    for (indice, _prio, goles_local, goles_visitante) in elegidos {
        let evento = &narracion[indice];
        let es_local = evento.equipo == local.nombre;
        let hacia_derecha = es_local;
        let mut semilla = season
            .semilla_base
            .wrapping_mul(31)
            .wrapping_add(historial.jornada.wrapping_mul(131))
            .wrapping_add(evento.minuto.wrapping_mul(7))
            .wrapping_add(indice as u32);
        for b in evento.jugador_id.bytes() {
            semilla = semilla.wrapping_mul(31).wrapping_add(b as u32);
        }
        let mut rng = Rng::new(semilla);
        let es_gol = evento.tipo == "gol";
        let es_penalti = evento.tipo == "penalti";
        let camino = camino_balon(&mut rng, hacia_derecha, es_gol, es_penalti);
        let mut jugadores = posiciones_equipo(&once_local, true, es_local, &mut rng);
        jugadores.extend(posiciones_equipo(&once_visitante, false, !es_local, &mut rng));
        momentos.push(MomentoReplay {
            indice,
            minuto: evento.minuto,
            tipo: evento.tipo.clone(),
            equipo: evento.equipo.clone(),
            jugador: nombre_jugador(&season.equipos, &evento.jugador_id),
            goles_local,
            goles_visitante,
            descripcion: evento.texto.clone(),
            camino,
            jugadores,
        });
    }

    Some(ReplayPartido {
        jornada: historial.jornada,
        local_nombre: local.nombre.clone(),
        local_corto: local.nombre_corto.clone(),
        local_color: local.color_principal.clone(),
        visitante_nombre: visitante.nombre.clone(),
        visitante_corto: visitante.nombre_corto.clone(),
        visitante_color: visitante.color_principal.clone(),
        momentos,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::season::{create_season, play_matchday};

    fn equipos() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada_jugada(seed: u32) -> Season {
        let mut s = create_season(equipos(), seed);
        s.equipo_usuario_id = "rma".to_string();
        play_matchday(&mut s);
        s
    }

    #[test]
    fn replay_coherente_y_determinista() {
        let a = temporada_jugada(21);
        let b = temporada_jugada(21);
        let ra = replay_partido(&a).unwrap();
        let rb = replay_partido(&b).unwrap();
        assert_eq!(ra, rb);
        assert!(!ra.momentos.is_empty());
        assert!(ra.momentos.len() <= 10);
        let usuario_es_local = a
            .resultados
            .iter()
            .rev()
            .find(|r| r.local_id == "rma" || r.visitante_id == "rma")
            .unwrap()
            .local_id
            == "rma";
        assert_eq!(ra.local_color, a.equipos.iter().find(|t| t.nombre == ra.local_nombre).unwrap().color_principal);
        for m in &ra.momentos {
            assert!((1..=90).contains(&m.minuto));
            assert!(m.camino.len() >= 4);
            for p in &m.camino {
                assert!((0.0..=100.0).contains(&p.x));
                assert!((0.0..=64.0).contains(&p.y));
            }
            assert_eq!(m.jugadores.len(), 22);
            for j in &m.jugadores {
                assert!((0.0..=100.0).contains(&j.x));
                assert!((0.0..=64.0).contains(&j.y));
            }
        }
        // Los goles de la repetición son los goles del partido y el marcador
        // evoluciona hasta el resultado final.
        let resultado = &a
            .resultados
            .iter()
            .rev()
            .find(|r| r.local_id == "rma" || r.visitante_id == "rma")
            .unwrap()
            .resultado;
        let goles_replay = ra.momentos.iter().filter(|m| m.tipo == "gol").count() as u32;
        assert_eq!(goles_replay, resultado.goles_local + resultado.goles_visitante);
        let goles_local_replay = ra
            .momentos
            .iter()
            .filter(|m| m.tipo == "gol" && m.equipo == ra.local_nombre)
            .count() as u32;
        assert_eq!(goles_local_replay, resultado.goles_local);
        if let Some(u) = ra.momentos.last() {
            if !ra.momentos.iter().any(|m| m.indice > u.indice && m.tipo == "gol") {
                assert_eq!((u.goles_local, u.goles_visitante), (resultado.goles_local, resultado.goles_visitante));
            }
        }
        let _ = usuario_es_local;
    }

    #[test]
    fn replay_sin_partido_devuelve_none() {
        let mut s = create_season(equipos(), 22);
        s.equipo_usuario_id = "rma".to_string();
        assert!(replay_partido(&s).is_none());
    }

    #[test]
    fn replay_en_ingles_mantiene_estructura() {
        let mut s = temporada_jugada(23);
        s.idioma = "en".to_string();
        let r = replay_partido(&s).unwrap();
        assert!(!r.momentos.is_empty());
        for m in &r.momentos {
            assert!(["gol", "ocasion", "penalti"].contains(&m.tipo.as_str()));
        }
    }
}
