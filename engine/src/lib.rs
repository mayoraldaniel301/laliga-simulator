pub mod academia;
pub mod bloque_d;
pub mod carrera;
pub mod club;
pub mod game;
pub mod market;
pub mod match_engine;
pub mod modos;
pub mod models;
pub mod offseason;
pub mod realism;
pub mod directo;
pub mod replay;
pub mod season;
pub mod tactica;
pub mod temporada;

use wasm_bindgen::prelude::*;

/// Saluda a la persona indicada. En JavaScript se exporta como `saludar`.
#[wasm_bindgen(js_name = saludo)]
pub fn saludo(nombre: &str) -> String {
    format!("Hola, {nombre}! El motor Rust/WASM funciona.")
}

/// Suma dos números enteros.
#[wasm_bindgen]
pub fn sumar(a: u32, b: u32) -> u32 {
    a + b
}

/// Simula un partido y devuelve el resultado en JSON.
#[wasm_bindgen]
pub fn simulate_match_wasm(home_json: &str, away_json: &str, seed: u32) -> String {
    let home: models::Team =
        serde_json::from_str(home_json).expect("home_json no es un equipo válido");
    let away: models::Team =
        serde_json::from_str(away_json).expect("away_json no es un equipo válido");
    let resultado = match_engine::simulate_match(&home, &away, seed);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Crea una temporada desde el JSON de equipos y devuelve el estado en JSON.
#[wasm_bindgen]
pub fn create_season(teams_json: &str, seed: u32) -> String {
    let teams: Vec<models::Team> =
        serde_json::from_str(teams_json).expect("teams_json no es una lista de equipos válida");
    let season = season::create_season(teams, seed);
    serde_json::to_string(&season).expect("no se pudo serializar la temporada")
}

/// Simula la jornada actual y devuelve el nuevo estado en JSON.
#[wasm_bindgen]
pub fn play_matchday_wasm(state_json: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    season::play_matchday(&mut season);
    serde_json::to_string(&season).expect("no se pudo serializar la temporada")
}

/// Simula la temporada hasta el final y devuelve el estado en JSON.
#[wasm_bindgen]
pub fn play_to_end_wasm(state_json: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    season::play_to_end(&mut season);
    serde_json::to_string(&season).expect("no se pudo serializar la temporada")
}

/// Devuelve la clasificación ordenada en JSON.
#[wasm_bindgen]
pub fn get_standings(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let standings = season::calculate_standings(&season);
    serde_json::to_string(&standings).expect("no se pudo serializar la clasificación")
}

/// Lista el mercado según los filtros JSON y devuelve la lista en JSON.
#[wasm_bindgen]
pub fn list_market(state_json: &str, filtros_json: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let filtros: market::MarketFilters =
        serde_json::from_str(filtros_json).expect("filtros_json no es válido");
    market::aplicar_fichajes_ia(&mut season);
    let lista = market::list_market(&season, &filtros);
    serde_json::to_string(&lista).expect("no se pudo serializar el mercado")
}

/// Compra un jugador para el equipo del usuario; devuelve TransferResult en JSON.
#[wasm_bindgen]
pub fn buy_player(state_json: &str, player_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = market::buy_player(&mut season, player_id);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Vende un jugador del usuario a la IA; devuelve TransferResult en JSON.
#[wasm_bindgen]
pub fn sell_player(state_json: &str, player_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = market::sell_player(&mut season, player_id);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Devuelve el estado de la plantilla del usuario en JSON.
#[wasm_bindgen]
pub fn get_squad_status(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let estado = market::squad_status(&season);
    serde_json::to_string(&estado).expect("no se pudo serializar el estado de la plantilla")
}

/// Devuelve forma, cansancio y lesión de un jugador en JSON.
#[wasm_bindgen]
pub fn get_player_condition(state_json: &str, player_id: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    match realism::condicion_jugador(&season, player_id) {
        Some(condicion) => {
            serde_json::to_string(&condicion).expect("no se pudo serializar la condición")
        }
        None => serde_json::json!({ "error": format!("No se encuentra al jugador {player_id}.") })
            .to_string(),
    }
}

/// Devuelve los lesionados de un equipo en JSON.
#[wasm_bindgen]
pub fn get_injuries(state_json: &str, team_id: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let lesionados = realism::lesiones_de_equipo(&season, team_id);
    serde_json::to_string(&lesionados).expect("no se pudo serializar las lesiones")
}

/// Devuelve el resumen de la temporada en JSON.
#[wasm_bindgen]
pub fn get_season_summary(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resumen = offseason::season_summary(&season);
    serde_json::to_string(&resumen).expect("no se pudo serializar el resumen")
}

/// Arranca la siguiente temporada y devuelve el nuevo estado en JSON.
#[wasm_bindgen]
pub fn start_next_season(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let siguiente = offseason::start_next_season(&season);
    serde_json::to_string(&siguiente).expect("no se pudo serializar la temporada")
}

/// Cambia la táctica del equipo del usuario y devuelve la temporada en JSON.
#[wasm_bindgen]
pub fn set_tactics(state_json: &str, formacion: &str, estilo: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    if !models::FORMACIONES.contains(&formacion) || !models::ESTILOS.contains(&estilo) {
        return serde_json::to_string(&season).expect("no se pudo serializar la temporada");
    }
    if let Some(equipo) = season
        .equipos
        .iter_mut()
        .find(|t| t.id == season.equipo_usuario_id)
    {
        equipo.formacion = formacion.to_string();
        equipo.estilo = estilo.to_string();
    }
    serde_json::to_string(&season).expect("no se pudo serializar la temporada")
}

/// Resuelve la decisión pendiente con la opción elegida y devuelve la
/// temporada actualizada en JSON.
#[wasm_bindgen]
pub fn resolve_decision(state_json: &str, opcion_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    game::resolver_decision(&mut season, opcion_id);
    serde_json::to_string(&season).expect("no se pudo serializar la temporada")
}

/// Genera la cantera del equipo del usuario si está vacía.
#[wasm_bindgen]
pub fn init_cantera(state_json: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    academia::asegurar_cantera(&mut season);
    serde_json::to_string(&season).expect("no se pudo serializar la temporada")
}

/// Sube un canterano al primer equipo.
#[wasm_bindgen]
pub fn promote_youth(state_json: &str, youth_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = academia::promote_youth(&mut season, youth_id);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Cede a un jugador a otro equipo hasta el final de la temporada.
#[wasm_bindgen]
pub fn loan_player(state_json: &str, player_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = academia::loan_player(&mut season, player_id);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Envía un ojeador con filtros de posición, edad máxima y potencial mínimo.
#[wasm_bindgen]
pub fn send_scout(state_json: &str, posicion: &str, edad_maxima: u32, potencial_minimo: u32) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = academia::send_scout(&mut season, posicion, edad_maxima, potencial_minimo);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Aplica los movimientos de la IA y genera las ofertas de la ventana
/// actual (llamar al abrir el mercado, tras simular o al cargar partida).
#[wasm_bindgen]
pub fn refresh_window(state_json: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    market::aplicar_fichajes_ia(&mut season);
    crate::carrera::asegurar_objetivos(&mut season);
    serde_json::to_string(&season).expect("no se pudo serializar la temporada")
}

/// Devuelve el estado completo de Carrera (objetivos, confianza, vestuario,
/// prensa y salón de la fama) en JSON.
#[wasm_bindgen]
pub fn get_carrera(state_json: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    crate::carrera::asegurar_objetivos(&mut season);
    let vista = crate::carrera::vista_carrera(&season);
    serde_json::to_string(&vista).expect("no se pudo serializar la carrera")
}

/// Responde a la rueda de prensa pendiente y devuelve la temporada en JSON.
#[wasm_bindgen]
pub fn responder_prensa(state_json: &str, opcion_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let nueva = crate::carrera::responder_prensa(&mut season, opcion_id);
    serde_json::to_string(&nueva).expect("no se pudo serializar la temporada")
}

/// Acepta la oferta de otro club y devuelve la temporada en JSON.
#[wasm_bindgen]
pub fn aceptar_oferta_club(state_json: &str, equipo_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let nueva = crate::carrera::aceptar_oferta_club(&mut season, equipo_id);
    serde_json::to_string(&nueva).expect("no se pudo serializar la temporada")
}

/// Devuelve el informe del próximo rival en JSON (o null si no hay partido).
#[wasm_bindgen]
pub fn informe_rival(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let informe = crate::tactica::informe_rival(&season);
    serde_json::to_string(&informe).expect("no se pudo serializar el informe")
}

/// Guarda el plan de partido para el próximo encuentro y devuelve la temporada.
#[wasm_bindgen]
pub fn set_plan_partido(state_json: &str, plan: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let nueva = crate::tactica::elegir_plan(&mut season, plan);
    serde_json::to_string(&nueva).expect("no se pudo serializar la temporada")
}

/// Guarda la pizarra avanzada del equipo del usuario y devuelve la temporada.
#[wasm_bindgen]
pub fn set_pizarra(state_json: &str, pizarra_json: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let pizarra: crate::tactica::Pizarra =
        serde_json::from_str(pizarra_json).expect("pizarra_json no es una pizarra válida");
    let nueva = crate::tactica::fijar_pizarra(&mut season, &pizarra);
    serde_json::to_string(&nueva).expect("no se pudo serializar la temporada")
}

/// Aplica un cambio y/o ajuste táctico en directo sobre el último partido
/// del usuario y devuelve la temporada.
#[wasm_bindgen]
pub fn ajustar_partido_directo(
    state_json: &str,
    minuto: u32,
    sale_id: &str,
    entra_id: &str,
    ajuste: &str,
) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let nueva = crate::directo::aplicar_ajuste_directo(&mut season, minuto, sale_id, entra_id, ajuste);
    serde_json::to_string(&nueva).expect("no se pudo serializar la temporada")
}

/// Devuelve la repetición 2D del último partido del usuario en JSON (o null).
#[wasm_bindgen]
pub fn replay_partido(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let replay = crate::replay::replay_partido(&season);
    serde_json::to_string(&replay).expect("no se pudo serializar la repetición")
}

/// Devuelve el estado del club (cuerpo técnico, lesiones y entrenamiento).
#[wasm_bindgen]
pub fn get_club(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let vista = crate::club::club_vista(&season);
    serde_json::to_string(&vista).expect("no se pudo serializar la vista del club")
}

/// Contrata o mejora un rol del cuerpo técnico y devuelve la temporada.
#[wasm_bindgen]
pub fn mejorar_staff(state_json: &str, rol: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let nueva = crate::club::mejorar_staff(&mut season, rol);
    serde_json::to_string(&nueva).expect("no se pudo serializar la temporada")
}

/// Fija o quita el foco de entrenamiento de un jugador joven.
#[wasm_bindgen]
pub fn fijar_entrenamiento(state_json: &str, jugador_id: &str, foco: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let nueva = crate::club::fijar_entrenamiento(&mut season, jugador_id, foco);
    serde_json::to_string(&nueva).expect("no se pudo serializar la temporada")
}

/// Fija o quita el mentor de un jugador joven.
#[wasm_bindgen]
pub fn fijar_mentor(state_json: &str, jugador_id: &str, mentor_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let nueva = crate::club::fijar_mentor(&mut season, jugador_id, mentor_id);
    serde_json::to_string(&nueva).expect("no se pudo serializar la temporada")
}

/// Vista del mercado avanzado: agentes, recompra y reventas (Bloque D, D1).
#[wasm_bindgen]
pub fn get_mercado_extra(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let vista = crate::bloque_d::mercado_extra_vista(&season);
    serde_json::to_string(&vista).expect("no se pudo serializar el mercado extra")
}

/// Contrata un agente (Bloque D, D1).
#[wasm_bindgen]
pub fn contratar_agente(state_json: &str, agente_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = crate::bloque_d::contratar_agente(&mut season, agente_id);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Ejecuta una cláusula de recompra (Bloque D, D1).
#[wasm_bindgen]
pub fn ejecutar_recompra(state_json: &str, jugador_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = crate::bloque_d::ejecutar_recompra(&mut season, jugador_id);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Propone un trueque: jugador propio + dinero por un jugador rival (Bloque D, D1).
#[wasm_bindgen]
pub fn ejecutar_trueque(state_json: &str, sale_id: &str, entra_id: &str, dinero: f64) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = crate::bloque_d::ejecutar_trueque(&mut season, sale_id, entra_id, dinero);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Vista de inversiones en estadio y ciudad deportiva (Bloque D, D2).
#[wasm_bindgen]
pub fn get_inversiones(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let vista = crate::bloque_d::inversiones_vista(&season);
    serde_json::to_string(&vista).expect("no se pudo serializar las inversiones")
}

/// Inicia una obra de estadio o ciudad deportiva (Bloque D, D2).
#[wasm_bindgen]
pub fn invertir_obra(state_json: &str, tipo: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = crate::bloque_d::invertir_obra(&mut season, tipo);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Vista de la selección nacional: convocatorias e historial (Bloque D, D3).
#[wasm_bindgen]
pub fn get_seleccion(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let vista = crate::bloque_d::seleccion_vista(&season);
    serde_json::to_string(&vista).expect("no se pudo serializar la selección")
}

/// Vista de las otras ligas europeas (Premier, Serie A, Bundesliga y
/// Ligue 1) con datos estimados (Bloque D, D4).
#[wasm_bindgen]
pub fn get_ligas(state_json: &str) -> String {
    let season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let vista = crate::bloque_d::ligas_vista(&season.idioma);
    serde_json::to_string(&vista).expect("no se pudo serializar las ligas")
}

/// Aplica entrenador, dificultad y modo de juego a la temporada (Bloque G).
#[wasm_bindgen]
pub fn configurar_carrera(
    state_json: &str,
    nombre: &str,
    nacionalidad: &str,
    dificultad: &str,
    modo: &str,
) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = crate::modos::configurar_carrera(&mut season, nombre, nacionalidad, dificultad, modo);
    serde_json::to_string(&resultado).expect("no se pudo serializar la temporada")
}

/// Juega la ronda actual del torneo rápido de 16 (Bloque G).
#[wasm_bindgen]
pub fn jugar_torneo(state_json: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = crate::modos::jugar_torneo(&mut season);
    serde_json::to_string(&resultado).expect("no se pudo serializar la temporada")
}

/// Paga la cláusula de rescisión de un jugador y lo ficha.
#[wasm_bindgen]
pub fn buy_release_clause(state_json: &str, player_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = market::buy_release_clause(&mut season, player_id);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Acepta una oferta de la IA por un jugador del usuario.
#[wasm_bindgen]
pub fn accept_offer(state_json: &str, offer_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = temporada::accept_offer(&mut season, offer_id);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Rechaza una oferta de la IA por un jugador del usuario.
#[wasm_bindgen]
pub fn reject_offer(state_json: &str, offer_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = temporada::reject_offer(&mut season, offer_id);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Ficha a un candidato encontrado por un ojeador.
#[wasm_bindgen]
pub fn sign_scout(state_json: &str, scout_id: &str, candidate_id: &str) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = academia::sign_scout(&mut season, scout_id, candidate_id);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Oferta de renovación de contrato (salario anual en M€ y años).
#[wasm_bindgen]
pub fn renew_contract(state_json: &str, player_id: &str, salario_ofrecido: f64, anos: u32) -> String {
    let mut season: season::Season =
        serde_json::from_str(state_json).expect("state_json no es una temporada válida");
    let resultado = academia::renew_contract(&mut season, player_id, salario_ofrecido, anos);
    serde_json::to_string(&resultado).expect("no se pudo serializar el resultado")
}

/// Parsea el JSON de equipos y devuelve cuántos equipos se han cargado.
#[wasm_bindgen]
pub fn parse_teams(json: &str) -> Result<usize, JsValue> {
    let teams: Vec<models::Team> =
        serde_json::from_str(json).map_err(|e| JsValue::from_str(&e.to_string()))?;
    Ok(teams.len())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saludo_con_nombre() {
        assert_eq!(
            saludo("Mundo"),
            "Hola, Mundo! El motor Rust/WASM funciona."
        );
    }

    #[test]
    fn suma_dos_numeros() {
        assert_eq!(sumar(2, 3), 5);
        assert_eq!(sumar(0, 0), 0);
    }

    #[test]
    fn datos_2026_27_coherentes() {
        let equipos: Vec<models::Team> =
            serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap();
        assert_eq!(equipos.len(), 20);
        let ids: Vec<&str> = equipos.iter().map(|t| t.id.as_str()).collect();
        for id in ["mal", "rac", "dep"] {
            assert!(ids.contains(&id), "falta el ascendido {id}");
        }
        for id in ["gir", "mll", "ovi"] {
            assert!(!ids.contains(&id), "sigue el descendido {id}");
        }
        let mut total = 0;
        let mut ficticios = 0;
        let mut maximo = 0;
        for equipo in &equipos {
            assert_eq!(equipo.jugadores.len(), 22, "{}", equipo.id);
            assert!(!equipo.estadio.is_empty(), "{}", equipo.id);
            assert!(equipo.aforo >= 5000, "{}", equipo.id);
            assert!(!equipo.patrocinador.is_empty(), "{}", equipo.id);
            assert!(equipo.color_secundario.starts_with('#'), "{}", equipo.id);
            assert!(!equipo.camiseta_local_principal.is_empty(), "{}", equipo.id);
            assert!(!equipo.camiseta_visitante_principal.is_empty(), "{}", equipo.id);
            let mut dorsales = std::collections::BTreeSet::new();
            for j in &equipo.jugadores {
                assert!(!j.nacionalidad.is_empty(), "{}", j.id);
                assert!((1..=25).contains(&j.dorsal), "{} dorsal {}", j.id, j.dorsal);
                assert!(dorsales.insert(j.dorsal), "{} dorsal repetido {}", equipo.id, j.dorsal);
                assert!(
                    (50..=92).contains(&j.valoracion_general),
                    "{} valoración {}",
                    j.id,
                    j.valoracion_general
                );
                total += 1;
                if j.ficticio {
                    ficticios += 1;
                }
                maximo = maximo.max(j.valoracion_general);
            }
            let titulares = equipo
                .jugadores
                .iter()
                .filter(|j| j.valoracion_general >= 72)
                .count();
            assert!(titulares >= 11, "{}: solo {titulares} titulares", equipo.id);
        }
        assert_eq!(total, 440);
        assert!(ficticios >= 1);
        assert!(maximo >= 90, "las estrellas deben llegar a 90-92: {maximo}");
        let rma = equipos.iter().find(|t| t.id == "rma").unwrap();
        assert!(rma
            .jugadores
            .iter()
            .filter(|j| j.valoracion_general >= 85)
            .count()
            >= 3);
        // Los ascendidos son los equipos más débiles.
        let debiles: Vec<&str> = {
            let mut orden: Vec<&models::Team> = equipos.iter().collect();
            orden.sort_by_key(|t| t.nivel_general);
            orden.iter().take(3).map(|t| t.id.as_str()).collect()
        };
        let ascendidos = ["mal", "rac", "dep"];
        assert!(ascendidos.iter().all(|id| debiles.contains(id)));
    }

    #[test]
    fn parsea_un_equipo() {
        let json = r##"[{"id":"rma","nombre":"Real Madrid","nombreCorto":"RMA","colorPrincipal":"#FFFFFF","presupuestoFichajes":120,"topeSalarial":330,"nivelGeneral":91,"jugadores":[{"id":"rma-mbappe","nombre":"Mbappé","posicion":"DEL","edad":27,"valoracionGeneral":94,"ritmo":97,"tiro":95,"pase":86,"regate":95,"defensa":40,"fisico":82,"valorMercado":180,"salarioAnual":22,"anosContratoRestantes":4}]}]"##;
        assert_eq!(parse_teams(json), Ok(1));
    }
}
