use crate::models::{Player, Position, Team};
use crate::season::Season;
use serde::{Deserialize, Serialize};

/// Jugador a la venta en el mercado, con su precio ya calculado.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarketPlayer {
    pub jugador: Player,
    pub equipo_id: String,
    pub equipo_nombre: String,
    pub precio: f64,
    pub puede_comprarlo: bool,
    pub motivo: Option<String>,
    /// Cláusula de rescisión en M€.
    #[serde(default)]
    pub clausula: f64,
}

/// Filtros opcionales para listar el mercado.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarketFilters {
    pub posicion: Option<Position>,
    pub valoracion_minima: Option<u32>,
    pub valoracion_maxima: Option<u32>,
    pub edad_maxima: Option<u32>,
    pub precio_maximo: Option<f64>,
    pub texto: Option<String>,
}

/// Resultado de una compra o venta: estado nuevo o motivo del error.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransferResult {
    pub ok: bool,
    pub error: Option<String>,
    pub season: Option<Season>,
    pub precio: Option<f64>,
}

/// Presupuesto, masa salarial y avisos de la plantilla del usuario.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SquadStatus {
    pub equipo_id: String,
    pub presupuesto: f64,
    pub masa_salarial: f64,
    pub tope_salarial: f64,
    pub jugadores: usize,
    pub ventana_abierta: bool,
    pub avisos: Vec<String>,
}

/// Límites de plantilla.
const MIN_JUGADORES_EN_PLANTILLA: usize = 20;
const MAX_JUGADORES_EN_PLANTILLA: usize = 25;
/// Mínimos por posición que debe respetar cualquier plantilla tras una venta.
const MIN_POR: usize = 2;
const MIN_DEF: usize = 6;
const MIN_MED: usize = 6;
const MIN_DEL: usize = 4;
/// El vendedor acepta si la oferta llega al menos a este % del precio.
const OFERTA_MINIMA_VENDEDOR: f64 = 0.90;
/// La IA que compra tu jugador paga entre este % y este %.
const OFERTA_VENTA_MINIMA: f64 = 0.85;
const OFERTA_VENTA_MAXIMA: f64 = 1.05;
/// Fichajes que cada equipo de la IA intenta al abrirse una ventana.
const MAX_FICHAJES_IA_POR_EQUIPO: usize = 3;
/// Ventana de invierno: entre estas jornadas, inclusive.
const VENTANA_INVIERNO_DESDE: u32 = 18;
const VENTANA_INVIERNO_HASTA: u32 = 20;
const PRIMERA_JORNADA: u32 = 1;
/// Clave de la ventana de pretemporada en `ventanas_ia_aplicadas`.
const VENTANA_PRETEMPORADA: u32 = 0;
const SALTO_SEED_VENTANA_IA: u32 = 100_000;

/// Factores de la fórmula de precio. Ver `precio_jugador`.
const VALORACION_REFERENCIA: f64 = 80.0;
const AJUSTE_POR_PUNTO_VALORACION: f64 = 0.01;
const FACTOR_VALORACION_MINIMO: f64 = 0.5;
const FACTOR_VALORACION_MAXIMO: f64 = 1.3;
const EDAD_JOVEN_MAXIMA: u32 = 22;
const VALORACION_ALTA: u32 = 80;
const FACTOR_EDAD_JOVEN_VALORACION_ALTA: f64 = 1.25;
const FACTOR_EDAD_JOVEN: f64 = 1.05;
const EDAD_VETERANO_MINIMA: u32 = 33;
const FACTOR_EDAD_VETERANO: f64 = 0.70;
const FACTOR_CONTRATO_UN_ANIO: f64 = 0.75;
const FACTOR_CONTRATO_DOS_ANIOS: f64 = 0.90;
const PRECIO_MINIMO: f64 = 0.1;

fn redondear_1_decimal(valor: f64) -> f64 {
    (valor * 10.0).round() / 10.0
}

