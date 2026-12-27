// Bloque D: mercado con agentes (D1), inversiones (D2), selección (D3)
// y otras ligas (D4).
use crate::game::{redondear_1, Noticia};
use crate::market::{precio_jugador, ventana_abierta, TransferResult};
use crate::models::Position;
use crate::season::Season;
use serde::{Deserialize, Serialize};

// ===== D1 · Mercado con agentes, recompra, reventa y trueques =====

pub const COSTE_AGENTE: f64 = 2.0;
pub const DESCUENTO_AGENTE: f64 = 0.10;
pub const EDAD_MAX_RECOMPRA: u32 = 23;
pub const FACTOR_RECOMPRA: f64 = 1.5;
pub const TEMPORADAS_RECOMPRA: u32 = 2;
pub const EDAD_MAX_REVENTA: u32 = 25;
pub const PORCENTAJE_REVENTA: f64 = 10.0;
pub const FACTOR_ACEPTACION_TRUEQUE: f64 = 0.95;
const MIN_POR: usize = 2;
const MIN_DEF: usize = 6;
const MIN_MED: usize = 6;
const MIN_DEL: usize = 4;
const MAX_JUGADORES: usize = 25;

/// Agentes disponibles: uno por posición.
pub const AGENTES: [(&str, &str, Position); 4] = [
    ("agente_porteros", "Guantes Pro", Position::POR),
    ("agente_defensas", "Muro Sports", Position::DEF),
    ("agente_mediocampo", "Campo Global", Position::MED),
    ("agente_atacantes", "Élite Talents", Position::DEL),
];

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Agente {
    pub id: String,
    pub nombre: String,
    pub posicion: String,
    pub coste: f64,
    pub descuento_pct: f64,
    pub contratado: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClausulaRecompra {
    pub jugador_id: String,
    pub jugador_nombre: String,
    pub equipo_id: String,
    pub precio: f64,
    pub temporada_fin: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PorcentajeReventa {
    pub jugador_id: String,
    pub jugador_nombre: String,
    pub porcentaje: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MercadoExtraVista {
    pub agentes: Vec<Agente>,
    pub recompra: Vec<ClausulaRecompra>,
    pub reventas: Vec<PorcentajeReventa>,
    pub presupuesto: f64,
    pub ventana_abierta: bool,
}

fn indice_usuario(season: &Season) -> Option<usize> {
    season
        .equipos
        .iter()
        .position(|t| t.id == season.equipo_usuario_id)
}

fn agente_para_posicion(posicion: Position) -> &'static str {
    match posicion {
        Position::POR => "agente_porteros",
        Position::DEF => "agente_defensas",
        Position::MED => "agente_mediocampo",
        Position::DEL => "agente_atacantes",
    }
}

/// Descuento del agente contratado para esa posición (0 si no hay agente).
pub fn descuento_agente(season: &Season, posicion: Position) -> f64 {
    let id = agente_para_posicion(posicion);
    if season.agentes_contratados.iter().any(|a| a == id) {
        DESCUENTO_AGENTE
    } else {
        0.0
    }
}

/// Precio de compra de un jugador con el descuento del agente si aplica.
pub fn precio_efectivo(season: &Season, jugador: &crate::models::Player) -> f64 {
    let base = precio_jugador(jugador);
    let descuento = descuento_agente(season, jugador.posicion);
    if descuento > 0.0 {
        redondear_1(base * (1.0 - descuento))
    } else {
        base
    }
}

fn ok(season: &Season, precio: Option<f64>) -> TransferResult {
    TransferResult {
        ok: true,
        error: None,
        season: Some(season.clone()),
        precio,
    }
}

fn error(mensaje: String) -> TransferResult {
    TransferResult {
        ok: false,
        error: Some(mensaje),
        season: None,
        precio: None,
    }
}

/// Vista del mercado avanzado: agentes, cláusulas de recompra y reventas.
pub fn mercado_extra_vista(season: &Season) -> MercadoExtraVista {
    let contratados = &season.agentes_contratados;
    let agentes = AGENTES
        .iter()
        .map(|(id, nombre, pos)| Agente {
            id: id.to_string(),
            nombre: nombre.to_string(),
            posicion: format!("{pos:?}"),
            coste: COSTE_AGENTE,
            descuento_pct: DESCUENTO_AGENTE * 100.0,
            contratado: contratados.iter().any(|a| a == id),
        })
        .collect();
    let presupuesto = indice_usuario(season)
        .map(|i| season.equipos[i].presupuesto_fichajes)
        .unwrap_or(0.0);
    MercadoExtraVista {
        agentes,
        recompra: season.recompra.clone(),
        reventas: season.reventas.clone(),
        presupuesto,
        ventana_abierta: ventana_abierta(season),
    }
}

/// Contrata un agente para el resto de la temporada con el presupuesto de fichajes.
pub fn contratar_agente(season: &mut Season, agente_id: &str) -> TransferResult {
    let Some(idx) = indice_usuario(season) else {
        return error("No hay un equipo de usuario elegido en el estado.".to_string());
    };
    if !AGENTES.iter().any(|(id, _, _)| *id == agente_id) {
        return error("Ese agente no existe.".to_string());
    }
    if season.agentes_contratados.iter().any(|a| a == agente_id) {
        return error("Ya tienes contratado a ese agente esta temporada.".to_string());
    }
    if season.equipos[idx].presupuesto_fichajes + 1e-9 < COSTE_AGENTE {
        return error(format!(
            "Presupuesto insuficiente: el agente cuesta {} M€ y tienes {} M€.",
            COSTE_AGENTE, season.equipos[idx].presupuesto_fichajes
        ));
    }
    season.equipos[idx].presupuesto_fichajes =
        redondear_1(season.equipos[idx].presupuesto_fichajes - COSTE_AGENTE);
    season.agentes_contratados.push(agente_id.to_string());
    ok(season, Some(COSTE_AGENTE))
}

/// Registra recompra (sub-23) y porcentaje de reventa (sub-25) al vender un
/// jugador del usuario a otro club.
pub fn registrar_venta_jugador(
    season: &mut Season,
    jugador: &crate::models::Player,
    comprador_id: &str,
    precio: f64,
) {
    if jugador.edad <= EDAD_MAX_RECOMPRA
        && !season.recompra.iter().any(|r| r.jugador_id == jugador.id)
    {
        season.recompra.push(ClausulaRecompra {
            jugador_id: jugador.id.clone(),
            jugador_nombre: jugador.nombre.clone(),
            equipo_id: comprador_id.to_string(),
            precio: redondear_1(precio * FACTOR_RECOMPRA),
            temporada_fin: (season.temporada_numero + TEMPORADAS_RECOMPRA).max(1),
        });
    }
    if jugador.edad <= EDAD_MAX_REVENTA
        && !season.reventas.iter().any(|r| r.jugador_id == jugador.id)
    {
        season.reventas.push(PorcentajeReventa {
            jugador_id: jugador.id.clone(),
            jugador_nombre: jugador.nombre.clone(),
            porcentaje: PORCENTAJE_REVENTA,
        });
    }
}

fn contar_posicion(equipo: &crate::models::Team, posicion: Position) -> usize {
    equipo
        .jugadores
        .iter()
        .filter(|j| j.posicion == posicion)
        .count()
}

fn minimo_posicion(posicion: Position) -> usize {
    match posicion {
        Position::POR => MIN_POR,
        Position::DEF => MIN_DEF,
        Position::MED => MIN_MED,
        Position::DEL => MIN_DEL,
    }
}

fn masa_salarial(equipo: &crate::models::Team) -> f64 {
    equipo.jugadores.iter().map(|j| j.salario_anual).sum()
}

/// Ejecuta una cláusula de recompra: recupera a un jugador vendido antes
/// pagando el precio acordado mientras la cláusula siga vigente.
pub fn ejecutar_recompra(season: &mut Season, jugador_id: &str) -> TransferResult {
    if let Some(bloqueo) = crate::modos::fichaje_bloqueado(season) {
        return error(bloqueo);
    }
    if !ventana_abierta(season) {
        return error(
            "La ventana de fichajes está cerrada. Solo abre antes de la jornada 1 y entre las jornadas 18 y 20."
                .to_string(),
        );
    }
    let Some(idx) = indice_usuario(season) else {
        return error("No hay un equipo de usuario elegido en el estado.".to_string());
    };
    let Some(pos) = season
        .recompra
        .iter()
        .position(|r| r.jugador_id == jugador_id)
    else {
        return error("No hay ninguna cláusula de recompra activa por ese jugador.".to_string());
    };
    let clausula = season.recompra[pos].clone();
    if season.temporada_numero > clausula.temporada_fin {
        season.recompra.remove(pos);
        return error("La cláusula de recompra ha caducado.".to_string());
    }
    let Some((equipo_idx, jug_idx)) = season
        .equipos
        .iter()
        .enumerate()
        .find_map(|(ei, t)| {
            t.jugadores
                .iter()
                .position(|j| j.id == jugador_id)
                .map(|ji| (ei, ji))
        })
    else {
        season.recompra.remove(pos);
        return error("Ese jugador ya no está en ningún club.".to_string());
    };
    if equipo_idx == idx {
        season.recompra.remove(pos);
        return error("Ese jugador ya está en tu equipo.".to_string());
    }
    let jugador = season.equipos[equipo_idx].jugadores[jug_idx].clone();
    if season.equipos[idx].jugadores.len() >= MAX_JUGADORES {
        return error(format!(
            "Tu plantilla ya tiene {} jugadores (máximo {}).",
            season.equipos[idx].jugadores.len(),
            MAX_JUGADORES
        ));
    }
    if clausula.precio > season.equipos[idx].presupuesto_fichajes + 1e-9 {
        return error(format!(
            "Presupuesto insuficiente: la recompra cuesta {} M€ y tienes {} M€.",
            clausula.precio, season.equipos[idx].presupuesto_fichajes
        ));
    }
    if masa_salarial(&season.equipos[idx]) + jugador.salario_anual
        > season.equipos[idx].tope_salarial + 1e-9
    {
        return error("Superaría tu tope salarial: la masa salarial pasaría del límite.".to_string());
    }
    season.equipos[idx].presupuesto_fichajes =
        redondear_1(season.equipos[idx].presupuesto_fichajes - clausula.precio);
    season.equipos[equipo_idx].presupuesto_fichajes =
        redondear_1(season.equipos[equipo_idx].presupuesto_fichajes + clausula.precio);
    let jugador = season.equipos[equipo_idx].jugadores.remove(jug_idx);
    season.equipos[idx].jugadores.push(jugador);
    season.recompra.remove(pos);
    ok(season, Some(clausula.precio))
}

/// Si el jugador vendido por el usuario se traspasa después entre clubes de
/// la IA, abona al usuario su porcentaje de reventa. Devuelve lo ingresado.
pub fn reclamar_reventa(season: &mut Season, jugador_id: &str, precio_venta: f64) -> Option<f64> {
    let pos = season
        .reventas
        .iter()
        .position(|r| r.jugador_id == jugador_id)?;
    let reventa = season.reventas.remove(pos);
    let Some(idx) = indice_usuario(season) else {
        return None;
    };
    let importe = redondear_1(precio_venta * reventa.porcentaje / 100.0);
    if importe <= 0.0 {
        return None;
    }
    season.equipos[idx].presupuesto_fichajes =
        redondear_1(season.equipos[idx].presupuesto_fichajes + importe);
    let (titulo, texto) = if season.idioma == "en" {
        (
            "Resale percentage received".to_string(),
            format!(
                "You receive {} M€ from the resale of {}.",
                importe, reventa.jugador_nombre
            ),
        )
    } else {
        (
            "Porcentaje de reventa cobrado".to_string(),
            format!(
                "Recibes {} M€ por el porcentaje de reventa de {}.",
                importe, reventa.jugador_nombre
            ),
        )
    };
    season.noticias.insert(
        0,
        Noticia {
            id: format!("reventa-{}-{}", season.jornada_actual, reventa.jugador_id),
            jornada: season.jornada_actual,
            titulo,
            texto,
        },
    );
    Some(importe)
}

/// Trueque: el usuario ofrece un jugador propio más dinero (M€) a cambio de
/// un jugador rival. El rival acepta si el valor recibido llega al 95 %.
pub fn ejecutar_trueque(
    season: &mut Season,
    sale_id: &str,
    entra_id: &str,
    dinero: f64,
) -> TransferResult {
    if let Some(bloqueo) = crate::modos::fichaje_bloqueado(season) {
        return error(bloqueo);
    }
    if !ventana_abierta(season) {
        return error(
            "La ventana de fichajes está cerrada. Solo abre antes de la jornada 1 y entre las jornadas 18 y 20."
                .to_string(),
        );
    }
    if !dinero.is_finite() || dinero < 0.0 {
        return error("La cantidad de dinero del trueque no es válida.".to_string());
    }
    let Some(idx) = indice_usuario(season) else {
        return error("No hay un equipo de usuario elegido en el estado.".to_string());
    };
    if sale_id == entra_id {
        return error("No puedes hacer un trueque con el mismo jugador.".to_string());
    }
    let Some(sale_idx) = season.equipos[idx]
        .jugadores
        .iter()
        .position(|j| j.id == sale_id)
    else {
        return error("Ese jugador no está en tu equipo.".to_string());
    };
    let Some((rival_idx, entra_idx)) = season.equipos.iter().enumerate().find_map(|(ei, t)| {
        if ei == idx {
            return None;
        }
        t.jugadores
            .iter()
            .position(|j| j.id == entra_id)
            .map(|ji| (ei, ji))
    }) else {
        return error(format!("No se encuentra al jugador {entra_id} en otro club."));
    };

    let sale = season.equipos[idx].jugadores[sale_idx].clone();
    let entra = season.equipos[rival_idx].jugadores[entra_idx].clone();
    let valor_sale = precio_jugador(&sale);
    let valor_entra = precio_jugador(&entra);
    if valor_sale + dinero + 1e-9 < valor_entra * FACTOR_ACEPTACION_TRUEQUE {
        return error(format!(
            "El club rival rechaza el trueque: pide al menos {} M€ de valor entre jugador y dinero.",
            redondear_1(valor_entra * FACTOR_ACEPTACION_TRUEQUE)
        ));
    }
    if dinero > season.equipos[idx].presupuesto_fichajes + 1e-9 {
        return error(format!(
            "Presupuesto insuficiente: el trueque necesita {} M€ y tienes {} M€.",
            dinero, season.equipos[idx].presupuesto_fichajes
        ));
    }
    // Mínimos por posición del usuario tras perder a sale y ganar a entra.
    if sale.posicion != entra.posicion
        && contar_posicion(&season.equipos[idx], sale.posicion) - 1
            < minimo_posicion(sale.posicion)
    {
        return error(
            "No puedes hacer el trueque: te quedarías por debajo del mínimo en esa posición."
                .to_string(),
        );
    }
    // Mínimos por posición del rival tras perder a entra y ganar a sale.
    if entra.posicion != sale.posicion
        && contar_posicion(&season.equipos[rival_idx], entra.posicion) - 1
            < minimo_posicion(entra.posicion)
    {
        return error("El club rival no puede desprenderse de ese jugador sin bajar de los mínimos.".to_string());
    }
    // Tope salarial de ambos equipos.
    let masa_usuario = masa_salarial(&season.equipos[idx]) - sale.salario_anual + entra.salario_anual;
    if masa_usuario > season.equipos[idx].tope_salarial + 1e-9 {
        return error("Superaría tu tope salarial: la masa salarial pasaría del límite.".to_string());
    }
    let masa_rival = masa_salarial(&season.equipos[rival_idx]) - entra.salario_anual + sale.salario_anual;
    if masa_rival > season.equipos[rival_idx].tope_salarial + 1e-9 {
        return error("El club rival no puede asumir el salario de tu jugador.".to_string());
    }

    season.equipos[idx].presupuesto_fichajes =
        redondear_1(season.equipos[idx].presupuesto_fichajes - dinero);
    season.equipos[rival_idx].presupuesto_fichajes =
        redondear_1(season.equipos[rival_idx].presupuesto_fichajes + dinero);
    // Intercambio.
    let sale = season.equipos[idx].jugadores.remove(sale_idx);
    season.equipos[rival_idx].jugadores.remove(entra_idx);
    season.equipos[idx].jugadores.push(entra);
    season.equipos[rival_idx].jugadores.push(sale);
    ok(season, Some(dinero))
}

// ===== D4 · Otras ligas europeas para competiciones europeas =====
// Todos los clubes y niveles son estimados: no hay fuente verificada.

pub const ESTIMADO: bool = true;

/// (liga_id, liga_nombre, pais, club, nivel_estimado)
pub const EQUIPOS_LIGAS: [(&str, &str, &str, &str, u32); 32] = [
    ("premier", "Premier League", "ENG", "Arsenal", 87),
    ("premier", "Premier League", "ENG", "Liverpool", 88),
    ("premier", "Premier League", "ENG", "Manchester City", 89),
    ("premier", "Premier League", "ENG", "Chelsea", 84),
    ("premier", "Premier League", "ENG", "Manchester United", 83),
    ("premier", "Premier League", "ENG", "Tottenham", 82),
    ("premier", "Premier League", "ENG", "Newcastle", 81),
    ("premier", "Premier League", "ENG", "Aston Villa", 80),
    ("seriea", "Serie A", "ITA", "Inter de Milán", 86),
    ("seriea", "Serie A", "ITA", "AC Milan", 84),
    ("seriea", "Serie A", "ITA", "Juventus", 85),
    ("seriea", "Serie A", "ITA", "Napoli", 84),
    ("seriea", "Serie A", "ITA", "Roma", 81),
    ("seriea", "Serie A", "ITA", "Lazio", 80),
    ("seriea", "Serie A", "ITA", "Atalanta", 82),
    ("seriea", "Serie A", "ITA", "Fiorentina", 78),
    ("bundesliga", "Bundesliga", "GER", "Bayern de Múnich", 89),
    ("bundesliga", "Bundesliga", "GER", "Borussia Dortmund", 84),
    ("bundesliga", "Bundesliga", "GER", "Bayer Leverkusen", 86),
    ("bundesliga", "Bundesliga", "GER", "RB Leipzig", 83),
    ("bundesliga", "Bundesliga", "GER", "Eintracht Fráncfort", 79),
    ("bundesliga", "Bundesliga", "GER", "Stuttgart", 78),
    ("bundesliga", "Bundesliga", "GER", "Wolfsburgo", 76),
    ("bundesliga", "Bundesliga", "GER", "Friburgo", 77),
    ("ligue1", "Ligue 1", "FRA", "Paris Saint-Germain", 88),
    ("ligue1", "Ligue 1", "FRA", "Mónaco", 82),
    ("ligue1", "Ligue 1", "FRA", "Marsella", 81),
    ("ligue1", "Ligue 1", "FRA", "Lyon", 79),
    ("ligue1", "Ligue 1", "FRA", "Lille", 80),
    ("ligue1", "Ligue 1", "FRA", "Niza", 77),
    ("ligue1", "Ligue 1", "FRA", "Lens", 76),
    ("ligue1", "Ligue 1", "FRA", "Rennes", 75),
];

pub const LIGAS_EXTRANJERAS: [(&str, &str, &str); 4] = [
    ("premier", "Premier League", "ENG"),
    ("seriea", "Serie A", "ITA"),
    ("bundesliga", "Bundesliga", "GER"),
    ("ligue1", "Ligue 1", "FRA"),
];

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EquipoLigaVista {
    pub nombre: String,
    pub nivel: u32,
    pub estimado: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LigaVista {
    pub id: String,
    pub nombre: String,
    pub pais: String,
    pub estimado: bool,
    pub equipos: Vec<EquipoLigaVista>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LigasVista {
    pub ligas: Vec<LigaVista>,
    pub nota: String,
    pub estimado: bool,
}

/// Lista las cuatro ligas con sus clubes y niveles estimados.
pub fn ligas_vista(idioma: &str) -> LigasVista {
    let en = idioma == "en";
    let ligas = LIGAS_EXTRANJERAS
        .iter()
        .map(|(id, nombre, pais)| LigaVista {
            id: id.to_string(),
            nombre: nombre.to_string(),
            pais: pais.to_string(),
            estimado: ESTIMADO,
            equipos: EQUIPOS_LIGAS
                .iter()
                .filter(|(lid, _, _, _, _)| lid == id)
                .map(|(_, _, _, club, nivel)| EquipoLigaVista {
                    nombre: club.to_string(),
                    nivel: *nivel,
                    estimado: ESTIMADO,
                })
                .collect(),
        })
        .collect();
    LigasVista {
        ligas,
        nota: if en {
            "Estimated data: club lists and levels have no verified source.".to_string()
        } else {
            "Datos estimados: las listas de clubes y sus niveles no tienen una fuente verificada."
                .to_string()
        },
        estimado: ESTIMADO,
    }
}

/// Elige un rival europeo de otra liga (Premier, Serie A, Bundesliga o
/// Ligue 1) de forma determinista. El nivel se ajusta al objetivo de la
/// ronda alrededor del nivel estimado del club.
pub fn elegir_rival_europeo(
    semilla: u32,
    clave: &str,
    nivel_objetivo: i32,
) -> (String, u32, String, String, bool) {
    let indice = (crate::game::hash_u64(semilla, clave) as usize) % EQUIPOS_LIGAS.len();
    let (_, liga, pais, club, nivel_base) = EQUIPOS_LIGAS[indice];
    let ajuste = (crate::game::hash_u64(semilla, &format!("nivel:{clave}")) % 5) as i32 - 2;
    let nivel = (nivel_objetivo + ajuste)
        .clamp((nivel_base as i32 - 4).max(62), 95) as u32;
    (
        club.to_string(),
        nivel,
        liga.to_string(),
        pais.to_string(),
        ESTIMADO,
    )
}

// ===== D3 · Selección nacional: convocatorias y riesgo de lesión =====

/// Jornadas de la temporada con ventana de selección.
pub const VENTANAS_SELECCION: [u32; 4] = [8, 16, 26, 34];
/// Valoración mínima para entrar en la convocatoria.
pub const VALORACION_MIN_SELECCION: u32 = 78;
/// Máximo de convocados del equipo del usuario por ventana.
pub const MAX_CONVOCADOS: usize = 3;
/// Riesgo base de lesión en la selección y extra por cansancio.
pub const RIESGO_BASE_SELECCION: f64 = 0.06;
pub const RIESGO_POR_CANSANCIO: f64 = 0.001;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Convocado {
    pub jugador_id: String,
    pub nombre: String,
    /// Código del país (nacionalidad del jugador).
    pub pais: String,
    /// Riesgo estimado de lesión durante la ventana (0-100).
    pub riesgo_pct: u32,
    pub lesionado: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Convocatoria {
    pub jornada: u32,
    pub jugadores: Vec<Convocado>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Seleccion {
    #[serde(default)]
    pub convocados: Vec<Convocado>,
    #[serde(default)]
    pub historial: Vec<Convocatoria>,
    #[serde(default)]
    pub ventanas_procesadas: Vec<u32>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SeleccionVista {
    pub ventanas: Vec<u32>,
    pub proxima: Option<u32>,
    pub convocados: Vec<Convocado>,
    pub historial: Vec<Convocatoria>,
}

/// Nombre de la selección a partir del código de nacionalidad.
pub fn nombre_seleccion(pais: &str, idioma: &str) -> String {
    let en = idioma == "en";
    match pais.to_uppercase().as_str() {
        "ESP" => if en { "Spain" } else { "España" }.to_string(),
        "FRA" => if en { "France" } else { "Francia" }.to_string(),
        "BRA" => if en { "Brazil" } else { "Brasil" }.to_string(),
        "ENG" => if en { "England" } else { "Inglaterra" }.to_string(),
        "GER" | "ALE" => if en { "Germany" } else { "Alemania" }.to_string(),
        "ARG" => if en { "Argentina" } else { "Argentina" }.to_string(),
        "POR" => if en { "Portugal" } else { "Portugal" }.to_string(),
        "URU" => if en { "Uruguay" } else { "Uruguay" }.to_string(),
        "BEL" => if en { "Belgium" } else { "Bélgica" }.to_string(),
        "NED" | "NLD" => if en { "Netherlands" } else { "Países Bajos" }.to_string(),
        "CRO" => if en { "Croatia" } else { "Croacia" }.to_string(),
        "MAR" => if en { "Morocco" } else { "Marruecos" }.to_string(),
        "SEN" => if en { "Senegal" } else { "Senegal" }.to_string(),
        "ITA" => if en { "Italy" } else { "Italia" }.to_string(),
        "COL" => if en { "Colombia" } else { "Colombia" }.to_string(),
        otro => otro.to_string(),
    }
}

fn siguiente_ventana(jornada: u32) -> Option<u32> {
    VENTANAS_SELECCION
        .iter()
        .copied()
        .find(|v| *v > jornada)
}

/// Riesgo de lesión en la selección según el cansancio del jugador.
pub fn riesgo_lesion_seleccion(cansancio: u32) -> f64 {
    (RIESGO_BASE_SELECCION + RIESGO_POR_CANSANCIO * cansancio as f64).clamp(0.01, 0.35)
}

/// Convocatoria y riesgo de lesión en una ventana de selección. Solo se
/// procesa una vez por ventana y afecta a los mejores jugadores sanos del
/// equipo del usuario (3 como máximo).
pub fn procesar_seleccion(season: &mut Season, jornada: u32) {
    if !VENTANAS_SELECCION.contains(&jornada) {
        return;
    }
    if season.seleccion.ventanas_procesadas.contains(&jornada) {
        return;
    }
    let Some(idx) = indice_usuario(season) else {
        return;
    };
    season.seleccion.ventanas_procesadas.push(jornada);

    let mut candidatos: Vec<(String, String, String, u32)> = season.equipos[idx]
        .jugadores
        .iter()
        .filter(|j| {
            j.valoracion_general >= VALORACION_MIN_SELECCION
                && j.lesion_jornadas_restantes == 0
                && !j.nacionalidad.is_empty()
                && j.nacionalidad != "N/D"
        })
        .map(|j| {
            (
                j.id.clone(),
                j.nombre.clone(),
                j.nacionalidad.clone(),
                j.cansancio,
            )
        })
        .collect();
    candidatos.sort_by(|a, b| {
        let va = season.equipos[idx]
            .jugadores
            .iter()
            .find(|j| j.id == a.0)
            .map(|j| j.valoracion_general)
            .unwrap_or(0);
        let vb = season.equipos[idx]
            .jugadores
            .iter()
            .find(|j| j.id == b.0)
            .map(|j| j.valoracion_general)
            .unwrap_or(0);
        vb.cmp(&va).then_with(|| a.1.cmp(&b.1))
    });
    candidatos.truncate(MAX_CONVOCADOS);

    let semilla = season.semilla_base ^ jornada.wrapping_mul(104_729);
    let mut convocados: Vec<Convocado> = Vec::new();
    let mut lesionados_nombres: Vec<String> = Vec::new();
    let mut nuevos_detalles: Vec<crate::club::LesionDetalle> = Vec::new();
    for (id, nombre, pais, cansancio) in candidatos {
        let riesgo = riesgo_lesion_seleccion(cansancio);
        let tira = crate::game::fraccion(semilla, &format!("seleccion:{id}:{jornada}"));
        let lesionado = tira < riesgo;
        if lesionado {
            let duracion = 1 + (crate::game::hash_u64(
                semilla,
                &format!("seleccion-duracion:{id}:{jornada}"),
            ) % 3) as u32;
            if let Some(j) = season.equipos[idx]
                .jugadores
                .iter_mut()
                .find(|j| j.id == id)
            {
                j.lesion_jornadas_restantes = j.lesion_jornadas_restantes.max(duracion);
            }
            let tipo = crate::club::tipo_lesion(season.semilla_base, &id, duracion).to_string();
            nuevos_detalles.push(crate::club::LesionDetalle {
                jugador_id: id.clone(),
                jugador_nombre: nombre.clone(),
                tipo,
                jornadas_totales: duracion,
                jornada_lesion: jornada,
                recaida: false,
            });
            lesionados_nombres.push(nombre.clone());
        } else {
            // Un partido internacional deja algo de forma si no hay lesión.
            if let Some(j) = season.equipos[idx]
                .jugadores
                .iter_mut()
                .find(|j| j.id == id)
            {
                j.forma = (j.forma + 2).min(100);
            }
        }
        convocados.push(Convocado {
            jugador_id: id,
            nombre,
            pais,
            riesgo_pct: (riesgo * 100.0).round() as u32,
            lesionado,
        });
    }
    for detalle in nuevos_detalles {
        season.lesiones.retain(|l| l.jugador_id != detalle.jugador_id);
        season.lesiones.push(detalle);
    }
    if !convocados.is_empty() {
        season.seleccion.historial.push(Convocatoria {
            jornada,
            jugadores: convocados.clone(),
        });
        let ingles = season.idioma == "en";
        let texto = if ingles {
            format!(
                "International window (matchday {}): {} player(s) called up.{}",
                jornada,
                convocados.len(),
                if lesionados_nombres.is_empty() {
                    String::new()
                } else {
                    format!(" Injured: {}.", lesionados_nombres.join(", "))
                }
            )
        } else {
            format!(
                "Ventana de selección (jornada {}): {} convocado(s).{}",
                jornada,
                convocados.len(),
                if lesionados_nombres.is_empty() {
                    String::new()
                } else {
                    format!(" Lesionados: {}.", lesionados_nombres.join(", "))
                }
            )
        };
        season.noticias.insert(
            0,
            Noticia {
                id: format!("seleccion-{jornada}"),
                jornada,
                titulo: if ingles {
                    "International call-ups".to_string()
                } else {
                    "Convocatoria de la selección".to_string()
                },
                texto,
            },
        );
    }
    season.seleccion.convocados = convocados;
}

/// Vista de la selección para la interfaz.
pub fn seleccion_vista(season: &Season) -> SeleccionVista {
    SeleccionVista {
        ventanas: VENTANAS_SELECCION.to_vec(),
        proxima: siguiente_ventana(season.jornada_actual)
            .filter(|v| !season.seleccion.ventanas_procesadas.contains(v)),
        convocados: season.seleccion.convocados.clone(),
        historial: season.seleccion.historial.clone(),
    }
}

// ===== D2 · Inversión en estadio y ciudad deportiva a varias temporadas =====

pub const NIVEL_MAX_INVERSION: u8 = 3;
pub const COSTES_ESTADIO: [f64; 3] = [15.0, 25.0, 40.0];
pub const COSTES_CIUDAD: [f64; 3] = [10.0, 18.0, 28.0];
/// Temporadas que tarda cada nivel de obra.
pub const OBRAS_ESTADIO: [u32; 3] = [1, 2, 2];
pub const OBRAS_CIUDAD: [u32; 3] = [1, 2, 2];
/// Aforo extra que aporta cada nivel terminado de estadio.
pub const AFORO_POR_NIVEL: [u32; 3] = [4000, 9000, 16000];
/// Probabilidad extra de sesión de entrenamiento por nivel de ciudad.
pub const CIUDAD_MEJORA_ENTRENO: f64 = 0.02;
/// Potencial extra de los canteranos por nivel de ciudad.
pub const CIUDAD_MEJORA_POTENCIAL: u32 = 2;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Obra {
    pub nivel_objetivo: u8,
    pub temporadas_restantes: u32,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Inversiones {
    #[serde(default)]
    pub estadio_nivel: u8,
    #[serde(default)]
    pub ciudad_nivel: u8,
    #[serde(default)]
    pub estadio_obra: Option<Obra>,
    #[serde(default)]
    pub ciudad_obra: Option<Obra>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ObraVista {
    pub tipo: String,
    pub nivel: u8,
    pub max_nivel: u8,
    pub nivel_objetivo: u8,
    pub temporadas_restantes: u32,
    pub coste_siguiente: f64,
    pub aforo_actual: u32,
    pub aforo_siguiente: u32,
    pub efecto: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InversionesVista {
    pub estadio: ObraVista,
    pub ciudad: ObraVista,
    pub presupuesto: f64,
}

fn coste_inversion(tipo: &str, nivel: u8) -> Option<f64> {
    let tabla = match tipo {
        "estadio" => COSTES_ESTADIO,
        "ciudad" => COSTES_CIUDAD,
        _ => return None,
    };
    tabla.get(nivel as usize).copied()
}

fn temporadas_obra(tipo: &str, nivel: u8) -> u32 {
    let tabla = match tipo {
        "estadio" => OBRAS_ESTADIO,
        _ => OBRAS_CIUDAD,
    };
    tabla.get(nivel as usize).copied().unwrap_or(1)
}

/// Inicia una obra de estadio o ciudad deportiva. Se paga al empezar y
/// termina tras varias temporadas (`avanzar_inversiones`).
pub fn invertir_obra(season: &mut Season, tipo: &str) -> TransferResult {
    if tipo != "estadio" && tipo != "ciudad" {
        return error("Tipo de inversión no válido.".to_string());
    }
    let Some(idx) = indice_usuario(season) else {
        return error("No hay un equipo de usuario elegido en el estado.".to_string());
    };
    let (nivel, obra_en_curso) = if tipo == "estadio" {
        (
            season.inversiones.estadio_nivel,
            season.inversiones.estadio_obra.is_some(),
        )
    } else {
        (
            season.inversiones.ciudad_nivel,
            season.inversiones.ciudad_obra.is_some(),
        )
    };
    if nivel >= NIVEL_MAX_INVERSION {
        return error("Ya está en el nivel máximo.".to_string());
    }
    if obra_en_curso {
        return error("Ya hay una obra en marcha en esa instalación.".to_string());
    }
    let Some(coste) = coste_inversion(tipo, nivel) else {
        return error("No hay más niveles disponibles.".to_string());
    };
    if season.equipos[idx].presupuesto_fichajes + 1e-9 < coste {
        return error(format!(
            "Presupuesto insuficiente: la obra cuesta {} M€ y tienes {} M€.",
            coste, season.equipos[idx].presupuesto_fichajes
        ));
    }
    season.equipos[idx].presupuesto_fichajes =
        redondear_1(season.equipos[idx].presupuesto_fichajes - coste);
    let obra = Obra {
        nivel_objetivo: nivel + 1,
        temporadas_restantes: temporadas_obra(tipo, nivel),
    };
    if tipo == "estadio" {
        season.inversiones.estadio_obra = Some(obra);
    } else {
        season.inversiones.ciudad_obra = Some(obra);
    }
    ok(season, Some(coste))
}

/// Avanza las obras al cambiar de temporada: descuenta una temporada y,
/// al terminar, suma el nivel y aplica su efecto (aforo o ciudad).
pub fn avanzar_inversiones(season: &mut Season) {
    let mut estreno_estadio: Option<u8> = None;
    let mut estreno_ciudad: Option<u8> = None;
    if let Some(obra) = season.inversiones.estadio_obra.clone() {
        if obra.temporadas_restantes <= 1 {
            season.inversiones.estadio_nivel = obra.nivel_objetivo.min(NIVEL_MAX_INVERSION);
            season.inversiones.estadio_obra = None;
            estreno_estadio = Some(season.inversiones.estadio_nivel);
        } else {
            season.inversiones.estadio_obra = Some(Obra {
                nivel_objetivo: obra.nivel_objetivo,
                temporadas_restantes: obra.temporadas_restantes - 1,
            });
        }
    }
    if let Some(obra) = season.inversiones.ciudad_obra.clone() {
        if obra.temporadas_restantes <= 1 {
            season.inversiones.ciudad_nivel = obra.nivel_objetivo.min(NIVEL_MAX_INVERSION);
            season.inversiones.ciudad_obra = None;
            estreno_ciudad = Some(season.inversiones.ciudad_nivel);
        } else {
            season.inversiones.ciudad_obra = Some(Obra {
                nivel_objetivo: obra.nivel_objetivo,
                temporadas_restantes: obra.temporadas_restantes - 1,
            });
        }
    }
    if estreno_estadio.is_some() || estreno_ciudad.is_some() {
        if let Some(idx) = indice_usuario(season) {
            if let Some(nivel) = estreno_estadio {
                let extra = AFORO_POR_NIVEL
                    .get((nivel - 1) as usize)
                    .copied()
                    .unwrap_or(0);
                season.equipos[idx].aforo = season.equipos[idx].aforo.saturating_add(extra);
            }
        }
    }
}

/// Suma el potencial extra de la ciudad deportiva a los canteranos nuevos.
pub fn aplicar_mejoras_ciudad_cantera(season: &mut Season) {
    let nivel = season.inversiones.ciudad_nivel.min(NIVEL_MAX_INVERSION) as u32;
    if nivel == 0 {
        return;
    }
    let extra = nivel * CIUDAD_MEJORA_POTENCIAL;
    for c in season.cantera.iter_mut() {
        c.potencial = (c.potencial + extra).min(99);
    }
}

/// Vista de las inversiones para la interfaz.
pub fn inversiones_vista(season: &Season) -> InversionesVista {
    let en = season.idioma == "en";
    let idx = indice_usuario(season);
    let presupuesto = idx
        .map(|i| season.equipos[i].presupuesto_fichajes)
        .unwrap_or(0.0);
    let aforo_actual = idx.map(|i| season.equipos[i].aforo).unwrap_or(0);
    let nivel_estadio = season.inversiones.estadio_nivel.min(NIVEL_MAX_INVERSION);
    let nivel_ciudad = season.inversiones.ciudad_nivel.min(NIVEL_MAX_INVERSION);
    let extra_siguiente = AFORO_POR_NIVEL
        .get(nivel_estadio as usize)
        .copied()
        .unwrap_or(0);
    let obra_estadio = season.inversiones.estadio_obra.clone();
    let obra_ciudad = season.inversiones.ciudad_obra.clone();
    let estadio = ObraVista {
        tipo: "estadio".to_string(),
        nivel: nivel_estadio,
        max_nivel: NIVEL_MAX_INVERSION,
        nivel_objetivo: obra_estadio.as_ref().map(|o| o.nivel_objetivo).unwrap_or(nivel_estadio),
        temporadas_restantes: obra_estadio.as_ref().map(|o| o.temporadas_restantes).unwrap_or(0),
        coste_siguiente: coste_inversion("estadio", nivel_estadio).unwrap_or(0.0),
        aforo_actual,
        aforo_siguiente: if nivel_estadio < NIVEL_MAX_INVERSION {
            aforo_actual + extra_siguiente
        } else {
            aforo_actual
        },
        efecto: if en {
            format!(
                "Level {} of {}: +{} seats per level (next level adds {}).",
                nivel_estadio,
                NIVEL_MAX_INVERSION,
                AFORO_POR_NIVEL[0],
                extra_siguiente
            )
        } else {
            format!(
                "Nivel {} de {}: +{} asientos por nivel (el siguiente añade {}).",
                nivel_estadio,
                NIVEL_MAX_INVERSION,
                AFORO_POR_NIVEL[0],
                extra_siguiente
            )
        },
    };
    let ciudad = ObraVista {
        tipo: "ciudad".to_string(),
        nivel: nivel_ciudad,
        max_nivel: NIVEL_MAX_INVERSION,
        nivel_objetivo: obra_ciudad.as_ref().map(|o| o.nivel_objetivo).unwrap_or(nivel_ciudad),
        temporadas_restantes: obra_ciudad.as_ref().map(|o| o.temporadas_restantes).unwrap_or(0),
        coste_siguiente: coste_inversion("ciudad", nivel_ciudad).unwrap_or(0.0),
        aforo_actual: 0,
        aforo_siguiente: 0,
        efecto: if en {
            format!(
                "Level {} of {}: +{:.0} % training sessions and +{} potential for academy players.",
                nivel_ciudad,
                NIVEL_MAX_INVERSION,
                nivel_ciudad as f64 * CIUDAD_MEJORA_ENTRENO * 100.0,
                nivel_ciudad as u32 * CIUDAD_MEJORA_POTENCIAL
            )
        } else {
            format!(
                "Nivel {} de {}: +{:.0} % de sesiones de entrenamiento y +{} de potencial para los canteranos.",
                nivel_ciudad,
                NIVEL_MAX_INVERSION,
                nivel_ciudad as f64 * CIUDAD_MEJORA_ENTRENO * 100.0,
                nivel_ciudad as u32 * CIUDAD_MEJORA_POTENCIAL
            )
        },
    };
    InversionesVista {
        estadio,
        ciudad,
        presupuesto,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::market::precio_jugador;
    use crate::models::Team;
    use crate::season::create_season;

    fn equipos() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada(seed: u32, usuario: &str) -> Season {
        let mut s = create_season(equipos(), seed);
        s.equipo_usuario_id = usuario.to_string();
        s.ventanas_ia_aplicadas.push(0);
        s
    }

    #[test]
    fn d1_contratar_agente_descuenta_y_abona_la_compra() {
        let mut s = temporada(11, "rma");
        let presupuesto = s.equipos.iter().find(|t| t.id == "rma").unwrap().presupuesto_fichajes;
        let r = contratar_agente(&mut s, "agente_atacantes");
        assert!(r.ok, "{:?}", r.error);
        assert!(s.agentes_contratados.contains(&"agente_atacantes".to_string()));
        let rma = s.equipos.iter().find(|t| t.id == "rma").unwrap();
        assert!((rma.presupuesto_fichajes - (presupuesto - COSTE_AGENTE)).abs() < 0.001);
        // Segundo intento del mismo agente: error.
        let r2 = contratar_agente(&mut s, "agente_atacantes");
        assert!(!r2.ok);
        // Precio efectivo con descuento para un delantero rival.
        let rival = s.equipos.iter().find(|t| t.id != "rma").unwrap();
        let delantero = rival.jugadores.iter().find(|j| j.posicion == Position::DEL).unwrap().clone();
        let base = precio_jugador(&delantero);
        let efectivo = precio_efectivo(&s, &delantero);
        assert!((efectivo - base * (1.0 - DESCUENTO_AGENTE)).abs() < 0.11, "{base} vs {efectivo}");
        // Un portero no tiene descuento.
        let portero = rival.jugadores.iter().find(|j| j.posicion == Position::POR).unwrap().clone();
        assert!((precio_efectivo(&s, &portero) - precio_jugador(&portero)).abs() < 0.001);
    }

    #[test]
    fn d1_venta_joven_crea_recompra_reventa_y_se_ejecutan() {
        let mut s = temporada(12, "rma");
        for equipo in s.equipos.iter_mut().skip(1) {
            equipo.presupuesto_fichajes = 5000.0;
            equipo.tope_salarial = 5000.0;
        }
        let joven = s.equipos[0]
            .jugadores
            .iter()
            .min_by_key(|j| j.edad)
            .expect("hay jugadores")
            .clone();
        assert!(joven.edad <= EDAD_MAX_RECOMPRA);
        let presupuesto_antes = s.equipos[0].presupuesto_fichajes;
        registrar_venta_jugador(&mut s, &joven, "bar", 20.0);
        assert_eq!(s.recompra.len(), 1);
        assert_eq!(s.reventas.len(), 1);
        assert!((s.recompra[0].precio - 30.0).abs() < 0.001);
        assert_eq!(s.recompra[0].temporada_fin, 3);

        // Simula que el jugador está en el "bar".
        let s2 = &mut s;
        let bar = s2.equipos.iter().position(|t| t.id == "bar").unwrap();
        s2.equipos[0].jugadores.retain(|j| j.id != joven.id);
        s2.equipos[bar].jugadores.push(joven.clone());
        s2.equipos[0].presupuesto_fichajes = 100.0;
        s2.equipos[0].tope_salarial = 5000.0;
        let antes_recompra = s2.equipos[0].presupuesto_fichajes;
        let r = ejecutar_recompra(s2, &joven.id);
        assert!(r.ok, "{:?}", r.error);
        assert!(s2.equipos[0].jugadores.iter().any(|j| j.id == joven.id));
        assert!((s2.equipos[0].presupuesto_fichajes - (antes_recompra - 30.0)).abs() < 0.001);
        assert!(s2.recompra.is_empty());
        assert!(s2.equipos[0].presupuesto_fichajes < presupuesto_antes + 5000.0);

        // Reventa: al traspasarse el jugador, el usuario cobra el 10 %.
        let importe = reclamar_reventa(s2, &joven.id, 50.0).expect("reventa");
        assert!((importe - 5.0).abs() < 0.001);
        assert!(s2.reventas.is_empty());
    }

    #[test]
    fn d1_trueque_intercambia_jugadores_y_presupuesto() {
        let mut s = temporada(13, "rma");
        let rma = s.equipos.iter().position(|t| t.id == "rma").unwrap();
        let bar = s.equipos.iter().position(|t| t.id == "bar").unwrap();
        s.equipos[rma].presupuesto_fichajes = 500.0;
        s.equipos[rma].tope_salarial = 1000.0;
        s.equipos[bar].tope_salarial = 1000.0;
        let sale = s.equipos[rma]
            .jugadores
            .iter()
            .find(|j| j.posicion == Position::DEL)
            .unwrap()
            .clone();
        let entra = s.equipos[bar]
            .jugadores
            .iter()
            .find(|j| j.posicion == Position::MED)
            .unwrap()
            .clone();
        let valor_entra = precio_jugador(&entra);
        let valor_sale = precio_jugador(&sale);
        let dinero = (valor_entra - valor_sale).max(0.0) + 1.0;
        let antes = s.equipos[rma].presupuesto_fichajes;
        let r = ejecutar_trueque(&mut s, &sale.id, &entra.id, dinero);
        assert!(r.ok, "{:?}", r.error);
        assert!(s.equipos[rma].jugadores.iter().any(|j| j.id == entra.id));
        assert!(s.equipos[bar].jugadores.iter().any(|j| j.id == sale.id));
        assert!((s.equipos[rma].presupuesto_fichajes - (antes - dinero)).abs() < 0.001);
        // Sin dinero suficiente, el rival rechaza.
        let sale2 = s.equipos[rma]
            .jugadores
            .iter()
            .find(|j| j.posicion == Position::DEF)
            .unwrap()
            .clone();
        let cara = s.equipos.iter().filter(|t| t.id != "rma")
            .flat_map(|t| t.jugadores.iter())
            .max_by(|a, b| precio_jugador(a).partial_cmp(&precio_jugador(b)).unwrap())
            .unwrap()
            .clone();
        let r2 = ejecutar_trueque(&mut s, &sale2.id, &cara.id, 0.0);
        assert!(!r2.ok);
    }

    #[test]
    fn d2_inversion_estadio_y_ciudad_a_varias_temporadas() {
        let mut s = temporada(21, "rma");
        let rma_idx = s.equipos.iter().position(|t| t.id == "rma").unwrap();
        s.equipos[rma_idx].presupuesto_fichajes = 200.0;
        let presupuesto = s.equipos[rma_idx].presupuesto_fichajes;
        let aforo_inicial = s.equipos[rma_idx].aforo;

        // Estadio nivel 1: cuesta 15 M€ y tarda 1 temporada.
        let r = invertir_obra(&mut s, "estadio");
        assert!(r.ok, "{:?}", r.error);
        assert_eq!(r.precio, Some(COSTES_ESTADIO[0]));
        assert!((s.equipos[rma_idx].presupuesto_fichajes - (presupuesto - 15.0)).abs() < 0.001);
        assert!(s.inversiones.estadio_obra.is_some());
        // No se puede empezar otra obra en el mismo estadio.
        let r2 = invertir_obra(&mut s, "estadio");
        assert!(!r2.ok);
        // La obra avanza y termina: sube el nivel y el aforo.
        avanzar_inversiones(&mut s);
        assert_eq!(s.inversiones.estadio_nivel, 1);
        assert!(s.inversiones.estadio_obra.is_none());
        assert_eq!(s.equipos[rma_idx].aforo, aforo_inicial + AFORO_POR_NIVEL[0]);

        // Estadio nivel 2: cuesta 25 M€ y tarda 2 temporadas.
        let r3 = invertir_obra(&mut s, "estadio");
        assert!(r3.ok, "{:?}", r3.error);
        assert_eq!(s.inversiones.estadio_obra.as_ref().unwrap().temporadas_restantes, 2);
        avanzar_inversiones(&mut s);
        assert_eq!(s.inversiones.estadio_nivel, 1);
        assert_eq!(s.inversiones.estadio_obra.as_ref().unwrap().temporadas_restantes, 1);
        avanzar_inversiones(&mut s);
        assert_eq!(s.inversiones.estadio_nivel, 2);
        assert_eq!(
            s.equipos[rma_idx].aforo,
            aforo_inicial + AFORO_POR_NIVEL[0] + AFORO_POR_NIVEL[1]
        );

        // Ciudad deportiva: nivel 1 cuesta 10 M€, tarda 1 temporada.
        let r4 = invertir_obra(&mut s, "ciudad");
        assert!(r4.ok, "{:?}", r4.error);
        assert_eq!(r4.precio, Some(COSTES_CIUDAD[0]));
        avanzar_inversiones(&mut s);
        assert_eq!(s.inversiones.ciudad_nivel, 1);
        let vista = inversiones_vista(&s);
        assert_eq!(vista.estadio.nivel, 2);
        assert_eq!(vista.ciudad.nivel, 1);
        assert!(vista.estadio.coste_siguiente > 0.0);

        // La ciudad mejora el potencial de los canteranos nuevos.
        s.cantera = vec![crate::academia::CanteraJugador {
            jugador: s.equipos[rma_idx].jugadores[0].clone(),
            potencial: 70,
        }];
        aplicar_mejoras_ciudad_cantera(&mut s);
        assert_eq!(s.cantera[0].potencial, 70 + CIUDAD_MEJORA_POTENCIAL);

        // Sin presupuesto no se puede invertir.
        s.equipos[rma_idx].presupuesto_fichajes = 0.0;
        let r5 = invertir_obra(&mut s, "ciudad");
        assert!(!r5.ok);
    }

    #[test]
    fn d2_las_inversiones_pasan_de_temporada_y_aplican_la_obra() {
        let mut s = temporada(22, "rma");
        let rma_idx = s.equipos.iter().position(|t| t.id == "rma").unwrap();
        s.equipos[rma_idx].presupuesto_fichajes = 100.0;
        let aforo = s.equipos[rma_idx].aforo;
        assert!(invertir_obra(&mut s, "estadio").ok);
        let siguiente = crate::offseason::start_next_season(&s);
        let rma_nuevo = siguiente
            .equipos
            .iter()
            .find(|t| t.id == "rma")
            .unwrap();
        assert_eq!(siguiente.inversiones.estadio_nivel, 1);
        assert_eq!(rma_nuevo.aforo, aforo + AFORO_POR_NIVEL[0]);
    }

    #[test]
    fn d3_convocatoria_por_ventana_y_riesgo_real_de_lesion() {
        let mut s = temporada(31, "rma");
        s.jornada_actual = 8;
        procesar_seleccion(&mut s, 8);
        let convocados = &s.seleccion.convocados;
        assert!(!convocados.is_empty(), "hay convocados");
        assert!(convocados.len() <= MAX_CONVOCADOS);
        for c in convocados {
            let j = s.equipos[0]
                .jugadores
                .iter()
                .find(|j| j.id == c.jugador_id)
                .expect("el convocado existe");
            assert!(j.valoracion_general >= VALORACION_MIN_SELECCION);
            assert!(!c.pais.is_empty() && c.pais != "N/D");
            assert!(c.riesgo_pct >= 6 && c.riesgo_pct <= 35);
        }
        assert_eq!(s.seleccion.historial.len(), 1);
        assert_eq!(s.seleccion.historial[0].jornada, 8);
        // La misma ventana no se repite.
        let antes = s.seleccion.clone();
        procesar_seleccion(&mut s, 8);
        assert_eq!(s.seleccion, antes);
        // En una jornada sin ventana no hay convocatoria.
        let mut otro = temporada(31, "rma");
        otro.jornada_actual = 7;
        procesar_seleccion(&mut otro, 7);
        assert!(otro.seleccion.convocados.is_empty());
        // Próxima ventana y nombre de la selección.
        assert_eq!(seleccion_vista(&otro).proxima, Some(8));
        assert_eq!(nombre_seleccion("ESP", "es"), "España");
        assert_eq!(nombre_seleccion("ESP", "en"), "Spain");

        // Con muchas semillas, unas veces hay lesión y otras no (riesgo real y acotado).
        let mut con_lesion = 0;
        let mut total_convocados = 0;
        for seed in 0..80u32 {
            let mut x = temporada(seed, "rma");
            x.jornada_actual = 8;
            procesar_seleccion(&mut x, 8);
            for c in &x.seleccion.convocados {
                total_convocados += 1;
                if c.lesionado {
                    con_lesion += 1;
                    let j = &x.equipos[0]
                        .jugadores
                        .iter()
                        .find(|j| j.id == c.jugador_id)
                        .unwrap();
                    assert!(j.lesion_jornadas_restantes >= 1 && j.lesion_jornadas_restantes <= 3);
                    assert!(x.lesiones.iter().any(|l| l.jugador_id == c.jugador_id));
                }
            }
        }
        assert!(total_convocados > 0);
        assert!(con_lesion > 0, "debe haber lesiones en la selección");
        assert!(
            con_lesion < total_convocados,
            "no todos los convocados se lesionan"
        );
    }

    #[test]
    fn d4_otras_ligas_estimadas_y_rivales_europeos() {
        let vista = ligas_vista("es");
        assert_eq!(vista.ligas.len(), 4);
        assert!(vista.estimado);
        assert!(vista.nota.contains("estimad"));
        let ids: Vec<&str> = vista.ligas.iter().map(|l| l.id.as_str()).collect();
        let nombres: Vec<&str> = vista.ligas.iter().map(|l| l.nombre.as_str()).collect();
        for id in ["premier", "seriea", "bundesliga", "ligue1"] {
            assert!(ids.contains(&id), "falta la liga {id}");
        }
        for liga in &vista.ligas {
            assert_eq!(liga.equipos.len(), 8, "{}", liga.id);
            assert!(liga.estimado);
            assert!(liga.equipos.iter().all(|e| e.estimado));
            assert!(liga.equipos.iter().all(|e| (70..=92).contains(&e.nivel)));
        }
        // Determinista y dentro de las cuatro ligas.
        let a = elegir_rival_europeo(123, "rival", 82);
        let b = elegir_rival_europeo(123, "rival", 82);
        assert_eq!(a, b);
        assert!(a.4, "marcado como estimado");
        assert!(nombres.contains(&a.2.as_str()));
        assert!((62..=95).contains(&a.1));

        // Competición europea: los rivales salen de las otras ligas y se marcan estimados.
        let mut season = temporada(3, "rma");
        crate::season::play_to_end(&mut season);
        let c = season
            .continental
            .clone()
            .expect("el usuario juega competición europea");
        assert!(!c.rivales.is_empty());
        assert!(c.estimado);
        for rival in &c.rivales {
            assert!(rival.estimado);
            assert!(nombres.contains(&rival.liga.as_str()), "liga: {}", rival.liga);
            assert!(!rival.nombre.is_empty());
        }
        // La vista en inglés traduce la nota.
        assert!(ligas_vista("en").nota.contains("Estimated"));
    }

    #[test]
    fn diez_temporadas_economia_no_se_rompe() {
        let seeds = [7u32, 2026, 99];
        let usuarios = ["rma", "bet", "bar"];
        for (i, seed) in seeds.iter().enumerate() {
            let usuario = usuarios[i];
            let mut s = temporada(*seed, usuario);
            let mut max_ratio_masa = 0.0f64;
            let mut min_presupuesto = f64::INFINITY;
            let mut max_presupuesto = 0.0f64;
            let mut total_lesiones = 0u32;
            let mut max_lesiones_ano = 0u32;
            let mut max_deuda = 0.0f64;
            for _ in 0..10 {
                // Acciones representativas del usuario antes de jugar.
                if let Some(j) = s
                    .equipos
                    .iter()
                    .find(|t| t.id == usuario)
                    .and_then(|t| t.jugadores.iter().find(|j| j.edad <= 20))
                    .map(|j| j.id.clone())
                {
                    // Foco de ataque (sin mentor) para un joven.
                    let _ = crate::club::fijar_entrenamiento(&mut s, &j, "ataque");
                }
                // Empieza una obra si hay presupuesto de sobra.
                if let Some(idx) = s.equipos.iter().position(|t| t.id == usuario) {
                    if s.equipos[idx].presupuesto_fichajes > 80.0
                        && s.inversiones.estadio_obra.is_none()
                        && s.inversiones.estadio_nivel < 3
                    {
                        let _ = invertir_obra(&mut s, "estadio");
                    }
                }
                crate::season::play_to_end(&mut s);

                let lesiones_ano = s
                    .noticias
                    .iter()
                    .filter(|n| n.id.starts_with("lesion-"))
                    .count() as u32;
                total_lesiones += lesiones_ano;
                max_lesiones_ano = max_lesiones_ano.max(lesiones_ano);
                assert!(
                    lesiones_ano <= 25,
                    "seed {seed} {usuario}: demasiadas lesiones en una temporada: {lesiones_ano}"
                );
                for equipo in &s.equipos {
                    assert!(
                        equipo.presupuesto_fichajes.is_finite(),
                        "presupuesto no finito en {}",
                        equipo.id
                    );
                    if equipo.presupuesto_fichajes < 0.0 {
                        max_deuda = max_deuda.max(-equipo.presupuesto_fichajes);
                    }
                    let masa: f64 = equipo.jugadores.iter().map(|j| j.salario_anual).sum();
                    assert!(masa.is_finite(), "masa no finita en {}", equipo.id);
                    if equipo.id == usuario {
                        let ratio = masa / equipo.tope_salarial.max(1.0);
                        max_ratio_masa = max_ratio_masa.max(ratio);
                        min_presupuesto =
                            min_presupuesto.min(equipo.presupuesto_fichajes);
                        max_presupuesto =
                            max_presupuesto.max(equipo.presupuesto_fichajes);
                        assert!(
                            ratio <= 1.25,
                            "seed {seed} {usuario}: masa salarial {masa:.1} sobre tope {:.1} (ratio {ratio:.2})",
                            equipo.tope_salarial
                        );
                    }
                }
                s = crate::offseason::start_next_season(&s);
            }
            assert!(min_presupuesto >= 0.0, "seed {seed} {usuario}: presupuesto negativo {min_presupuesto}");
            assert!(max_presupuesto < 5000.0, "seed {seed} {usuario}: presupuesto desbocado {max_presupuesto}");
            assert!(total_lesiones > 0, "seed {seed} {usuario}: sin lesiones en 10 temporadas");
            println!(
                "seed {seed} {usuario}: masa/tope max {max_ratio_masa:.2}, presupuesto [{min_presupuesto:.1}, {max_presupuesto:.1}], lesiones {total_lesiones} (max {max_lesiones_ano}/ano), deuda max {max_deuda:.2}"
            );
        }
    }

    #[test]
    fn d3_la_seleccion_pasa_al_siguiente_ano_solo_con_historial() {
        let mut s = temporada(32, "rma");
        s.jornada_actual = 8;
        procesar_seleccion(&mut s, 8);
        assert!(!s.seleccion.convocados.is_empty());
        let siguiente = crate::offseason::start_next_season(&s);
        assert!(siguiente.seleccion.convocados.is_empty());
        assert!(siguiente.seleccion.ventanas_procesadas.is_empty());
        assert_eq!(siguiente.seleccion.historial.len(), 1);
    }
}
