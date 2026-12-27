// Cantera y cesiones: jóvenes promesas que suben al primer equipo y
// jugadores cedidos que vuelven al terminar la temporada.
use crate::game::{hash_u64, redondear_1};
use crate::market::precio_jugador;
use crate::models::{Player, Position, FORMA_INICIAL};
use crate::season::Season;
use serde::{Deserialize, Serialize};

/// Jugador de la cantera con su potencial estimado (0-99).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CanteraJugador {
    pub jugador: Player,
    pub potencial: u32,
}

/// Cesión de un jugador a otro equipo hasta el final de la temporada.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Cesion {
    pub jugador: Player,
    pub equipo_destino_id: String,
    pub equipo_destino_nombre: String,
    pub jornada_inicio: u32,
    pub tarifa: f64,
}

/// Candidato encontrado por un ojeador.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CandidatoOjeo {
    pub jugador: Player,
    pub potencial: u32,
    pub coste: f64,
}

/// Informe de un ojeador: filtros, coste, porcentaje de acierto y candidatos.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InformeOjeo {
    pub id: String,
    pub posicion: Position,
    pub edad_maxima: u32,
    pub coste: f64,
    pub acierto_pct: u32,
    pub candidatos: Vec<CandidatoOjeo>,
}

/// Coste fijo de enviar a un ojeador (M€).
const COSTE_OJEO: f64 = 2.0;
/// Porcentaje de acierto mínimo y máximo de un informe.
const ACIERTO_MIN: u32 = 55;
const ACIERTO_MAX: u32 = 95;

fn parse_posicion(texto: &str) -> Option<Position> {
    match texto {
        "POR" => Some(Position::POR),
        "DEF" => Some(Position::DEF),
        "MED" => Some(Position::MED),
        "DEL" => Some(Position::DEL),
        _ => None,
    }
}

fn coste_candidato(valoracion: u32, potencial: u32) -> f64 {
    let exceso = valoracion.saturating_sub(50) as f64;
    let extra = potencial.saturating_sub(70) as f64;
    redondear_1((1.0 + exceso * 0.12 + extra * 0.10).clamp(1.0, 12.0))
}

fn candidato_ojeo(
    informe_id: &str,
    i: usize,
    posicion: Position,
    edad_maxima: u32,
    potencial_minimo: u32,
    seed: u32,
    nombres: &mut Vec<String>,
) -> CandidatoOjeo {
    let clave = format!("ojeo:{informe_id}:{i}");
    let edad_min = 16;
    let rango_edad = (edad_maxima.max(edad_min) - edad_min + 1) as u64;
    let edad = edad_min + entero(seed, &format!("{clave}:edad"), rango_edad) as u32;
    // Cuanto más exigente el filtro, más cerca sale del mínimo pedido.
    let potencial = potencial_minimo
        + entero(seed, &format!("{clave}:pot"), 14) as u32;
    let base = potencial.saturating_sub(6) as i32;
    let valoracion = (base + entero(seed, &format!("{clave}:val"), 9) as i32 - 4)
        .clamp(45, 80) as u32;
    let nombre = nombre_cantera(seed, &clave, nombres);
    nombres.push(nombre.clone());
    let (ritmo, tiro, pase, regate, defensa, fisico) = atributos(posicion, valoracion, seed, &clave);
    let exceso = valoracion.saturating_sub(50) as f64;
    let jugador = Player {
        id: format!("ojeo-{informe_id}-{i}"),
        nombre,
        posicion,
        edad,
        valoracion_general: valoracion,
        ritmo,
        tiro,
        pase,
        regate,
        defensa,
        fisico,
        valor_mercado: redondear_1(((exceso * exceso) / 20.0).max(0.3)),
        salario_anual: redondear_1(0.3 + exceso * 0.04),
        anos_contrato_restantes: 3,
        forma: FORMA_INICIAL,
        cansancio: 0,
        lesion_jornadas_restantes: 0,
        nacionalidad: String::new(),
        dorsal: 0,
        ficticio: false,
        clausula_rescision: 0.0,
        sancion_jornadas: 0,
        amarillas_temporada: 0,
            valor_historial: Vec::new(),
    };
    CandidatoOjeo {
        coste: coste_candidato(valoracion, potencial),
        jugador,
        potencial,
    }
}