/// Precio de mercado de un jugador.
///
/// `precio = valorMercado × factorEdad × factorValoración × factorContrato`
/// - factorValoración = 1 + (valoración − 80) · 0,01, limitado a [0,5, 1,3].
/// - factorEdad = si tiene 22 años o menos y valoración ≥ 80, ×1,25; si tiene
///   22 años o menos, ×1,05; si tiene 33 años o más, ×0,70; en otro caso ×1.
/// - factorContrato = con 1 año restante ×0,75; con 2, ×0,90; resto ×1.
///
/// El resultado se redondea a 0,1 M€.
pub fn precio_jugador(jugador: &Player) -> f64 {
    let factor_valoracion = (1.0
        + (jugador.valoracion_general as f64 - VALORACION_REFERENCIA)
            * AJUSTE_POR_PUNTO_VALORACION)
        .clamp(FACTOR_VALORACION_MINIMO, FACTOR_VALORACION_MAXIMO);

    let factor_edad = if jugador.edad <= EDAD_JOVEN_MAXIMA
        && jugador.valoracion_general >= VALORACION_ALTA
    {
        FACTOR_EDAD_JOVEN_VALORACION_ALTA
    } else if jugador.edad <= EDAD_JOVEN_MAXIMA {
        FACTOR_EDAD_JOVEN
    } else if jugador.edad >= EDAD_VETERANO_MINIMA {
        FACTOR_EDAD_VETERANO
    } else {
        1.0
    };

    let factor_contrato = if jugador.anos_contrato_restantes <= 1 {
        FACTOR_CONTRATO_UN_ANIO
    } else if jugador.anos_contrato_restantes == 2 {
        FACTOR_CONTRATO_DOS_ANIOS
    } else {
        1.0
    };

    redondear_1_decimal(
        (jugador.valor_mercado * factor_edad * factor_valoracion * factor_contrato)
            .max(PRECIO_MINIMO),
    )
}

/// Cláusula de rescisión: la del jugador si consta; si no, 2,2 veces su precio.
pub fn clausula_jugador(jugador: &Player) -> f64 {
    if jugador.clausula_rescision > 0.0 {
        redondear_1_decimal(jugador.clausula_rescision)
    } else {
        redondear_1_decimal(precio_jugador(jugador) * 2.2)
    }
}

/// La ventana está abierta antes de la jornada 1 (pretemporada, sin jugar)
/// y entre las jornadas 18 y 20 (invierno).
pub fn ventana_abierta(season: &Season) -> bool {
    season.jornada_actual == PRIMERA_JORNADA
        || (VENTANA_INVIERNO_DESDE..=VENTANA_INVIERNO_HASTA).contains(&season.jornada_actual)
}

fn clave_ventana(season: &Season) -> Option<u32> {
    if season.jornada_actual == PRIMERA_JORNADA {
        Some(VENTANA_PRETEMPORADA)
    } else if (VENTANA_INVIERNO_DESDE..=VENTANA_INVIERNO_HASTA).contains(&season.jornada_actual) {
        Some(VENTANA_INVIERNO_DESDE)
    } else {
        None
    }
}

const MENSAJE_VENTANA_CERRADA: &str =
    "La ventana de fichajes está cerrada. Solo abre antes de la jornada 1 y entre las jornadas 18 y 20.";

fn indice_equipo(season: &Season, equipo_id: &str) -> Option<usize> {
    season.equipos.iter().position(|t| t.id == equipo_id)
}

fn indice_usuario(season: &Season) -> Result<usize, String> {
    indice_equipo(season, &season.equipo_usuario_id)
        .ok_or_else(|| "No hay un equipo de usuario elegido en el estado.".to_string())
}

fn masa_salarial(equipo: &Team) -> f64 {
    equipo.jugadores.iter().map(|j| j.salario_anual).sum()
}

fn minimo_por_posicion(posicion: Position) -> usize {
    match posicion {
        Position::POR => MIN_POR,
        Position::DEF => MIN_DEF,
        Position::MED => MIN_MED,
        Position::DEL => MIN_DEL,
    }
}

fn contar_posicion(equipo: &Team, posicion: Position) -> usize {
    equipo
        .jugadores
        .iter()
        .filter(|j| j.posicion == posicion)
        .count()
}

/// ¿Puede este equipo desprenderse de un jugador de esa posición?
/// Debe quedar con al menos 20 jugadores y los mínimos por posición.
fn puede_desprenderse(equipo: &Team, posicion: Position) -> bool {
    equipo.jugadores.len() > MIN_JUGADORES_EN_PLANTILLA
        && contar_posicion(equipo, posicion) > minimo_por_posicion(posicion)
}

fn localizar_jugador(season: &Season, player_id: &str) -> Option<(usize, usize)> {
    for (equipo_idx, equipo) in season.equipos.iter().enumerate() {
        if let Some(jugador_idx) = equipo.jugadores.iter().position(|j| j.id == player_id) {
            return Some((equipo_idx, jugador_idx));
        }
    }
    None
}

/// Primer motivo por el que el usuario NO puede fichar a ese jugador, si lo hay.
fn motivo_no_puede_comprar(
    season: &Season,
    vendedor_idx: usize,
    jugador: &Player,
    precio: f64,
) -> Option<String> {
    if !ventana_abierta(season) {
        return Some(MENSAJE_VENTANA_CERRADA.to_string());
    }
    let usuario_idx = match indice_usuario(season) {
        Ok(indice) => indice,
        Err(error) => return Some(error),
    };
    let usuario = &season.equipos[usuario_idx];

    if usuario.jugadores.len() >= MAX_JUGADORES_EN_PLANTILLA {
        return Some(format!(
            "Tu plantilla ya tiene {} jugadores (máximo {}).",
            usuario.jugadores.len(),
            MAX_JUGADORES_EN_PLANTILLA
        ));
    }
    if precio > usuario.presupuesto_fichajes {
        return Some(format!(
            "Presupuesto insuficiente: cuesta {} M€ y tienes {} M€.",
            precio, usuario.presupuesto_fichajes
        ));
    }
    if masa_salarial(usuario) + jugador.salario_anual > usuario.tope_salarial {
        return Some(
            "Superaría tu tope salarial: la masa salarial pasaría del límite.".to_string(),
        );
    }
    if !puede_desprenderse(&season.equipos[vendedor_idx], jugador.posicion) {
        return Some(
            "El equipo vendedor no puede venderlo sin quedarse por debajo de los mínimos."
                .to_string(),
        );
    }
    None
}

