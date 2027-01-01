// Partida personalizada: cambios sobre un grado y su código corto para compartir.
import type { Dificultad } from '../config/esquema.ts';
import { DIF } from './datos.ts';

export type Parametro = Exclude<keyof Dificultad, 'nombre' | 'metaEficiencia'>;
export type Ajuste = Partial<Record<Parametro, number>>;
export type Control = { min: number; max: number; paso: number };
/** El orden fija la letra de cada parámetro en el código: agregar solo al final. */
export const CONTROLES: Record<Parametro, Control> = {
  dineroInicial: { min: 2000, max: 20000, paso: 500 }, ingresos: { min: .7, max: 1.6, paso: .01 }, capex: { min: .6, max: 1.5, paso: .01 }, demandaAnual: { min: 0, max: .05, paso: .001 }, volatilidadClima: { min: 0, max: 2, paso: .1 },
  impuestoCO2Inicial: { min: 0, max: .2, paso: .005 }, impuestoCO2Anual: { min: 0, max: .1, paso: .001 }, sensibilidadSocial: { min: .3, max: 2, paso: .05 }, eventosPorAno: { min: 0, max: 8, paso: 1 }, pronosticoDias: { min: 1, max: 5, paso: 1 },
  interesAnual: { min: 0, max: .4, paso: .01 }, deudaMax: { min: 0, max: 12000, paso: 500 }, metaAnio: { min: 5, max: 40, paso: 1 }, metaPoblacion: { min: 10000, max: 90000, paso: 1000 }, metaLimpia: { min: .1, max: 1, paso: .01 }, metaIndice: { min: 30, max: 90, paso: 1 },
};
const CLAVES = Object.keys(CONTROLES) as Parametro[], GRADOS = Object.keys(DIF), LETRA = 'abcdefghijklmnopqrstuvwxyz';
const indice = (k: Parametro, v: number) => { const c = CONTROLES[k]; return Math.round((Math.min(c.max, Math.max(c.min, v)) - c.min) / c.paso); };
const valor = (k: Parametro, n: number) => +(CONTROLES[k].min + n * CONTROLES[k].paso).toFixed(4);

/** Por ejemplo «1-a8-i4»: grado normal, dinero inicial y eventos cambiados. */
export function aCodigo(dif: string, a: Ajuste): string {
  return [GRADOS.indexOf(dif), ...CLAVES.flatMap((k, n) => a[k] === undefined ? [] : [LETRA[n]! + indice(k, a[k]!).toString(36)])].join('-');
}
export function deCodigo(codigo: string): { dif: string; ajuste: Ajuste } | null {
  const [g, ...l] = codigo.trim().toLowerCase().split('-'), dif = /^\d$/.test(g ?? '') ? GRADOS[+g!] : undefined; if (!dif) return null; const ajuste: Ajuste = {};
  for (const x of l) { const k = CLAVES[LETRA.indexOf(x[0] ?? '?')], n = /^[a-z][0-9a-z]{1,3}$/.test(x) ? parseInt(x.slice(1), 36) : NaN; if (!k || Number.isNaN(n) || valor(k, n) > CONTROLES[k].max + 1e-9) return null; ajuste[k] = valor(k, n); }
  return { dif, ajuste };
}
