use crate::models::{Player, Position, Team};
use crate::realism;
use serde::{Deserialize, Serialize};

/// Fuerza de un equipo calculada desde su mejor once (4-3-3).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct TeamStrength {
    pub ataque: f64,
    pub medio: f64,
    pub defensa: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalEvent {
    pub minuto: u32,
    pub equipo: String,
    pub jugador: String,
    /// Nombre del asistente (Bloque G P5); vacío si no consta (partidas viejas).
    #[serde(default)]
    pub asistente: String,
}

/// Acción narrada de un partido (para el directo de la interfaz).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchEvent {
    pub minuto: u32,
    /// gol, ocasion, tarjeta, roja, penalti, corner, cambio o lesion.
    pub tipo: String,
    pub equipo: String,
    pub texto: String,
    /// Id del jugador implicado (si lo hay).
    #[serde(default)]
    pub jugador_id: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchResult {
    pub goles_local: u32,
    pub goles_visitante: u32,
    pub goles_esperados_local: f64,
    pub goles_esperados_visitante: f64,
    pub eventos: Vec<GoalEvent>,
    /// Ids de los jugadores que han jugado (los dos onces).
    pub jugadores: Vec<String>,
    /// Ids de lesionados nuevos en este partido (los rellena la temporada).
    pub lesiones: Vec<String>,
    /// Narración minuto a minuto (goles, ocasiones, tarjetas, penaltis, cambios).
    #[serde(default)]
    pub narracion: Vec<MatchEvent>,
    /// Estadísticas del partido.
    #[serde(default)]
    pub tarjetas_local: u32,
    #[serde(default)]
    pub tarjetas_visitante: u32,
    #[serde(default)]
    pub rojas_local: u32,
    #[serde(default)]
    pub rojas_visitante: u32,
    #[serde(default)]
    pub penaltis_local: u32,
    #[serde(default)]
    pub penaltis_visitante: u32,
    #[serde(default)]
    pub corners_local: u32,
    #[serde(default)]
    pub corners_visitante: u32,
    /// Posesión del local en porcentaje (0-100).
    #[serde(default)]
    pub posesion_local: u32,
}

/// Goles totales medios por partido en LaLiga.
const GOLES_MEDIO_LIGA: f64 = 2.87;
const GOLES_MEDIO_POR_EQUIPO: f64 = GOLES_MEDIO_LIGA / 2.0;
/// El equipo local genera un 10 % más de goles esperados que el visitante.
const VENTAJA_LOCAL: f64 = 1.12;
/// Normaliza la ventaja local para no alterar la media total de goles.
const NORMALIZADOR_LOCAL: f64 = (VENTAJA_LOCAL + 1.0) / 2.0;
/// Cada punto de diferencia efectiva ajusta los goles esperados un 2,5 %.
const AJUSTE_POR_PUNTO: f64 = 0.025;
/// Peso del dominio del centro del campo en la diferencia efectiva.
const PESO_MEDIO_CAMPO: f64 = 0.5;
const FACTOR_MINIMO: f64 = 0.25;
const FACTOR_MAXIMO: f64 = 4.0;
/// Peso del tiro al elegir goleador, según la posición.
const PESO_TIRO_DEL: f64 = 4.0;
const PESO_TIRO_MED: f64 = 1.5;
const PESO_TIRO_DEF: f64 = 0.5;
const MINUTOS_PARTIDO: f64 = 90.0;

/// PRNG sencillo y determinista (splitmix64): mismo seed, mismo resultado.
struct SimpleRng(u64);

impl SimpleRng {
    fn new(seed: u32) -> Self {
        Self(seed as u64 ^ 0x9E37_79B9_7F4A_7C15)
    }