fn hash_texto(texto: &str) -> u64 {
    texto.bytes().fold(0xcbf2_9ce4_8422_2325u64, |hash, b| {
        (hash ^ b as u64).wrapping_mul(0x0000_0100_0000_01b3)
    })
}

/// Fracción pseudoaleatoria en [0, 1) y determinista para (semilla, clave).
fn fraccion_determinista(seed: u32, clave: &str) -> f64 {
    let mut z = (seed as u64) ^ hash_texto(clave);
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    let z = z ^ (z >> 31);
    (z >> 11) as f64 / (1u64 << 53) as f64
}

fn elegir_indice(seed: u32, clave: &str, cantidad: usize) -> usize {
    ((fraccion_determinista(seed, clave) * cantidad as f64) as usize).min(cantidad - 1)
}

/// Fichajes de la IA entre sí al abrirse una ventana (máximo 3 por equipo).
/// Solo una vez por ventana: queda marcado en `ventanas_ia_aplicadas`.
/// Nunca toca al equipo del usuario ni deja ninguna plantilla fuera de los
/// límites de tamaño, mínimos por posición, presupuesto o tope salarial.
pub fn aplicar_fichajes_ia(season: &mut Season) {
    let Some(clave_ventana) = clave_ventana(season) else {
        return;
    };
    if season.ventanas_ia_aplicadas.contains(&clave_ventana) {
        return;
    }
    season.ventanas_ia_aplicadas.push(clave_ventana);
    // Ofertas de otros clubes por jugadores del usuario en esta ventana.
    crate::temporada::generar_ofertas(season);

    let Ok(usuario_idx) = indice_usuario(season) else {
        return;
    };
    let seed_ventana = season
        .semilla_base
        .wrapping_add(clave_ventana * SALTO_SEED_VENTANA_IA);

    for buyer_idx in 0..season.equipos.len() {
        if buyer_idx == usuario_idx {
            continue;
        }
        for intento in 0..MAX_FICHAJES_IA_POR_EQUIPO {
            if season.equipos[buyer_idx].jugadores.len() >= MAX_JUGADORES_EN_PLANTILLA {
                break;
            }
            let buyer_id = season.equipos[buyer_idx].id.clone();
            let vendedores: Vec<usize> = (0..season.equipos.len())
                .filter(|&i| i != buyer_idx && i != usuario_idx)
                .collect();
            if vendedores.is_empty() {
                break;
            }
            let clave_vendedor = format!("{clave_ventana}:{buyer_id}:{intento}:vendedor");
            let vendedor_idx =
                vendedores[elegir_indice(seed_ventana, &clave_vendedor, vendedores.len())];

            let comprador = &season.equipos[buyer_idx];
            let masa_comprador = masa_salarial(comprador);
            let elegibles: Vec<usize> = season.equipos[vendedor_idx]
                .jugadores
                .iter()
                .enumerate()
                .filter(|(_, j)| {
                    puede_desprenderse(&season.equipos[vendedor_idx], j.posicion)
                        && precio_jugador(j) <= comprador.presupuesto_fichajes
                        && masa_comprador + j.salario_anual <= comprador.tope_salarial
                })
                .map(|(i, _)| i)
                .collect();
            if elegibles.is_empty() {
                continue;
            }

            let clave_jugador = format!("{clave_ventana}:{buyer_id}:{intento}:jugador");
            let jugador_idx =
                elegibles[elegir_indice(seed_ventana, &clave_jugador, elegibles.len())];
            let jugador = season.equipos[vendedor_idx].jugadores[jugador_idx].clone();
            let precio = precio_jugador(&jugador);
            let jugador_id = jugador.id.clone();

            season.equipos[buyer_idx].presupuesto_fichajes -= precio;
            season.equipos[vendedor_idx].presupuesto_fichajes += precio;
            season.equipos[vendedor_idx].jugadores.remove(jugador_idx);
            season.equipos[buyer_idx].jugadores.push(jugador);
            // Porcentaje de reventa si el usuario vendió antes a ese jugador.
            crate::bloque_d::reclamar_reventa(season, &jugador_id, precio);
        }
    }
}

