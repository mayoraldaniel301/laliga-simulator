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
}