/// Envía un ojeador a buscar talentos con filtros de posición, edad máxima
/// y potencial mínimo. Cuesta 2 M€ y devuelve un informe con porcentaje de
/// acierto y varios candidatos.
pub fn send_scout(
    season: &mut Season,
    posicion: &str,
    edad_maxima: u32,
    potencial_minimo: u32,
) -> ResultadoAcademia {
    let Some(pos) = parse_posicion(posicion) else {
        return error("Posición no válida para el ojeador.");
    };
    let Some(equipo_idx) = equipo_usuario_pos(season) else {
        return error("No se encuentra el equipo del usuario.");
    };
    if season.equipos[equipo_idx].presupuesto_fichajes < COSTE_OJEO {
        return error("No hay presupuesto suficiente para enviar al ojeador (2 M€).");
    }
    let edad_maxima = edad_maxima.clamp(16, 32);
    let potencial_minimo = potencial_minimo.clamp(55, 95);
    season.equipos[equipo_idx].presupuesto_fichajes =
        redondear_1(season.equipos[equipo_idx].presupuesto_fichajes - COSTE_OJEO);

    let semilla = season.semilla_base
        ^ season.jornada_actual.wrapping_mul(1009)
        ^ (season.ojeos.len() as u32).wrapping_mul(37);
    let informe_id = format!("oj{}-{}", season.temporada_numero, season.ojeos.len() + 1);
    let acierto_pct = ACIERTO_MIN + entero(semilla, &format!("acierto:{informe_id}"), (ACIERTO_MAX - ACIERTO_MIN + 1) as u64) as u32;
    let cantidad = 2 + entero(semilla, &format!("cantidad:{informe_id}"), 2) as usize;
    let mut nombres: Vec<String> = Vec::new();
    let mut candidatos = Vec::with_capacity(cantidad);
    for i in 0..cantidad {
        candidatos.push(candidato_ojeo(
            &informe_id,
            i,
            pos,
            edad_maxima,
            potencial_minimo,
            semilla,
            &mut nombres,
        ));
    }
    let informe = InformeOjeo {
        id: informe_id.clone(),
        posicion: pos,
        edad_maxima,
        coste: COSTE_OJEO,
        acierto_pct,
        candidatos,
    };
    season.ojeos.insert(0, informe);
    season.ojeos.truncate(5);
    ResultadoAcademia {
        ok: true,
        error: None,
        season: Some(season.clone()),
    }
}

/// Ficha a un candidato de un informe. Si la tirada supera el porcentaje
/// de acierto del informe, el jugador llega con peor valoración y potencial
/// del anunciado (el ojeador se equivocó).
pub fn sign_scout(
    season: &mut Season,
    scout_id: &str,
    candidate_id: &str,
) -> ResultadoAcademia {
    if let Some(bloqueo) = crate::modos::fichaje_bloqueado(season) {
        return error(bloqueo);
    }
    let Some(informe_idx) = season.ojeos.iter().position(|o| o.id == scout_id) else {
        return error("Ese informe ya no está disponible.");
    };
    let informe = season.ojeos[informe_idx].clone();
    let Some(candidato) = informe.candidatos.iter().find(|c| c.jugador.id == candidate_id).cloned() else {
        return error("Ese candidato no está en el informe.");
    };
    let Some(equipo_idx) = equipo_usuario_pos(season) else {
        return error("No se encuentra el equipo del usuario.");
    };
    if season.equipos[equipo_idx].jugadores.len() >= MAXIMO_PLANTILLA {
        return error("La plantilla está llena (máximo 25 jugadores).");
    }
    if season.equipos[equipo_idx].presupuesto_fichajes < candidato.coste {
        return error(format!(
            "No hay presupuesto suficiente: el fichaje cuesta {} M€.",
            candidato.coste
        ));
    }
    let tirada = (hash_u64(
        season.semilla_base ^ season.jornada_actual.wrapping_mul(131),
        &format!("acierto:{scout_id}:{candidate_id}"),
    ) % 100) as u32;
    let acierto = tirada < informe.acierto_pct;
    let mut jugador = candidato.jugador.clone();
    let mut potencial = candidato.potencial;
    if !acierto {
        let bajada = 4 + (hash_u64(season.semilla_base, &format!("fallo:{candidate_id}")) % 5) as i32;
        let nuevo = (jugador.valoracion_general as i32 - bajada).max(40) as u32;
        jugador.valoracion_general = nuevo;
        potencial = potencial.saturating_sub(bajada as u32 + 2).max(nuevo);
        jugador.ritmo = jugador.ritmo.saturating_sub(bajada as u32 / 2).max(1);
        jugador.tiro = jugador.tiro.saturating_sub(bajada as u32 / 2).max(1);
        jugador.pase = jugador.pase.saturating_sub(bajada as u32 / 2).max(1);
        jugador.regate = jugador.regate.saturating_sub(bajada as u32 / 2).max(1);
        jugador.defensa = jugador.defensa.saturating_sub(bajada as u32 / 2).max(1);
        jugador.fisico = jugador.fisico.saturating_sub(bajada as u32 / 2).max(1);
    }
    jugador.valor_mercado = precio_jugador(&jugador);
    season.equipos[equipo_idx].presupuesto_fichajes =
        redondear_1(season.equipos[equipo_idx].presupuesto_fichajes - candidato.coste);
    let nombre = jugador.nombre.clone();
    let valor_real = jugador.valoracion_general;
    season.equipos[equipo_idx].jugadores.push(jugador);
    crate::offseason::recalcular_nivel_publico(&mut season.equipos[equipo_idx]);
    season.ojeos.remove(informe_idx);
    let texto = if acierto {
        format!(
            "{nombre} firma por {} M€. El ojeador acertó: potencial {}.",
            candidato.coste, potencial
        )
    } else {
        format!(
            "{nombre} firma por {} M€, pero el ojeador se equivocó: su valoración real es {}.",
            candidato.coste, valor_real
        )
    };
    season.noticias.insert(
        0,
        crate::game::Noticia {
            id: format!("ojeo-fichaje-{candidate_id}"),
            jornada: season.jornada_actual.saturating_sub(1),
            titulo: if acierto { "Fichaje de futuro cerrado" } else { "Fichaje con sorpresa" }.to_string(),
            texto,
        },
    );
    ResultadoAcademia {
        ok: true,
        error: None,
        season: Some(season.clone()),
    }
}