/// Lista los jugadores de otros equipos que pasan los filtros, con su precio
/// y si el usuario puede comprarlos (con el motivo si no).
pub fn list_market(season: &Season, filtros: &MarketFilters) -> Vec<MarketPlayer> {
    let texto = filtros.texto.as_deref().unwrap_or("").to_lowercase();
    let mut lista = Vec::new();

    for (equipo_idx, equipo) in season.equipos.iter().enumerate() {
        if equipo.id == season.equipo_usuario_id {
            continue;
        }
        for jugador in &equipo.jugadores {
            if let Some(posicion) = filtros.posicion {
                if jugador.posicion != posicion {
                    continue;
                }
            }
            if let Some(minima) = filtros.valoracion_minima {
                if jugador.valoracion_general < minima {
                    continue;
                }
            }
            if let Some(maxima) = filtros.valoracion_maxima {
                if jugador.valoracion_general > maxima {
                    continue;
                }
            }
            if let Some(edad_maxima) = filtros.edad_maxima {
                if jugador.edad > edad_maxima {
                    continue;
                }
            }
            if !texto.is_empty() && !jugador.nombre.to_lowercase().contains(&texto) {
                continue;
            }

            let precio = crate::bloque_d::precio_efectivo(season, jugador);
            if let Some(precio_maximo) = filtros.precio_maximo {
                if precio > precio_maximo {
                    continue;
                }
            }

            let motivo = motivo_no_puede_comprar(season, equipo_idx, jugador, precio);
            lista.push(MarketPlayer {
                jugador: jugador.clone(),
                equipo_id: equipo.id.clone(),
                equipo_nombre: equipo.nombre.clone(),
                precio,
                puede_comprarlo: motivo.is_none(),
                motivo,
                clausula: clausula_jugador(jugador),
            });
        }
    }

    lista.sort_by(|a, b| {
        b.precio
            .partial_cmp(&a.precio)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| a.jugador.nombre.cmp(&b.jugador.nombre))
    });
    lista
}

/// Estado de la plantilla del usuario para la cabecera del mercado.
pub fn squad_status(season: &Season) -> SquadStatus {
    let abierta = ventana_abierta(season);
    let Ok(usuario_idx) = indice_usuario(season) else {
        return SquadStatus {
            equipo_id: season.equipo_usuario_id.clone(),
            presupuesto: 0.0,
            masa_salarial: 0.0,
            tope_salarial: 0.0,
            jugadores: 0,
            ventana_abierta: abierta,
            avisos: vec!["No hay un equipo de usuario elegido en el estado.".to_string()],
        };
    };

    let usuario = &season.equipos[usuario_idx];
    let mut avisos = Vec::new();
    for posicion in [Position::POR, Position::DEF, Position::MED, Position::DEL] {
        let cantidad = contar_posicion(usuario, posicion);
        let minimo = minimo_por_posicion(posicion);
        if cantidad < minimo {
            avisos.push(format!(
                "Te faltan jugadores en {}: tienes {cantidad} y el mínimo es {minimo}.",
                posicion_nombre(posicion)
            ));
        }
    }

    SquadStatus {
        equipo_id: usuario.id.clone(),
        presupuesto: usuario.presupuesto_fichajes,
        masa_salarial: redondear_1_decimal(masa_salarial(usuario)),
        tope_salarial: usuario.tope_salarial,
        jugadores: usuario.jugadores.len(),
        ventana_abierta: abierta,
        avisos,
    }
}

fn posicion_nombre(posicion: Position) -> &'static str {
    match posicion {
        Position::POR => "la portería",
        Position::DEF => "la defensa",
        Position::MED => "el centro del campo",
        Position::DEL => "la delantera",
    }
}

