// Recursos de la ciudad: riqueza con su tendencia y cuatro anillos que se llenan al acercarse a la meta.
import type { Partida } from '../sim/motor.ts';
import { DIAS_ANIO } from '../sim/motor.ts';
import { B } from '../sim/datos.ts';
import { $cifras } from '../estado/almacenes.ts';
import { txt } from '../i18n/textos.ts';
import { nombre as central } from '../i18n/textos.ts';
import { ent, pct, signo } from './formato.ts';
import { icono } from './iconos.ts';
import { $, pintar } from './dom.ts';

export const anillo = (x: number, dentro: string, clase = '') => { const v = Math.max(0, Math.min(1, x)) * 100; return `<span class="anillo ${clase}"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17.500" /><circle class="lleno" cx="20" cy="20" r="17.500" pathLength="100" stroke-dasharray="${v.toFixed(0)} 100" ${v < .5 ? 'opacity="0"' : ''}/></svg>${dentro}</span>`; };
const animo = (v: number, meta: number) => v < meta * .6 ? 0 : v < meta ? 1 : 2, ANIMO = ['Mal', 'Regular', '¡Bien!'];
/** Línea de la caja en los últimos días. */
function tendencia(l: number[]) {
  if (l.length < 3) return ''; const lo = Math.min(...l), hi = Math.max(...l), a = Math.max(1, hi - lo), pt = l.map((v, k) => `${(k / (l.length - 1) * 56 + 2).toFixed(1)} ${(16 - (v - lo) / a * 13).toFixed(1)}`);
  return `<svg class="tendencia" viewBox="0 0 60 18" aria-hidden="true"><path d="M${pt.join('L')}"/><circle cx="58" cy="${pt.at(-1)!.split(' ')[1]}" r="2"/></svg>`;
}
const contador = (k: string, ic: string, nombre: string, v: number, detalle: string, ahora: boolean) => `<button class="contador ${ahora ? 'mal' : ''}" data-k="r-${k}" data-tip="${nombre}: ${ent(v)}|${detalle}" aria-label="${nombre}: ${ent(v)}. ${detalle}">${icono(ic)}<b>${ent(v)}</b></button>`;
/** Qué hay detrás de cada contador. Con `ahora`, nombra las centrales que molestan en este momento. */
export function detalleMolestias(p: Partida, ahora = false) {
  const l = [...new Set(p.molestan().map(u => central(u.tipo)))], n = p.protestas;
  return [n ? `${ent(n)} ${n === 1 ? 'fue protesta' : 'fueron protestas'}` : p.molestias ? 'Sin protestas' : 'Nadie se ha quejado', ahora && l.length ? `Ahora molesta: ${l.join(', ')}` : ''].filter(Boolean).join('. ');
}
export const detalleCortes = (p: Partida) => p.horasCorte ? `${ent(p.horasCorte)} ${p.horasCorte === 1 ? 'hora' : 'horas'} sin energía suficiente` : 'La energía siempre alcanzó';
/** Lo que se logró con la eficiencia, en una frase. */
export function detalleEficiencia(p: Partida) {
  const a = Math.round(p.ahorro() * 100); if (!p.medidas) return p.modo.textos === 'escolar' ? 'Aún no usas ninguna' : 'El consumo sigue igual';
  return p.modo.textos === 'escolar' ? a >= 2 ? `Ahorras ${a} de cada 100 partes de electricidad` : 'Tu ciudad empezó a gastar menos' : `La ciudad consume ${a} % menos electricidad`;
}
export function pintarBarra(p: Partida) {
  const u = p.hist.at(-1), neto = u ? u.ingreso - u.costo : 0, d = p.d, l = p.limpiaAnual(), T = txt.interfaz, simple = !$cifras.get(), sube = neto >= 0;
  const medida = (k: string, ic: string, nombre: string, valor: string, x: number, meta: string, mal = false, nota = '', toca = '') => `<button ${toca ? `data-h="${toca}"` : ''} class="medida ${mal ? 'mal' : ''} ${x >= 1 ? 'lograda' : ''}" data-k="r-${k}" data-tip="${nombre}|${valor}${meta ? `. Meta: ${meta}` : ''}${nota}" style="--c:var(--${k})" aria-label="${nombre}: ${valor}">${anillo(x, icono(ic) + (x >= 1 ? `<i class="hecho">${icono('ok')}</i>` : ''))}<b>${valor}</b></button>`;
  const indice = (k: string, nombre: string, v: number, bajo: number) => { const a = animo(v, d.metaIndice); return medida(k, simple && k === 'alegria' ? `cara${a}` : k, nombre, simple ? ANIMO[a]! : ent(v), v / d.metaIndice, simple ? '' : String(d.metaIndice), v < bajo); };
  pintar($('#datos'), `<button class="medida riqueza ${p.dinero < 0 ? 'mal' : ''}" data-h="finanzas" data-k="finanzas" style="--c:var(--oro)" data-tip="Caja|${ent(p.dinero)} créditos${u ? `, ${sube ? 'ganas' : 'pierdes'} ${ent(Math.abs(neto))} al día` : ''}. Toca para ver las cuentas" aria-label="Caja: ${ent(p.dinero)} créditos. Ver cuentas">${anillo(1, icono('dinero'))}<span><b>${ent(p.dinero)}</b><small class="${sube ? 'sube' : 'baja'}">${u ? `${sube ? '▲' : '▼'}${simple ? '' : ` ${signo(neto, ent)}`}` : ''}${p.deuda ? `<em>debes ${ent(p.deuda)}</em>` : ''}</small></span>${tendencia(p.hist.slice(-24).map(h => h.dinero))}</button>`
    + medida('gente', 'gente', 'Población', ent(p.pob), p.pob / d.metaPoblacion, ent(d.metaPoblacion), false, '. Toca para traer vecinos', 'vecinos') + indice('alegria', T.alegria, p.alegria, 30) + indice('entorno', T.entorno, p.entorno, 35)
    + medida('limpia', 'rayo', 'Energía limpia', simple ? ANIMO[animo(l, d.metaLimpia)]! : pct(l), l / d.metaLimpia, simple ? '' : pct(d.metaLimpia), false, simple ? '' : ' (último año)')
    + `<span class="contadores">${contador('molestias', 'protesta', T.molestias, p.molestias, detalleMolestias(p, true), p.molestan().length > 0)}${contador('cortes', 'corte', T.cortes, p.cortes, detalleCortes(p), p.enCorte)}<button class="contador eficiencia ${p.medidas >= d.metaEficiencia ? 'bien' : ''}" data-familia="mejoras" data-k="r-eficiencia" data-tip="${T.eficiencia}: ${p.medidas}|Sugeridas: ${d.metaEficiencia}. ${detalleEficiencia(p)}. Toca para verlas" aria-label="${T.eficiencia}: ${p.medidas} de ${d.metaEficiencia} sugeridas. Ver cuáles">${icono('eficiencia')}<b>${p.medidas}<i>/${d.metaEficiencia}</i></b></button></span>`);
  const dia = p.dia % DIAS_ANIO, est = txt.estacion[p.est as keyof typeof txt.estacion];
  pintar($('#fecha'), `<span class="estacion" data-k="fecha" data-tip="${est}, día ${dia % B.diasEstacion + 1}|Año ${Math.floor(p.anio) + 1} de ${d.metaAnio}">${anillo(p.anio / d.metaAnio, icono(p.est))}</span><span><b>${String(p.hora).padStart(2, '0')}:00</b><small>Año ${Math.floor(p.anio) + 1}<i>/${d.metaAnio}</i></small></span>`);
}