    fn next_u64(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    fn next_f64(&mut self) -> f64 {
        // 53 bits de mantisa, resultado en [0, 1).
        (self.next_u64() >> 11) as f64 / (1u64 << 53) as f64
    }
}

fn media(valores: &[f64]) -> f64 {
    if valores.is_empty() {
        0.0
    } else {
        valores.iter().sum::<f64>() / valores.len() as f64
    }
}

/// Atributo ajustado por forma y cansancio del jugador.
fn atributo_efectivo(jugador: &Player, valor: u32) -> f64 {
    valor as f64 * realism::factor_rendimiento(jugador)
}

/// Fuerza del equipo a partir de los 11 titulares (con su forma y
/// cansancio), la profundidad del banquillo y la moral del vestuario.
pub fn team_strength(team: &Team) -> TeamStrength {
    team_strength_con_moral(team, 70)
}

/// Igual que `team_strength`, con una moral de 0 a 100 (70 es neutra).
/// La moral mueve la fuerza entre un -14 % y un +6 %. Un banquillo de
/// calidad suma hasta un +3 %; uno flojo resta hasta un -2 %.
pub fn team_strength_con_moral(team: &Team, moral: i32) -> TeamStrength {
    let once = realism::choose_lineup(team);

    let ataque = media(
        &once
            .iter()
            .filter(|j| matches!(j.posicion, Position::MED | Position::DEL))
            .map(|j| {
                (atributo_efectivo(j, j.tiro)
                    + atributo_efectivo(j, j.regate)
                    + atributo_efectivo(j, j.pase)
                    + atributo_efectivo(j, j.ritmo))
                    / 4.0
            })
            .collect::<Vec<_>>(),
    );

    let medio = media(
        &once
            .iter()
            .filter(|j| j.posicion == Position::MED)
            .map(|j| {
                (atributo_efectivo(j, j.pase) + atributo_efectivo(j, j.regate)) / 2.0
            })
            .collect::<Vec<_>>(),
    );

    // Defensa: defensas por (defensa + físico) y el portero por su
    // valoración efectiva.
    let defensa = media(
        &once
            .iter()
            .filter(|j| j.posicion == Position::DEF)
            .map(|j| {
                (atributo_efectivo(j, j.defensa) + atributo_efectivo(j, j.fisico)) / 2.0
            })
            .chain(
                once.iter()
                    .filter(|j| j.posicion == Position::POR)
                    .map(|j| realism::effective_rating(j)),
            )
            .collect::<Vec<_>>(),
    );

    // Banquillo: media de los 5 mejores suplentes disponibles (sin contar
    // lesionados ni sancionados).
    let mut suplentes: Vec<f64> = team
        .jugadores
        .iter()
        .filter(|j| {
            j.lesion_jornadas_restantes == 0
                && j.sancion_jornadas == 0
                && !once.iter().any(|o| o.id == j.id)
        })
        .map(realism::effective_rating)
        .collect();
    suplentes.sort_by(|a, b| b.partial_cmp(a).unwrap_or(std::cmp::Ordering::Equal));
    let fondo = if suplentes.is_empty() {
        0.0
    } else {
        let media_banquillo = media(&suplentes[..suplentes.len().min(5)]);
        ((media_banquillo - 64.0) * 0.003).clamp(-0.02, 0.03)
    };
    let factor = (1.0 + (moral.clamp(0, 100) - 70) as f64 * 0.002 + fondo).max(0.5);

    TeamStrength {
        ataque: ataque * factor,
        medio: medio * factor,
        defensa: defensa * factor,
    }
}

/// Multiplicadores del estilo táctico: (goles que genera, goles que concede).
/// «equilibrado» es neutro (1, 1), así que no altera las medias históricas.
fn efecto_estilo(estilo: &str, es_local: bool) -> (f64, f64) {
    match estilo {
        "presion" => (1.06, 1.04),
        "posesion" => (1.02, 0.95),
        "contraataque" => {
            if es_local {
                (0.97, 0.98)
            } else {
                (1.09, 1.00)
            }
        }
        _ => (1.0, 1.0),
    }
}

/// Goles esperados: ataque propio frente a defensa rival, más el
/// dominio del medio campo, con ventaja local y ajuste por estilo táctico.
fn goles_esperados(
    propio: &TeamStrength,
    rival: &TeamStrength,
    es_local: bool,
    estilo_propio: &str,
    estilo_rival: &str,
) -> f64 {
    let diferencia = (propio.ataque - rival.defensa)
        + PESO_MEDIO_CAMPO * (propio.medio - rival.medio);
    let factor = (1.0 + AJUSTE_POR_PUNTO * diferencia).clamp(FACTOR_MINIMO, FACTOR_MAXIMO);
    let (genera, _) = efecto_estilo(estilo_propio, es_local);
    let (_, concede) = efecto_estilo(estilo_rival, !es_local);
    let base = if es_local {
        GOLES_MEDIO_POR_EQUIPO * factor * VENTAJA_LOCAL / NORMALIZADOR_LOCAL
    } else {
        GOLES_MEDIO_POR_EQUIPO * factor / NORMALIZADOR_LOCAL
    };
    base * genera * concede
}

/// Muestra de Poisson por el método de Knuth (lambda es pequeña).
fn poisson(rng: &mut SimpleRng, lambda: f64) -> u32 {
    let limite = (-lambda).exp();
    let mut goles = 0;
    let mut producto = 1.0;
    loop {
        goles += 1;
        producto *= rng.next_f64();
        if producto <= limite {
            return goles - 1;
        }
    }
}

fn peso_goleador(jugador: &Player) -> f64 {
    let peso_tiro = match jugador.posicion {
        Position::DEL => PESO_TIRO_DEL,
        Position::MED => PESO_TIRO_MED,
        Position::DEF => PESO_TIRO_DEF,
        Position::POR => 0.0,
    };
    atributo_efectivo(jugador, jugador.tiro) * peso_tiro
}

fn elegir_goleador<'a>(xi: &'a [Player], rng: &mut SimpleRng) -> &'a Player {
    let candidatos: Vec<&Player> = xi
        .iter()
        .filter(|j| j.posicion != Position::POR)
        .collect();
    let total: f64 = candidatos.iter().map(|j| peso_goleador(j)).sum();
    let mut objetivo = rng.next_f64() * total;
    for jugador in &candidatos {
        objetivo -= peso_goleador(jugador);
        if objetivo < 0.0 {
            return jugador;
        }
    }
    candidatos
        .last()
        .copied()
        .expect("el once debe tener jugadores que puedan marcar")
}

