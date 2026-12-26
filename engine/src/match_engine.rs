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
}

/// Acción narrada de un partido (para el directo de la interfaz).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchEvent {
    pub minuto: u32,
    /// gol, ocasion, tarjeta, penalti, cambio o lesion.
    pub tipo: String,
    pub equipo: String,
    pub texto: String,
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
}

/// Goles totales medios por partido en LaLiga.
const GOLES_MEDIO_LIGA: f64 = 2.6;
const GOLES_MEDIO_POR_EQUIPO: f64 = GOLES_MEDIO_LIGA / 2.0;
/// El equipo local genera un 10 % más de goles esperados que el visitante.
const VENTAJA_LOCAL: f64 = 1.10;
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

/// Calcula la fuerza del equipo desde la alineación automática, usando
/// los atributos efectivos (forma y cansancio) de los titulares.
pub fn team_strength(team: &Team) -> TeamStrength {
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

    TeamStrength {
        ataque,
        medio,
        defensa,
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

fn eventos_de_gol(
    goles: u32,
    xi: &[Player],
    equipo: &str,
    rng: &mut SimpleRng,
) -> Vec<GoalEvent> {
    (0..goles)
        .map(|_| GoalEvent {
            minuto: 1 + (rng.next_f64() * MINUTOS_PARTIDO) as u32,
            equipo: equipo.to_string(),
            jugador: elegir_goleador(xi, rng).nombre.clone(),
        })
        .collect()
}

/// Simula un partido completo. Determinista para un mismo seed.
pub fn simulate_match(home: &Team, away: &Team, seed: u32) -> MatchResult {
    simulate_match_styled(home, away, seed, &home.estilo, &away.estilo)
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
    let fuerza_local = team_strength(home);
    let fuerza_visitante = team_strength(away);

    let xg_local = goles_esperados(
        &fuerza_local,
        &fuerza_visitante,
        true,
        estilo_local,
        estilo_visitante,
    );
    let xg_visitante = goles_esperados(
        &fuerza_visitante,
        &fuerza_local,
        false,
        estilo_visitante,
        estilo_local,
    );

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

    let narracion = generar_narracion(
        home,
        away,
        &once_local,
        &once_visitante,
        &eventos,
        goles_local,
        goles_visitante,
        &mut rng,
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
const FRASES_PENALTI: [&str; 4] = [
    "lanza el penalti alto, por encima del travesaño",
    "dispara el penalti y el portero lo adivina",
    "falla el penalti: el balón se marcha al palo",
    "manda el penalti fuera por poco",
];

/// Construye la narración minuto a minuto: goles reales del resultado,
/// ocasiones, tarjetas, algún penalti fallado y cambios.
fn generar_narracion(
    home: &Team,
    away: &Team,
    once_local: &[Player],
    once_visitante: &[Player],
    eventos: &[GoalEvent],
    goles_local: u32,
    goles_visitante: u32,
    rng: &mut SimpleRng,
) -> Vec<MatchEvent> {
    let mut narracion: Vec<MatchEvent> = Vec::new();
    let mut penaltis_fallados = 0u32;
    // Coherencia: los goles del resultado son eventos «gol» (uno de cada
    // cuatro como penalti anotado).
    for (indice, gol) in eventos.iter().enumerate() {
        let es_penalti = indice % 4 == 1;
        narracion.push(MatchEvent {
            minuto: gol.minuto,
            tipo: "gol".to_string(),
            equipo: gol.equipo.clone(),
            texto: if es_penalti {
                format!("{} transforma un penalti.", gol.jugador)
            } else {
                format!("¡Gol de {}! El estadio se viene abajo.", gol.jugador)
            },
        });
    }

    let mut anadir_ocasion = |equipo: &Team, once: &[Player], rng: &mut SimpleRng| {
        let cantidad = 2 + (rng.next_f64() * 3.0) as u32;
        for _ in 0..cantidad {
            let minuto = 1 + (rng.next_f64() * MINUTOS_PARTIDO) as u32;
            let jugador = elegir_goleador(once, rng);
            let frase = FRASES_OCASION[(rng.next_f64() * FRASES_OCASION.len() as f64) as usize];
            narracion.push(MatchEvent {
                minuto,
                tipo: "ocasion".to_string(),
                equipo: equipo.nombre.clone(),
                texto: format!("Ocasión: {} {}. ", jugador.nombre, frase),
            });
        }
        let tarjetas = 1 + (rng.next_f64() * 2.0) as u32;
        for _ in 0..tarjetas {
            let minuto = 10 + (rng.next_f64() * 80.0) as u32;
            let jugador = &once[(rng.next_f64() * once.len() as f64) as usize % once.len()];
            let frase = FRASES_TARJETA[(rng.next_f64() * FRASES_TARJETA.len() as f64) as usize];
            narracion.push(MatchEvent {
                minuto,
                tipo: "tarjeta".to_string(),
                equipo: equipo.nombre.clone(),
                texto: format!("{} {}. ", jugador.nombre, frase),
            });
        }
    };
    anadir_ocasion(home, once_local, rng);
    anadir_ocasion(away, once_visitante, rng);

    if goles_local + goles_visitante < 6 && rng.next_f64() < 0.35 {
        penaltis_fallados = 1;
        let (equipo, once) = if rng.next_f64() < 0.5 {
            (home, once_local)
        } else {
            (away, once_visitante)
        };
        let jugador = elegir_goleador(once, rng);
        let frase = FRASES_PENALTI[(rng.next_f64() * FRASES_PENALTI.len() as f64) as usize];
        narracion.push(MatchEvent {
            minuto: 20 + (rng.next_f64() * 70.0) as u32,
            tipo: "penalti".to_string(),
            equipo: equipo.nombre.clone(),
            texto: format!("Penalti para {}. {} {}. ", equipo.nombre, jugador.nombre, frase),
        });
    }
    let _ = penaltis_fallados;

    for (equipo, once) in [(home, once_local), (away, once_visitante)] {
        let suplentes: Vec<&Player> = equipo
            .jugadores
            .iter()
            .filter(|j| !once.iter().any(|t| t.id == j.id) && j.lesion_jornadas_restantes == 0)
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
                texto: format!("Cambio en {}: entra {} por {}. ", equipo.nombre, entra.nombre, sale.nombre),
            });
        }
    }

    narracion.sort_by_key(|e| e.minuto);
    narracion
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
        let total_goles: u32 = (0..1000)
            .map(|seed| {
                let r = simulate_match(&local, &visitante, seed);
                r.goles_local + r.goles_visitante
            })
            .sum();
        let media = total_goles as f64 / 1000.0;
        assert!((2.2..=3.0).contains(&media), "media de goles: {media}");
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
