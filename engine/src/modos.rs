//! Modos de juego, dificultad y torneo rápido (Bloque G, Puntos 3 y 4).
//!
//! Todo son reglas del juego (ficticias/estimadas): la liga de Segunda del
//! modo «reto-segunda» se genera con plantillas ficticias a partir del nivel
//! estimado de cada club; no son plantillas reales.

use crate::match_engine::{simulate_match_with_mods, team_strength_con_moral, ModsEquipo};
use crate::models::{Player, Position, Team};
use crate::season::{calculate_standings, generate_calendar, Season};
use serde::{Deserialize, Serialize};

pub const DIFICULTADES: [&str; 4] = ["facil", "normal", "dificil", "leyenda"];
pub const MODOS: [&str; 8] = [
    "clasica",
    "reto-segunda",
    "salvar-equipo",
    "solo-cantera",
    "presupuesto-cero",
    "leyenda",
    "reto-diario",
    "torneo-rapido",
];

/// Multiplicadores (genera, concede) que aplica la dificultad a los
/// modificadores del usuario: en difícil/leyenda genera menos y concede más.
pub fn factor_dificultad(dificultad: &str) -> (f64, f64) {
    match dificultad {
        "facil" => (1.08, 0.92),
        "dificil" => (0.94, 1.08),
        "leyenda" => (0.90, 1.16),
        _ => (1.0, 1.0),
    }
}

/// Error si el modo bloquea los fichajes (solo cantera). Lo usan el mercado,
/// las cláusulas, las recompras, los trueques y los ojeos.
pub fn fichaje_bloqueado(season: &Season) -> Option<String> {
    if season.modo_juego == "solo-cantera" {
        Some(
            "Modo solo cantera: no puedes fichar. Sube juveniles de la cantera o cede jugadores."
                .to_string(),
        )
    } else {
        None
    }
}

fn objetivo_de(modo: &str) -> &'static str {
    match modo {
        "reto-segunda" => "ascenso",
        "salvar-equipo" => "supervivencia",
        "solo-cantera" => "cantera-300",
        "presupuesto-cero" => "top10-sin-gastar",
        "leyenda" | "reto-diario" => "top6",
        "torneo-rapido" => "campeon-torneo",
        _ => "",
    }
}

fn acotar_texto(texto: &str, maximo: usize) -> String {
    texto.trim().chars().take(maximo).collect()
}

