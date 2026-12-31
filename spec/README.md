# Micromundo Energía Play: configuración y motor de balance

La especificación completa está en el documento "SPEC: Micromundo Energía Play".

- `config/base.json`: reglas comunes (demanda, ingresos, índices, derrota).
- `config/centrales.json`, `mejoras.json`, `clima.json`: catálogos.
- `config/dificultad.json`: los cuatro grados. Para crear otro, copia una entrada y cambia sus valores.
- `config/modos.json`: modo escolar y modo público general. Se combina con el grado de dificultad.
- `config/terreno.json`: tamaño del mapa, montañas, bosques, costa y garantías.
- `config/esquema.ts`: validación con Zod.
- `sim/motor.ts`: motor de referencia, determinista y sin gráficos.
- `sim/balance.ts`: juega 40 partidas por estrategia, modo y dificultad.
- `sim/terreno.js`: generador de mapas por semilla, sin gráficos.
- `sim/mapas.ts`: genera 300 mapas y revisa las garantías (`npm run mapas`).
- `referencia/`: escena de prueba en Three.js 0.188, con imágenes de dos mapas. Para abrirla, sirve por HTTP una carpeta con `terreno.html`, `escena-terreno.js`, `terreno.js`, `terreno.json` y `node_modules/three`.

Uso (Node 22.23.4 o superior): `npm install`, `npm run validar`, `npm run balance`.

El motor de balance no incluye eventos, rescates del modo escolar, préstamos, distancia entre central y viviendas, mínimos técnicos de las centrales fósiles ni degradación por edad. Esas reglas están en la SPEC y habrá que recalibrar al añadirlas.
