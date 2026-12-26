# Escudos propios

Puedes usar escudos propios sin tocar el código:

1. Copia aquí tus archivos con el id del equipo como nombre, por ejemplo
   `rma.svg`, `bar.png` o `mal.webp`. Los ids están en `data/teams.json`
   (`rma`, `bar`, `atm`, `ath`, `bet`, `vil`, `rso`, `cel`, `sev`, `val`,
   `ray`, `osa`, `ala`, `get`, `esp`, `elc`, `lev`, `dep`, `rac`, `mal`).
2. Apunta el nombre del archivo en `manifest.json`, en la lista `escudos`:

   ```json
   { "escudos": ["rma.svg", "mal.png"] }
   ```

3. Recarga la app. Los equipos de la lista usan su archivo; el resto (o si
   un archivo falla) usa el escudo procedural generado por código.

Formatos: SVG, PNG o WebP. Los escudos oficiales tienen derechos de sus
clubes: úsalos solo si tienes permiso.
