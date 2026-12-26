// Construye src/data/teams.json para LaLiga 2026-27 a partir de los datos
// anteriores y de las plantillas investigadas. Uso: node scripts/construir-datos-2026.mjs
// Las fuentes y el carácter (real / estimado / ficticio) de cada dato están
// en docs/DATOS.md.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ruta = resolve(raiz, "src/data/teams.json");
const anteriores = JSON.parse(readFileSync(ruta, "utf8"));

function hash(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function r1(n) {
  return Math.round(n * 10) / 10;
}
function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

const META = {
  rma: { nombre: "Real Madrid", corto: "RMA", ciudad: "Madrid", cp: "#FFFFFF", cs: "#00529F", pat: "llano", cv: "#111827", cvs: "#FEBE10", patv: "llano", estadio: "Santiago Bernabéu", aforo: 79000, patrocinador: "Emirates", forma: "escudo" },
  bar: { nombre: "FC Barcelona", corto: "BAR", ciudad: "Barcelona", cp: "#A50044", cs: "#004D98", pat: "franjas", cv: "#F5C46B", cvs: "#A50044", patv: "llano", estadio: "Spotify Camp Nou", aforo: 62652, patrocinador: "Spotify", forma: "escudo" },
  atm: { nombre: "Atlético de Madrid", corto: "ATM", ciudad: "Madrid", cp: "#CB3524", cs: "#FFFFFF", pat: "franjas", cv: "#0B1F3A", cvs: "#CB3524", patv: "llano", estadio: "Riyadh Air Metropolitano", aforo: 70692, patrocinador: "Riyadh Air", forma: "escudo" },
  ath: { nombre: "Athletic Club", corto: "ATH", ciudad: "Bilbao", cp: "#EE2523", cs: "#FFFFFF", pat: "franjas", cv: "#1B1B1B", cvs: "#EE2523", patv: "llano", estadio: "San Mamés", aforo: 53331, patrocinador: "Kutxabank", forma: "escudo" },
  bet: { nombre: "Real Betis", corto: "BET", ciudad: "Sevilla", cp: "#00954C", cs: "#FFFFFF", pat: "franjas", cv: "#FFFFFF", cvs: "#00954C", patv: "franjas", estadio: "La Cartuja", aforo: 70000, patrocinador: "Estrella de Levante", forma: "rombo" },
  vil: { nombre: "Villarreal CF", corto: "VIL", ciudad: "Villarreal", cp: "#FFE667", cs: "#005187", pat: "llano", cv: "#005187", cvs: "#FFE667", patv: "llano", estadio: "Estadio de la Cerámica", aforo: 21332, patrocinador: "Joma", forma: "escudo" },
  rso: { nombre: "Real Sociedad", corto: "RSO", ciudad: "San Sebastián", cp: "#0067B1", cs: "#FFFFFF", pat: "franjas", cv: "#FFFFFF", cvs: "#0067B1", patv: "banda", estadio: "Reale Arena", aforo: 39313, patrocinador: "Fagor", forma: "bandera" },
  cel: { nombre: "Celta de Vigo", corto: "CEL", ciudad: "Vigo", cp: "#8AC3EE", cs: "#FFFFFF", pat: "llano", cv: "#1B3C73", cvs: "#8AC3EE", patv: "banda", estadio: "ABANCA Balaídos", aforo: 23000, patrocinador: "Estrella Galicia", forma: "escudo" },
  sev: { nombre: "Sevilla FC", corto: "SEV", ciudad: "Sevilla", cp: "#FFFFFF", cs: "#D71920", pat: "llano", cv: "#D71920", cvs: "#FFFFFF", patv: "llano", estadio: "Ramón Sánchez-Pizjuán", aforo: 43883, patrocinador: "Nautalia", forma: "escudo" },
  val: { nombre: "Valencia CF", corto: "VAL", ciudad: "Valencia", cp: "#FFFFFF", cs: "#111111", pat: "llano", cv: "#F18E00", cvs: "#111111", patv: "llano", estadio: "Mestalla", aforo: 49430, patrocinador: "Sail GP", forma: "escudo" },
  ray: { nombre: "Rayo Vallecano", corto: "RAY", ciudad: "Madrid", cp: "#FFFFFF", cs: "#E53027", pat: "banda", cv: "#1A1A1A", cvs: "#E53027", patv: "llano", estadio: "Estadio de Vallecas", aforo: 14708, patrocinador: "Cedilla", forma: "escudo" },
  osa: { nombre: "CA Osasuna", corto: "OSA", ciudad: "Pamplona", cp: "#D91A2A", cs: "#0A2F6B", pat: "llano", cv: "#0A2F6B", cvs: "#D91A2A", patv: "llano", estadio: "El Sadar", aforo: 23576, patrocinador: "Veratad", forma: "escudo" },
  ala: { nombre: "Deportivo Alavés", corto: "ALA", ciudad: "Vitoria-Gasteiz", cp: "#0761AF", cs: "#FFFFFF", pat: "franjas", cv: "#FFFFFF", cvs: "#0761AF", patv: "llano", estadio: "Mendizorrotza", aforo: 19840, patrocinador: "Powder", forma: "escudo" },
  get: { nombre: "Getafe CF", corto: "GET", ciudad: "Getafe", cp: "#005999", cs: "#FFFFFF", pat: "llano", cv: "#FFFFFF", cvs: "#005999", patv: "banda", estadio: "Coliseum", aforo: 10000, patrocinador: "Tecnocasa", forma: "circulo" },
  esp: { nombre: "RCD Espanyol", corto: "ESP", ciudad: "Cornellà de Llobregat", cp: "#FFFFFF", cs: "#007FC8", pat: "franjas", cv: "#007FC8", cvs: "#FFFFFF", patv: "llano", estadio: "RCDE Stadium", aforo: 40500, patrocinador: "Rade", forma: "circulo" },
  elc: { nombre: "Elche CF", corto: "ELC", ciudad: "Elche", cp: "#FFFFFF", cs: "#006B3F", pat: "franjas", cv: "#006B3F", cvs: "#FFFFFF", patv: "llano", estadio: "Martínez Valero", aforo: 31388, patrocinador: "Giw", forma: "escudo" },
  lev: { nombre: "Levante UD", corto: "LEV", ciudad: "Valencia", cp: "#B4053A", cs: "#004B9B", pat: "franjas", cv: "#004B9B", cvs: "#B4053A", patv: "llano", estadio: "Ciutat de València", aforo: 26354, patrocinador: "Beker", forma: "bandera" },
  dep: { nombre: "RC Deportivo", corto: "DEP", ciudad: "A Coruña", cp: "#FFFFFF", cs: "#1B6BB0", pat: "franjas", cv: "#1B6BB0", cvs: "#FFFFFF", patv: "llano", estadio: "Riazor", aforo: 32490, patrocinador: "Estrella Galicia", forma: "escudo", nuevo: true },
  rac: { nombre: "Racing Santander", corto: "RAC", ciudad: "Santander", cp: "#FFFFFF", cs: "#007A33", pat: "franjas", cv: "#007A33", cvs: "#FFFFFF", patv: "llano", estadio: "El Sardinero", aforo: 22514, patrocinador: "Banco Santander", forma: "escudo", nuevo: true },
  mal: { nombre: "Málaga CF", corto: "MAL", ciudad: "Málaga", cp: "#FFFFFF", cs: "#1C5FA8", pat: "franjas", cv: "#1C5FA8", cvs: "#FFFFFF", patv: "llano", estadio: "La Rosaleda", aforo: 30044, patrocinador: "Sabor a Málaga", forma: "bandera", nuevo: true },
};

// Fichajes de verano 2026 verificados en LaLiga/clubes (ver docs/DATOS.md).
// [nombre, posicion, edad, nacionalidad, valoracionObjetivo]
const FICHAJES = {
  bar: [["Rodri", "MED", 30, "ESP", 91], ["Anthony Gordon", "DEL", 25, "ENG", 86], ["Karim Adeyemi", "DEL", 24, "GER", 84], ["João Cancelo", "DEF", 32, "POR", 82], ["Gabriel Jesus", "DEL", 29, "BRA", 84], ["Dominik Livaković", "POR", 31, "CRO", 81]],
  rma: [["Yan Diomandé", "DEL", 19, "CIV", 82], ["Marc Cucurella", "DEF", 28, "ESP", 85], ["Bernardo Silva", "MED", 32, "POR", 88], ["Ibrahima Konaté", "DEF", 27, "FRA", 87], ["Denzel Dumfries", "DEF", 30, "NED", 84], ["Carlos Espí", "DEL", 21, "ESP", 79]],
  atm: [["Kang In-Lee", "DEL", 25, "KOR", 85], ["Alejandro Grimaldo", "DEF", 31, "ESP", 86], ["Morten Hjulmand", "MED", 27, "DEN", 85], ["Cristian Romero", "DEF", 28, "ARG", 87], ["Jonathan David", "DEL", 26, "CAN", 85]],
  bet: [["Troy Parrott", "DEL", 24, "IRL", 82], ["Diego Conde", "POR", 27, "ESP", 80], ["Facundo Bernal", "MED", 23, "URU", 76], ["Fran García", "DEF", 27, "ESP", 80], ["Dani Ceballos", "MED", 30, "ESP", 82]],
  vil: [["Nathan Saliba", "MED", 22, "CAN", 77], ["Péter Gulácsi", "POR", 36, "HUN", 80]],
  rso: [["Héctor Fort", "DEF", 20, "ESP", 78], ["Mamadou Sarr", "DEF", 21, "SEN", 78], ["Jon Martín", "DEF", 20, "ESP", 76]],
  cel: [["S. Cáceres", "DEF", 27, "URU", 78], ["Couhaib", "DEL", 24, "MAR", 77], ["Altay Bayındır", "POR", 28, "TUR", 80], ["Faye", "DEF", 22, "SEN", 76], ["Febas", "MED", 30, "ESP", 78], ["Javi Galán", "DEF", 31, "ESP", 78]],
  sev: [["Youssouf Fofana", "MED", 27, "FRA", 82], ["Stassin", "DEL", 21, "BEL", 78]],
  val: [["Elliott", "MED", 23, "ENG", 82], ["Maffeo", "DEF", 29, "ESP", 80], ["Aliou Dieng", "MED", 26, "MLI", 76], ["Justin de Haas", "DEF", 26, "NED", 76]],
  ray: [["Emil Audero", "POR", 29, "ITA", 78], ["Adrià Pedrosa", "DEF", 28, "ESP", 78], ["Rayane Belaid", "DEL", 21, "FRA", 76]],
  osa: [["Jonathan Dubasin", "DEL", 26, "BEL", 78]],
  ala: [["Mikel Rodríguez", "MED", 21, "ESP", 72]],
  get: [["Enes Ünal", "DEL", 29, "TUR", 79], ["Johan Mojica", "DEF", 33, "COL", 77], ["Martín Satriano", "DEL", 25, "URU", 77], ["Mangala", "DEF", 35, "FRA", 76], ["Gudelj", "MED", 35, "SRB", 78]],
  elc: [["Thomas Lemar", "MED", 30, "FRA", 80], ["Rubén Sánchez", "DEF", 25, "ESP", 76], ["Kevin Lomonaco", "DEF", 24, "ARG", 76], ["Javi Morcillo", "MED", 21, "ESP", 74]],
  ath: [["Beñat Gerenabarrena", "MED", 22, "ESP", 74]],
};

// Plantillas investigadas de los tres ascendidos (páginas oficiales de los
// clubes, ver docs/DATOS.md). Los datos que no constan se marcan estimados.
const ASCENDIDOS = {
  mal: {
    POR: ["A. Herrero", "Carlos López"],
    DEF: ["C. Puga", "Einar", "Pastor", "Salinas", "Recio", "Murillo", "F. Calero", "Aznou"],
    MED: ["Cajuste", "Ramón", "Dotor", "D. Larrubia", "Dani Lorenzo", "Izan M.", "Aarón Ochoa"],
    DEL: ["Haitam", "Chupe", "Joaquín", "Jauregi", "Lobete"],
  },
  rac: {
    POR: ["Eriksson", "Agirrezabala"],
    DEF: ["Mantilla", "Aarón", "Manu Hernando", "Pablo Ramón", "Facu", "Salinas", "Pedro Felipe", "Belocian"],
    MED: ["Íñigo", "André Almeida", "Maguette", "Prati", "Canales", "Iván Martín"],
    DEL: ["Guliashvili", "Arana", "Vicente", "Andrés Martín", "Villalibre", "Iker Luque"],
  },
  dep: {
    POR: ["Germán Parreño", "Leo Román"],
    DEF: ["Adrià Altimira", "Arnau Comas", "Lucas Noubi", "Dani Barcia", "Giacomo Quagliata", "Angeliño", "José María Giménez", "Ximo Navarro"],
    MED: ["Marc Casadó", "Diego Villares", "R. Rodríguez", "Lorenzo Amatucci", "Jonathan Asp Jensen", "Mario Soriano"],
    DEL: ["Aubameyang", "Eddahchouri", "Yeremay Hernández", "David Mella", "Adama Traoré"],
  },
};

// Nombres y datos conocidos de jugadores de los ascendidos (estimado si no consta).
const CONOCIDOS = {
  "Aubameyang": [37, "GAB"], "Adama Traoré": [30, "ESP"], "José María Giménez": [31, "URU"],
  "Angeliño": [29, "ESP"], "Marc Casadó": [23, "ESP"], "Yeremay Hernández": [23, "ESP"],
  "David Mella": [21, "ESP"], "Leo Román": [25, "ESP"], "André Almeida": [26, "POR"],
  "Villalibre": [28, "ESP"], "Canales": [35, "ESP"], "Arana": [25, "ESP"], "Belocian": [23, "FRA"],
  "Aznou": [20, "MAR"], "Cajuste": [26, "SWE"], "Dotor": [25, "ESP"], "Dani Lorenzo": [23, "ESP"],
  "Larrubia": [24, "ESP"], "Haitam": [25, "MAR"], "Chupe": [26, "ESP"],
};

const NACIONALIDAD_CONOCIDA = {
  "Courtois": "BEL", "Mbappé": "FRA", "Vinícius": "BRA", "Bellingham": "ENG", "Rüdiger": "GER",
  "Alexander-Arnold": "ENG", "Valverde": "URU", "Camavinga": "FRA", "Tchouaméni": "FRA",
  "Rodrygo": "BRA", "Arda Güler": "TUR", "Mendy": "FRA", "Huijsen": "ESP", "Carvajal": "ESP",
  "Ter Stegen": "GER", "Koundé": "FRA", "Cubarsí": "ESP", "Lamine Yamal": "ESP", "Pedri": "ESP",
  "Gavi": "ESP", "Raphinha": "BRA", "Lewandowski": "POL", "Balde": "ESP", "Araújo": "URU",
  "Oblak": "SVN", "Griezmann": "FRA", "Julián Álvarez": "ARG", "Koke": "ESP", "Llorente": "ESP",
  "Unai Simón": "ESP", "Iñaki Williams": "GHA", "Nico Williams": "ESP", "Sancet": "ESP",
  "Vivian": "ESP", "Remiro": "ESP", "Oyarzabal": "ESP", "Kubo": "JPN", "Zubimendi": "ESP",
  "Nyland": "NOR", "Dmitrievski": "MKD", "Batalla": "ARG", "Sergio Herrera": "ESP",
  "Sivera": "ESP", "Soria": "ESP", "Dmitrović": "SRB", "Dituro": "ARG", "Radu": "ROU",
  "Vallés": "ESP", "Luiz Júnior": "BRA", "Gazzaniga": "ARG", "Budimir": "CRO", "Ayoze": "ESP",
  "Isco": "ESP", "Lo Celso": "ARG", "Vitor Roque": "BRA", "Abde": "MAR", "Fornals": "ESP",
  "Parejo": "ESP", "Gerard Moreno": "ESP", "Ilias": "MAR", "Aimar Oroz": "ESP",
};

const POSICIONES = ["POR", "DEF", "MED", "DEL"];
const MINIMOS = { POR: 2, DEF: 7, MED: 7, DEL: 5 };

function atributos(posicion, ovr, seed) {
  const h = hash(seed);
  const j = (k) => ((h >> (k * 3)) % 5) - 2;
  const v = ovr;
  const c = (x, k) => clamp(Math.round(x + j(k)), 1, 99);
  if (posicion === "POR") return { ritmo: c(v - 45, 0), tiro: 15, pase: c(v - 5, 1), regate: c(v - 35, 2), defensa: c(v + 2, 3), fisico: c(v + 1, 4) };
  if (posicion === "DEF") return { ritmo: c(v - 4, 0), tiro: c(v - 25, 1), pase: c(v - 3, 2), regate: c(v - 12, 3), defensa: c(v + 3, 4), fisico: c(v + 1, 0) };
  if (posicion === "MED") return { ritmo: c(v - 3, 0), tiro: c(v - 10, 1), pase: c(v + 3, 2), regate: c(v, 3), defensa: c(v - 6, 4), fisico: c(v - 4, 1) };
  return { ritmo: c(v + 3, 0), tiro: c(v + 3, 1), pase: c(v - 5, 2), regate: c(v + 2, 3), defensa: c(v - 25, 4), fisico: c(v - 2, 0) };
}

function valorDeMercado(ovr, edad, seed) {
  const h = hash(seed);
  const base = Math.pow(Math.max(0, ovr - 45), 2.05) / 42;
  const factorEdad = edad <= 21 ? 1.35 : edad <= 25 ? 1.15 : edad <= 30 ? 1.0 : edad <= 33 ? 0.6 : 0.25;
  const jitter = 0.85 + ((h % 31) / 100);
  return r1(Math.max(0.3, base * factorEdad * jitter));
}

function bloquesEquipo(calidad, esAscendido) {
  // Devuelve 22 valoraciones objetivo coherentes por bloques.
  // Estrellas 85-92 solo en equipos grandes; titulares 72-84; suplentes 60-72; cantera 50-65.
  const q = calidad;
  if (esAscendido) {
    return [77, 76, 75, 74, 73, 72, 72, 72, 72, 72, 72, 62, 61, 60, 60, 59, 58, 64, 61, 58, 55, 52];
  }
  const top = [clamp(q + 3, 78, 92), clamp(q + 2, 78, 91), clamp(q + 1, 78, 90)];
  const titulares = [];
  const tTop = clamp(q - 5, 73, 84);
  const tBot = clamp(q - 8, 72, 80);
  for (let i = 0; i < 8; i++) titulares.push(Math.round(tTop + ((tBot - tTop) * i) / 7));
  const suplentes = [];
  const sTop = clamp(q - 13, 66, 72);
  const sBot = clamp(q - 19, 60, 64);
  for (let i = 0; i < 6; i++) suplentes.push(Math.round(sTop + ((sBot - sTop) * i) / 5));
  const cantera = [];
  for (let i = 0; i < 5; i++) cantera.push(Math.round(65 - i * 3 - (90 - q) * 0.08));
  return [...top, ...titulares, ...suplentes, ...cantera];
}

function construirEquipo(meta, viejo, esAscendido) {
  const seedBase = hash(meta.corto);
  let nombres = [];
  if (esAscendido) {
    const rosters = ASCENDIDOS[meta.corto.toLowerCase()];
    const objetivo = { POR: 2, DEF: 8, MED: 7, DEL: 5 };
    for (const pos of POSICIONES) {
      const lista = rosters[pos].slice(0, objetivo[pos]);
      for (const nombre of lista) nombres.push({ nombre, posicion: pos, real: true });
      // Si la fuente oficial no cubre el mínimo, se completa con ficticios.
      while (lista.length < objetivo[pos]) {
        nombres.push({ nombre: null, posicion: pos, real: false });
        lista.push("");
      }
    }
  } else {
    const base = (viejo?.jugadores ?? []).map((j) => ({ nombre: j.nombre, posicion: j.posicion, real: true }));
    const fichajes = FICHAJES[meta.corto.toLowerCase()] ?? [];
    for (const [nombre, posicion, edad, nacionalidad, ovr] of fichajes) {
      // Hacer sitio: quitar el jugador más flojo de esa posición que no sea estrella.
      const mismo = base.filter((j) => j.posicion === posicion);
      if (base.length >= 22) {
        let peor = -1;
        let peorOvr = 999;
        base.forEach((j, i) => {
          if (j.posicion === posicion && j.valoracionGeneral < peorOvr) {
            peorOvr = j.valoracionGeneral;
            peor = i;
          }
        });
        if (peor >= 0) base.splice(peor, 1);
        else continue;
      }
      base.push({ nombre, posicion, real: true, edad, nacionalidad, ovrFijo: ovr });
    }
    // Ajustar a 22 respetando mínimos.
    while (base.length > 22) {
      let peor = -1;
      let peorOvr = 999;
      base.forEach((j, i) => {
        const cuenta = base.filter((x) => x.posicion === j.posicion).length;
        if (cuenta > MINIMOS[j.posicion] && j.valoracionGeneral < peorOvr) {
          peorOvr = j.valoracionGeneral;
          peor = i;
        }
      });
      if (peor < 0) peor = base.length - 1;
      base.splice(peor, 1);
    }
    nombres = base.map((j) => ({ nombre: j.nombre, posicion: j.posicion, real: j.real, ovrFijo: j.ovrFijo, edad: j.edad, nacionalidad: j.nacionalidad }));
  }

  // Ordenar por posición y valoración estimada para repartir bloques.
  const orden = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
  const conOvr = nombres.map((j) => ({
    ...j,
    estimado: j.ovrFijo ?? (esAscendido ? 70 + (hash(j.nombre ?? "x") % 9) : 60 + (hash(j.nombre) % 25)),
  }));
  conOvr.sort((a, b) => orden[a.posicion] - orden[b.posicion] || b.estimado - a.estimado);
  const valores = bloquesEquipo(viejo?.nivelGeneral ?? 74, esAscendido);
  // El bloque de estrellas (3) y titulares se asignan por orden global.
  conOvr.sort((a, b) => b.estimado - a.estimado);
  const dorsalesUsados = new Set();
  const dorsales = [];
  let ficticioN = 0;
  const jugadores = conOvr.map((j, i) => {
    const ovr = clamp(valores[i], 45, 92);
    let dorsal = j.posicion === "POR" ? (i % 2 === 0 ? 1 : 13) : 2 + ((i * 3 + seedBase) % 24);
    while (dorsalesUsados.has(dorsal)) dorsal = (dorsal % 25) + 1;
    dorsalesUsados.add(dorsal);
    let nombre = j.nombre;
    const ficticio = !j.real || !nombre;
    if (ficticio) {
      ficticioN += 1;
      const pila = ["Álex", "Adrián", "Álvaro", "Bruno", "Carlos", "Diego", "Hugo", "Iván", "Javier", "Lucas", "Mario", "Mateo"];
      const apell = ["Aguilar", "Bravo", "Cano", "Delgado", "Ferrer", "Gallardo", "Herrera", "Lara", "Márquez", "Otero", "Rivas", "Valero"];
      nombre = `${pila[(hash(`${meta.corto}-${i}-n`) + ficticioN) % pila.length]} ${apell[(hash(`${meta.corto}-${i}-a`) + ficticioN * 7) % apell.length]}`;
    }
    const id = `${meta.corto.toLowerCase()}-${nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${dorsal}`;
    const edad = j.edad ?? (j.nombre && CONOCIDOS[j.nombre] ? CONOCIDOS[j.nombre][0] : (i < 11 ? 24 + (hash(id) % 7) : 20 + (hash(id + "e") % 11)));
    const nacionalidad = j.nacionalidad ?? (j.nombre && CONOCIDOS[j.nombre] ? CONOCIDOS[j.nombre][1] : NACIONALIDAD_CONOCIDA[j.nombre] ?? "ESP");
    const attrs = atributos(j.posicion, ovr, id);
    const valorMercado = valorDeMercado(ovr, edad, id);
    const salarioAnual = r1(clamp(0.3 + Math.pow(Math.max(0, ovr - 55), 1.9) / 95, 0.2, 30));
    const anosContratoRestantes = 1 + (hash(id + "c") % 4);
    const clausulaRescision = r1(valorMercado * (1.8 + (hash(id + "cl") % 60) / 100));
    return {
      id, nombre, posicion: j.posicion, edad, valoracionGeneral: ovr,
      ...attrs, valorMercado, salarioAnual, anosContratoRestantes,
      nacionalidad, dorsal, ficticio,
      clausulaRescision,
    };
  });
  // Si algún ascendido tiene un fichaje real del mapa, sus datos mandan.
  const nivelGeneral = Math.round(jugadores.slice().sort((a, b) => b.valoracionGeneral - a.valoracionGeneral).slice(0, 11).reduce((s, j) => s + j.valoracionGeneral, 0) / 11);
  return {
    id: meta.corto.toLowerCase(),
    nombre: meta.nombre,
    nombreCorto: meta.corto,
    ciudad: meta.ciudad,
    colorPrincipal: meta.cp,
    colorSecundario: meta.cs,
    camisetaLocalPrincipal: meta.cp,
    camisetaLocalSecundaria: meta.cs,
    camisetaLocalPatron: meta.pat,
    camisetaVisitantePrincipal: meta.cv,
    camisetaVisitanteSecundaria: meta.cvs,
    camisetaVisitantePatron: meta.patv,
    escudoForma: meta.forma,
    estadio: meta.estadio,
    aforo: meta.aforo,
    patrocinador: meta.patrocinador,
    presupuestoFichajes: viejo?.presupuestoFichajes ?? (esAscendido ? 18 : 20),
    topeSalarial: viejo?.topeSalarial ?? (esAscendido ? 70 : 90),
    nivelGeneral,
    formacion: viejo?.formacion ?? "4-3-3",
    estilo: viejo?.estilo ?? "equilibrado",
    jugadores,
  };
}

const idsViejos = new Map(anteriores.map((t) => [t.id, t]));
const nuevos = [];
for (const [clave, meta] of Object.entries(META)) {
  const id = clave;
  const viejo = idsViejos.get(id);
  const esAscendido = Boolean(meta.nuevo);
  if (esAscendido || viejo) {
    nuevos.push(construirEquipo(meta, viejo, esAscendido));
  }
}

writeFileSync(ruta, JSON.stringify(nuevos, null, 2) + "\n");
console.log(`Equipos: ${nuevos.length}, jugadores: ${nuevos.reduce((s, t) => s + t.jugadores.length, 0)}`);
console.log(nuevos.map((t) => `${t.id}:${t.nivelGeneral}(${t.jugadores.length}, fict ${t.jugadores.filter((j) => j.ficticio).length})`).join(" "));
