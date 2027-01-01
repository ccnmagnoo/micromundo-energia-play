# Reel promocional (30 s, 1080 × 1920)

Graba las escenas reales del juego cuadro por cuadro, sin modificar su código.

- `guion.js`: tomas, cámara, clima y centrales de cada escena.
- `montaje.js`: textos, marca y transiciones.
- `sonido.js`: música y efectos, con los instrumentos del juego.

Con bash, desde esta carpeta:

1. `bash grabar.sh luz,mundo,carbon,hidro,eolica solar,nuclear,geotermia,undimotriz,csp vecinos,tormenta,apagon,mezcla,crece,final` graba las tomas en `tomas/`.
2. `node sonar.mjs` genera el sonido.
3. `node montar.mjs 0 900` arma los cuadros.
4. `bash codificar.sh` crea el MP4.

Usa Edge, el `playwright-core` de `D:/Dev/ee-mentor` y el ffmpeg que instala CapCut. Si cambian de lugar, corrige las rutas en `navegador.mjs` y `codificar.sh`.