/// Resultado de una oferta de renovación.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResultadoRenovacion {
    pub ok: bool,
    pub aceptada: bool,
    pub mensaje: String,
    pub season: Option<Season>,
}

/// Salario anual (M€) que espera cobrar un jugador según valoración y edad.
pub fn salario_esperado(valoracion: u32, edad: u32) -> f64 {
    let exceso = valoracion.saturating_sub(50) as f64;
    let base = 0.3 + (exceso * exceso) * 0.011;
    let factor_edad = if edad <= 23 {
        0.9
    } else if edad >= 33 {
        0.85
    } else {
        1.0
    };
    redondear_1(base * factor_edad)
}

/// Años de contrato que prefiere el jugador según su edad.
fn anos_deseados(edad: u32) -> u32 {
    if edad <= 27 {
        4
    } else if edad <= 31 {
        3
    } else {
        2
    }
}

/// Probabilidad de que el jugador acepte la oferta (0-1).
pub fn probabilidad_aceptacion(
    valoracion: u32,
    edad: u32,
    salario_actual: f64,
    salario_ofrecido: f64,
    anos_ofrecidos: u32,
    moral: i32,
) -> f64 {
    let esperado = salario_esperado(valoracion, edad).max(salario_actual);
    let ratio = salario_ofrecido / esperado.max(0.1);
    // Una oferta muy por debajo de lo esperado se rechaza siempre.
    if ratio < 0.6 {
        return 0.0;
    }
    let mut prob = ((ratio - 0.85) / 0.45).clamp(0.05, 0.8);
    if ratio >= 1.6 {
        prob = 0.98;
    }
    let deseados = anos_deseados(edad);
    if anos_ofrecidos >= deseados {
        prob += 0.08;
    } else if anos_ofrecidos + 2 <= deseados {
        prob -= 0.12;
    }
    if moral >= 70 {
        prob += 0.06;
    } else if moral < 45 {
        prob -= 0.08;
    }
    prob.clamp(0.02, 0.98)
}