/// Elige al asistente de un gol: otro jugador del once, ponderado por
/// pase y regate. Determinista con el mismo RNG del partido.
fn elegir_asistente<'a>(xi: &'a [Player], goleador: &str, rng: &mut SimpleRng) -> &'a Player {
    let candidatos: Vec<&Player> = xi
        .iter()
        .filter(|j| j.nombre != goleador)
        .collect();
    if candidatos.is_empty() {
        return &xi[0];
    }
    let total: f64 = candidatos
        .iter()
        .map(|j| (j.pase + j.regate) as f64)
        .sum();
    let mut objetivo = rng.next_f64() * total;
    for jugador in &candidatos {
        objetivo -= (jugador.pase + jugador.regate) as f64;
        if objetivo < 0.0 {
            return jugador;
        }
    }
    candidatos.last().copied().unwrap_or(&xi[0])
}

fn eventos_de_gol(
    goles: u32,
    xi: &[Player],
    equipo: &str,
    rng: &mut SimpleRng,
) -> Vec<GoalEvent> {
    (0..goles)
        .map(|_| {
            let goleador = elegir_goleador(xi, rng);
            let asistente = elegir_asistente(xi, &goleador.nombre, rng);
            GoalEvent {
                minuto: 1 + (rng.next_f64() * MINUTOS_PARTIDO) as u32,
                equipo: equipo.to_string(),
                jugador: goleador.nombre.clone(),
                asistente: asistente.nombre.clone(),
            }
        })
        .collect()
}

/// Simula un partido completo. Determinista para un mismo seed.
pub fn simulate_match(home: &Team, away: &Team, seed: u32) -> MatchResult {
    simulate_match_with_morale(home, away, seed, 70, 70)
}

/// Modificadores de fuerza para un equipo en un partido (plan y pizarra).
/// Valores neutros: genera = 1, concede = 1.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ModsEquipo {
    pub genera: f64,
    pub concede: f64,
}

impl Default for ModsEquipo {
    fn default() -> Self {
        Self {
            genera: 1.0,
            concede: 1.0,
        }
    }
}

/// Simula un partido con la moral de cada equipo (0-100; 70 es neutra).
pub fn simulate_match_with_morale(
    home: &Team,
    away: &Team,
    seed: u32,
    moral_local: i32,
    moral_visitante: i32,
) -> MatchResult {
    simulate_match_with_context(home, away, seed, moral_local, moral_visitante, "es")
}

/// Simula un partido con moral e idioma de la narración ("es" o "en").
pub fn simulate_match_with_context(
    home: &Team,
    away: &Team,
    seed: u32,
    moral_local: i32,
    moral_visitante: i32,
    idioma: &str,
) -> MatchResult {
    simulate_match_completo(
        home,
        away,
        seed,
        &home.estilo,
        &away.estilo,
        moral_local,
        moral_visitante,
        idioma,
        ModsEquipo::default(),
        ModsEquipo::default(),
    )
}

/// Simula un partido con moral, idioma y modificadores de plan/pizarra.
pub fn simulate_match_with_mods(
    home: &Team,
    away: &Team,
    seed: u32,
    moral_local: i32,
    moral_visitante: i32,
    idioma: &str,
    mods_local: ModsEquipo,
    mods_visitante: ModsEquipo,
) -> MatchResult {
    simulate_match_completo(
        home,
        away,
        seed,
        &home.estilo,
        &away.estilo,
        moral_local,
        moral_visitante,
        idioma,
        mods_local,
        mods_visitante,
    )
}

/// Simula solo el tramo que queda de partido a partir de `minuto_inicio`
/// (1-89), con los modificadores y la moral indicados. Devuelve
/// (goles nuevos, narración nueva, goles local, goles visitante, xg local, xg visitante).
#[allow(clippy::too_many_arguments)]
pub fn simular_tramo_partido(
    home: &Team,
    away: &Team,
    minuto_inicio: u32,
    seed: u32,
    idioma: &str,
    moral_local: i32,
    moral_visitante: i32,
    mods_local: ModsEquipo,
    mods_visitante: ModsEquipo,
) -> (Vec<GoalEvent>, Vec<MatchEvent>, u32, u32, f64, f64) {
    let fuerza_local = team_strength_con_moral(home, moral_local);
    let fuerza_visitante = team_strength_con_moral(away, moral_visitante);
    let inicio = minuto_inicio.clamp(1, 89);
    let restante = (90 - inicio) as f64 / 90.0;
    let xg_local = goles_esperados(
        &fuerza_local,
        &fuerza_visitante,
        true,
        &home.estilo,
        &away.estilo,
    ) * mods_local.genera
        * mods_visitante.concede
        * restante;
    let xg_visitante = goles_esperados(
        &fuerza_visitante,
        &fuerza_local,
        false,
        &away.estilo,
        &home.estilo,
    ) * mods_visitante.genera
        * mods_local.concede
        * restante;
    let mut rng = SimpleRng::new(seed);
    let goles_local = poisson(&mut rng, xg_local);
    let goles_visitante = poisson(&mut rng, xg_visitante);
    let once_local = realism::choose_lineup(home);
    let once_visitante = realism::choose_lineup(away);
    let en = idioma == "en";
    let mut eventos = Vec::new();
    let mut narracion = Vec::new();
    for (goles, once, nombre) in [
        (goles_local, &once_local, &home.nombre),
        (goles_visitante, &once_visitante, &away.nombre),
    ] {
        for _ in 0..goles {
            let jugador = elegir_goleador(once, &mut rng);
            let minuto = (inicio
                + (rng.next_f64() * (90 - inicio) as f64) as u32)
                .min(90)
                .max(inicio + 1);
            let asistente = elegir_asistente(once, &jugador.nombre, &mut rng);
            eventos.push(GoalEvent {
                minuto,
                jugador: jugador.nombre.clone(),
                equipo: nombre.clone(),
                asistente: asistente.nombre.clone(),
            });
            narracion.push(MatchEvent {
                minuto,
                tipo: "gol".to_string(),
                equipo: nombre.clone(),
                texto: if en {
                    format!("Goal for {}! The stadium erupts.", jugador.nombre)
                } else {
                    format!("¡Gol de {}! El estadio se viene abajo.", jugador.nombre)
                },
                jugador_id: jugador.id.clone(),
            });
        }
    }
    eventos.sort_by_key(|e| e.minuto);
    narracion.sort_by_key(|e| e.minuto);
    (eventos, narracion, goles_local, goles_visitante, xg_local, xg_visitante)
}

