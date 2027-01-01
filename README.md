# Micromundo Energía Play

Juego isométrico 3D de gestión energética. Haz crecer una ciudad y decide con qué energía alimentarla.
La especificación es el documento «SPEC: Micromundo Energía Play»; sus archivos de apoyo están en `spec/`.

![Una ciudad con energía solar, eólica e hidráulica](capturas/jugar-ciudad.jpg)

## Cómo jugar

**Tu misión:** la ciudad funciona con diésel, que es caro y contamina. Hazla crecer con mejor energía.

**Ganas** si llenas los cuatro anillos de arriba y los mantienes un año completo del juego, sin deuda y antes de que se acabe el plazo: población, alegría, entorno y energía limpia.

### 1. Elige una central

Abajo están las centrales. Las convencionales funcionan a toda hora, pero la mayoría contamina. Las renovables son limpias, pero varias dependen del sol, el viento o el agua. Las que tienen candado se abren cuando crece la ciudad.

![Elegir la primera central: carbón, solar o eólica](capturas/jugar-elegir.jpg)

### 2. Ponla en el mapa

Toca la lupa para ver un buen lugar, o elige uno tú. Los tres recuadros muestran cómo cambiarían tu dinero, la alegría y el entorno. Si te convence, toca **Construir**.

![Ficha de la central solar antes de construirla](capturas/jugar-construir.jpg)

### 3. Deja pasar el tiempo

Usa 1x, 4x u 8x. Las líneas de puntos muestran qué centrales están alimentando la ciudad en ese momento. Si quieres crecer más rápido, toca la población y trae 250, 500 o 1.000 vecinos: cuesta dinero, alegría y entorno. El gráfico de abajo a la izquierda compara la energía que pide la ciudad con la que produces. Si falta, hay apagones y baja la alegría.

### 4. Cuida la ciudad

- **Mezcla fuentes.** De noche no hay sol, y a veces no hay viento. Las baterías guardan lo que sobra.
- **Gasta menos.** En **Ciudad** hay mejoras, como las luces LED, que bajan el consumo.
- **Ahorra energía.** Las mejoras marcadas con el rayo y la flecha son medidas de eficiencia, y cada nivel cuenta como una. Se sugieren 6, 8, 11 o 14 según la dificultad, o 3, 4 o 6 ideas en el modo escolar. Ayudan a ganar, pero no son obligatorias.
- **Mira el humo.** Si contaminas mucho, el pasto se seca, el agua se enturbia y la gente se molesta.
- **No te endeudes de más.** Mucha deuda, poca alegría o un entorno muy dañado durante 10 días seguidos terminan la partida. En el modo escolar llega ayuda.

![La misma ciudad con el entorno sano y con el entorno dañado](capturas/contaminacion.png)

### Controles

| Acción | Computador | Teléfono |
|---|---|---|
| Mover el mapa | Arrastrar o WASD | Arrastrar con un dedo |
| Acercar | Rueda | Pellizcar |
| Girar | Q y E | Girar con dos dedos |
| Construir | Clic en el mapa; Esc cancela | Tocar el lugar y luego **Construir** |
| Pausa y velocidad | Espacio; 1, 2 y 3 | Botones de arriba |
| Silenciar | M | Botón de sonido |

La primera vez, una guía te acompaña paso a paso. Puedes repetirla desde Ajustes.

<img src="capturas/jugar-telefono.jpg" alt="El juego en un teléfono, en modo escolar" width="280" />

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
- `src/config/dificultad.json`: Experto usa ingresos 0,68 y obra 1,07 (la SPEC dice 0,92 y 1,08). Multiplicado por `escalaIngresos`, 0,68 deja a Experto casi con los ingresos originales, sin el 40 % de los demás grados, para que gane cerca del 60 % de las partidas simuladas. Una partida guardada conserva los ingresos con que empezó.
- `src/config/modos.json`, `escalaIngresos`: 1,4 en general y 2,07 en escolar (antes 1 y 1,15), a pedido de Carlos para que la partida avance más rápido. Con eso, la estrategia de transición gana siempre en `npm run balance`, salvo en Experto, donde gana cerca del 60 % (la SPEC pide entre 40 % y 70 %).
- `src/config/dificultad.json`, `metaEficiencia`: medidas de eficiencia que se sugieren. En el modo escolar se multiplica por `escalaMetaEficiencia` de `modos.json`. Cuentan las mejoras con `"eficiencia": true` en `mejoras.json`.
- `src/config/reglas.json`, `contadores`: parte de la demanda sin cubrir desde la que una hora cuenta como corte. Horas seguidas son un solo corte, y los daños de un temporal no cuentan. Cada central que pasa `protesta.rechazoMin` (en `eventos.json`) suma una molestia al empezar y otra por cada año que siga así, y cada protesta suma una más.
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
- `src/config/reglas.json`, `poblar`: precio y efecto en la alegría y el entorno de traer 250, 500 o 1.000 vecinos (valores para una ciudad de 5.000 habitantes). `npm run balance` compara partidas con y sin esta opción.
- `src/escena/obra.ts`: anillo que gira sobre cada central en construcción. Se detiene casi por completo en pausa.
- `src/escena/vecinos.ts`: lo que les pasa a los vecinos, visto en la ciudad. Cortes (rayo tachado, chispas y luces que titubean), quejas (caras molestas sobre las casas) y protestas (marcha de meeples con carteles de la central y banderas). `SIGUE` fija cuántos segundos reales se mantiene cada una, para que se alcance a ver a 8x.
- `src/escena/llegadas.ts`: meeples con maletas que entran por una calle y se reparten en las casas. Salen al traer vecinos (`cuantos` fija cuántos según el grupo) y, de a tres, cada vez que la ciudad crece en 1.000 habitantes.
- `src/escena/fuegos.ts`: fuegos artificiales sobre la ciudad cada vez que empieza un año del juego. Duran unos 8 segundos reales a cualquier velocidad, y mientras tanto la luz se queda de noche; con movimiento reducido, las luces solo se encienden y se apagan.
- `src/escena/flujos.ts`: líneas de puntos desde las centrales que entregan energía en esa hora hasta la ciudad, con el color de su fuente. Las del mismo tipo que están juntas (`CERCA`, hasta 3 casillas libres) comparten una línea. El tamaño sigue a los MW que suman, y en baterías que se cargan van en sentido contrario. Se apagan en Ajustes.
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
