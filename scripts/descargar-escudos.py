# Descarga los escudos de los 20 clubes de LaLiga 2026-27 desde Wikipedia
# (archivos servidos por Wikimedia). Guarda public/escudos/<id>.svg o .png,
# actualiza public/escudos/manifest.json y genera docs/ESCUDOS.md.
import json
import os
import re
import time
import urllib.parse
import urllib.request

API = "https://en.wikipedia.org/w/api.php"
UA = "laliga-simulator-personal-project/1.0 (proyecto personal sin animo de lucro; contacto: mayoraldaniel301@users.noreply.github.com)"

TITULOS = {
    "rma": "Real Madrid CF",
    "bar": "FC Barcelona",
    "atm": "Atlético Madrid",
    "ath": "Athletic Bilbao",
    "bet": "Real Betis",
    "vil": "Villarreal CF",
    "rso": "Real Sociedad",
    "cel": "Celta de Vigo",
    "sev": "Sevilla FC",
    "val": "Valencia CF",
    "ray": "Rayo Vallecano",
    "osa": "CA Osasuna",
    "ala": "Deportivo Alavés",
    "get": "Getafe CF",
    "esp": "RCD Espanyol",
    "elc": "Elche CF",
    "lev": "Levante UD",
    "dep": "Deportivo de La Coruña",
    "rac": "Racing de Santander",
    "mal": "Málaga CF",
}


def pedir(params):
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def limpiar_html(texto):
    if not texto:
        return ""
    return re.sub(r"<[^>]+>", "", texto).replace("\n", " ").strip()


resultado = []
for team_id, titulo in TITULOS.items():
    try:
        datos = pedir({
            "action": "query",
            "format": "json",
            "redirects": 1,
            "titles": titulo,
            "prop": "revisions",
            "rvprop": "content",
            "rvslots": "main",
        })
        pagina = next(iter(datos["query"]["pages"].values()))
        wikitexto = pagina["revisions"][0]["slots"]["main"]["*"]
        # Nombre del archivo del escudo en la ficha (infobox) del club.
        m = re.search(r"image *= *([^|" + chr(10) + "]+)", wikitexto[:6000], re.I)
        nombre_archivo = m.group(1).strip() if m else None
        if not nombre_archivo:
            resultado.append({"id": team_id, "titulo": titulo, "ok": False, "motivo": "sin imagen en la ficha"})
            print("FALTA", team_id, "sin imagen en la ficha")
            continue
        # Metadatos de licencia del archivo (Commons o uso legítimo en Wikipedia).
        info = pedir({
            "action": "query",
            "format": "json",
            "titles": "File:" + nombre_archivo,
            "prop": "imageinfo",
            "iiprop": "url|extmetadata",
            "iiurlwidth": 512,
        })
        pag = next(iter(info["query"]["pages"].values()))
        ii = (pag.get("imageinfo") or [{}])[0]
        meta = ii.get("extmetadata", {})
        licencia = limpiar_html(meta.get("LicenseShortName", {}).get("value", "")).strip()
        autor = limpiar_html(meta.get("Artist", {}).get("value", "")).strip()
        url_archivo = (ii.get("url") or "").split("?")[0]
        if not url_archivo:
            resultado.append({"id": team_id, "titulo": titulo, "ok": False, "motivo": "archivo no encontrado en Wikipedia"})
            print("FALTA", team_id, "archivo no encontrado", nombre_archivo)
            continue
        if not licencia:
            licencia = "No libre (uso legítimo en Wikipedia; derechos del club)"
        if not autor:
            autor = "Club (marca registrada)"
        es_svg = os.path.splitext(urllib.parse.urlparse(url_archivo).path)[1].lower() == ".svg"
        if es_svg:
            url_descarga = url_archivo
            nombre_local = f"{team_id}.svg"
        else:
            # Miniatura PNG de 512 px si existe; si no, el original.
            url_descarga = (ii.get("thumburl") or url_archivo).split("?")[0]
            nombre_local = f"{team_id}.svg" if url_descarga.lower().endswith(".svg") else f"{team_id}.png"
        req = urllib.request.Request(url_descarga, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=60) as r:
            contenido = r.read()
        destino = os.path.join("public", "escudos", nombre_local)
        with open(destino, "wb") as f:
            f.write(contenido)
        resultado.append({
            "id": team_id,
            "titulo": titulo,
            "ok": True,
            "archivo": nombre_local,
            "bytes": len(contenido),
            "licencia": licencia,
            "autor": autor,
            "pagina": f"https://en.wikipedia.org/wiki/{urllib.parse.quote(titulo.replace(' ', '_'))}",
            "archivo_origen": f"https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(nombre_archivo.replace(' ', '_'))}",
            "url_archivo": url_archivo,
        })
        print("OK", team_id, nombre_local, len(contenido), licencia, "|", autor[:60])
    except Exception as e:  # noqa: BLE001
        resultado.append({"id": team_id, "titulo": titulo, "ok": False, "motivo": str(e)})
        print("ERROR", team_id, e)
    time.sleep(0.3)

os.makedirs("public/escudos", exist_ok=True)
escudos = [r["archivo"] for r in resultado if r.get("ok")]
with open("public/escudos/manifest.json", "w", encoding="utf-8") as f:
    json.dump({"escudos": escudos}, f, indent=2)
    f.write("\n")

lineas = [
    "# Escudos reales",
    "",
    "Proyecto personal y sin ánimo de lucro. Los escudos son marcas registradas de cada",
    "club y se usan aquí solo como referencia visual sin ánimo comercial; los derechos",
    "de cada emblema pertenecen a su club. Cada archivo se descargó de la página de",
    "Wikipedia en inglés del club (archivo servido por Wikimedia) el 27/12/2026.",
    "",
    "| Id | Club | Archivo | Origen | Licencia que indica Wikimedia | Autor |",
    "| --- | --- | --- | --- | --- | --- |",
]
for r in resultado:
    if r.get("ok"):
        lineas.append(
            f"| {r['id']} | {r['titulo']} | `public/escudos/{r['archivo']}` | [{r['archivo_origen']}]({r['archivo_origen']}) | {r['licencia']} | {r['autor']} |"
        )
    else:
        lineas.append(f"| {r['id']} | {r['titulo']} | — | sin descargar ({r['motivo']}) | — | — |")
lineas += [
    "",
    "## Notas",
    "",
    "- La columna «Licencia que indica Wikimedia» es la que devuelve la API de",
    "  Wikimedia para el archivo; no se ha comprobado con un abogado si cubre el",
    "  uso del emblema en este proyecto. Si un club pide retirarlo, se sustituye por",
    "  el escudo procedural (basta quitar su nombre de `public/escudos/manifest.json`).",
    "- Los escudos de Segunda División no se descargaron: los clubes de Segunda que",
    "  usa el simulador son en su mayoría estimados y se generan en el motor.",
    "- Respaldo: si un archivo falla al cargar, la interfaz muestra el escudo",
    "  procedural generado por código.",
    "",
]
with open("docs/ESCUDOS.md", "w", encoding="utf-8") as f:
    f.write("\n".join(lineas))
print("TOTAL OK", len(escudos), "de", len(TITULOS))