/// Igual que `simulate_match`, pero con estilos tácticos explícitos. Las
/// competiciones europeas lo usan con clubes extranjeros sintéticos.
pub fn simulate_match_styled(
    home: &Team,
    away: &Team,
    seed: u32,
    estilo_local: &str,
    estilo_visitante: &str,
) -> MatchResult {
    simulate_match_completo(
        home,
        away,
        seed,
        estilo_local,
        estilo_visitante,
        70,
        70,
        "es",
        ModsEquipo::default(),
        ModsEquipo::default(),
    )
}

#[allow(clippy::too_many_arguments)]
fn simulate_match_completo(
    home: &Team,
    away: &Team,
    seed: u32,
    estilo_local: &str,
    estilo_visitante: &str,
    moral_local: i32,
    moral_visitante: i32,
    idioma: &str,
    mods_local: ModsEquipo,
    mods_visitante: ModsEquipo,
) -> MatchResult {
    let fuerza_local = team_strength_con_moral(home, moral_local);
    let fuerza_visitante = team_strength_con_moral(away, moral_visitante);

    let xg_local = goles_esperados(
        &fuerza_local,
        &fuerza_visitante,
        true,
        estilo_local,
        estilo_visitante,
    ) * mods_local.genera
        * mods_visitante.concede;
    let xg_visitante = goles_esperados(
        &fuerza_visitante,
        &fuerza_local,
        false,
        estilo_visitante,
        estilo_local,
    ) * mods_visitante.genera
        * mods_local.concede;

    let mut rng = SimpleRng::new(seed);
    let goles_local = poisson(&mut rng, xg_local);
    let goles_visitante = poisson(&mut rng, xg_visitante);

    let once_local = realism::choose_lineup(home);
    let once_visitante = realism::choose_lineup(away);

    let mut eventos = eventos_de_gol(goles_local, &once_local, &home.nombre, &mut rng);
    eventos.extend(eventos_de_gol(
        goles_visitante,
        &once_visitante,
        &away.nombre,
        &mut rng,
    ));
    eventos.sort_by_key(|e| e.minuto);

    let mut jugadores: Vec<String> =
        once_local.iter().map(|j| j.id.clone()).collect();
    jugadores.extend(once_visitante.iter().map(|j| j.id.clone()));

    let (narracion, stats) = generar_narracion(
        home,
        away,
        &once_local,
        &once_visitante,
        &eventos,
        goles_local,
        goles_visitante,
        &fuerza_local,
        &fuerza_visitante,
        &mut rng,
        idioma,
    );

    MatchResult {
        goles_local,
        goles_visitante,
        goles_esperados_local: xg_local,
        goles_esperados_visitante: xg_visitante,
        eventos,
        jugadores,
        lesiones: Vec::new(),
        narracion,
        tarjetas_local: stats.tarjetas_local,
        tarjetas_visitante: stats.tarjetas_visitante,
        rojas_local: stats.rojas_local,
        rojas_visitante: stats.rojas_visitante,
        penaltis_local: stats.penaltis_local,
        penaltis_visitante: stats.penaltis_visitante,
        corners_local: stats.corners_local,
        corners_visitante: stats.corners_visitante,
        posesion_local: stats.posesion_local,
    }
}