/// Oferta de renovación: salario anual (M€) y duración (1-5 años).
/// La probabilidad de aceptación depende del salario esperado, la duración,
/// la moral y una tirada determinista; el jugador puede negarse.
pub fn renew_contract(
    season: &mut Season,
    player_id: &str,
    salario_ofrecido: f64,
    anos: u32,
) -> ResultadoRenovacion {
    let rechazo = |mensaje: &str| ResultadoRenovacion {
        ok: false,
        aceptada: false,
        mensaje: mensaje.to_string(),
        season: None,
    };
    if !salario_ofrecido.is_finite() || salario_ofrecido <= 0.0 {
        return rechazo("El salario ofrecido no es válido.");
    }
    if !(1..=5).contains(&anos) {
        return rechazo("La duración debe estar entre 1 y 5 años.");
    }
    let Some(equipo_idx) = equipo_usuario_pos(season) else {
        return rechazo("No se encuentra el equipo del usuario.");
    };
    let Some(jugador_idx) = season.equipos[equipo_idx]
        .jugadores
        .iter()
        .position(|j| j.id == player_id)
    else {
        return rechazo("Ese jugador no está en tu plantilla.");
    };
    let jugador = season.equipos[equipo_idx].jugadores[jugador_idx].clone();
    let esperado = salario_esperado(jugador.valoracion_general, jugador.edad).max(jugador.salario_anual);
    let prob = probabilidad_aceptacion(
        jugador.valoracion_general,
        jugador.edad,
        jugador.salario_anual,
        salario_ofrecido,
        anos,
        season.moral,
    );
    let tirada = crate::game::fraccion(
        season.semilla_base
            ^ season.jornada_actual.wrapping_mul(7919)
            ^ ((salario_ofrecido * 100.0).round() as u32).wrapping_mul(31),
        &format!("renovacion:{}:{anos}", jugador.id),
    );
    let aceptada = tirada < prob;
    if !aceptada {
        let mensaje = format!(
            "{} ha rechazado la oferta (pedía cerca de {} M€/año y {} años). Puedes intentarlo de nuevo.",
            jugador.nombre,
            redondear_1(esperado),
            anos_deseados(jugador.edad)
        );
        season.noticias.insert(
            0,
            crate::game::Noticia {
                id: format!("renovacion-rechazada-{}-{}", jugador.id, season.jornada_actual),
                jornada: season.jornada_actual.saturating_sub(1),
                titulo: "Renovación rechazada".to_string(),
                texto: mensaje.clone(),
            },
        );
        return ResultadoRenovacion {
            ok: true,
            aceptada: false,
            mensaje,
            season: Some(season.clone()),
        };
    }
    let nuevo_salario = redondear_1(salario_ofrecido);
    season.equipos[equipo_idx].jugadores[jugador_idx].salario_anual = nuevo_salario;
    season.equipos[equipo_idx].jugadores[jugador_idx].anos_contrato_restantes = anos;
    season.descontentos.retain(|id| id != player_id);
    season.moral = (season.moral + 2).clamp(0, 100);
    let mensaje = format!(
        "Renovación cerrada: {} firma {} año(s) a {} M€/año.",
        jugador.nombre,
        anos,
        nuevo_salario
    );
    season.noticias.insert(
        0,
        crate::game::Noticia {
            id: format!("renovacion-{}-{}", jugador.id, season.jornada_actual),
            jornada: season.jornada_actual.saturating_sub(1),
            titulo: "Renovación cerrada".to_string(),
            texto: mensaje.clone(),
        },
    );
    ResultadoRenovacion {
        ok: true,
        aceptada: true,
        mensaje,
        season: Some(season.clone()),
    }
}

/// Resultado de una operación de cantera o cesión.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResultadoAcademia {
    pub ok: bool,
    pub error: Option<String>,
    pub season: Option<Season>,
}

fn error(mensaje: impl Into<String>) -> ResultadoAcademia {
    ResultadoAcademia {
        ok: false,
        error: Some(mensaje.into()),
        season: None,
    }
}

fn entero(seed: u32, clave: &str, rango: u64) -> u64 {
    if rango == 0 {
        return 0;
    }
    hash_u64(seed, clave) % rango
}

const NOMBRES_PILA: [&str; 16] = [
    "Álex", "Bruno", "Diego", "Enzo", "Hugo", "Iker", "Lucas", "Mateo", "Nico", "Pablo",
    "Raúl", "Sergio", "Teo", "Unai", "Víctor", "Yago",
];
const APELLIDOS: [&str; 16] = [
    "Bello", "Cano", "Duarte", "Ferrán", "Gómez", "Herrera", "Iglesias", "Lozano", "Mora",
    "Nieto", "Ortega", "Paz", "Quintero", "Rey", "Sanz", "Vega",
];
const POSICIONES_CANTERA: [Position; 4] = [
    Position::MED,
    Position::DEL,
    Position::DEF,
    Position::POR,
];
/// Número de jugadores que genera la cantera cada temporada.
pub const TAMANO_CANTERA: usize = 4;
/// La plantilla no puede bajar de este número al ceder.
const MINIMO_PLANTILLA_CESION: usize = 18;
/// Máximo de jugadores en la plantilla del usuario.
const MAXIMO_PLANTILLA: usize = 25;

fn atributos(posicion: Position, valoracion: u32, seed: u32, clave: &str) -> (u32, u32, u32, u32, u32, u32) {
    let jitter = |campo: &str| entero(seed, &format!("{clave}:{campo}"), 5) as i32 - 2;
    let ajuste = |valor: i32, campo: &str| (valor + jitter(campo)).clamp(1, 99) as u32;
    let v = valoracion as i32;
    match posicion {
        Position::POR => (ajuste(v - 45, "ritmo"), 15, ajuste(v - 5, "pase"), ajuste(v - 35, "regate"), ajuste(v + 2, "defensa"), ajuste(v + 1, "fisico")),
        Position::DEF => (ajuste(v - 4, "ritmo"), ajuste(v - 25, "tiro"), ajuste(v - 3, "pase"), ajuste(v - 12, "regate"), ajuste(v + 3, "defensa"), ajuste(v + 1, "fisico")),
        Position::MED => (ajuste(v - 3, "ritmo"), ajuste(v - 10, "tiro"), ajuste(v + 3, "pase"), ajuste(v, "regate"), ajuste(v - 6, "defensa"), ajuste(v - 4, "fisico")),
        Position::DEL => (ajuste(v + 3, "ritmo"), ajuste(v + 3, "tiro"), ajuste(v - 5, "pase"), ajuste(v + 2, "regate"), ajuste(v - 25, "defensa"), ajuste(v - 2, "fisico")),
    }
}