/// Aplica entrenador, dificultad y modo a una temporada recién creada.
pub fn configurar_carrera(
    season: &mut Season,
    nombre: &str,
    nacionalidad: &str,
    dificultad: &str,
    modo: &str,
) -> Season {
    let modo_ok = if MODOS.contains(&modo) { modo } else { "clasica" };
    let dif_ok = if modo_ok == "leyenda" {
        "leyenda"
    } else if DIFICULTADES.contains(&dificultad) {
        dificultad
    } else {
        "normal"
    };
    season.entrenador_nombre = {
        let n = acotar_texto(nombre, 40);
        if n.is_empty() {
            "Entrenador".to_string()
        } else {
            n
        }
    };
    let nac = acotar_texto(&nacionalidad.to_uppercase(), 3);
    season.entrenador_nacionalidad = if nac.len() == 3 { nac } else { "ESP".to_string() };
    season.dificultad = dif_ok.to_string();
    season.modo_juego = modo_ok.to_string();
    season.modo_objetivo = objetivo_de(modo_ok).to_string();

    let usuario = season.equipo_usuario_id.clone();
    // Presupuesto y moral según dificultad: solo al crear (sin resultados).
    if season.resultados.is_empty() {
        let (factor_presupuesto, moral_ajuste) = match dif_ok {
            "facil" => (1.2, 8),
            "dificil" => (0.85, -4),
            "leyenda" => (0.75, -8),
            _ => (1.0, 0),
        };
        season.moral = (season.moral + moral_ajuste).clamp(0, 100);
        if let Some(eq) = season.equipos.iter_mut().find(|e| e.id == usuario) {
            eq.presupuesto_fichajes = (eq.presupuesto_fichajes * factor_presupuesto * 10.0)
                .round()
                / 10.0;
        }
    }

    // Los efectos estructurales del modo solo se aplican al crear la
    // partida: cambiar la dificultad a mitad de temporada no debe repetir
    // la Segunda entera, el adelanto de 10 jornadas ni el torneo.
    let es_nueva = season.resultados.is_empty();
    match modo_ok {
        "presupuesto-cero" if es_nueva => {
            if let Some(eq) = season.equipos.iter_mut().find(|e| e.id == usuario) {
                eq.presupuesto_fichajes = 0.0;
            }
        }
        "reto-segunda" if es_nueva => {
            let liga = liga_segunda_jugable(&usuario, season.semilla_base);
            season.equipos = liga;
            let ids: Vec<String> = season.equipos.iter().map(|e| e.id.clone()).collect();
            season.calendario = generate_calendar(&ids);
            season.resultados.clear();
            season.jornada_actual = 1;
        }
        "salvar-equipo" if es_nueva => {
            // Adelanta 10 jornadas y deja al usuario en descenso: sus
            // partidos de ese tramo se fijan como derrotas 0-3.
            for _ in 0..10 {
                crate::season::play_matchday(season);
            }
            let nombre_usuario = season
                .equipos
                .iter()
                .find(|e| e.id == usuario)
                .map(|e| e.nombre.clone())
                .unwrap_or_default();
            for r in season.resultados.iter_mut() {
                let es_local = r.local_id == usuario;
                let es_visitante = r.visitante_id == usuario;
                if !es_local && !es_visitante {
                    continue;
                }
                if es_local {
                    r.resultado.goles_local = 0;
                    r.resultado.goles_visitante = 3;
                } else {
                    r.resultado.goles_local = 3;
                    r.resultado.goles_visitante = 0;
                }
                r.resultado
                    .eventos
                    .retain(|ev| ev.equipo != nombre_usuario);
                r.resultado
                    .narracion
                    .retain(|ev| !(ev.tipo == "gol" && ev.equipo == nombre_usuario));
            }
            season.moral = 35;
        }
        "torneo-rapido" if es_nueva => {
            season.torneo = Some(crear_torneo(season));
        }
        _ => {}
    }
    season.clone()
}

// ===== Liga de Segunda jugable (reto-segunda) =====

const NOMBRES: [&str; 24] = [
    "Álvaro", "Bruno", "Carlos", "Diego", "Enzo", "Fede", "Gonzalo", "Hugo",
    "Iván", "Jonás", "Karim", "Leo", "Marco", "Nico", "Óscar", "Pablo",
    "Quique", "Raúl", "Samu", "Thiago", "Unai", "Víctor", "Willy", "Yeray",
];
const APELLIDOS: [&str; 24] = [
    "García", "Fernández", "López", "Martínez", "Sánchez", "Pérez", "Gómez",
    "Rodríguez", "Ruiz", "Díaz", "Moreno", "Muñoz", "Álvarez", "Romero",
    "Alonso", "Gutiérrez", "Navarro", "Torres", "Domínguez", "Vázquez",
    "Ramos", "Gil", "Serrano", "Iglesias",
];
const PALETA: [&str; 10] = [
    "#C0392B", "#2471A3", "#1E8449", "#7D3C98", "#B7950B",
    "#CA6F1E", "#117A65", "#922B21", "#2E4053", "#6C3483",
];

fn hash_simple(texto: &str) -> u64 {
    let mut h = 1469598103934665603u64;
    for b in texto.bytes() {
        h ^= b as u64;
        h = h.wrapping_mul(1099511628211);
    }
    h
}