const FRASES_OCASION: [&str; 6] = [
    "remata a puerta, pero el portero salva",
    "se queda solo y la estrella el palo",
    "prueba desde fuera y se va alta",
    "remata de cabeza y saca el guardameta",
    "regatea en el área, pero llega el defensa",
    "dispara ajustado y el balón sale rozando el poste",
];
const FRASES_TARJETA: [&str; 4] = [
    "ve la tarjeta amarilla por cortar un contragolpe",
    "recibe amarilla por una entrada dura en el medio",
    "es amonestado por protestar al árbitro",
    "ve la amarilla por perder el tiempo",
];
const FRASES_ROJA: [&str; 3] = [
    "ve la tarjeta roja directa por una entrada temeraria",
    "recibe la segunda amarilla y se va expulsado",
    "es expulsado por frenar un contragolpe con la mano",
];
const FRASES_PENALTI: [&str; 4] = [
    "lanza el penalti alto, por encima del travesaño",
    "dispara el penalti y el portero lo adivina",
    "falla el penalti: el balón se marcha al palo",
    "manda el penalti fuera por poco",
];
const FRASES_OCASION_EN: [&str; 6] = [
    "shoots on target, but the keeper saves",
    "is through on goal and hits the post",
    "tries his luck from distance and fires over",
    "heads it goalwards and the keeper tips it away",
    "dribbles into the box, but the defender gets there",
    "shoots low and the ball goes just wide",
];
const FRASES_TARJETA_EN: [&str; 4] = [
    "is booked for stopping a counter-attack",
    "is shown a yellow card for a hard tackle in midfield",
    "is booked for arguing with the referee",
    "is booked for time-wasting",
];
const FRASES_ROJA_EN: [&str; 3] = [
    "is sent off for a reckless challenge",
    "gets a second yellow card and is sent off",
    "is sent off for handling the ball to stop a counter",
];
const FRASES_PENALTI_EN: [&str; 4] = [
    "blasts the penalty over the bar",
    "shoots the penalty and the keeper guesses right",
    "misses the penalty: the ball hits the post",
    "sends the penalty just wide",
];

struct StatsPartido {
    tarjetas_local: u32,
    tarjetas_visitante: u32,
    rojas_local: u32,
    rojas_visitante: u32,
    penaltis_local: u32,
    penaltis_visitante: u32,
    corners_local: u32,
    corners_visitante: u32,
    posesion_local: u32,
}

fn id_por_nombre(once: &[Player], nombre: &str) -> String {
    once.iter()
        .find(|j| j.nombre == nombre)
        .map(|j| j.id.clone())
        .unwrap_or_default()
}

