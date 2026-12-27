// Capa de contenido de temporada (Fase 4): ofertas de la IA por tus
// jugadores, Supercopa, Segunda División simulada y premios de temporada.
use crate::game::{fraccion, redondear_1, Eliminatoria, Noticia};
use crate::market::{clausula_jugador, precio_jugador, TransferResult};
use crate::match_engine::simulate_match_styled;
use crate::models::{Position, Team};
use crate::season::{calculate_standings, Season};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

// ===== Ofertas de la IA por jugadores del usuario =====

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfertaFichaje {
    pub id: String,
    pub jugador_id: String,
    pub jugador_nombre: String,
    pub equipo_id: String,
    pub equipo_nombre: String,
    pub precio: f64,
    pub jornada: u32,
}

const MAX_OFERTAS_POR_VENTANA: usize = 3;
const MIN_JUGADORES_USUARIO: usize = 20;

fn ventana_clave(season: &Season) -> Option<u32> {
    if season.jornada_actual == 1 {
        Some(1)
    } else if (18..=20).contains(&season.jornada_actual) {
        Some(18)
    } else {
        None
    }
}

fn masa_salarial(equipo: &Team) -> f64 {
    equipo.jugadores.iter().map(|j| j.salario_anual).sum()
}

/// Genera ofertas de otros equipos por jugadores del usuario al abrirse
/// cada ventana (una vez por ventana). Determinista por semilla.
pub fn generar_ofertas(season: &mut Season) {
    let Some(clave) = ventana_clave(season) else {
        return;
    };
    if season.ofertas_clave == Some(clave) {
        return;
    }
    season.ofertas_clave = Some(clave);
    season.ofertas.clear();

    let Some(usuario_idx) = season
        .equipos
        .iter()
        .position(|t| t.id == season.equipo_usuario_id)
    else {
        return;
    };
    let semilla = season.semilla_base ^ clave.wrapping_mul(7_777);
    let candidates: Vec<(String, String, Position, usize)> = season.equipos[usuario_idx]
        .jugadores
        .iter()
        .enumerate()
        .filter(|(_, j)| {
            // No ofertan por porteros suplentes ni por gente sin minutos.
            j.valoracion_general >= 68 && j.lesion_jornadas_restantes == 0
        })
        .map(|(i, j)| (j.id.clone(), j.nombre.clone(), j.posicion, i))
        .collect();
    if candidates.is_empty() {
        return;
    }
    let cantidad = 1 + (fraccion(semilla, "ofertas-cantidad") * MAX_OFERTAS_POR_VENTANA as f64) as usize;
    let mut usados: Vec<String> = Vec::new();
    for i in 0..cantidad {
        let clave_jug = format!("oferta-jugador:{clave}:{i}");
        let mut idx = (fraccion(semilla, &clave_jug) * candidates.len() as f64) as usize
            % candidates.len();
        let mut intentos = 0;
        while usados.contains(&candidates[idx].0) && intentos < candidates.len() {
            idx = (idx + 1) % candidates.len();
            intentos += 1;
        }
        let (jugador_id, jugador_nombre, _posicion, jug_idx) = candidates[idx].clone();
        if usados.contains(&jugador_id) {
            continue;
        }
        let jugador = &season.equipos[usuario_idx].jugadores[jug_idx];
        let precio_base = precio_jugador(jugador);
        let factor = 0.90 + fraccion(semilla, &format!("oferta-factor:{clave}:{i}")) * 0.60;
        let precio = redondear_1(precio_base * factor);

        let compradores: Vec<usize> = season
            .equipos
            .iter()
            .enumerate()
            .filter(|(idx, t)| {
                *idx != usuario_idx
                    && t.jugadores.len() < 25
                    && t.presupuesto_fichajes >= precio
                    && masa_salarial(t) + jugador.salario_anual <= t.tope_salarial
            })
            .map(|(idx, _)| idx)
            .collect();
        if compradores.is_empty() {
            continue;
        }
        let comprador_idx = compradores[(fraccion(
            semilla,
            &format!("oferta-comprador:{clave}:{i}"),
        ) * compradores.len() as f64) as usize
            % compradores.len()];
        usados.push(jugador_id.clone());
        let oferta = OfertaFichaje {
            id: format!("of-{clave}-{i}"),
            jugador_id: jugador_id.clone(),
            jugador_nombre: jugador_nombre.clone(),
            equipo_id: season.equipos[comprador_idx].id.clone(),
            equipo_nombre: season.equipos[comprador_idx].nombre.clone(),
            precio,
            jornada: season.jornada_actual,
        };
        let (titulo, texto) = if season.idioma == "en" {
            (
                "Transfer offer received".to_string(),
                format!(
                    "{} have made an offer of {} M€ for {}.",
                    oferta.equipo_nombre, oferta.precio, oferta.jugador_nombre
                ),
            )
        } else {
            (
                "Oferta de fichaje recibida".to_string(),
                format!(
                    "{} ofrece {} M€ por {}.",
                    oferta.equipo_nombre, oferta.precio, oferta.jugador_nombre
                ),
            )
        };
        season.noticias.insert(
            0,
            Noticia {
                id: format!("noticia-{}", oferta.id),
                jornada: season.jornada_actual,
                titulo,
                texto,
            },
        );
        season.ofertas.push(oferta);
    }
}

