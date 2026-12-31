// Eventos del año. Su azar es propio, así que no altera el clima de la partida.
import { C, EV } from './datos.ts';
import { rng } from './terreno.ts';
import type { Partida } from './motor.ts';

export type TipoEvento = keyof typeof EV;
export type Respuesta = 'a' | 'b';
export type Evento = { tipo: TipoEvento; dia: number; hasta: number; resp: '' | Respuesta; solo: boolean; unidad: number | null; central: string | null };

/** Días del año, de 0 a 23, en que ocurre algo. El primer año da una semana y media de calma. */
export function diasEvento(semilla: number, anio: number, n: number, dias: number): number[] {
  const r = rng(semilla * 131 + anio * 7919 + 17);
  return Array.from({ length: n }, (_, k) => Math.floor((k + .1 + .8 * r()) * dias / n)).filter(d => anio > 0 || d >= 9);
}
const verdes = (p: Partida) => Object.keys(C).filter(t => (C[t]!.tipo !== 'despachable' && C[t]!.tipo !== 'almacen' || t === 'geotermia') && p.enCatalogo(t) && p.pob >= p.desbloqueo(t) && (C[t]!.maxUnidades === null || p.cuenta(t) < C[t]!.maxUnidades!));
export const masMolesta = (p: Partida) => p.us.filter(u => p.lista(u)).reduce<typeof p.us[number] | null>((m, u) => !m || p.rechazoDe(u) > p.rechazoDe(m) ? u : m, null);

export function sortear(p: Partida): Evento | null {
  const r = rng(p.semilla * 31 + p.dia * 104729 + 5), molesta = masMolesta(p), activos = new Set(p.eventos.filter(e => e.hasta > p.dia).map(e => e.tipo)), previo = p.eventos.at(-1)?.tipo, ofertas = verdes(p);
  const posibles = ([
    ['calor', p.est === 'verano'], ['sequia', p.us.some(u => u.tipo === 'hidro' && p.lista(u))], ['combustible', p.us.some(u => p.lista(u) && C[u.tipo]!.combustibleMWh > .1)],
    ['temporal', p.est !== 'verano'], ['protesta', !!molesta && p.rechazoDe(molesta) >= EV.protesta.rechazoMin], ['subsidio', ofertas.length > 0],
  ] as [TipoEvento, boolean][]).filter(([t, si]) => si && !activos.has(t) && t !== previo).map(([t]) => t);
  if (!posibles.length) return null;
  const tipo = posibles[Math.floor(r() * posibles.length)]!;
  return { tipo, dia: p.dia, hasta: p.dia + EV[tipo].dias, resp: '', solo: false, unidad: tipo === 'protesta' ? molesta!.id : null, central: tipo === 'subsidio' ? ofertas[Math.floor(r() * ofertas.length)]! : null };
}
/** ¿Este temporal alcanza a dañar la red si no se la refuerza? */
export const golpea = (p: Partida, e: Evento) => rng(p.semilla * 17 + e.dia * 6151)() < EV.temporal.riesgo;