fn jugador_segunda(equipo_id: &str, indice: usize, nivel: u32, semilla: u32) -> Player {
    let posicion = match indice {
        0..=1 => Position::POR,
        2..=9 => Position::DEF,
        10..=16 => Position::MED,
        _ => Position::DEL,
    };
    let h = hash_simple(&format!("{equipo_id}-{indice}-{semilla}"));
    let nombre = format!(
        "{} {}",
        NOMBRES[(h as usize) % NOMBRES.len()],
        APELLIDOS[((h >> 8) as usize) % APELLIDOS.len()]
    );
    let ajuste = ((h >> 16) % 13) as i32 - 6;
    let base = (nivel as i32 + ajuste).clamp(58, 92) as u32;
    let perfil = |relleno: u32, lado: u32| -> u32 {
        (base as i32 + relleno as i32 - lado as i32 * 3).clamp(40, 99) as u32
    };
    let (ritmo, tiro, pase, regate, defensa, fisico) = match posicion {
        Position::POR => (35, 15, 55, 30, base, 70),
        Position::DEL => (base, perfil(4, 0), 65, perfil(2, 0), 35, 65),
        Position::MED => (65, 62, perfil(5, 0), 68, 60, 70),
        Position::DEF => (60, 40, 62, 52, perfil(4, 0), 75),
    };
    let valoracion = match posicion {
        Position::POR => defensa,
        _ => ((ritmo + tiro + pase + regate + defensa + fisico) / 6).clamp(50, 95),
    };
    let valor = (((valoracion as f64 - 55.0).max(1.0)).powi(2) / 18.0 * 10.0).round() / 10.0;
    Player {
        id: format!("{equipo_id}-gen-{indice}"),
        nombre,
        posicion,
        edad: 18 + ((h >> 24) % 17) as u32,
        valoracion_general: valoracion,
        ritmo,
        tiro,
        pase,
        regate,
        defensa,
        fisico,
        valor_mercado: valor_finit(valor),
        salario_anual: (((valor / 16.0) * 10.0).round() / 10.0).max(0.3),
        anos_contrato_restantes: 1 + ((h >> 32) % 4) as u32,
        forma: 70,
        cansancio: 0,
        lesion_jornadas_restantes: 0,
        nacionalidad: "ESP".to_string(),
        dorsal: 0, // se asigna tras generar la plantilla
        ficticio: true,
        clausula_rescision: valor_finit(valor * 1.8),
        sancion_jornadas: 0,
        amarillas_temporada: 0,
            valor_historial: Vec::new(),
    }
}

fn valor_finit(v: f64) -> f64 {
    if v.is_finite() && v >= 0.0 {
        v
    } else {
        0.0
    }
}

/// 20 clubes de Segunda (los 19 de mayor nivel + el del usuario) con
/// plantillas ficticias generadas. Datos estimados, ver docs/DATOS.md.
pub fn liga_segunda_jugable(usuario_id: &str, semilla: u32) -> Vec<Team> {
    let mut clubes: Vec<(&str, &str, u32)> = crate::temporada::SEGUNDA.to_vec();
    clubes.sort_by(|a, b| b.2.cmp(&a.2));
    if !clubes.iter().any(|c| c.0 == usuario_id) {
        clubes.insert(0, ("usr", "Tu club", 70));
    }
    let elegidos: Vec<(&str, &str, u32)> = clubes
        .into_iter()
        .take(20)
        .collect();
    elegidos
        .iter()
        .map(|(id, nombre, nivel)| {
            let h = hash_simple(id);
            let mut jugadores: Vec<Player> = (0..22)
                .map(|i| jugador_segunda(id, i, *nivel, semilla))
                .collect();
            // Dorsales únicos 1-25 sin repetir.
            let mut dorsales: Vec<u32> = Vec::new();
            for i in 0..jugadores.len() {
                let mut dorsal = (1 + ((h as usize + i * 3) % 25)) as u32;
                if dorsales.contains(&dorsal) {
                    dorsal = (i + 1) as u32;
                }
                dorsales.push(dorsal);
            }
            for (j, dorsal) in jugadores.iter_mut().zip(dorsales) {
                j.dorsal = dorsal;
            }
            let corto: String = nombre
                .split_whitespace()
                .filter_map(|w| w.chars().next())
                .take(3)
                .collect::<String>()
                .to_uppercase();
            Team {
                id: (*id).to_string(),
                nombre: (*nombre).to_string(),
                nombre_corto: if corto.len() >= 2 { corto } else { id.to_uppercase() },
                color_principal: PALETA[(h as usize) % PALETA.len()].to_string(),
                presupuesto_fichajes: (8.0 + (*nivel as f64 - 60.0)).max(4.0),
                tope_salarial: 60.0 + (*nivel as f64) * 1.5,
                nivel_general: *nivel,
                jugadores,
                formacion: "4-4-2".to_string(),
                estilo: "equilibrado".to_string(),
                ciudad: String::new(),
                color_secundario: "#FFFFFF".to_string(),
                camiseta_local_principal: String::new(),
                camiseta_local_secundaria: String::new(),
                camiseta_local_patron: "llano".to_string(),
                camiseta_visitante_principal: "#111827".to_string(),
                camiseta_visitante_secundaria: "#F5F5F5".to_string(),
                camiseta_visitante_patron: "llano".to_string(),
                escudo_forma: "escudo".to_string(),
                escudo_archivo: String::new(),
                estadio: String::new(),
                aforo: 12_000,
                patrocinador: String::new(),
            }
        })
        .collect()
}

