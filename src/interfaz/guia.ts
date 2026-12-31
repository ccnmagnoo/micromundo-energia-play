// Tarjeta de la guía inicial. Lo que toca hacer se resalta con estilos a partir de `data-guia` en la página.
import type { Partida } from '../sim/motor.ts';
import { $familia, type Seleccion } from '../estado/almacenes.ts';
import { Guia, LECTURA, PRIMERAS } from '../estado/guia.ts';
import { nombre, txt } from '../i18n/textos.ts';
import { ent, pct } from './formato.ts';
import { icono } from './iconos.ts';
import { imagen } from './rasgos.ts';
import { $, pintar } from './dom.ts';

const ICONO = { diesel: 'combustible', elegir: 'rayo', colocar: 'pin', obra: 'obra', espera: 'reloj', led: 'led', baja: 'ok', meta: 'alegria' } as const;
const DEL_CLIMA = { nubes: 'nublado', noche: 'luna', viento: 'viento', humo: 'nube', firme: 'rayo' } as const;
/** Qué parte de la pantalla se resalta en cada paso. */
function senal(g: Guia, s: Seleccion) {
  if (g.paso === 'colocar') return s.q === 'construir' && s.sitio ? 'construir' : 'sugerir';
  if (g.paso === 'led') return $familia.get() !== 'mejoras' ? 'familia' : s.q === 'mejora' && s.tipo === 'led' ? 'mejorar' : 'led';
  if (g.paso === 'clima') return g.motivo === 'humo' ? 'entorno' : g.motivo === 'firme' ? '' : 'pronostico';
  return { diesel: 'caja', obra: 'velocidad', espera: 'velocidad', baja: 'balance', meta: 'anillos' }[g.paso as string] ?? '';
}
export function pintarGuia(p: Partida, g: Guia, s: Seleccion, chispa: string) {
  const caja = $('#guia'), { paso } = g; caja.hidden = !paso; if (!paso) { delete document.body.dataset.guia; return; }
  document.body.dataset.guia = senal(g, s); const T = txt.guia, [hechos, total] = g.avance, [titulo, texto] = (paso === 'clima' ? T.clima[g.motivo] : T[paso]) as [string, string], falta = paso === 'led' && p.dinero < p.costoMej('led');
  const cuerpo = (falta ? T.sinCaja : texto).replace('{n}', nombre(g.tipo)).replace('{x}', pct(g.ahorro)).replace('{c}', ent(p.costoMej('led')));
  pintar(caja, `<header>${chispa || `<span class="sello">${icono(paso === 'clima' ? DEL_CLIMA[g.motivo] : ICONO[paso])}</span>`}<h2>${titulo}</h2><button data-h="saltar-guia" data-k="saltar-guia">${T.saltar}</button></header><p>${cuerpo}</p>
    ${paso === 'elegir' ? `<div class="primeras">${PRIMERAS.map(t => `<button data-central="${t}" data-k="g-${t}">${imagen(t)}<b>${nombre(t).replace('generadores', 'gene&shy;radores')}</b><small>${icono('dinero')}${ent(p.capex(t))}</small><small>${(T.primeras as Record<string, string>)[t]}</small></button>`).join('')}</div>` : ''}
    <footer><span class="puntos" role="img" aria-label="Paso ${hechos + 1} de ${total}">${Array.from({ length: total }, (_, k) => `<i class="${k <= hechos ? 'si' : ''}"></i>`).join('')}</span>${LECTURA.includes(paso) ? `<button class="principal" data-h="seguir-guia" data-k="seguir-guia">${paso === 'meta' ? T.jugar : T.seguir}</button>` : ''}</footer>`);
}