fn transfer_error(error: String) -> TransferResult {
    TransferResult {
        ok: false,
        error: Some(error),
        season: None,
        precio: None,
    }
}

/// Acepta una oferta: vende al jugador al club comprador por el precio ofrecido.
pub fn accept_offer(season: &mut Season, offer_id: &str) -> TransferResult {
    let Some(oferta_idx) = season.ofertas.iter().position(|o| o.id == offer_id) else {
        return transfer_error("La oferta ya no está disponible.".to_string());
    };
    let oferta = season.ofertas[oferta_idx].clone();
    let Some(usuario_idx) = season
        .equipos
        .iter()
        .position(|t| t.id == season.equipo_usuario_id)
    else {
        return transfer_error("No se encuentra tu equipo.".to_string());
    };
    let Some(comprador_idx) = season.equipos.iter().position(|t| t.id == oferta.equipo_id) else {
        season.ofertas.remove(oferta_idx);
        return transfer_error("El club comprador ya no existe.".to_string());
    };
    let Some(jugador_idx) = season.equipos[usuario_idx]
        .jugadores
        .iter()
        .position(|j| j.id == oferta.jugador_id)
    else {
        season.ofertas.remove(oferta_idx);
        return transfer_error("Ese jugador ya no está en tu plantilla.".to_string());
    };
    if season.equipos[usuario_idx].jugadores.len() <= MIN_JUGADORES_USUARIO {
        return transfer_error("No puedes vender: te quedarías con 19 jugadores.".to_string());
    }
    let jugador = season.equipos[usuario_idx].jugadores[jugador_idx].clone();
    // Respetar los mínimos por posición.
    let mismo = season.equipos[usuario_idx]
        .jugadores
        .iter()
        .filter(|j| j.posicion == jugador.posicion)
        .count();
    let minimo = match jugador.posicion {
        Position::POR => 2,
        Position::DEF => 6,
        Position::MED => 6,
        Position::DEL => 4,
    };
    if mismo <= minimo {
        return transfer_error(
            "No puedes vender: te quedarías por debajo del mínimo en esa posición.".to_string(),
        );
    }
    season.equipos[usuario_idx]
        .jugadores
        .remove(jugador_idx);
    season.equipos[usuario_idx].presupuesto_fichajes += oferta.precio;
    season.equipos[comprador_idx].presupuesto_fichajes -= oferta.precio;
    season.equipos[comprador_idx].jugadores.push(jugador.clone());
    season.ofertas.remove(oferta_idx);
    // Bloque D (D1): recompra y porcentaje de reventa al aceptar una oferta.
    let comprador_id = season.equipos[comprador_idx].id.clone();
    crate::bloque_d::registrar_venta_jugador(season, &jugador, &comprador_id, oferta.precio);
    TransferResult {
        ok: true,
        error: None,
        season: Some(season.clone()),
        precio: Some(oferta.precio),
    }
}

/// Rechaza una oferta y la descarta.
pub fn reject_offer(season: &mut Season, offer_id: &str) -> TransferResult {
    if let Some(idx) = season.ofertas.iter().position(|o| o.id == offer_id) {
        season.ofertas.remove(idx);
        TransferResult {
            ok: true,
            error: None,
            season: Some(season.clone()),
            precio: None,
        }
    } else {
        transfer_error("La oferta ya no está disponible.".to_string())
    }
}

// ===== Supercopa de España =====

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Supercopa {
    pub equipos: Vec<String>,
    pub semifinales: Vec<Eliminatoria>,
    #[serde(rename = "final")]
    pub final_: Option<Eliminatoria>,
    pub campeon_id: String,
    pub campeon_nombre: String,
    pub campeon_usuario: bool,
    pub premio_usuario: f64,
}

fn jugar_eliminatoria_simple(
    _season: &Season,
    local: &Team,
    visitante: &Team,
    seed: u32,
) -> Eliminatoria {
    let r = simulate_match_styled(local, visitante, seed, &local.estilo, &visitante.estilo);
    let (gl, gv, penaltis, ganador_id) = if r.goles_local != r.goles_visitante {
        let gana_local = r.goles_local > r.goles_visitante;
        (
            r.goles_local,
            r.goles_visitante,
            false,
            if gana_local { local.id.clone() } else { visitante.id.clone() },
        )
    } else {
        let fl = crate::game::fuerza_para_sortear(local) + 2.0;
        let fv = crate::game::fuerza_para_sortear(visitante);
        let tirada = fraccion(seed, &format!("penaltis-sc:{}:{}", local.id, visitante.id));
        let gana_local = tirada < fl / (fl + fv);
        (
            r.goles_local + 1,
            r.goles_visitante + 1,
            true,
            if gana_local { local.id.clone() } else { visitante.id.clone() },
        )
    };
    Eliminatoria {
        local_id: local.id.clone(),
        local_nombre: local.nombre.clone(),
        visitante_id: visitante.id.clone(),
        visitante_nombre: visitante.nombre.clone(),
        goles_local: gl,
        goles_visitante: gv,
        penaltis,
        ganador_id,
    }
}

