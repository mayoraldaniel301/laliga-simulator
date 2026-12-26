// Calibración: simula 100 temporadas completas y saca las medias.
// Uso: cargo run --release --example calibrar --manifest-path engine/Cargo.toml
use engine::models::Team;
use engine::season::{calculate_standings, create_season, play_to_end};

fn main() {
    let equipos: Vec<Team> =
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap();
    let temporadas = 100u32;
    let mut goles = 0u64;
    let mut partidos = 0u64;
    let mut victorias_local = 0u64;
    let mut empates = 0u64;
    let mut campeon_puntos = 0u64;
    let mut subcampeon_puntos = 0u64;
    let mut tercero_puntos = 0u64;
    let mut descenso_puntos = 0u64; // 18.º clasificado (primero que desciende)
    let mut colista_puntos = 0u64;
    let mut tarjetas = 0u64;
    let mut rojas = 0u64;
    let mut corners = 0u64;
    let mut posesion_local = 0u64;
    let mut maximos = 0u32;
    let mut minimos = 999u32;
    let mut campeones = std::collections::BTreeMap::<String, u32>::new();

    for seed in 0..temporadas {
        let mut season = create_season(equipos.clone(), seed);
        play_to_end(&mut season);
        let tabla = calculate_standings(&season);
        campeon_puntos += tabla[0].puntos as u64;
        subcampeon_puntos += tabla[1].puntos as u64;
        tercero_puntos += tabla[2].puntos as u64;
        descenso_puntos += tabla[17].puntos as u64;
        colista_puntos += tabla[19].puntos as u64;
        *campeones.entry(tabla[0].nombre.clone()).or_default() += 1;
        maximos = maximos.max(tabla[0].puntos);
        minimos = minimos.min(tabla[17].puntos);
        for r in &season.resultados {
            partidos += 1;
            let res = &r.resultado;
            goles += (res.goles_local + res.goles_visitante) as u64;
            if res.goles_local > res.goles_visitante {
                victorias_local += 1;
            } else if res.goles_local == res.goles_visitante {
                empates += 1;
            }
            tarjetas += (res.tarjetas_local + res.tarjetas_visitante) as u64;
            rojas += (res.rojas_local + res.rojas_visitante) as u64;
            corners += (res.corners_local + res.corners_visitante) as u64;
            posesion_local += res.posesion_local as u64;
        }
    }

    let n = temporadas as f64;
    let p = partidos as f64;
    println!("Temporadas simuladas: {temporadas}");
    println!("Goles por partido: {:.3}", goles as f64 / p);
    println!("Victorias locales: {:.1} %", victorias_local as f64 / p * 100.0);
    println!("Empates: {:.1} %", empates as f64 / p * 100.0);
    println!("Puntos del campeón: {:.1} (max {maximos})", campeon_puntos as f64 / n);
    println!("Puntos del 2.º: {:.1}", subcampeon_puntos as f64 / n);
    println!("Puntos del 3.º: {:.1}", tercero_puntos as f64 / n);
    println!("Puntos del 18.º (descenso): {:.1} (min {minimos})", descenso_puntos as f64 / n);
    println!("Puntos del colista (20.º): {:.1}", colista_puntos as f64 / n);
    println!("Tarjetas por partido: {:.2}", tarjetas as f64 / p);
    println!("Rojas por partido: {:.3}", rojas as f64 / p);
    println!("Córners por partido: {:.1}", corners as f64 / p);
    println!("Posesión media del local: {:.1} %", posesion_local as f64 / p);
    println!("Campeones por equipo:");
    let mut orden: Vec<(&String, &u32)> = campeones.iter().collect();
    orden.sort_by(|a, b| b.1.cmp(a.1));
    for (nombre, veces) in orden {
        println!("  {nombre}: {veces}");
    }
}