fn transfer_ok(season: &Season, precio: f64) -> TransferResult {
    TransferResult {
        ok: true,
        error: None,
        season: Some(season.clone()),
        precio: Some(precio),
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

/// Compra interna con una oferta concreta (la interfaz ofrece el precio
/// completo, que el vendedor siempre acepta si se cumplen el resto de reglas).
fn comprar_con_oferta(
    season: &mut Season,
    player_id: &str,
    oferta: f64,
) -> Result<f64, String> {
    let usuario_idx = indice_usuario(season)?;
    let (vendedor_idx, jugador_idx) = localizar_jugador(season, player_id)
        .ok_or_else(|| format!("No se encuentra al jugador {player_id}."))?;
    if vendedor_idx == usuario_idx {
        return Err("Ese jugador ya está en tu equipo.".to_string());
    }

    let jugador = season.equipos[vendedor_idx].jugadores[jugador_idx].clone();
    let precio = crate::bloque_d::precio_efectivo(season, &jugador);
    if let Some(motivo) = motivo_no_puede_comprar(season, vendedor_idx, &jugador, precio) {
        return Err(motivo);
    }
    if oferta < precio * OFERTA_MINIMA_VENDEDOR {
        return Err(format!(
            "El equipo vendedor no acepta: ofreces {oferta} M€ y el precio es {precio} M€."
        ));
    }

    season.equipos[usuario_idx].presupuesto_fichajes -= oferta;
    season.equipos[vendedor_idx].presupuesto_fichajes += oferta;
    let jugador = season.equipos[vendedor_idx].jugadores.remove(jugador_idx);
    season.equipos[usuario_idx].jugadores.push(jugador);
    Ok(oferta)
}

/// Compra un jugador de otro equipo al precio calculado.
pub fn buy_player(season: &mut Season, player_id: &str) -> TransferResult {
    if let Some(bloqueo) = crate::modos::fichaje_bloqueado(season) {
        return transfer_error(bloqueo);
    }
    if !ventana_abierta(season) {
        return transfer_error(MENSAJE_VENTANA_CERRADA.to_string());
    }
    aplicar_fichajes_ia(season);

    let Some((vendedor_idx, jugador_idx)) = localizar_jugador(season, player_id) else {
        return transfer_error(format!("No se encuentra al jugador {player_id}."));
    };
    let precio = precio_jugador(&season.equipos[vendedor_idx].jugadores[jugador_idx]);
    match comprar_con_oferta(season, player_id, precio) {
        Ok(pagado) => transfer_ok(season, pagado),
        Err(error) => transfer_error(error),
    }
}

/// Ficha a un jugador pagando su cláusula de rescisión. La cláusula
/// ignora la voluntad del vendedor y sus mínimos de plantilla, pero se
/// respetan la ventana, el presupuesto, el tope salarial y el máximo de
/// 25 jugadores.
pub fn buy_release_clause(season: &mut Season, player_id: &str) -> TransferResult {
    if let Some(bloqueo) = crate::modos::fichaje_bloqueado(season) {
        return transfer_error(bloqueo);
    }
    if !ventana_abierta(season) {
        return transfer_error(MENSAJE_VENTANA_CERRADA.to_string());
    }
    aplicar_fichajes_ia(season);
    let Ok(usuario_idx) = indice_usuario(season) else {
        return transfer_error("No hay un equipo de usuario elegido en el estado.".to_string());
    };
    let Some((vendedor_idx, jugador_idx)) = localizar_jugador(season, player_id) else {
        return transfer_error(format!("No se encuentra al jugador {player_id}."));
    };
    if vendedor_idx == usuario_idx {
        return transfer_error("Ese jugador ya está en tu equipo.".to_string());
    }
    let jugador = season.equipos[vendedor_idx].jugadores[jugador_idx].clone();
    let clausula = clausula_jugador(&jugador);
    let usuario = &season.equipos[usuario_idx];
    if usuario.jugadores.len() >= MAX_JUGADORES_EN_PLANTILLA {
        return transfer_error(format!(
            "Tu plantilla ya tiene {} jugadores (máximo {}).",
            usuario.jugadores.len(),
            MAX_JUGADORES_EN_PLANTILLA
        ));
    }
    if clausula > usuario.presupuesto_fichajes {
        return transfer_error(format!(
            "Presupuesto insuficiente: la cláusula es {} M€ y tienes {} M€.",
            clausula, usuario.presupuesto_fichajes
        ));
    }
    if masa_salarial(usuario) + jugador.salario_anual > usuario.tope_salarial {
        return transfer_error(
            "Superaría tu tope salarial: la masa salarial pasaría del límite.".to_string(),
        );
    }
    season.equipos[usuario_idx].presupuesto_fichajes -= clausula;
    season.equipos[vendedor_idx].presupuesto_fichajes += clausula;
    let jugador = season.equipos[vendedor_idx].jugadores.remove(jugador_idx);
    season.equipos[usuario_idx].jugadores.push(jugador);
    transfer_ok(season, clausula)
}

/// Vende un jugador propio a un equipo de la IA interesado, que paga entre
/// el 85 % y el 105 % del precio, decidido por la semilla de la temporada.
pub fn sell_player(season: &mut Season, player_id: &str) -> TransferResult {
    if !ventana_abierta(season) {
        return transfer_error(MENSAJE_VENTANA_CERRADA.to_string());
    }
    aplicar_fichajes_ia(season);

    match vender_a_ia(season, player_id) {
        Ok(precio) => transfer_ok(season, precio),
        Err(error) => transfer_error(error),
    }
}

fn vender_a_ia(season: &mut Season, player_id: &str) -> Result<f64, String> {
    let usuario_idx = indice_usuario(season)?;
    let (equipo_idx, jugador_idx) = localizar_jugador(season, player_id)
        .ok_or_else(|| format!("No se encuentra al jugador {player_id}."))?;
    if equipo_idx != usuario_idx {
        return Err("Ese jugador no está en tu equipo.".to_string());
    }

    let jugador = season.equipos[usuario_idx].jugadores[jugador_idx].clone();
    let usuario = &season.equipos[usuario_idx];
    if usuario.jugadores.len() <= MIN_JUGADORES_EN_PLANTILLA {
        return Err(format!(
            "No puedes venderlo: tu plantilla quedaría en {} jugadores (mínimo {}).",
            usuario.jugadores.len() - 1,
            MIN_JUGADORES_EN_PLANTILLA
        ));
    }
    if contar_posicion(usuario, jugador.posicion) <= minimo_por_posicion(jugador.posicion) {
        return Err(format!(
            "No puedes venderlo: te quedarías por debajo del mínimo en {}.",
            posicion_nombre(jugador.posicion)
        ));
    }

    let precio = precio_jugador(&jugador);
    let fraccion = fraccion_determinista(
        season.semilla_base,
        &format!("venta:{player_id}"),
    );
    let factor =
        OFERTA_VENTA_MINIMA + fraccion * (OFERTA_VENTA_MAXIMA - OFERTA_VENTA_MINIMA);
    let oferta = redondear_1_decimal(precio * factor);

    let compradores: Vec<usize> = (0..season.equipos.len())
        .filter(|&i| {
            i != usuario_idx
                && season.equipos[i].jugadores.len() < MAX_JUGADORES_EN_PLANTILLA
                && season.equipos[i].presupuesto_fichajes >= oferta
                && masa_salarial(&season.equipos[i]) + jugador.salario_anual
                    <= season.equipos[i].tope_salarial
        })
        .collect();
    if compradores.is_empty() {
        return Err("Ningún equipo puede pagar ese fichaje ahora.".to_string());
    }

    let comprador_idx = compradores[elegir_indice(
        season.semilla_base,
        &format!("comprador:{player_id}"),
        compradores.len(),
    )];

    season.equipos[usuario_idx].presupuesto_fichajes += oferta;
    season.equipos[comprador_idx].presupuesto_fichajes -= oferta;
    let jugador = season.equipos[usuario_idx].jugadores.remove(jugador_idx);
    let comprador_id = season.equipos[comprador_idx].id.clone();
    season.equipos[comprador_idx].jugadores.push(jugador.clone());
    // Bloque D (D1): recompra y porcentaje de reventa al vender.
    crate::bloque_d::registrar_venta_jugador(season, &jugador, &comprador_id, oferta);
    Ok(oferta)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::season::create_season;
    use std::collections::BTreeMap;

    fn equipos_reales() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada(seed: u32, usuario: &str) -> Season {
        let mut season = create_season(equipos_reales(), seed);
        season.equipo_usuario_id = usuario.to_string();
        season
    }

    /// Marca la pretemporada como ya movida por la IA para tests aislados.
    fn sin_movimientos_ia(season: &mut Season) {
        season.ventanas_ia_aplicadas.push(VENTANA_PRETEMPORADA);
    }

    fn equipo_mut<'a>(season: &'a mut Season, equipo_id: &str) -> &'a mut Team {
        season
            .equipos
            .iter_mut()
            .find(|t| t.id == equipo_id)
            .expect("equipo en la temporada")
    }

    fn primer_jugador_ajeno(season: &Season) -> (String, Player) {
        // Un delantero rival: vendible sin dejar a su equipo bajo los mínimos.
        let equipo = season
            .equipos
            .iter()
            .find(|t| t.id != season.equipo_usuario_id)
            .expect("hay equipos rivales");
        let jugador = equipo
            .jugadores
            .iter()
            .find(|j| j.posicion == Position::DEL)
            .expect("hay delanteros rivales")
            .clone();
        (equipo.id.clone(), jugador)
    }

    fn total_jugadores(season: &Season) -> usize {
        season.equipos.iter().map(|t| t.jugadores.len()).sum()
    }

    fn casi_igual(a: f64, b: f64) -> bool {
        (a - b).abs() < 0.001
    }

    #[test]
    fn no_puede_comprar_sin_presupuesto() {
        let mut season = temporada(1, "rma");
        sin_movimientos_ia(&mut season);
        equipo_mut(&mut season, "rma").presupuesto_fichajes = 0.0;
        let (_, objetivo) = primer_jugador_ajeno(&season);

        let resultado = buy_player(&mut season, &objetivo.id);
        assert!(!resultado.ok);
        assert!(
            resultado.error.expect("hay error").contains("Presupuesto"),
            "error inesperado"
        );
        assert_eq!(equipo_mut(&mut season, "rma").presupuesto_fichajes, 0.0);
        assert_eq!(total_jugadores(&season), 440);
    }

    #[test]
    fn no_puede_comprar_superando_el_tope_salarial() {
        let mut season = temporada(1, "rma");
        sin_movimientos_ia(&mut season);
        let usuario = equipo_mut(&mut season, "rma");
        usuario.presupuesto_fichajes = 10_000.0;
        usuario.tope_salarial = 0.0;
        let (_, objetivo) = primer_jugador_ajeno(&season);

        let resultado = buy_player(&mut season, &objetivo.id);
        assert!(!resultado.ok);
        assert!(
            resultado.error.expect("hay error").contains("tope salarial"),
            "error inesperado"
        );
    }

    fn jugador_sintetico(id: &str, posicion: Position) -> Player {
        Player {
            id: id.to_string(),
            nombre: id.to_string(),
            posicion,
            edad: 25,
            valoracion_general: 80,
            ritmo: 80,
            tiro: 80,
            pase: 80,
            regate: 80,
            defensa: 80,
            fisico: 80,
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

    fn equipo_sintetico(id: &str, conteos: &[(Position, usize)]) -> Team {
        let mut jugadores = Vec::new();
        for (posicion, cantidad) in conteos {
            for i in 0..*cantidad {
                jugadores.push(jugador_sintetico(
                    &format!("{id}-{posicion:?}-{i}"),
                    *posicion,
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
            presupuesto_fichajes: 1_000.0,
            tope_salarial: 1_000.0,
            nivel_general: 80,
            jugadores,            formacion: "4-3-3".to_string(),            estilo: "equilibrado".to_string(),
        }
    }

    #[test]
    fn no_puede_vender_por_debajo_del_minimo_de_posicion_ni_de_20_jugadores() {
        let usuario = equipo_sintetico(
            "usuario",
            &[
                (Position::POR, 2),
                (Position::DEF, 7),
                (Position::MED, 8),
                (Position::DEL, 4),
            ],
        );
        let rival = equipo_sintetico(
            "rival",
            &[
                (Position::POR, 2),
                (Position::DEF, 7),
                (Position::MED, 7),
                (Position::DEL, 6),
            ],
        );
        let mut season = create_season(vec![usuario, rival], 99);

        let resultado = sell_player(&mut season, "usuario-DEL-0");
        assert!(!resultado.ok);
        assert!(
            resultado
                .error
                .expect("hay error")
                .contains("por debajo del mínimo"),
            "error inesperado"
        );

        // Al quedarse en 20 jugadores tampoco se puede vender.
        season.equipos[0].jugadores.retain(|j| j.id != "usuario-MED-0");
        assert_eq!(season.equipos[0].jugadores.len(), 20);
        let resultado = sell_player(&mut season, "usuario-MED-1");
        assert!(!resultado.ok);
        assert!(
            resultado.error.expect("hay error").contains("mínimo 20"),
            "error inesperado"
        );
    }

    #[test]
    fn comprar_actualiza_presupuesto_plantillas_y_masa_salarial() {
        let mut season = temporada(3, "rma");
        sin_movimientos_ia(&mut season);
        let usuario = equipo_mut(&mut season, "rma");
        usuario.presupuesto_fichajes = 10_000.0;
        usuario.tope_salarial = 10_000.0;

        let (equipo_vendedor, objetivo) = primer_jugador_ajeno(&season);
        let precio = precio_jugador(&objetivo);
        let presupuesto_usuario = season.equipos[0].presupuesto_fichajes;
        let presupuesto_vendedor = equipo_mut(&mut season, &equipo_vendedor).presupuesto_fichajes;
        let masa_antes = masa_salarial(&season.equipos[0]);
        let jugadores_usuario = season.equipos[0].jugadores.len();
        let jugadores_vendedor = equipo_mut(&mut season, &equipo_vendedor).jugadores.len();

        let resultado = buy_player(&mut season, &objetivo.id);
        assert!(resultado.ok, "error: {:?}", resultado.error);
        assert_eq!(resultado.precio, Some(precio));

        assert!(casi_igual(
            season.equipos[0].presupuesto_fichajes,
            presupuesto_usuario - precio
        ));
        assert!(casi_igual(
            equipo_mut(&mut season, &equipo_vendedor).presupuesto_fichajes,
            presupuesto_vendedor + precio
        ));
        assert_eq!(season.equipos[0].jugadores.len(), jugadores_usuario + 1);
        assert_eq!(
            equipo_mut(&mut season, &equipo_vendedor).jugadores.len(),
            jugadores_vendedor - 1
        );
        assert!(casi_igual(
            masa_salarial(&season.equipos[0]),
            masa_antes + objetivo.salario_anual
        ));
        assert!(season.equipos[0]
            .jugadores
            .iter()
            .any(|j| j.id == objetivo.id));
        assert_eq!(total_jugadores(&season), 440);
    }

    #[test]
    fn vender_actualiza_presupuesto_plantillas_y_masa_salarial() {
        let mut season = temporada(4, "rma");
        sin_movimientos_ia(&mut season);
        for equipo in season.equipos.iter_mut().skip(1) {
            equipo.presupuesto_fichajes = 10_000.0;
            equipo.tope_salarial = 10_000.0;
        }

        let jugador = season.equipos[0]
            .jugadores
            .iter()
            .find(|j| j.posicion == Position::DEL)
            .expect("hay delanteros")
            .clone();
        let precio_calculado = precio_jugador(&jugador);
        let presupuestos_antes: BTreeMap<String, f64> = season
            .equipos
            .iter()
            .map(|t| (t.id.clone(), t.presupuesto_fichajes))
            .collect();
        let masa_antes = masa_salarial(&season.equipos[0]);

        let resultado = sell_player(&mut season, &jugador.id);
        assert!(resultado.ok, "error: {:?}", resultado.error);
        let precio = resultado.precio.expect("venta con precio");
        assert!(precio >= precio_calculado * OFERTA_VENTA_MINIMA - 0.05);
        assert!(precio <= precio_calculado * OFERTA_VENTA_MAXIMA + 0.05);

        let comprador = season
            .equipos
            .iter()
            .find(|t| t.jugadores.iter().any(|j| j.id == jugador.id))
            .expect("el jugador está en algún equipo");
        assert_ne!(comprador.id, "rma");
        assert!(casi_igual(
            season.equipos[0].presupuesto_fichajes,
            presupuestos_antes["rma"] + precio
        ));
        assert!(casi_igual(
            comprador.presupuesto_fichajes,
            presupuestos_antes[&comprador.id] - precio
        ));
        assert_eq!(season.equipos[0].jugadores.len(), 21);
        assert_eq!(comprador.jugadores.len(), 23);
        assert!(casi_igual(
            masa_salarial(&season.equipos[0]),
            masa_antes - jugador.salario_anual
        ));
        assert_eq!(total_jugadores(&season), 440);
    }

    fn jugador_para_precio(edad: u32, valoracion: u32) -> Player {
        Player {
            valoracion_general: valoracion,
            edad,
            valor_mercado: 50.0,
            anos_contrato_restantes: 3,
            ..jugador_sintetico("prueba", Position::DEL)
        }
    }

    #[test]
    fn el_joven_con_valoracion_alta_cuesta_mas_que_el_veterano() {
        let joven = jugador_para_precio(20, 85);
        let veterano = jugador_para_precio(35, 85);
        assert!(precio_jugador(&joven) > precio_jugador(&veterano));
    }

    #[test]
    fn fuera_de_ventana_no_se_puede_comprar_ni_vender() {
        let mut season = temporada(5, "rma");
        season.jornada_actual = 5;
        let (_, objetivo) = primer_jugador_ajeno(&season);
        let propio = season.equipos[0].jugadores[0].id.clone();

        let compra = buy_player(&mut season, &objetivo.id);
        assert!(!compra.ok);
        assert!(compra.error.expect("hay error").contains("cerrada"));

        let venta = sell_player(&mut season, &propio);
        assert!(!venta.ok);
        assert!(venta.error.expect("hay error").contains("cerrada"));
    }

    #[test]
    fn los_fichajes_de_la_ia_mantienen_las_plantillas_dentro_de_los_limites() {
        let mut season = temporada(42, "rma");
        aplicar_fichajes_ia(&mut season);
        aplicar_fichajes_ia(&mut season); // segunda llamada: no debe repetir

        assert_eq!(total_jugadores(&season), 440);
        for equipo in &season.equipos {
            assert!(
                (MIN_JUGADORES_EN_PLANTILLA..=MAX_JUGADORES_EN_PLANTILLA)
                    .contains(&equipo.jugadores.len()),
                "{}: {} jugadores",
                equipo.id,
                equipo.jugadores.len()
            );
            for posicion in [Position::POR, Position::DEF, Position::MED, Position::DEL] {
                assert!(
                    contar_posicion(equipo, posicion) >= minimo_por_posicion(posicion),
                    "{} en {:?}",
                    equipo.id,
                    posicion
                );
            }
            assert!(equipo.presupuesto_fichajes >= 0.0, "{}", equipo.id);
            assert!(
                masa_salarial(equipo) <= equipo.tope_salarial + 0.001,
                "{}: masa {} > tope {}",
                equipo.id,
                masa_salarial(equipo),
                equipo.tope_salarial
            );
        }
    }

    #[test]
    fn el_mismo_seed_da_el_mismo_fichaje() {
        let comprar_con_seed = |seed: u32| {
            let mut season = temporada(seed, "rma");
            sin_movimientos_ia(&mut season);
            let usuario = equipo_mut(&mut season, "rma");
            usuario.presupuesto_fichajes = 10_000.0;
            usuario.tope_salarial = 10_000.0;
            let (_, objetivo) = primer_jugador_ajeno(&season);
            buy_player(&mut season, &objetivo.id)
        };

        assert_eq!(comprar_con_seed(123), comprar_con_seed(123));
    }
}