fn nombre_cantera(seed: u32, clave: &str, usados: &[String]) -> String {
    let mut intento = 0u32;
    loop {
        let h = hash_u64(seed, &format!("{clave}:nombre:{intento}"));
        let candidato = format!(
            "{} {}",
            NOMBRES_PILA[(h % NOMBRES_PILA.len() as u64) as usize],
            APELLIDOS[((h / NOMBRES_PILA.len() as u64) % APELLIDOS.len() as u64) as usize]
        );
        if !usados.contains(&candidato) {
            return candidato;
        }
        intento += 1;
    }
}

/// Genera una hornada de jóvenes promesas para un equipo.
pub fn generar_cantera(equipo_id: &str, nivel: u32, seed: u32, temporada: u32) -> Vec<CanteraJugador> {
    let mut cantera = Vec::with_capacity(TAMANO_CANTERA);
    let mut nombres: Vec<String> = Vec::new();
    for (i, posicion) in POSICIONES_CANTERA.iter().enumerate() {
        let clave = format!("cantera:{equipo_id}:{temporada}:{i}");
        let edad = 16 + entero(seed, &format!("{clave}:edad"), 4) as u32;
        // Los jóvenes salen algo por debajo del nivel del primer equipo.
        let base = (nivel as i32 - 14).clamp(46, 62);
        let valoracion = (base + entero(seed, &format!("{clave}:val"), 9) as i32 - 4).clamp(40, 70) as u32;
        let potencial = (valoracion + 8 + entero(seed, &format!("{clave}:pot"), 22) as u32).min(94);
        let nombre = nombre_cantera(seed, &clave, &nombres);
        nombres.push(nombre.clone());
        let (ritmo, tiro, pase, regate, defensa, fisico) = atributos(*posicion, valoracion, seed, &clave);
        let exceso = valoracion.saturating_sub(50) as f64;
        let jugador = Player {
            id: format!("{equipo_id}-youth-{temporada}-{i}"),
            nombre,
            posicion: *posicion,
            edad,
            valoracion_general: valoracion,
            ritmo,
            tiro,
            pase,
            regate,
            defensa,
            fisico,
            valor_mercado: redondear_1(((exceso * exceso) / 20.0).max(0.3)),
            salario_anual: redondear_1(0.3 + exceso * 0.04),
            anos_contrato_restantes: 3,
            forma: FORMA_INICIAL,
            cansancio: 0,
            lesion_jornadas_restantes: 0,
            nacionalidad: String::new(),
            dorsal: 0,
            ficticio: false,
            clausula_rescision: 0.0,
            sancion_jornadas: 0,
            amarillas_temporada: 0,
            valor_historial: Vec::new(),
        };
        cantera.push(CanteraJugador { jugador, potencial });
    }
    cantera
}

/// Si la cantera está vacía, genera una hornada nueva para el equipo del usuario.
pub fn asegurar_cantera(season: &mut Season) {
    if !season.cantera.is_empty() {
        return;
    }
    let Some(equipo) = season
        .equipos
        .iter()
        .find(|t| t.id == season.equipo_usuario_id)
    else {
        return;
    };
    season.cantera = generar_cantera(
        &equipo.id,
        equipo.nivel_general,
        season.semilla_base,
        season.temporada_numero,
    );
}

fn equipo_usuario_pos(season: &Season) -> Option<usize> {
    season
        .equipos
        .iter()
        .position(|t| t.id == season.equipo_usuario_id)
}

/// Sube a un canterano al primer equipo.
pub fn promote_youth(season: &mut Season, youth_id: &str) -> ResultadoAcademia {
    asegurar_cantera(season);
    let Some(indice) = season.cantera.iter().position(|c| c.jugador.id == youth_id) else {
        return error("Ese canterano ya no está en la cantera.");
    };
    let Some(equipo_idx) = equipo_usuario_pos(season) else {
        return error("No se encuentra el equipo del usuario.");
    };
    if season.equipos[equipo_idx].jugadores.len() >= MAXIMO_PLANTILLA {
        return error("La plantilla está llena (máximo 25 jugadores).");
    }
    let mut canterano = season.cantera.remove(indice);
    canterano.jugador.anos_contrato_restantes = 3;
    canterano.jugador.valor_mercado = precio_jugador(&canterano.jugador);
    let nombre = canterano.jugador.nombre.clone();
    season.equipos[equipo_idx].jugadores.push(canterano.jugador);
    crate::offseason::recalcular_nivel_publico(&mut season.equipos[equipo_idx]);
    season.noticias.insert(
        0,
        crate::game::Noticia {
            id: format!("cantera-{youth_id}"),
            jornada: season.jornada_actual.saturating_sub(1),
            titulo: "Un canterano sube al primer equipo".to_string(),
            texto: format!("{nombre} firma su primer contrato con el primer equipo."),
        },
    );
    ResultadoAcademia {
        ok: true,
        error: None,
        season: Some(season.clone()),
    }
}