// ===== Torneo rápido de 16 =====

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TorneoRapido {
    /// Clubes que empezaron el torneo (16), en orden de cuadro.
    pub participantes: Vec<String>,
    /// Clubes vivos en la ronda actual.
    pub vivos: Vec<String>,
    /// Ronda actual (1 = octavos, 4 = final, 5 = terminado).
    pub ronda: u32,
    pub campeon: Option<String>,
    pub eliminado: bool,
    pub ultimo_resultado: Option<String>,
    /// Veces jugadas: alimenta la semilla de cada partido.
    pub jugados: u32,
}

fn crear_torneo(season: &Season) -> TorneoRapido {
    let usuario = season.equipo_usuario_id.clone();
    let mut otros: Vec<String> = season
        .equipos
        .iter()
        .map(|e| e.id.clone())
        .filter(|id| *id != usuario)
        .collect();
    // Barajado determinista con la semilla de la partida.
    let mut estado = season.semilla_base as u64 ^ 0x9E37_79B9;
    for i in (1..otros.len()).rev() {
        estado = estado
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407);
        let j = ((estado >> 33) as usize) % (i + 1);
        otros.swap(i, j);
    }
    let mut vivos: Vec<String> = otros.into_iter().take(15).collect();
    vivos.push(usuario);
    TorneoRapido {
        participantes: vivos.clone(),
        vivos,
        ronda: 1,
        campeon: None,
        eliminado: false,
        ultimo_resultado: None,
        jugados: 0,
    }
}

fn equipo_por_id<'a>(season: &'a Season, id: &str) -> Option<&'a Team> {
    season.equipos.iter().find(|e| e.id == id)
}

fn ganador_tie(
    season: &Season,
    local: &Team,
    visitante: &Team,
    goles_local: u32,
    goles_visitante: u32,
    seed: u32,
) -> String {
    if goles_local != goles_visitante {
        return if goles_local > goles_visitante {
            local.id.clone()
        } else {
            visitante.id.clone()
        };
    }
    let fl = team_strength_con_moral(local, 70).ataque
        + team_strength_con_moral(local, 70).defensa;
    let fv = team_strength_con_moral(visitante, 70).ataque
        + team_strength_con_moral(visitante, 70).defensa;
    let fraccion = ((seed.wrapping_mul(2654435761) >> 16) % 1000) as f64 / 1000.0;
    if fraccion < fl / (fl + fv).max(0.001) {
        local.id.clone()
    } else {
        let _ = season;
        visitante.id.clone()
    }
}

