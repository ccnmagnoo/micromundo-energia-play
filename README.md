# Micromundo Energía Play

Juego isométrico 3D de gestión energética. Haz crecer una ciudad y decide con qué energía alimentarla.
La especificación es el documento «SPEC: Micromundo Energía Play»; sus archivos de apoyo están en `spec/`.

## Ejecutar

Necesita Node 22.23.4 o superior.

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # valida la configuración, revisa tipos y compila en dist/
npm test          # pruebas del motor y del mapa
npm run balance   # partidas automáticas: npm run balance -- 40 general normal
```

## Estado: entrega 2, juego completo

Incluye las 14 instalaciones, las 12 mejoras, eventos con dos respuestas, préstamos, orden de despacho, mínimos técnicos de las centrales fósiles, los cuatro grados, la partida personalizada con código y el modo escolar (personaje guía, fichas, preguntas, rescates y resumen imprimible).

Tiene música y sonido generados en el navegador, sin archivos de audio: la música suma instrumentos cuando crece la ciudad, el ambiente sigue al clima, la hora y el entorno, y cada central se oye al acercarse.

Falta para las entregas siguientes: capas de información, tres ranuras de guardado con IndexedDB y exportar partida, montañas translúcidas al rotar, tamaño de interfaz ajustable y prueba con jugadores.

## Dónde cambiar cosas

- `src/config/*.json`: balance, dificultad, clima y terreno, copiados de la SPEC. Un valor inválido detiene la compilación.
- `src/config/dificultad.json`: Experto usa ingresos 0,94 y obra 1,07 (la SPEC dice 0,92 y 1,08). Con los eventos y las demás reglas nuevas, los valores originales dejaban la estrategia de transición bajo el rango de 40 % a 70 % de victorias.
- `src/config/reglas.json`: reglas propias del juego: terrenos válidos, sitios fijos, rescate, bono por pregunta, mínimos fósiles.
- `src/config/eventos.json`: duración, costo y efecto de cada evento. La SPEC fija los efectos principales; los costos de las respuestas y el riesgo del temporal son valores propios.
- `src/config/preguntas.json`: preguntas del modo escolar.
- `src/estilos/juego.css`: colores de los recursos, de las familias y de los paneles translúcidos (variables al inicio).
- `src/interfaz/rasgos.ts`: color de cada fuente y los puntos con que se muestran sus características.
- `src/escena/base.ts`: `PALETA`, tonos del terreno. Son pocos y cercanos, y la escena los funde entre casillas vecinas; en eso se aparta de la SPEC, que pide un tono distinto por cara.
- `public/centrales/`: retratos de las centrales para los botones. Si cambia un modelo, en desarrollo `await juego.miniaturas()` en la consola devuelve los PNG nuevos, que se guardan como WebP.
- `src/audio/`: `musica.ts` (acordes, melodía y población desde la que entra cada instrumento), `ambiente.ts` (fondo y centrales), `efectos.ts` (acciones y avisos) y `sonido.ts` (mezcla y volúmenes).
- `src/escena/aire.ts`: lo que cambia con el entorno. `danos` fija los umbrales (bruma y pasto de 50 a 20, árboles y agua desde 40, aves con buen aire).
- `src/escena/centrales.ts` y `src/escena/edificios.ts`: modelos de centrales y ciudad, hechos por código. Por eso no hay archivos glTF, que es lo que pide la SPEC. Cada central tiene un máximo de 3.000 triángulos, que revisa `tests/aire.test.ts`.
- `src/estado/calidad.ts`: calidad automática. Teléfonos y tabletas parten en Liviana; el resto, en Alta, y baja un nivel si el juego va lento. La versión liviana usa modelos simples (`liviano` y `esencial` en `src/escena/base.ts`), sin oclusión ambiental.
- `src/estado/guia.ts` y `src/interfaz/guia.ts`: guía inicial. Los pasos se deducen del estado de la partida; lo que toca hacer se resalta con `data-guia` en la página. Si no se pide un mapa, la primera partida usa uno cuyo primer día nublado llega al cuarto día.
- `src/assets/Developer.astro`: tarjeta de desarrollador (de Carlos), usada en la portada. Sus datos se pasan en `src/pages/index.astro`; en modo escolar se ocultan los enlaces.
- `src/i18n/`: textos. `es-escolar.json` reemplaza solo lo que cambia respecto de `es-general.json`.

Construir sobre bosque es libre: cuesta y afecta lo mismo que en pradera.

## Estructura

- `src/sim/`: motor puro y determinista, sin gráficos. `tests/` lo compara con el motor de referencia de la SPEC.
- `src/escena/`: Three.js con WebGPU, que pasa solo a WebGL 2. Lee la partida y nunca la modifica.
- `src/interfaz/` y `src/estado/`: paneles, reloj, acciones y guardado.
- `?webgl=1` en la dirección fuerza WebGL 2.

## Diferencias acordadas con la SPEC

- El viento mueve el humo, pero no afecta a los barrios (decisión de Carlos, 31 de diciembre de 2026).