/// Cede a un jugador a otro equipo hasta el final de la temporada.
/// Libera su salario y deja una tarifa en el presupuesto.
pub fn loan_player(season: &mut Season, player_id: &str) -> ResultadoAcademia {
    asegurar_cantera(season);
    let Some(equipo_idx) = equipo_usuario_pos(season) else {
        return error("No se encuentra el equipo del usuario.");
    };
    let Some(jugador_idx) = season.equipos[equipo_idx]
        .jugadores
        .iter()
        .position(|j| j.id == player_id)
    else {
        return error("Ese jugador no está en tu plantilla.");
    };
    if season.equipos[equipo_idx].jugadores.len() <= MINIMO_PLANTILLA_CESION {
        return error("No puedes ceder más jugadores: la plantilla quedaría muy corta.");
    }
    if season.cesiones.iter().any(|c| c.jugador.id == player_id) {
        return error("Ese jugador ya está cedido.");
    }
    let destinos: Vec<(String, String)> = season
        .equipos
        .iter()
        .filter(|t| t.id != season.equipo_usuario_id)
        .map(|t| (t.id.clone(), t.nombre.clone()))
        .collect();
    if destinos.is_empty() {
        return error("No hay equipos disponibles para la cesión.");
    }
    let indice = (hash_u64(
        season.semilla_base ^ season.jornada_actual.wrapping_mul(97),
        &format!("cesion:{player_id}"),
    ) as usize)
        % destinos.len();
    let (destino_id, destino_nombre) = destinos[indice].clone();
    let jugador = season.equipos[equipo_idx].jugadores.remove(jugador_idx);
    let tarifa = redondear_1((jugador.valor_mercado * 0.05).max(0.2));
    season.equipos[equipo_idx].presupuesto_fichajes =
        redondear_1(season.equipos[equipo_idx].presupuesto_fichajes + tarifa);
    if season.capitan == jugador.id {
        season.capitan.clear();
    }
    let nombre = jugador.nombre.clone();
    season.cesiones.push(Cesion {
        jugador,
        equipo_destino_id: destino_id,
        equipo_destino_nombre: destino_nombre.clone(),
        jornada_inicio: season.jornada_actual,
        tarifa,
    });
    crate::offseason::recalcular_nivel_publico(&mut season.equipos[equipo_idx]);
    season.noticias.insert(
        0,
        crate::game::Noticia {
            id: format!("cesion-{player_id}"),
            jornada: season.jornada_actual.saturating_sub(1),
            titulo: "Cesión acordada".to_string(),
            texto: format!(
                "{nombre} se marcha cedido a {destino_nombre} hasta final de temporada. Tarifa: {tarifa} M€."
            ),
        },
    );
    ResultadoAcademia {
        ok: true,
        error: None,
        season: Some(season.clone()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::Team;
    use crate::season::{create_season, play_to_end};

    fn equipos_reales() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada(seed: u32) -> Season {
        let mut season = create_season(equipos_reales(), seed);
        season.equipo_usuario_id = "bet".to_string();
        asegurar_cantera(&mut season);
        season
    }

    #[test]
    fn informe_ojeo_se_serializa_en_camel_case() {
        let informe = InformeOjeo {
            id: "o1".into(),
            posicion: Position::DEL,
            edad_maxima: 21,
            coste: 2.0,
            acierto_pct: 70,
            candidatos: Vec::new(),
        };
        let json = serde_json::to_string(&informe).unwrap();
        assert!(json.contains("\"aciertoPct\":70"));
        assert!(json.contains("\"edadMaxima\":21"));
    }

    #[test]
    fn renovacion_alta_se_acepta_y_actualiza_contrato() {
        let mut season = temporada(41);
        let eq = equipo_usuario_pos(&season).unwrap();
        let jugador = season.equipos[eq].jugadores[0].clone();
        let oferta = (jugador.salario_anual.max(5.0) * 3.0).max(salario_esperado(jugador.valoracion_general, jugador.edad) * 2.0);
        let r = renew_contract(&mut season, &jugador.id, oferta, 4);
        assert!(r.ok && r.aceptada, "{}", r.mensaje);
        let s = r.season.unwrap();
        let j = s.equipos.iter().find(|t| t.id == "bet").unwrap().jugadores.iter().find(|j| j.id == jugador.id).unwrap();
        assert_eq!(j.anos_contrato_restantes, 4);
        assert!((j.salario_anual - redondear_1(oferta)).abs() < 0.05);
    }

    #[test]
    fn renovacion_baja_se_rechaza() {
        let mut season = temporada(41);
        let eq = equipo_usuario_pos(&season).unwrap();
        let jugador = season.equipos[eq].jugadores[0].clone();
        let r = renew_contract(&mut season, &jugador.id, 0.1, 1);
        assert!(r.ok && !r.aceptada, "{}", r.mensaje);
        assert!(r.mensaje.contains("rechazado"));
        assert!(r.season.is_some());
    }

    #[test]
    fn renovacion_media_tiene_riesgo_real_de_negativa() {
        let (mut si, mut no) = (0, 0);
        for seed in 0..80u32 {
            let mut season = temporada(seed);
            let eq = equipo_usuario_pos(&season).unwrap();
            let jugador = season.equipos[eq].jugadores[0].clone();
            let esperado = salario_esperado(jugador.valoracion_general, jugador.edad).max(jugador.salario_anual);
            let r = renew_contract(&mut season, &jugador.id, esperado, 3);
            if r.aceptada { si += 1; } else { no += 1; }
        }
        assert!(si > 5 && no > 5, "aceptadas {si}, rechazadas {no}");
    }

    #[test]
    fn renovacion_valida_duracion_y_salario() {
        let mut season = temporada(41);
        let eq = equipo_usuario_pos(&season).unwrap();
        let id = season.equipos[eq].jugadores[0].id.clone();
        assert!(!renew_contract(&mut season, &id, 5.0, 0).ok);
        assert!(!renew_contract(&mut season, &id, 5.0, 6).ok);
        assert!(!renew_contract(&mut season, &id, -1.0, 2).ok);
        assert!(!renew_contract(&mut season, "no-existe", 5.0, 2).ok);
    }

    #[test]
    fn ojeador_filtra_por_posicion_edad_y_potencial_y_cobra() {
        let mut season = temporada(21);
        let eq = equipo_usuario_pos(&season).unwrap();
        let antes = season.equipos[eq].presupuesto_fichajes;
        let r = send_scout(&mut season, "DEL", 20, 80);
        assert!(r.ok, "{:?}", r.error);
        let s = r.season.unwrap();
        assert_eq!(s.equipos[eq].presupuesto_fichajes, redondear_1(antes - COSTE_OJEO));
        assert_eq!(s.ojeos.len(), 1);
        let informe = &s.ojeos[0];
        assert!((ACIERTO_MIN..=ACIERTO_MAX).contains(&informe.acierto_pct));
        assert!(informe.candidatos.len() >= 2);
        for c in &informe.candidatos {
            assert_eq!(c.jugador.posicion, Position::DEL);
            assert!(c.jugador.edad <= 20);
            assert!(c.potencial >= 80);
            assert!(c.coste >= 1.0);
        }
        // Determinista y sin repetir ids.
        let otro = temporada(21);
        let mut otro = otro;
        let r2 = send_scout(&mut otro, "DEL", 20, 80).season.unwrap();
        assert_eq!(r2.ojeos, s.ojeos);
        // Posición no válida.
        let mut malo = temporada(21);
        assert!(!send_scout(&mut malo, "XYZ", 20, 80).ok);
    }

    #[test]
    fn fichar_ojeado_cobra_y_puede_fallar() {
        let mut season = temporada(33);
        let s = send_scout(&mut season, "MED", 22, 70).season.unwrap();
        let informe = s.ojeos[0].clone();
        let candidato = informe.candidatos[0].clone();
        let eq = equipo_usuario_pos(&s).unwrap();
        let presupuesto = s.equipos[eq].presupuesto_fichajes;
        let plantilla = s.equipos[eq].jugadores.len();
        let r = sign_scout(&mut season.clone(), &informe.id, &candidato.jugador.id);
        assert!(r.ok, "{:?}", r.error);
        let s2 = r.season.unwrap();
        let eq2 = equipo_usuario_pos(&s2).unwrap();
        assert_eq!(s2.equipos[eq2].jugadores.len(), plantilla + 1);
        assert!(s2.ojeos.is_empty());
        assert_eq!(
            s2.equipos[eq2].presupuesto_fichajes,
            redondear_1(presupuesto - candidato.coste)
        );
        // Determinista: el mismo fichaje da el mismo jugador.
        let r_dos = sign_scout(&mut { season.clone() }, &informe.id, &candidato.jugador.id).season.unwrap();
        let j_dos = r_dos.equipos.iter().find(|t| t.id == "bet").unwrap().jugadores.last().unwrap().clone();
        let r_uno = sign_scout(&mut season, &informe.id, &candidato.jugador.id).season.unwrap();
        let eq_uno = equipo_usuario_pos(&r_uno).unwrap();
        let j_uno = r_uno.equipos[eq_uno].jugadores.last().unwrap().clone();
        assert_eq!(j_uno, j_dos);
        assert!(j_uno.valoracion_general <= candidato.jugador.valoracion_general);
    }

    #[test]
    fn ojeador_sin_presupuesto_falla() {
        let mut season = temporada(9);
        let eq = equipo_usuario_pos(&season).unwrap();
        season.equipos[eq].presupuesto_fichajes = 0.5;
        let r = send_scout(&mut season, "DEF", 21, 70);
        assert!(!r.ok);
    }

    #[test]
    fn cantera_genera_cuatro_jovenes_con_potencial() {
        let season = temporada(11);
        assert_eq!(season.cantera.len(), TAMANO_CANTERA);
        let mut ids = std::collections::BTreeSet::new();
        for c in &season.cantera {
            assert!(ids.insert(c.jugador.id.clone()));
            assert!((16..=19).contains(&c.jugador.edad));
            assert!(c.potencial >= c.jugador.valoracion_general);
            assert!(c.potencial <= 94);
            assert_eq!(c.jugador.anos_contrato_restantes, 3);
        }
        // Determinista.
        let otra = temporada(11);
        assert_eq!(otra.cantera, season.cantera);
        let otra_distinta = temporada(12);
        assert_ne!(otra_distinta.cantera, season.cantera);
    }

    #[test]
    fn promover_canterano_lo_pasa_al_primer_equipo() {
        let mut season = temporada(5);
        let equipo_id = season.equipo_usuario_id.clone();
        let antes = season
            .equipos
            .iter()
            .find(|t| t.id == equipo_id)
            .unwrap()
            .jugadores
            .len();
        let id = season.cantera[0].jugador.id.clone();
        let resultado = promote_youth(&mut season, &id);
        assert!(resultado.ok, "{:?}", resultado.error);
        let season = resultado.season.unwrap();
        assert_eq!(season.cantera.len(), TAMANO_CANTERA - 1);
        let equipo = season.equipos.iter().find(|t| t.id == equipo_id).unwrap();
        assert_eq!(equipo.jugadores.len(), antes + 1);
        assert!(equipo.jugadores.iter().any(|j| j.id == id));
        // No se puede subir dos veces.
        let repetido = promote_youth(&mut season.clone(), &id);
        assert!(!repetido.ok);
    }

    #[test]
    fn ceder_quita_de_la_plantilla_y_devuelve_al_final() {
        let mut season = temporada(7);
        crate::season::play_matchday(&mut season);
        let equipo_id = season.equipo_usuario_id.clone();
        let jugador = season
            .equipos
            .iter()
            .find(|t| t.id == equipo_id)
            .unwrap()
            .jugadores
            .last()
            .unwrap()
            .clone();
        let presupuesto_antes = season
            .equipos
            .iter()
            .find(|t| t.id == equipo_id)
            .unwrap()
            .presupuesto_fichajes;
        let resultado = loan_player(&mut season, &jugador.id);
        assert!(resultado.ok, "{:?}", resultado.error);
        let mut season = resultado.season.unwrap();
        assert_eq!(season.cesiones.len(), 1);
        assert_eq!(season.cesiones[0].jugador.id, jugador.id);
        let equipo = season.equipos.iter().find(|t| t.id == equipo_id).unwrap();
        assert!(!equipo.jugadores.iter().any(|j| j.id == jugador.id));
        assert!(equipo.presupuesto_fichajes > presupuesto_antes);

        // El cedido vuelve al empezar la temporada siguiente.
        play_to_end(&mut season);
        let siguiente = crate::offseason::start_next_season(&season);
        let equipo = siguiente.equipos.iter().find(|t| t.id == equipo_id).unwrap();
        assert!(equipo.jugadores.iter().any(|j| j.id == jugador.id));
        assert!(siguiente.cesiones.is_empty());
        assert_eq!(siguiente.cantera.len(), TAMANO_CANTERA);
    }

    #[test]
    fn no_ceder_si_la_plantilla_es_muy_corta() {
        let mut season = temporada(3);
        let equipo_id = season.equipo_usuario_id.clone();
        let idx = equipo_usuario_pos(&season).unwrap();
        while season.equipos[idx].jugadores.len() > MINIMO_PLANTILLA_CESION {
            let id = season.equipos[idx].jugadores.last().unwrap().id.clone();
            let r = loan_player(&mut season, &id);
            assert!(r.ok);
            season = r.season.unwrap();
        }
        let id = season.equipos[idx].jugadores.last().unwrap().id.clone();
        let r = loan_player(&mut season, &id);
        assert!(!r.ok);
    }
}