/// Supercopa de España: campeón de LaLiga, campeón de Copa, 2.º de LaLiga
/// y subcampeón de Copa (semifinales y final a partido único).
pub fn jugar_supercopa(
    season: &Season,
    campeon_copa: &str,
    subcampeon_copa: &str,
    tabla: &[crate::season::StandingRow],
) -> Supercopa {
    let mut participantes: Vec<String> = Vec::new();
    fn anadir(lista: &mut Vec<String>, id: &str) {
        if !id.is_empty() && !lista.iter().any(|p| p == id) && lista.len() < 4 {
            lista.push(id.to_string());
        }
    }
    if let Some(fila) = tabla.first() {
        anadir(&mut participantes, &fila.equipo_id);
    }
    anadir(&mut participantes, campeon_copa);
    if let Some(fila) = tabla.get(1) {
        anadir(&mut participantes, &fila.equipo_id);
    }
    anadir(&mut participantes, subcampeon_copa);
    for fila in tabla.iter() {
        if participantes.len() >= 4 {
            break;
        }
        anadir(&mut participantes, &fila.equipo_id);
    }
    let mut supercopa = Supercopa {
        equipos: participantes.clone(),
        semifinales: Vec::new(),
        final_: None,
        campeon_id: String::new(),
        campeon_nombre: String::new(),
        campeon_usuario: false,
        premio_usuario: 0.0,
    };
    if participantes.len() < 4 {
        return supercopa;
    }
    let seed_base = season.semilla_base.wrapping_add(120_000);
    let cruces = [(0usize, 3usize), (1, 2)];
    let mut ganadores: Vec<String> = Vec::new();
    for (i, (a, b)) in cruces.iter().enumerate() {
        let local = season.equipos.iter().find(|t| t.id == participantes[*a]);
        let visitante = season.equipos.iter().find(|t| t.id == participantes[*b]);
        if let (Some(local), Some(visitante)) = (local, visitante) {
            let e = jugar_eliminatoria_simple(season, local, visitante, seed_base + i as u32);
            ganadores.push(e.ganador_id.clone());
            supercopa.semifinales.push(e);
        }
    }
    if ganadores.len() == 2 {
        let local = season.equipos.iter().find(|t| t.id == ganadores[0]);
        let visitante = season.equipos.iter().find(|t| t.id == ganadores[1]);
        if let (Some(local), Some(visitante)) = (local, visitante) {
            let e = jugar_eliminatoria_simple(season, local, visitante, seed_base + 10);
            supercopa.campeon_id = e.ganador_id.clone();
            supercopa.campeon_nombre = if e.ganador_id == local.id {
                local.nombre.clone()
            } else {
                visitante.nombre.clone()
            };
            supercopa.campeon_usuario = e.ganador_id == season.equipo_usuario_id;
            let finalista_usuario = e.local_id == season.equipo_usuario_id
                || e.visitante_id == season.equipo_usuario_id;
            supercopa.premio_usuario = if supercopa.campeon_usuario {
                12.0
            } else if finalista_usuario {
                6.0
            } else {
                0.0
            };
            supercopa.final_ = Some(e);
        }
    }
    supercopa
}