/// Juega la ronda actual completa del torneo: se simulan todos los cruces,
/// incluido el del usuario. Devuelve la temporada actualizada.
pub fn jugar_torneo(season: &mut Season) -> Season {
    let usuario = season.equipo_usuario_id.clone();
    let Some(mut torneo) = season.torneo.clone() else {
        return season.clone();
    };
    if torneo.ronda > 4 || torneo.campeon.is_some() {
        return season.clone();
    }
    let mut ganadores: Vec<String> = Vec::new();
    let mut resumen = String::new();
    for (i, par) in torneo.vivos.chunks(2).enumerate() {
        if par.len() < 2 {
            ganadores.push(par[0].clone());
            continue;
        }
        let (Some(local), Some(visitante)) =
            (equipo_por_id(season, &par[0]), equipo_por_id(season, &par[1]))
        else {
            continue;
        };
        let seed = season
            .semilla_base
            .wrapping_add(torneo.ronda * 10_000 + (i as u32) * 97 + torneo.jugados);
        let moral_local = if local.id == usuario { season.moral } else { 70 };
        let moral_visitante = if visitante.id == usuario { season.moral } else { 70 };
        let mods_u = crate::tactica::mods_usuario(season, season.jornada_actual);
        let (mods_local, mods_visitante) = if local.id == usuario {
            (mods_u, ModsEquipo::default())
        } else if visitante.id == usuario {
            (ModsEquipo::default(), mods_u)
        } else {
            (ModsEquipo::default(), ModsEquipo::default())
        };
        let r = simulate_match_with_mods(
            local,
            visitante,
            seed,
            moral_local,
            moral_visitante,
            &season.idioma,
            mods_local,
            mods_visitante,
        );
        let ganador = ganador_tie(season, local, visitante, r.goles_local, r.goles_visitante, seed);
        if local.id == usuario || visitante.id == usuario {
            resumen = format!(
                "{} {}-{} {}",
                local.nombre_corto, r.goles_local, r.goles_visitante, visitante.nombre_corto
            );
            if ganador != usuario {
                torneo.eliminado = true;
            }
        }
        ganadores.push(ganador);
    }
    torneo.jugados += 1;
    torneo.ultimo_resultado = Some(resumen);
    torneo.ronda += 1;
    if ganadores.len() == 1 {
        torneo.ronda = 5;
        torneo.campeon = Some(ganadores[0].clone());
        if ganadores[0] == usuario
            && !season
                .logros
                .iter()
                .any(|l| l == "Campeón del torneo rápido")
        {
            season.logros.push("Campeón del torneo rápido".to_string());
        }
    }
    torneo.vivos = ganadores;
    season.torneo = Some(torneo);
    season.clone()
}

