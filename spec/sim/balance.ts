import { Partida, C, M, MOD } from './motor.ts';
type Bot = (p: Partida) => void;
const firme: Record<string, number> = { carbon: 1, diesel: 1, ciclo: 1, biomasa: 1, geotermia: 1, nuclear: 1, hidro: .5, csp: .3, bateria: .25, bombeo: .6, solar: 0.03, eolica: .12, eolicaMarina: .18, undimotriz: .2 };
const medio: Record<string, number> = { solar: .22, eolica: .3, eolicaMarina: .38, undimotriz: .35, hidro: .38, csp: .3, geotermia: .95, nuclear: .95, biomasa: .9 };
const F = (p: Partida) => p.us.reduce((s, u) => s + C[u.tipo].mw * firme[u.tipo], 0);
const E = (p: Partida) => p.us.reduce((s, u) => s + C[u.tipo].mw * (medio[u.tipo] ?? 0), 0);
const punta = (p: Partida) => p.demandaMedia(1.3) * 1.4;
export const bots: Record<string, Bot> = {
  'Solo carbón': p => { if (F(p) < punta(p) * 1.08) p.construir('carbon'); },
  'Solo solar': p => { if (E(p) < p.demandaMedia(1.1) * 1.6) p.construir('solar'); },
  'Transición': p => {
    if (F(p) < punta(p) * 1.05) { if (p.dia < 1) p.construir('carbon'); else for (const t of ['geotermia', 'hidro', 'biomasa', 'ciclo', 'carbon']) { const c = p.capex(t); if (p.puede(t)) { p.construir(t); break; } if (F(p) >= punta(p) * .97 && p.disponible(t) && (C[t].maxUnidades === null || p.cuenta(t) < C[t].maxUnidades) && p.dinero > c * .5) break; } return; }
    if (p.dia < 60 && p.cuenta('eolica') < 2) { p.construir('eolica'); return; }
    const res = 500 + p.pob * .02;
    for (const k of ['led', 'parques', 'aislamiento', 'filtros', 'transporte', 'equipos', 'autosElec', 'bombasCalor', 'redIntel', 'industria', 'techosSolares']) if (p.dinero > p.costoMej(k) + res && p.mejorar(k)) return;
    if (E(p) < p.demandaMedia(1.1) * 1.25) { const ops = ['geotermia', 'hidro', 'eolica', 'solar', 'eolicaMarina', 'csp', 'undimotriz'].filter(t => p.puede(t)); const nS = p.cuenta('solar') * 10 * .22 / Math.max(1, p.demandaMedia()); const t = ops.find(t => !(t === 'solar' && nS > .4)); if (t && p.dinero > p.capex(t) + res) { p.construir(t); return; } }
    else { for (const t of ['bombeo', 'bateria']) if (p.puede(t) && p.dinero > p.capex(t) + res && p.us.filter(u => C[u.tipo].tipo === 'almacen').reduce((s, u) => s + C[u.tipo].mwh, 0) < p.demandaMedia() * 14) { p.construir(t); return; } }
    if (p.cuenta('carbon') && F(p) - 20 > punta(p) * 1.05 && p.h.limpia > .6) p.retirar('carbon');
  },
};
export function correr(dif: string, bot: string, seed: number, modo = 'general') { const p = new Partida(dif, seed, modo); const N = p.d.metaAnio * 24; for (let i = 0; i < N && !p.fin; i++) { bots[bot](p); p.paso(); } return p; }
if (process.argv[1].endsWith('balance.ts')) {
  const S = 40; for (const modo of Object.keys(MOD)) for (const dif of MOD[modo].grados) for (const b of Object.keys(bots)) { const ps = Array.from({ length: S }, (_, i) => correr(dif, b, i + 1, modo)); const m = (f: (p: Partida) => number) => ps.reduce((s, p) => s + f(p), 0) / S; const g = ps.filter(p => p.ganoDia > 0);
    console.log(modo.padEnd(8), dif.padEnd(9), b.padEnd(12), 'gana', String(Math.round(100 * g.length / S)).padStart(3) + '%', 'año', g.length ? (g.reduce((s, p) => s + p.ganoDia / 24, 0) / g.length).toFixed(1) : '-', 'pob', Math.round(m(p => p.pob)), 'S', m(p => p.alegria).toFixed(0), 'A', m(p => p.entorno).toFixed(0), 'limpia', (100 * m(p => p.hist.slice(-24).reduce((s: number, x: any) => s + x.limpia, 0) / 24)).toFixed(0), 'fallo%', (100 * m(p => p.hist.slice(24).reduce((s: number, x: any) => s + x.fallo, 0) / Math.max(1, p.hist.length - 24))).toFixed(1), 'din', Math.round(m(p => p.dinero)), 'fin', [...new Set(ps.map(p => p.fin || 'ok'))].join('/')); }
}
