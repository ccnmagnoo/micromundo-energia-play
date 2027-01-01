// Muelle de construcción: cuatro familias y, en la elegida, un botón con el retrato de cada central.
import { C, M, REGLAS } from '../sim/datos.ts';
import { nombre } from '../i18n/textos.ts';
import type { Partida } from '../sim/motor.ts';
import { $familia, type Familia } from '../estado/almacenes.ts';
import { ent } from './formato.ts';
import { icono } from './iconos.ts';
import { colorDe, imagen, niveles } from './rasgos.ts';
import { $, pintar } from './dom.ts';

const CONVENCIONAL = ['carbon', 'diesel', 'ciclo', 'nuclear'];
const familiaDe = (k: string): Familia => M[k] ? 'mejoras' : C[k]!.tipo === 'almacen' ? 'almacenar' : CONVENCIONAL.includes(k) ? 'convencional' : 'renovable';
const FAMILIAS: [Familia, string, string][] = [['convencional', 'industria', 'Convencional'], ['renovable', 'entorno', 'Renovable'], ['almacenar', 'bateria', 'Almacenar'], ['mejoras', 'ciudad', 'Ciudad']];
let antes = '';
export function pintarMenu(p: Partida, elegido: string) {
  const sel = elegido.replace('m:', ''); if (sel && sel !== antes) $familia.set(sel === 'vecinos' ? 'mejoras' : familiaDe(sel)); antes = sel; const f = $familia.get();
  const lista = [...Object.keys(C).filter(t => p.enCatalogo(t)), ...Object.keys(M).filter(k => p.mejoraEnCatalogo(k))].filter(k => familiaDe(k) === f).toSorted((a, b) => p.desbloqueo(a) - p.desbloqueo(b));
  pintar($('#familias'), FAMILIAS.map(([k, ic, n]) => `<button data-familia="${k}" data-k="f-${k}" aria-pressed="${k === f}" style="--c:var(--f-${k})">${icono(ic)}<span>${n}</span></button>`).join(''));
  const barato = p.costoPoblar(REGLAS.poblar.opciones[0]!.hab)!.precio, vecinos = f !== 'mejoras' ? '' : `<button class="pieza mejora ${p.dinero < barato ? 'cara' : ''}" data-h="vecinos" data-k="vecinos" data-tip="Traer vecinos|Más población, más consumo y menos espacio" aria-pressed="${sel === 'vecinos'}" style="--c:var(--gente)" aria-label="Traer vecinos, desde ${ent(barato)} créditos">${icono('gente')}<span>${ent(Math.round(barato / 10) * 10)}</span></button>`;
  pintar($('#bandeja'), vecinos + lista.map(k => {
    const central = !!C[k], cerrada = p.pob < p.desbloqueo(k), max = central ? C[k]!.maxUnidades : M[k]!.niveles, n = central ? p.cuenta(k) : p.n(k), lleno = max !== null && n >= max, precio = central ? p.capex(k) : p.costoMej(k), of = p.descuento(k);
    const pie = cerrada ? `${icono('gente')}${ent(p.desbloqueo(k) / 1000)} mil` : lleno ? icono('ok') : ent(Math.round(precio / 10) * 10);
    return `<button class="pieza ${central ? '' : 'mejora'} ${cerrada ? 'cerrada' : lleno ? 'llena' : p.dinero < precio ? 'cara' : ''}" data-${central ? 'central' : 'mejora'}="${k}" data-k="${k}" data-globo="${k}" aria-pressed="${sel === k}" style="--c:${colorDe(k)}" aria-label="${nombre(k)}, ${cerrada ? `desde ${ent(p.desbloqueo(k))} habitantes` : lleno ? 'completa' : `${ent(precio)} créditos`}${central ? `, tienes ${n}` : `, nivel ${n} de ${max}`}">${imagen(k)}${cerrada ? `<i class="cierre">${icono('candado')}</i>` : central ? n ? `<i class="cuenta">${n}</i>` : '' : niveles(p, k)}${!central && M[k]!.eficiencia ? `<i class="ahorra">${icono('eficiencia')}</i>` : ''}${of ? `<i class="oferta">−${ent(of * 100)} %</i>` : ''}<span>${pie}</span></button>`;
  }).join(''));
}