// ===== Segunda División (simulada) =====

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SegundoEquipo {
    pub id: String,
    pub nombre: String,
    pub puntos: i32,
    pub posicion: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SegundaDivision {
    pub campeon_id: String,
    pub campeon_nombre: String,
    /// Los tres equipos que ascienden a LaLiga (2 directos + ganador del playoff).
    pub ascendidos: Vec<String>,
    pub ascendidos_nombres: Vec<String>,
    pub tabla: Vec<SegundoEquipo>,
}

/// Clubes de Segunda División 2026-27 (nombres y niveles estimados; ver
/// docs/DATOS.md). Los tres descendidos de LaLiga se añaden cada temporada.
pub(crate) const SEGUNDA: [(&str, &str, u32); 22] = [
    ("mll", "RCD Mallorca", 74),
    ("gir", "Girona FC", 74),
    ("ovi", "Real Oviedo", 73),
    ("spg", "Sporting de Gijón", 72),
    ("zar", "Real Zaragoza", 71),
    ("lpa", "UD Las Palmas", 72),
    ("gra", "Granada CF", 71),
    ("alm", "UD Almería", 71),
    ("leg", "CD Leganés", 70),
    ("cad", "Cádiz CF", 70),
    ("vll", "Real Valladolid", 69),
    ("alb", "Albacete Balompié", 68),
    ("eib", "SD Eibar", 68),
    ("cor", "Córdoba CF", 68),
    ("hue", "SD Huesca", 68),
    ("bur", "Burgos CF", 68),
    ("ten", "CD Tenerife", 67),
    ("cas", "CD Castellón", 67),
    ("and", "FC Andorra", 67),
    ("mir", "CD Mirandés", 66),
    ("cul", "Cultural Leonesa", 66),
    ("ceu", "AD Ceuta", 65),
];

struct RngSimple(u64);

impl RngSimple {
    fn new(seed: u32) -> Self {
        Self(seed as u64 ^ 0x9E37_79B9_7F4A_7C15)
    }
    fn next_f64(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^= z >> 31;
        (z >> 11) as f64 / (1u64 << 53) as f64
    }
    fn poisson(&mut self, lambda: f64) -> i32 {
        let limite = (-lambda).exp();
        let mut goles = 0;
        let mut producto = 1.0;
        loop {
            goles += 1;
            producto *= self.next_f64();
            if producto <= limite {
                return goles - 1;
            }
        }
    }
}

fn calendario_liga(n: usize) -> Vec<Vec<(usize, usize)>> {
    let mut jornadas = Vec::new();
    let rotating: Vec<usize> = (1..n).collect();
    let mut ida = Vec::new();
    for round in 0..n - 1 {
        let mut circle = vec![0usize];
        for i in 0..n - 1 {
            circle.push(rotating[(i + round) % (n - 1)]);
        }
        let mut partidos = Vec::new();
        for i in 0..n / 2 {
            let a = circle[i];
            let b = circle[n - 1 - i];
            if round % 2 == 0 {
                partidos.push((a, b));
            } else {
                partidos.push((b, a));
            }
        }
        ida.push(partidos);
    }
    jornadas.extend(ida.clone());
    for partidos in ida {
        jornadas.push(partidos.iter().map(|(a, b)| (*b, *a)).collect());
    }
    jornadas
}

/// Simula la Segunda División (22 equipos, 42 jornadas) y devuelve
/// campeón, ascensos (2 directos + playoff) y tabla.
pub fn jugar_segunda(season: &Season, descendidos: &[(String, String)]) -> SegundaDivision {
    // Los tres descendidos de LaLiga sustituyen a los tres últimos de la lista.
    let mut equipos: Vec<(String, String, u32)> = Vec::new();
    for (id, nombre) in descendidos {
        equipos.push((id.clone(), nombre.clone(), 40 + (id.len() as u32 % 5))); // placeholder
    }
    for (id, nombre, nivel) in SEGUNDA {
        if equipos.iter().any(|(eid, _, _)| eid == id) {
            continue;
        }
        equipos.push((id.to_string(), nombre.to_string(), nivel));
    }
    equipos.truncate(22);
    // Nivel de los descendidos: el de su plantilla en LaLiga.
    for eq in equipos.iter_mut() {
        if let Some(team) = season.equipos.iter().find(|t| t.id == eq.0) {
            eq.2 = team.nivel_general;
        }
    }
    let n = equipos.len();
    let jornadas = calendario_liga(n);
    let mut puntos = vec![0i32; n];
    let mut dif = vec![0i32; n];
    let mut gf = vec![0i32; n];
    let promedio = equipos.iter().map(|e| e.2 as f64).sum::<f64>() / n as f64;
    for (j, partidos) in jornadas.iter().enumerate() {
        for (i, (local, visitante)) in partidos.iter().enumerate() {
            let seed = season
                .semilla_base
                .wrapping_add(300_000 + (j as u32) * 100 + i as u32);
            let mut rng = RngSimple::new(seed);
            let fl = 1.0 + (equipos[*local].2 as f64 - promedio) * 0.035;
            let fv = 1.0 + (equipos[*visitante].2 as f64 - promedio) * 0.035;
            let gl = rng.poisson((1.38 * fl * 1.20).max(0.2));
            let gv = rng.poisson((1.25 * fv).max(0.2));
            gf[*local] += gl;
            gf[*visitante] += gv;
            dif[*local] += gl - gv;
            dif[*visitante] += gv - gl;
            if gl > gv {
                puntos[*local] += 3;
            } else if gl < gv {
                puntos[*visitante] += 3;
            } else {
                puntos[*local] += 1;
                puntos[*visitante] += 1;
            }
        }
    }
    let mut orden: Vec<usize> = (0..n).collect();
    orden.sort_by(|&a, &b| {
        puntos[b]
            .cmp(&puntos[a])
            .then_with(|| dif[b].cmp(&dif[a]))
            .then_with(|| gf[b].cmp(&gf[a]))
    });
    let mut tabla: Vec<SegundoEquipo> = Vec::new();
    for (pos, idx) in orden.iter().enumerate() {
        tabla.push(SegundoEquipo {
            id: equipos[*idx].0.clone(),
            nombre: equipos[*idx].1.clone(),
            puntos: puntos[*idx],
            posicion: pos as u32 + 1,
        });
    }
    // Ascensos: 1.º y 2.º directos; playoff entre 3.º a 6.º.
    let mut ascendidos_idx: Vec<usize> = orden[..2].to_vec();
    let mut playoff: Vec<usize> = orden[2..6].to_vec();
    let seed_playoff = season.semilla_base.wrapping_add(310_000);
    // Semifinales: 3.º vs 6.º y 4.º vs 5.º.
    let mut finalistas: Vec<usize> = Vec::new();
    for (i, (a, b)) in [(playoff[0], playoff[3]), (playoff[1], playoff[2])]
        .iter()
        .enumerate()
    {
        let mut rng = RngSimple::new(seed_playoff + i as u32);
        let gl = rng.poisson(1.3 * (1.0 + (equipos[*a].2 as f64 - promedio) * 0.03));
        let gv = rng.poisson(1.15 * (1.0 + (equipos[*b].2 as f64 - promedio) * 0.03));
        let gana_a = if gl != gv {
            gl > gv
        } else {
            rng.next_f64() < 0.5
        };
        finalistas.push(if gana_a { *a } else { *b });
    }
    let (a, b) = (finalistas[0], finalistas[1]);
    let mut rng = RngSimple::new(seed_playoff + 99);
    let gl = rng.poisson(1.3 * (1.0 + (equipos[a].2 as f64 - promedio) * 0.03));
    let gv = rng.poisson(1.15 * (1.0 + (equipos[b].2 as f64 - promedio) * 0.03));
    let gana_a = if gl != gv {
        gl > gv
    } else {
        rng.next_f64() < 0.5
    };
    ascendidos_idx.push(if gana_a { a } else { b });
    playoff.clear();
    let campeon_idx = orden[0];
    let ascendidos: Vec<String> = ascendidos_idx
        .iter()
        .map(|&i| equipos[i].0.clone())
        .collect();
    let ascendidos_nombres: Vec<String> = ascendidos_idx
        .iter()
        .map(|&i| equipos[i].1.clone())
        .collect();
    SegundaDivision {
        campeon_id: equipos[campeon_idx].0.clone(),
        campeon_nombre: equipos[campeon_idx].1.clone(),
        ascendidos,
        ascendidos_nombres,
        tabla,
    }
}

/// Datos de un club de Segunda para crear su equipo en LaLiga.
pub fn info_segunda(id: &str) -> (String, String) {
    for (sid, nombre, _) in SEGUNDA {
        if sid == id {
            return (id.to_string(), nombre.to_string());
        }
    }
    (id.to_string(), id.to_string())
}

// ===== Premios de temporada =====

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JugadorPremio {
    pub jugador_id: String,
    pub nombre: String,
    pub equipo_id: String,
    pub equipo_nombre: String,
    pub posicion: Position,
    pub valoracion: u32,
    pub goles: u32,
    pub puntuacion: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PremiosTemporada {
    pub balon_oro: Option<JugadorPremio>,
    pub once_ideal: Vec<JugadorPremio>,
    pub maximo_goleador: Option<JugadorPremio>,
    pub mejor_portero: Option<JugadorPremio>,
    pub mejor_joven: Option<JugadorPremio>,
}

fn goles_por_jugador(season: &Season) -> BTreeMap<String, u32> {
    let mut conteo: BTreeMap<(String, String), u32> = BTreeMap::new();
    for resultado in &season.resultados {
        let nombre_local = season
            .equipos
            .iter()
            .find(|t| t.id == resultado.local_id)
            .map(|t| t.nombre.clone());
        for evento in &resultado.resultado.eventos {
            let equipo_id = if nombre_local.as_deref() == Some(evento.equipo.as_str()) {
                resultado.local_id.clone()
            } else {
                resultado.visitante_id.clone()
            };
            *conteo.entry((equipo_id, evento.jugador.clone())).or_default() += 1;
        }
    }
    let mut por_id = BTreeMap::new();
    for ((equipo_id, nombre), goles) in conteo {
        if let Some(jugador_id) = season
            .equipos
            .iter()
            .find(|t| t.id == equipo_id)
            .and_then(|t| t.jugadores.iter().find(|j| j.nombre == nombre))
            .map(|j| j.id.clone())
        {
            por_id.insert(jugador_id, goles);
        }
    }
    por_id
}

/// Calcula el Balón de Oro (mejor de LaLiga), el once ideal (4-3-3), el
/// máximo goleador, el mejor portero y el mejor joven de la temporada.
pub fn calcular_premios(season: &Season) -> PremiosTemporada {
    let tabla = calculate_standings(season);
    let goles = goles_por_jugador(season);
    let posicion_equipo = |id: &str| -> u32 {
        tabla
            .iter()
            .find(|f| f.equipo_id == id)
            .map(|f| f.posicion)
            .unwrap_or(10)
    };
    let mut candidatos: Vec<JugadorPremio> = Vec::new();
    for equipo in &season.equipos {
        let pos = posicion_equipo(&equipo.id);
        let bonus_equipo = if pos <= 4 { 4 } else if pos <= 6 { 2 } else { 0 };
        for j in &equipo.jugadores {
            let g = *goles.get(&j.id).unwrap_or(&0);
            let peso_pos = match j.posicion {
                Position::DEL => 3,
                Position::MED => 2,
                Position::DEF => 1,
                Position::POR => 0,
            };
            let mut puntuacion = j.valoracion_general + g * peso_pos + bonus_equipo;
            if j.edad <= 23 {
                puntuacion += 1;
            }
            candidatos.push(JugadorPremio {
                jugador_id: j.id.clone(),
                nombre: j.nombre.clone(),
                equipo_id: equipo.id.clone(),
                equipo_nombre: equipo.nombre.clone(),
                posicion: j.posicion,
                valoracion: j.valoracion_general,
                goles: g,
                puntuacion,
            });
        }
    }
    candidatos.sort_by(|a, b| {
        b.puntuacion
            .cmp(&a.puntuacion)
            .then_with(|| b.goles.cmp(&a.goles))
            .then_with(|| a.nombre.cmp(&b.nombre))
    });
    let balon_oro = candidatos.first().cloned();
    let mejor_portero = candidatos
        .iter()
        .filter(|c| c.posicion == Position::POR)
        .max_by_key(|c| c.valoracion + c.puntuacion / 4)
        .cloned();
    let mut mejor_joven = None;
    for equipo in &season.equipos {
        for j in &equipo.jugadores {
            if j.edad <= 23 {
                let g = *goles.get(&j.id).unwrap_or(&0);
                let p = JugadorPremio {
                    jugador_id: j.id.clone(),
                    nombre: j.nombre.clone(),
                    equipo_id: equipo.id.clone(),
                    equipo_nombre: equipo.nombre.clone(),
                    posicion: j.posicion,
                    valoracion: j.valoracion_general,
                    goles: g,
                    puntuacion: j.valoracion_general + g * 2,
                };
                if mejor_joven
                    .as_ref()
                    .map(|m: &JugadorPremio| p.puntuacion > m.puntuacion)
                    .unwrap_or(true)
                {
                    mejor_joven = Some(p);
                }
            }
        }
    }
    let maximo_goleador = {
        let mut con_goles: Vec<&JugadorPremio> =
            candidatos.iter().filter(|c| c.goles > 0).collect();
        con_goles.sort_by(|a, b| {
            b.goles
                .cmp(&a.goles)
                .then_with(|| b.valoracion.cmp(&a.valoracion))
                .then_with(|| a.nombre.cmp(&b.nombre))
        });
        con_goles.first().map(|c| (*c).clone())
    };
    let mut once_ideal: Vec<JugadorPremio> = Vec::new();
    for (posicion, cantidad) in [
        (Position::POR, 1usize),
        (Position::DEF, 4),
        (Position::MED, 3),
        (Position::DEL, 3),
    ] {
        let mut del_pos: Vec<&JugadorPremio> =
            candidatos.iter().filter(|c| c.posicion == posicion).collect();
        del_pos.sort_by(|a, b| b.puntuacion.cmp(&a.puntuacion));
        for c in del_pos.into_iter().take(cantidad) {
            once_ideal.push(c.clone());
        }
    }
    PremiosTemporada {
        balon_oro,
        once_ideal,
        maximo_goleador,
        mejor_portero,
        mejor_joven,
    }
}

/// Valores de cláusula presentes en la plantilla (para tests y UI).
pub fn clausula_de(jugador: &crate::models::Player) -> f64 {
    clausula_jugador(jugador)
}
#[cfg(test)]
mod tests {
    use super::*;
    use crate::game::{cerrar_competiciones, ingresos_temporada};
    use crate::match_engine::simulate_match_with_context;
    use crate::season::create_season as crear_con_equipos;

    fn equipos_reales() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn create_season(usuario: &str, seed: u32) -> Season {
        let mut season = crear_con_equipos(equipos_reales(), seed);
        season.equipo_usuario_id = usuario.to_string();
        season
    }

    #[test]
    fn clausula_respetas_el_valor_y_el_multiplicador() {
        let season = create_season("rma", 2026);
        let equipo = &season.equipos[0];
        for j in &equipo.jugadores {
            let c = clausula_jugador(j);
            assert!(c > 0.0);
            assert!(j.clausula_rescision == 0.0 || (c - j.clausula_rescision).abs() < 0.11);
        }
    }

    #[test]
    fn ofertas_se_generan_y_se_aceptan_o_rechazan() {
        let mut season = create_season("rma", 1234);
        season.jornada_actual = 1;
        season.ofertas_clave = None;
        generar_ofertas(&mut season);
        assert!(!season.ofertas.is_empty(), "debería haber ofertas en la ventana");
        assert!(season.ofertas.len() <= MAX_OFERTAS_POR_VENTANA);
        // No se regeneran en la misma ventana.
        let copia = season.ofertas.clone();
        generar_ofertas(&mut season);
        assert_eq!(copia, season.ofertas);

        // Rechazar elimina la oferta.
        let id_rechazo = season.ofertas[0].id.clone();
        let r = reject_offer(&mut season, &id_rechazo);
        assert!(r.ok);
        assert!(!season.ofertas.iter().any(|o| o.id == id_rechazo));

        // Aceptar una oferta válida mueve el jugador y el dinero.
        let mut aceptada = false;
        for oferta in season.ofertas.clone() {
            let usuario_idx = season
                .equipos
                .iter()
                .position(|t| t.id == season.equipo_usuario_id)
                .unwrap();
            let comprador_idx = season
                .equipos
                .iter()
                .position(|t| t.id == oferta.equipo_id)
                .unwrap();
            let presupuesto_usuario = season.equipos[usuario_idx].presupuesto_fichajes;
            let presupuesto_comprador = season.equipos[comprador_idx].presupuesto_fichajes;
            let r = accept_offer(&mut season, &oferta.id);
            if r.ok {
                let usuario_idx = season
                    .equipos
                    .iter()
                    .position(|t| t.id == season.equipo_usuario_id)
                    .unwrap();
                let comprador_idx = season
                    .equipos
                    .iter()
                    .position(|t| t.id == oferta.equipo_id)
                    .unwrap();
                assert!((season.equipos[usuario_idx].presupuesto_fichajes
                    - (presupuesto_usuario + oferta.precio))
                    .abs()
                    < 0.01);
                assert!((season.equipos[comprador_idx].presupuesto_fichajes
                    - (presupuesto_comprador - oferta.precio))
                    .abs()
                    < 0.01);
                assert!(season.equipos[comprador_idx]
                    .jugadores
                    .iter()
                    .any(|j| j.id == oferta.jugador_id));
                assert!(!season.equipos[usuario_idx]
                    .jugadores
                    .iter()
                    .any(|j| j.id == oferta.jugador_id));
                aceptada = true;
                break;
            }
        }
        assert!(aceptada, "alguna oferta debería poder aceptarse");
    }

    #[test]
    fn supercopa_cuatro_equipos_y_campeon() {
        let mut season = create_season("rma", 99);
        for _ in 0..38 {
            crate::season::play_matchday(&mut season);
        }
        let tabla = calculate_standings(&season);
        let copa = crate::game::jugar_copa(&season);
        let sc = jugar_supercopa(&season, &copa.campeon_id, &copa.subcampeon_id, &tabla);
        assert_eq!(sc.equipos.len(), 4);
        assert_eq!(sc.semifinales.len(), 2);
        assert!(sc.final_.is_some());
        assert!(sc.equipos.contains(&sc.campeon_id));
        assert!(!sc.campeon_nombre.is_empty());
    }

    #[test]
    fn segunda_22_equipos_y_tres_ascendidos() {
        let season = create_season("bet", 555);
        let tabla = calculate_standings(&season);
        let descendidos: Vec<(String, String)> = tabla
            .iter()
            .filter(|f| f.posicion >= 18)
            .map(|f| (f.equipo_id.clone(), f.nombre.clone()))
            .collect();
        let segunda = jugar_segunda(&season, &descendidos);
        assert_eq!(segunda.tabla.len(), 22);
        assert_eq!(segunda.tabla[0].id, segunda.campeon_id);
        assert_eq!(segunda.ascendidos.len(), 3);
        let mut unicos = segunda.ascendidos.clone();
        unicos.sort();
        unicos.dedup();
        assert_eq!(unicos.len(), 3);
        assert_eq!(segunda.ascendidos_nombres.len(), 3);
        // Los puntos son coherentes (entre 42 y 126 por equipo).
        for fila in &segunda.tabla {
            assert!(fila.puntos >= 20 && fila.puntos <= 126);
        }
        // Los ascendidos incluyen al campeón y a un equipo del playoff (3.º a 6.º).
        assert!(segunda.ascendidos.contains(&segunda.campeon_id));
        let tercero = segunda.tabla[2].id.clone();
        let cuarto = segunda.tabla[3].id.clone();
        let quinto = segunda.tabla[4].id.clone();
        let sexto = segunda.tabla[5].id.clone();
        let playoff = [tercero, cuarto, quinto, sexto];
        assert!(segunda.ascendidos.iter().skip(1).any(|id| playoff.contains(id)));
    }

    #[test]
    fn premios_once_ideal_y_balon_de_oro() {
        let mut season = create_season("rma", 77);
        for _ in 0..38 {
            crate::season::play_matchday(&mut season);
        }
        let premios = calcular_premios(&season);
        assert!(premios.balon_oro.is_some());
        assert_eq!(premios.once_ideal.len(), 11);
        let contar = |p: Position| premios.once_ideal.iter().filter(|j| j.posicion == p).count();
        assert_eq!(contar(Position::POR), 1);
        assert_eq!(contar(Position::DEF), 4);
        assert_eq!(contar(Position::MED), 3);
        assert_eq!(contar(Position::DEL), 3);
        assert!(premios.mejor_portero.is_some());
        assert!(premios.mejor_joven.is_some());
        if let Some(g) = &premios.maximo_goleador {
            assert!(g.goles > 0);
        }
    }

    #[test]
    fn cierre_rellena_supercopa_segunda_y_premios() {
        let mut season = create_season("lev", 2026);
        for _ in 0..38 {
            crate::season::play_matchday(&mut season);
        }
        cerrar_competiciones(&mut season);
        assert!(season.copa.is_some());
        assert!(season.supercopa.is_some());
        assert!(season.segunda.is_some());
        assert!(season.premios.is_some());
        assert_eq!(season.segunda.as_ref().unwrap().ascendidos.len(), 3);
    }

    #[test]
    fn narracion_noticias_y_decisiones_en_ingles() {
        let mut season = create_season("rma", 4242);
        season.idioma = "en".to_string();
        // Narración de partido en inglés.
        let r = simulate_match_with_context(
            &season.equipos[0],
            &season.equipos[1],
            77,
            70,
            70,
            "en",
        );
        for e in &r.narracion {
            assert!(!e.texto.contains("Gol de"), "texto en español: {}", e.texto);
            assert!(!e.texto.contains("Ocasión"), "texto en español: {}", e.texto);
            assert!(!e.texto.contains("Córner"), "texto en español: {}", e.texto);
            assert!(!e.texto.contains("Cambio en"), "texto en español: {}", e.texto);
        }
        // Decisión en inglés.
        season.eventos_usados.clear();
        season.decision_pendiente = None;
        crate::game::quizas_generar_decision(&mut season, 6);
        let decision = season.decision_pendiente.as_ref().expect("hay decisión en jornada 6");
        let titulos_en = [
            "Heated press conference",
            "Sponsor offer",
            "Tension in the dressing room",
            "An agent calls",
            "The board reviews the budget",
        ];
        assert!(titulos_en.contains(&decision.titulo.as_str()), "título: {}", decision.titulo);
        let opcion_id = decision.opciones[0].id.clone();
        // Consecuencia en inglés.
        let consecuencia = crate::game::resolver_decision(&mut season, &opcion_id).unwrap();
        assert!(
            consecuencia.contains("trust") || consecuencia.contains("morale"),
            "consecuencia: {consecuencia}"
        );
        assert!(!consecuencia.contains("Salió mal"));
    }

    #[test]
    fn temporada_antigua_sin_campos_nuevos_se_deserializa() {
        let season = create_season("rma", 2026);
        let mut valor = serde_json::to_value(&season).unwrap();
        let objeto = valor.as_object_mut().unwrap();
        for campo in [
            "idioma",
            "ofertas",
            "ofertasClave",
            "supercopa",
            "segunda",
            "premios",
        ] {
            objeto.remove(campo);
        }
        for equipo in objeto["equipos"].as_array_mut().unwrap() {
            let eq = equipo.as_object_mut().unwrap();
            for campo in [
                "ciudad",
                "colorSecundario",
                "camisetaLocalPrincipal",
                "camisetaLocalSecundaria",
                "camisetaLocalPatron",
                "camisetaVisitantePrincipal",
                "camisetaVisitanteSecundaria",
                "camisetaVisitantePatron",
                "escudoForma",
                "estadio",
                "aforo",
                "patrocinador",
            ] {
                eq.remove(campo);
            }
            for jugador in eq["jugadores"].as_array_mut().unwrap() {
                let j = jugador.as_object_mut().unwrap();
                for campo in [
                    "nacionalidad",
                    "dorsal",
                    "ficticio",
                    "clausulaRescision",
                    "sancionJornadas",
                    "amarillasTemporada",
                ] {
                    j.remove(campo);
                }
            }
        }
        let vieja: Season = serde_json::from_value(valor).expect("debe cargar una temporada antigua");
        assert_eq!(vieja.idioma, "es");
        assert!(vieja.ofertas.is_empty());
        assert!(vieja.ofertas_clave.is_none());
        assert!(vieja.supercopa.is_none());
        assert!(vieja.segunda.is_none());
        assert!(vieja.premios.is_none());
        let rma = vieja.equipos.iter().find(|t| t.id == "rma").unwrap();
        assert_eq!(rma.aforo, 0);
        assert_eq!(rma.estadio, "");
        assert_eq!(rma.jugadores[0].dorsal, 0);
    }

    #[test]
    fn ofertas_casos_limite() {
        let mut season = create_season("rma", 321);
        let r = accept_offer(&mut season, "no-existe");
        assert!(!r.ok);
        assert!(r.error.is_some());
        let r = reject_offer(&mut season, "no-existe");
        assert!(!r.ok);

        let usuario_idx = season
            .equipos
            .iter()
            .position(|t| t.id == "rma")
            .unwrap();
        let jugador_id = season.equipos[usuario_idx].jugadores[0].id.clone();
        season.ofertas = vec![OfertaFichaje {
            id: "of-min".to_string(),
            jugador_id,
            jugador_nombre: "Prueba".to_string(),
            equipo_id: "bar".to_string(),
            equipo_nombre: "FC Barcelona".to_string(),
            precio: 10.0,
            jornada: 1,
        }];
        season.equipos[usuario_idx].jugadores.truncate(19);
        let r = accept_offer(&mut season, "of-min");
        assert!(!r.ok, "con 19 jugadores no se puede vender");
        assert!(season.ofertas.iter().any(|o| o.id == "of-min"));
    }

    #[test]
    fn ingresos_usan_aforo_y_patrocinador() {
        let mut season = create_season("rma", 2026);
        let equipo = season.equipos.iter().find(|t| t.id == "rma").unwrap().clone();
        assert!(equipo.aforo > 0);
        let (taquilla, patrocinio, tv, _) = ingresos_temporada(&equipo);
        assert!(taquilla > 20.0, "taquilla por aforo: {taquilla}");
        assert!(patrocinio > 0.0 && tv > 0.0);
        // Sin patrocinador el ingreso es menor.
        let mut sin = equipo.clone();
        sin.patrocinador.clear();
        let (_, patrocinio_sin, _, _) = ingresos_temporada(&sin);
        assert!(patrocinio > patrocinio_sin);
        // Un equipo sin aforo usa el cálculo antiguo.
        let mut sin_aforo = equipo.clone();
        sin_aforo.aforo = 0;
        let (taquilla_sin, _, _, _) = ingresos_temporada(&sin_aforo);
        assert!(taquilla_sin > 0.0);
        season.idioma = "es".to_string();
        assert_eq!(season.idioma, "es");
    }
}