/// Resultado del objetivo del modo: None si aún no se puede saber.
/// (objetivo, cumplido)
pub fn resultado_modo(season: &Season) -> (String, Option<bool>) {
    let objetivo = season.modo_objetivo.clone();
    if objetivo.is_empty() {
        return (objetivo, None);
    }
    if season.modo_juego == "torneo-rapido" {
        if let Some(t) = &season.torneo {
            if let Some(c) = &t.campeon {
                return (objetivo, Some(*c == season.equipo_usuario_id));
            }
            if t.eliminado {
                return (objetivo, Some(false));
            }
        }
        return (objetivo, None);
    }
    let total = season
        .calendario
        .iter()
        .map(|f| f.jornada)
        .max()
        .unwrap_or(38);
    if season.jornada_actual <= total {
        return (objetivo, None);
    }
    let tabla = calculate_standings(season);
    let Some(fila) = tabla
        .iter()
        .find(|f| f.equipo_id == season.equipo_usuario_id)
    else {
        return (objetivo, None);
    };
    let cumplido = match objetivo.as_str() {
        "ascenso" => fila.posicion <= 2,
        "supervivencia" => fila.posicion <= 17,
        "cantera-300" => season.minutos_cantera >= 300,
        "top10-sin-gastar" => fila.posicion <= 10,
        "top6" => fila.posicion <= 6,
        _ => return (objetivo, None),
    };
    (objetivo, Some(cumplido))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::Team;
    use crate::season::create_season;

    fn equipos() -> Vec<Team> {
        let json = include_str!("../../src/data/teams.json");
        serde_json::from_str(json).unwrap()
    }

    fn temporada(usuario: &str, seed: u32) -> Season {
        let mut s = create_season(equipos(), seed);
        s.equipo_usuario_id = usuario.to_string();
        s
    }

    #[test]
    fn dificultad_leyenda_se_fuerza_con_el_modo_leyenda() {
        let mut s = temporada("rma", 7);
        configurar_carrera(&mut s, "Ana", "ESP", "facil", "leyenda");
        assert_eq!(s.dificultad, "leyenda");
        assert_eq!(s.modo_objetivo, "top6");
        let (genera, concede) = factor_dificultad(&s.dificultad);
        assert!(genera < 1.0 && concede > 1.0);
    }

    #[test]
    fn presupuesto_cero_deja_el_presupuesto_a_cero() {
        let mut s = temporada("rma", 7);
        configurar_carrera(&mut s, "", "ESP", "normal", "presupuesto-cero");
        let eq = s.equipos.iter().find(|e| e.id == "rma").unwrap();
        assert_eq!(eq.presupuesto_fichajes, 0.0);
        assert_eq!(s.entrenador_nombre, "Entrenador");
    }

    #[test]
    fn solo_cantera_bloquea_la_compra_en_el_motor() {
        let mut s = temporada("rma", 7);
        configurar_carrera(&mut s, "Ana", "ESP", "normal", "solo-cantera");
        let rival = equipos()
            .into_iter()
            .find(|e| e.id == "bar")
            .unwrap()
            .jugadores[0]
            .id
            .clone();
        let r = crate::market::buy_player(&mut s, &rival);
        assert!(!r.ok);
        assert!(r.error.unwrap_or_default().contains("cantera"));
    }

    #[test]
    fn salvar_empieza_en_descenso_tras_10_jornadas() {
        let mut s = temporada("bet", 42);
        configurar_carrera(&mut s, "Ana", "ESP", "normal", "salvar-equipo");
        assert_eq!(s.jornada_actual, 11);
        let tabla = calculate_standings(&s);
        let fila = tabla.iter().find(|f| f.equipo_id == "bet").unwrap();
        assert!(fila.posicion >= 18, "posicion {}", fila.posicion);
        assert_eq!(fila.puntos, 0);
    }

    #[test]
    fn reto_segunda_es_una_liga_jugable_de_20_clubes() {
        let mut s = temporada("mll", 5);
        configurar_carrera(&mut s, "Ana", "ESP", "normal", "reto-segunda");
        assert_eq!(s.equipos.len(), 20);
        assert!(s.equipos.iter().any(|e| e.id == "mll"));
        assert!(s.equipos.iter().all(|e| e.jugadores.len() == 22));
        assert!(s.equipos.iter().all(|e| e.jugadores.iter().all(|j| j.ficticio)));
        assert_eq!(s.calendario.iter().map(|f| f.jornada).max(), Some(38));
        crate::season::play_matchday(&mut s);
        assert_eq!(s.resultados.len(), 10);
    }

    #[test]
    fn torneo_rapido_termina_con_campeon_o_eliminacion() {
        let mut s = temporada("rma", 99);
        configurar_carrera(&mut s, "Ana", "ESP", "normal", "torneo-rapido");
        for _ in 0..6 {
            let t = s.torneo.clone().unwrap();
            if t.campeon.is_some() || t.eliminado {
                break;
            }
            jugar_torneo(&mut s);
        }
        let t = s.torneo.clone().unwrap();
        assert_eq!(t.participantes.len(), 16);
        assert!(t.campeon.is_some() || t.eliminado);
        let (_, res) = resultado_modo(&s);
        assert!(res.is_some());
    }

    #[test]
    fn una_partida_sin_campos_nuevos_se_migra_con_defectos() {
        let s = temporada("rma", 3);
        let mut valor = serde_json::to_value(&s).unwrap();
        let obj = valor.as_object_mut().unwrap();
        for clave in [
            "entrenadorNombre",
            "entrenadorNacionalidad",
            "dificultad",
            "modoJuego",
            "modoObjetivo",
            "torneo",
            "notificacionesLeidas",
        ] {
            obj.remove(clave);
        }
        let migrada: Season = serde_json::from_value(valor).unwrap();
        assert_eq!(migrada.dificultad, "normal");
        assert_eq!(migrada.modo_juego, "clasica");
        assert!(migrada.torneo.is_none());
    }

    #[test]
    fn los_goles_traen_asistente_distinto_del_goleador() {
        let eqs = equipos();
        let local = &eqs[0];
        let visitante = &eqs[1];
        let mut encontrado = false;
        for seed in 0..40u32 {
            let r = crate::match_engine::simulate_match(local, visitante, 1000 + seed);
            for ev in &r.eventos {
                if !ev.asistente.is_empty() {
                    // El goleador no es el portero y el asistente es otro nombre del once.
                    assert_ne!(ev.asistente, ev.jugador);
                    encontrado = true;
                }
            }
            if encontrado {
                break;
            }
        }
        assert!(encontrado, "ningún gol con asistente en 40 semillas");
    }

    #[test]
    fn el_valor_historial_crece_con_las_jornadas() {
        let mut s = temporada("rma", 11);
        crate::season::play_matchday(&mut s);
        crate::season::play_matchday(&mut s);
        let j = &s.equipos.iter().find(|e| e.id == "rma").unwrap().jugadores[0];
        assert_eq!(j.valor_historial.len(), 2);
        assert!(j.valor_historial.iter().all(|v| v.is_finite() && *v >= 0.0));
    }

    #[test]
    fn calibracion_diez_temporadas_con_dificultades_no_se_rompe() {
        // Bloque G P5: 10 temporadas x 3 semillas rotando dificultad.
        // Cifras reales en docs/CALIBRACION.md (se imprime con --nocapture).
        let dificultades = ["facil", "normal", "dificil", "leyenda"];
        for (seed, usuario) in [(7u32, "rma"), (2026, "bet"), (99, "bar")] {
            let mut s = temporada(usuario, seed);
            let mut min_presupuesto = f64::INFINITY;
            let mut max_presupuesto = 0.0f64;
            let mut max_ratio_masa = 0.0f64;
            let mut total_lesiones = 0u32;
            for temp in 0..10u32 {
                let dif = dificultades[(temp as usize) % dificultades.len()];
                // Cada temporada nueva vuelve como clásica: se reconfigura.
                s.equipo_usuario_id = usuario.to_string();
                configurar_carrera(&mut s, "Calibración", "ESP", dif, "clasica");
                crate::season::play_to_end(&mut s);
                let lesiones_ano = s
                    .noticias
                    .iter()
                    .filter(|n| n.id.starts_with("lesion-"))
                    .count() as u32;
                total_lesiones += lesiones_ano;
                assert!(
                    lesiones_ano <= 30,
                    "seed {seed} temp {temp}: {lesiones_ano} lesiones"
                );
                for equipo in &s.equipos {
                    assert!(equipo.presupuesto_fichajes.is_finite());
                    let masa: f64 =
                        equipo.jugadores.iter().map(|j| j.salario_anual).sum();
                    assert!(masa.is_finite());
                    if equipo.id == usuario {
                        min_presupuesto =
                            min_presupuesto.min(equipo.presupuesto_fichajes);
                        max_presupuesto =
                            max_presupuesto.max(equipo.presupuesto_fichajes);
                        let ratio = masa / equipo.tope_salarial.max(1.0);
                        max_ratio_masa = max_ratio_masa.max(ratio);
                        assert!(
                            ratio <= 1.35,
                            "seed {seed} temp {temp}: masa/tope {ratio:.2}"
                        );
                    }
                }
                s = crate::offseason::start_next_season(&s);
            }
            eprintln!(
                "calibracion seed={seed} usuario={usuario}: presupuesto_min={min_presupuesto:.1} presupuesto_max={max_presupuesto:.1} masa_tope_max={max_ratio_masa:.2} lesiones_10t={total_lesiones}"
            );
            assert!(min_presupuesto >= 0.0, "presupuesto negativo {min_presupuesto}");
            assert!(max_presupuesto < 5000.0);
            assert!(total_lesiones > 0);
        }
    }
}