/// Construye la narración minuto a minuto y las estadísticas del partido:
/// goles reales del resultado, ocasiones, tarjetas, expulsiones, penaltis,
/// córners, cambios y posesión.
fn generar_narracion(
    home: &Team,
    away: &Team,
    once_local: &[Player],
    once_visitante: &[Player],
    eventos: &[GoalEvent],
    goles_local: u32,
    goles_visitante: u32,
    fuerza_local: &TeamStrength,
    fuerza_visitante: &TeamStrength,
    rng: &mut SimpleRng,
    idioma: &str,
) -> (Vec<MatchEvent>, StatsPartido) {
    let en = idioma == "en";
    let mut narracion: Vec<MatchEvent> = Vec::new();
    let posesion = (50.0
        + (fuerza_local.medio - fuerza_visitante.medio) * 0.7
        + 2.0)
        .clamp(32.0, 68.0)
        .round() as u32;
    let mut stats = StatsPartido {
        tarjetas_local: 0,
        tarjetas_visitante: 0,
        rojas_local: 0,
        rojas_visitante: 0,
        penaltis_local: 0,
        penaltis_visitante: 0,
        corners_local: 0,
        corners_visitante: 0,
        posesion_local: posesion,
    };

    // Goles: uno de cada cuatro se narra como penalti anotado.
    for (indice, gol) in eventos.iter().enumerate() {
        let es_penalti = indice % 4 == 1;
        let es_local = gol.equipo == home.nombre;
        let once = if es_local { once_local } else { once_visitante };
        if es_penalti {
            if es_local {
                stats.penaltis_local += 1;
            } else {
                stats.penaltis_visitante += 1;
            }
        }
        narracion.push(MatchEvent {
            minuto: gol.minuto,
            tipo: "gol".to_string(),
            equipo: gol.equipo.clone(),
            texto: if es_penalti {
                if en {
                    format!("{} scores from the penalty spot.", gol.jugador)
                } else {
                    format!("{} transforma un penalti.", gol.jugador)
                }
            } else if en {
                format!("Goal for {}! The stadium erupts.", gol.jugador)
            } else {
                format!("¡Gol de {}! El estadio se viene abajo.", gol.jugador)
            },
            jugador_id: id_por_nombre(once, &gol.jugador),
        });
    }

    let mut anadir_eventos = |equipo: &Team,
                              once: &[Player],
                              es_local: bool,
                              rng: &mut SimpleRng| {
        // Ocasiones.
        let cantidad = 2 + (rng.next_f64() * 3.0) as u32;
        for _ in 0..cantidad {
            let minuto = 1 + (rng.next_f64() * MINUTOS_PARTIDO) as u32;
            let jugador = elegir_goleador(once, rng);
            let frase = if en {
                FRASES_OCASION_EN[(rng.next_f64() * FRASES_OCASION_EN.len() as f64) as usize]
            } else {
                FRASES_OCASION[(rng.next_f64() * FRASES_OCASION.len() as f64) as usize]
            };
            narracion.push(MatchEvent {
                minuto,
                tipo: "ocasion".to_string(),
                equipo: equipo.nombre.clone(),
                texto: if en {
                    format!("Chance: {} {}. ", jugador.nombre, frase)
                } else {
                    format!("Ocasión: {} {}. ", jugador.nombre, frase)
                },
                jugador_id: jugador.id.clone(),
            });
        }
        // Tarjetas amarillas: entre 1 y 3 por equipo.
        let tarjetas = 1 + (rng.next_f64() * 3.0) as u32;
        for _ in 0..tarjetas {
            let minuto = 10 + (rng.next_f64() * 80.0) as u32;
            let jugador = &once[(rng.next_f64() * once.len() as f64) as usize % once.len()];
            let frase = if en {
                FRASES_TARJETA_EN[(rng.next_f64() * FRASES_TARJETA_EN.len() as f64) as usize]
            } else {
                FRASES_TARJETA[(rng.next_f64() * FRASES_TARJETA.len() as f64) as usize]
            };
            narracion.push(MatchEvent {
                minuto,
                tipo: "tarjeta".to_string(),
                equipo: equipo.nombre.clone(),
                texto: format!("{} {}. ", jugador.nombre, frase),
                jugador_id: jugador.id.clone(),
            });
            if es_local {
                stats.tarjetas_local += 1;
            } else {
                stats.tarjetas_visitante += 1;
            }
        }
        // Expulsión: poco frecuente (10 % por equipo y partido).
        if rng.next_f64() < 0.10 {
            let minuto = 25 + (rng.next_f64() * 65.0) as u32;
            let jugador = &once[(rng.next_f64() * once.len() as f64) as usize % once.len()];
            let frase = if en {
                FRASES_ROJA_EN[(rng.next_f64() * FRASES_ROJA_EN.len() as f64) as usize]
            } else {
                FRASES_ROJA[(rng.next_f64() * FRASES_ROJA.len() as f64) as usize]
            };
            narracion.push(MatchEvent {
                minuto,
                tipo: "roja".to_string(),
                equipo: equipo.nombre.clone(),
                texto: format!("{} {}. ", jugador.nombre, frase),
                jugador_id: jugador.id.clone(),
            });
            if es_local {
                stats.rojas_local += 1;
            } else {
                stats.rojas_visitante += 1;
            }
        }
        // Córners: entre 3 y 8 por equipo, con un evento narrado.
        let corners = 3 + (rng.next_f64() * 6.0) as u32;
        if es_local {
            stats.corners_local = corners;
        } else {
            stats.corners_visitante = corners;
        }
        let minuto = 5 + (rng.next_f64() * 80.0) as u32;
        narracion.push(MatchEvent {
            minuto,
            tipo: "corner".to_string(),
            equipo: equipo.nombre.clone(),
            texto: if en {
                format!("Corner for {} ({} in the match). ", equipo.nombre, corners)
            } else {
                format!("Córner para {} ({} en el partido). ", equipo.nombre, corners)
            },
            jugador_id: String::new(),
        });
    };
    anadir_eventos(home, once_local, true, rng);
    anadir_eventos(away, once_visitante, false, rng);

    // Penalti fallado.
    if goles_local + goles_visitante < 6 && rng.next_f64() < 0.35 {
        let es_local = rng.next_f64() < 0.5;
        let (equipo, once) = if es_local {
            (home, once_local)
        } else {
            (away, once_visitante)
        };
        let jugador = elegir_goleador(once, rng);
        let frase = if en {
            FRASES_PENALTI_EN[(rng.next_f64() * FRASES_PENALTI_EN.len() as f64) as usize]
        } else {
            FRASES_PENALTI[(rng.next_f64() * FRASES_PENALTI.len() as f64) as usize]
        };
        if es_local {
            stats.penaltis_local += 1;
        } else {
            stats.penaltis_visitante += 1;
        }
        narracion.push(MatchEvent {
            minuto: 20 + (rng.next_f64() * 70.0) as u32,
            tipo: "penalti".to_string(),
            equipo: equipo.nombre.clone(),
            texto: if en {
                format!("Penalty for {}. {} {}. ", equipo.nombre, jugador.nombre, frase)
            } else {
                format!("Penalti para {}. {} {}. ", equipo.nombre, jugador.nombre, frase)
            },
            jugador_id: jugador.id.clone(),
        });
    }

    for (equipo, once) in [(home, once_local), (away, once_visitante)] {
        let suplentes: Vec<&Player> = equipo
            .jugadores
            .iter()
            .filter(|j| {
                !once.iter().any(|t| t.id == j.id)
                    && j.lesion_jornadas_restantes == 0
                    && j.sancion_jornadas == 0
            })
            .collect();
        let cambios = 2.min(suplentes.len());
        for indice in 0..cambios {
            let entra = suplentes[indice];
            let sale = &once[(rng.next_f64() * once.len() as f64) as usize % once.len()];
            let minuto = 60 + (rng.next_f64() * 20.0) as u32;
            narracion.push(MatchEvent {
                minuto,
                tipo: "cambio".to_string(),
                equipo: equipo.nombre.clone(),
                texto: if en {
                    format!("Substitution for {}: {} replaces {}. ", equipo.nombre, entra.nombre, sale.nombre)
                } else {
                    format!("Cambio en {}: entra {} por {}. ", equipo.nombre, entra.nombre, sale.nombre)
                },
                jugador_id: sale.id.clone(),
            });
        }
    }

    narracion.sort_by_key(|e| e.minuto);
    (narracion, stats)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn jugador(id: &str, posicion: Position, nivel: u32) -> Player {
        Player {
            id: id.to_string(),
            nombre: id.to_string(),
            posicion,
            edad: 25,
            valoracion_general: nivel,
            ritmo: nivel,
            tiro: nivel,
            pase: nivel,
            regate: nivel,
            defensa: nivel,
            fisico: nivel,
            valor_mercado: 10.0,
            salario_anual: 2.0,
            anos_contrato_restantes: 3,
            forma: 70,
            cansancio: 0,
            lesion_jornadas_restantes: 0,
            nacionalidad: String::new(),
            dorsal: 0,
            ficticio: false,
            clausula_rescision: 0.0,
            sancion_jornadas: 0,
            amarillas_temporada: 0,
            valor_historial: Vec::new(),
        }
    }

    fn equipo(id: &str, nivel: u32) -> Team {
        let mut jugadores = Vec::new();
        for (posicion, cantidad) in [
            (Position::POR, 2),
            (Position::DEF, 7),
            (Position::MED, 7),
            (Position::DEL, 6),
        ] {
            for i in 0..cantidad {
                jugadores.push(jugador(
                    &format!("{id}-{posicion:?}-{i}"),
                    posicion,
                    nivel,
                ));
            }
        }
        Team {
            id: id.to_string(),
            nombre: id.to_string(),
            nombre_corto: id.to_string(),
            color_principal: "#000000".to_string(),
            ciudad: String::new(),
            color_secundario: String::new(),
            camiseta_local_principal: String::new(),
            camiseta_local_secundaria: String::new(),
            camiseta_local_patron: String::new(),
            camiseta_visitante_principal: String::new(),
            camiseta_visitante_secundaria: String::new(),
            camiseta_visitante_patron: String::new(),
            escudo_forma: String::new(),
            escudo_archivo: String::new(),
            estadio: String::new(),
            aforo: 0,
            patrocinador: String::new(),
            presupuesto_fichajes: 0.0,
            tope_salarial: 0.0,
            nivel_general: nivel,
            jugadores,            formacion: "4-3-3".to_string(),            estilo: "equilibrado".to_string(),
        }
    }

    #[test]
    fn mismo_seed_mismo_resultado() {
        let local = equipo("fuerte", 89);
        let visitante = equipo("debil", 77);
        let primero = simulate_match(&local, &visitante, 42);
        let segundo = simulate_match(&local, &visitante, 42);
        assert_eq!(primero, segundo);
        assert_eq!(
            primero.eventos.len() as u32,
            primero.goles_local + primero.goles_visitante
        );
    }

    #[test]
    fn el_fuerte_gana_mas_del_55_porciento() {
        let fuerte = equipo("fuerte", 89);
        let debil = equipo("debil", 77);
        let victorias = (0..1000)
            .filter(|seed| {
                let resultado = simulate_match(&fuerte, &debil, *seed);
                resultado.goles_local > resultado.goles_visitante
            })
            .count();
        assert!(victorias > 550, "victorias del fuerte: {victorias}");
    }

    #[test]
    fn media_de_goles_cercana_a_laliga() {
        let local = equipo("local", 80);
        let visitante = equipo("visitante", 80);
        let total_goles: u32 = (0..3000)
            .map(|seed| {
                let r = simulate_match(&local, &visitante, seed);
                r.goles_local + r.goles_visitante
            })
            .sum();
        let media = total_goles as f64 / 3000.0;
        assert!((2.6..=3.0).contains(&media), "media de goles: {media}");
    }

    #[test]
    fn el_local_marca_mas_que_el_visitante() {
        let local = equipo("local", 80);
        let visitante = equipo("visitante", 80);
        let (mut goles_local, mut goles_visitante) = (0u32, 0u32);
        for seed in 0..1000 {
            let r = simulate_match(&local, &visitante, seed);
            goles_local += r.goles_local;
            goles_visitante += r.goles_visitante;
        }
        assert!(
            goles_local > goles_visitante,
            "local {goles_local} vs visitante {goles_visitante}"
        );
    }

    fn con_estilo(mut t: Team, estilo: &str) -> Team {
        t.estilo = estilo.to_string();
        t
    }

    fn con_formacion(mut t: Team, formacion: &str) -> Team {
        t.formacion = formacion.to_string();
        t
    }

    #[test]
    fn la_formacion_cambia_la_alineacion_titular() {
        for (formacion, defensas, medios, delanteros) in [
            ("4-3-3", 4usize, 3usize, 3usize),
            ("4-4-2", 4, 4, 2),
            ("3-5-2", 3, 5, 2),
            ("4-2-3-1", 4, 5, 1),
        ] {
            let t = con_formacion(equipo("equipo", 82), formacion);
            let once = realism::choose_lineup(&t);
            assert_eq!(once.len(), 11);
            assert_eq!(once.iter().filter(|j| j.posicion == Position::DEF).count(), defensas, "{formacion} DEF");
            assert_eq!(once.iter().filter(|j| j.posicion == Position::MED).count(), medios, "{formacion} MED");
            assert_eq!(once.iter().filter(|j| j.posicion == Position::DEL).count(), delanteros, "{formacion} DEL");
        }
    }

    #[test]
    fn los_estilos_tienen_efecto_medible_en_los_goles_esperados() {
        let base = equipo("base", 82);
        let rival = equipo("rival", 82);
        let equilibrado = con_estilo(base.clone(), "equilibrado");
        let posesion = con_estilo(base.clone(), "posesion");
        let presion = con_estilo(base.clone(), "presion");
        let contraataque = con_estilo(base.clone(), "contraataque");

        // Posesión: el rival genera menos goles esperados que contra un equipo neutro.
        let xg_rival_contra_neutro = simulate_match(&equilibrado, &rival, 7).goles_esperados_visitante;
        let xg_rival_contra_posesion = simulate_match_with_styles(&posesion, &rival, 7);
        assert!(
            xg_rival_contra_posesion < xg_rival_contra_neutro - 0.02,
            "posesión debería reducir el xG rival: {xg_rival_contra_posesion} vs {xg_rival_contra_neutro}"
        );

        // Presión: genera más xG que el estilo neutro.
        let xg_propio_neutro = simulate_match(&equilibrado, &rival, 11).goles_esperados_local;
        let xg_propio_presion = simulate_match(&presion, &rival, 11).goles_esperados_local;
        assert!(
            xg_propio_presion > xg_propio_neutro + 0.05,
            "presión debería generar más xG: {xg_propio_presion} vs {xg_propio_neutro}"
        );

        // Contraataque: fuera de casa genera más xG que el estilo neutro.
        let xg_fuera_neutro = simulate_match(&rival, &equilibrado, 13).goles_esperados_visitante;
        let xg_fuera_contra = simulate_match(&rival, &contraataque, 13).goles_esperados_visitante;
        assert!(
            xg_fuera_contra > xg_fuera_neutro + 0.05,
            "contraataque a domicilio debería generar más xG: {xg_fuera_contra} vs {xg_fuera_neutro}"
        );
    }

    /// Simula con `equipo` como local y estilo posesión, y devuelve el xG rival.
    fn simulate_match_with_styles(local: &Team, visitante: &Team, seed: u32) -> f64 {
        simulate_match(local, visitante, seed).goles_esperados_visitante
    }

    #[test]
    fn estadisticas_del_partido_coherentes_con_la_narracion() {
        let local = equipo("local", 84);
        let visitante = equipo("visitante", 80);
        for seed in 0..30 {
            let r = simulate_match(&local, &visitante, seed);
            let amarillas_local = r
                .narracion
                .iter()
                .filter(|e| e.tipo == "tarjeta" && e.equipo == local.nombre)
                .count() as u32;
            assert_eq!(r.tarjetas_local, amarillas_local);
            let rojas_local = r
                .narracion
                .iter()
                .filter(|e| e.tipo == "roja" && e.equipo == local.nombre)
                .count() as u32;
            assert_eq!(r.rojas_local, rojas_local);
            assert!((3..=8).contains(&r.corners_local));
            assert!((3..=8).contains(&r.corners_visitante));
            assert!((30..=70).contains(&r.posesion_local));
            assert!(r.tarjetas_local >= 1 && r.tarjetas_visitante >= 1);
            for e in &r.narracion {
                if e.tipo == "tarjeta" || e.tipo == "roja" {
                    assert!(!e.jugador_id.is_empty());
                    assert!(r.jugadores.contains(&e.jugador_id), "jugador del once");
                }
            }
        }
    }

    #[test]
    fn banquillo_y_moral_mueven_la_fuerza() {
        let base = equipo("base", 80);
        let fuerte = team_strength_con_moral(&base, 95);
        let debil = team_strength_con_moral(&base, 30);
        assert!(fuerte.ataque > debil.ataque + 1.0);
        assert!(fuerte.medio > debil.medio + 1.0);
        assert!(fuerte.defensa > debil.defensa + 1.0);

        let mut corto = base.clone();
        corto.jugadores.truncate(11);
        let con_banquillo = team_strength(&base);
        let sin_banquillo = team_strength(&corto);
        assert!(
            con_banquillo.ataque > sin_banquillo.ataque,
            "un banquillo de calidad debe sumar fuerza"
        );
    }

    #[test]
    fn la_narracion_es_coherente_con_el_resultado() {
        let local = equipo("local", 84);
        let visitante = equipo("visitante", 80);
        let r = simulate_match(&local, &visitante, 21);
        let goles_narrados = r
            .narracion
            .iter()
            .filter(|e| e.tipo == "gol")
            .count() as u32;
        assert_eq!(goles_narrados, r.goles_local + r.goles_visitante);
        assert!(r.narracion.iter().any(|e| e.tipo == "ocasion"));
        assert!(r.narracion.iter().any(|e| e.tipo == "cambio"));
        assert!(r.narracion.windows(2).all(|p| p[0].minuto <= p[1].minuto));
    }
}
