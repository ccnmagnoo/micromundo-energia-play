// Lo propio de cada central, dicho con iconos y puntos: lo usan el globo de los botones y la ventana de construcción.
import { C, M } from '../sim/datos.ts';
import type { Partida } from '../sim/motor.ts';
import { $cifras } from '../estado/almacenes.ts';
import { nombre, txt } from '../i18n/textos.ts';
import { ent } from './formato.ts';
import { icono } from './iconos.ts';

/** Color de la fuente, el mismo en el gráfico, los botones y las ventanas. Validado para fondo oscuro con el script de la guía de gráficos. */
export const COLOR: Record<string, string> = { eolica: '#3f8fe0', solar: '#cd9005', agua: '#05998b', firme: '#90ab26', reserva: '#8a6fe6', gas: '#ec7838', carbon: '#a3601a', diesel: '#ea6a92' };
const FAMILIA: Record<string, string> = { eolicaMarina: 'eolica', csp: 'solar', hidro: 'agua', undimotriz: 'agua', geotermia: 'firme', nuclear: 'firme', biomasa: 'firme', ciclo: 'gas', bateria: 'reserva', bombeo: 'reserva' };
export const colorDe = (t: string) => COLOR[FAMILIA[t] ?? t] ?? 'var(--mejora)';
export const imagen = (t: string) => C[t] ? `<img src="/centrales/${t}.webp" alt="" width="96" height="96" draggable="false" />` : icono(t);

const puntos = (n: number, de = 5) => `<span class="puntos" aria-hidden="true">${Array.from({ length: de }, (_, k) => `<i ${k < n ? 'class="si"' : ''}></i>`).join('')}</span>`;
const nivel = (v: number, cortes: number[]) => cortes.filter(x => v >= x).length;
const rasgo = (k: string, ic: string, n: string, v: number, valor = '') => `<li style="--c:var(--${k})">${icono(ic)}<span>${n}</span>${puntos(v)}${$cifras.get() ? `<b>${valor}</b>` : ''}</li>`;
const CUANDO: Record<string, [string, string]> = { solar: ['despejado', 'Solo con sol'], csp: ['luna', 'Sol y 8 h de noche'], eolica: ['viento', 'Con viento'], eolicaMarina: ['viento', 'Con viento'], undimotriz: ['undimotriz', 'Con olas'], hidro: ['lluvia', 'Con agua guardada'], bateria: ['bateria', 'Guarda 4 h'], bombeo: ['bombeo', 'Guarda 8 h'] };
export function rasgos(t: string) {
  const c = C[t]!, firme = !CUANDO[t], [ic, frase] = CUANDO[t] ?? ['reloj', 'Día y noche'], costo = c.opexDia / 24 / c.mw + c.combustibleMWh;
  return `<div class="chapas"><span ${firme ? 'class="firme"' : ''}>${icono(ic)}${frase}</span><span>${icono('pin')}${(txt.terreno as Record<string, string>)[c.terreno] ?? c.terreno}</span></div>
    <ul class="rasgos">${rasgo('oro', 'rayo', 'Potencia', nivel(c.mw, [0, 10, 20, 30, 60]), `${c.mw} MW`)}${rasgo('oro', 'dinero', 'Operación', nivel(costo, [0, .05, .15, .3, .5]), `${costo.toLocaleString('es-CL', { maximumFractionDigits: 2 })} cr/MWh`)}${rasgo('humo', 'nube', 'CO₂', nivel(c.co2KgMWh, [30, 200, 400, 600, 800]), `${ent(c.co2KgMWh)} kg/MWh`)}${rasgo('entorno', 'entorno', 'Daño al suelo', nivel(c.eco, [.5, 1.5, 2.5, 4, 8]))}${rasgo('molestia', 'cara0', 'Molestia', nivel(c.rechazo, [1, 2, 3, 5, 6.5]))}${rasgo('oro', 'obra', 'Obra', nivel(c.diasObra, [0, 3, 5, 8, 20]), `${c.diasObra} ${c.diasObra === 1 ? 'día' : 'días'}`)}</ul>`;
}
export const niveles = (p: Partida, k: string) => puntos(p.n(k), M[k]!.niveles);
/** Contenido del globo de un botón de construcción. */
export function globoDe(p: Partida, k: string) {
  const central = !!C[k], falta = p.pob < p.desbloqueo(k), precio = central ? p.capex(k) : p.costoMej(k), lleno = central ? C[k]!.maxUnidades !== null && p.cuenta(k) >= C[k]!.maxUnidades! : p.n(k) >= M[k]!.niveles, lema = ((central ? txt.centrales : txt.mejoras) as Record<string, { lema: string; pro: string }>)[k]!;
  const aviso = falta ? `${icono('candado')} Desde ${ent(p.desbloqueo(k))} habitantes` : lleno ? `${icono('ok')} ${central ? 'Ya tienes el máximo' : 'Completa'}` : p.dinero < precio ? `${icono('dinero')} Te faltan ${ent(precio - p.dinero)}` : p.descuento(k) ? `${icono('subsidio')} Oferta −${ent(p.descuento(k) * 100)} %` : '';
  return `<b class="globo-t">${nombre(k)}${lleno ? '' : `<em>${icono('dinero')}${ent(Math.round(precio / 10) * 10)}</em>`}</b>${central ? rasgos(k) : `<p>${lema.pro}</p>${niveles(p, k)}`}${aviso ? `<p class="globo-a ${falta || (!lleno && p.dinero < precio) ? 'mal' : ''}">${aviso}</p>` : ''}`;
}
