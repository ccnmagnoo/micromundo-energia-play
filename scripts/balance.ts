// Juega partidas automáticas con mapa, eventos y todas las reglas.
// Uso: npm run balance -- [partidas] [modo] [grado]
import { Partida } from '../src/sim/motor.ts';
import { crearMapa, buscarSitio, distanciaCiudad, type Mapa } from '../src/sim/mapa.ts';
import { C, MOD } from '../src/sim/datos.ts';
type Bot = (p: Partida) => void;
const FIRME: Record<string, number> = { carbon: 1, diesel: 1, ciclo: 1, biomasa: 1, geotermia: 1, nuclear: 1, hidro: .5, csp: .3, bateria: .25, bombeo: .6, solar: .03, eolica: .12, eolicaMarina: .18, undimotriz: .2 };
const MEDIO: Record<string, number> = { solar: .22, eolica: .3, eolicaMarina: .38, undimotriz: .35, hidro: .38, csp: .3, geotermia: .95, nuclear: .95, biomasa: .9 };
const suma = (p: Partida, f: Record<string, number>) => p.us.reduce((s, u) => s + C[u.tipo]!.mw * (f[u.tipo] ?? 0), 0), punta = (p: Partida) => p.demandaMedia(1.3) * 1.4;
const sinLugar = new WeakMap<Mapa, Map<string, number>>();
function pon(p: Partida, tipo: string, reserva = 0) {
  const c = C[tipo]!, m = p.mapa!; if (!p.enCatalogo(tipo) || p.pob < p.desbloqueo(tipo) || (c.maxUnidades !== null && p.cuenta(tipo) >= c.maxUnidades) || p.dinero < p.capex(tipo) + reserva) return false;
  const nada = sinLugar.get(m) ?? new Map<string, number>(); sinLugar.set(m, nada); if (nada.get(tipo) === p.us.length) return false;
  const sitio = buscarSitio(m, tipo, s => p.factorSitio(tipo, s) * 40 + Math.min(16, distanciaCiudad(m, tipo, s)));
  if (!sitio) { nada.set(tipo, p.us.length); return false; } return p.aplicar({ a: 'construir', tipo, sitio }).ok;
}
const libre = (p: Partida, t: string) => p.enCatalogo(t) && p.pob >= p.desbloqueo(t) && (C[t]!.maxUnidades === null || p.cuenta(t) < C[t]!.maxUnidades!);
const bots: Record<string, Bot> = {
  'Solo carbón': p => { if (suma(p, FIRME) < punta(p) * 1.08) pon(p, 'carbon'); },
  'Solo solar': p => { if (suma(p, MEDIO) < p.demandaMedia(1.1) * 1.6) pon(p, 'solar'); },
  'Transición': p => {
    const ev = p.pendiente; if (ev) {
      const t = ev.e.tipo, paga = (t === 'calor' || t === 'temporal' || t === 'protesta') && p.dinero > p.costoResp(t, 'a') + 1200;
      if (paga) p.aplicar({ a: 'responder', n: ev.n, resp: 'a' }); else if (t === 'combustible' && p.alegria > 50) p.aplicar({ a: 'responder', n: ev.n, resp: 'b' });
    }
    if (suma(p, FIRME) < punta(p) * 1.05) {
      if (p.dia < 1) pon(p, 'carbon'); else for (const t of ['geotermia', 'hidro', 'biomasa', 'ciclo', 'carbon']) { if (pon(p, t)) break; if (suma(p, FIRME) >= punta(p) * .97 && libre(p, t) && p.dinero > p.capex(t) * .5) break; }
      return;
    }
    if (p.dia < 60 && p.cuenta('eolica') < 2) { pon(p, 'eolica'); return; }
    const res = 500 + p.pob * .02;
    for (const tipo of ['led', 'parques', 'aislamiento', 'filtros', 'transporte', 'equipos', 'autosElec', 'bombasCalor', 'redIntel', 'industria', 'techosSolares']) if (p.mejoraEnCatalogo(tipo) && p.dinero > p.costoMej(tipo) + res && p.aplicar({ a: 'mejorar', tipo }).ok) return;
    if (suma(p, MEDIO) < p.demandaMedia(1.1) * 1.25) {
      const parteSolar = p.cuenta('solar') * 10 * .22 / Math.max(1, p.demandaMedia());
      for (const t of ['geotermia', 'hidro', 'eolica', 'solar', 'eolicaMarina', 'csp', 'undimotriz']) if (!(t === 'solar' && parteSolar > .4) && pon(p, t, res)) return;
    } else if (p.us.reduce((s, u) => s + (C[u.tipo]!.mwh ?? 0), 0) < p.demandaMedia() * 14) for (const t of ['bombeo', 'bateria']) if (pon(p, t, res)) return;
    const viejo = p.us.find(u => u.tipo === 'carbon'); if (viejo && suma(p, FIRME) - 20 > punta(p) * 1.05 && (p.hist.at(-1)?.limpia ?? 0) > .6) p.aplicar({ a: 'retirar', id: viejo.id });
  },
};
// La misma estrategia trayendo vecinos: con cuidado (sobra caja y ánimo) o apenas se puede.
const vecinos = (hab: number, animo: number, caja: number): Bot => p => { bots['Transición']!(p); const c = p.costoPoblar(hab)!; if (p.dia > 12 && p.pob < p.d.metaPoblacion && p.alegria - c.alegria > animo && p.entorno - c.entorno > animo && p.dinero > c.precio + caja && suma(p, FIRME) > punta(p) && p.aplicar({ a: 'poblar', hab }).ok) compras.set(p, (compras.get(p) ?? 0) + 1); };
const compras = new WeakMap<Partida, number>();
bots['+250 calma'] = vecinos(250, 55, 1200); bots['+1000 calma'] = vecinos(1000, 55, 1200); bots['+1000 ya'] = vecinos(1000, 40, 0);
const [S = '8', soloModo, soloGrado] = process.argv.slice(2), N = +S;
for (const modo of Object.keys(MOD)) for (const dif of MOD[modo]!.grados) {
  if ((soloModo && modo !== soloModo) || (soloGrado && dif !== soloGrado)) continue;
  for (const [b, f] of Object.entries(bots)) {
    const ps = Array.from({ length: N }, (_, k) => { const p = new Partida({ semilla: k + 1, mapa: crearMapa(k + 1), dif, modo }); while (p.anio < p.d.metaAnio && !p.fin) { f(p); for (let h = 0; h < 24; h++) p.paso(); } return p; });
    const m = (g: (p: Partida) => number) => ps.reduce((s, p) => s + g(p), 0) / N, g = ps.filter(p => p.ganoDia > 0), fines: Record<string, number> = {}; for (const p of ps) fines[p.fin || 'sigue'] = (fines[p.fin || 'sigue'] ?? 0) + 1;
    console.log(modo.padEnd(8), dif.padEnd(9), b.padEnd(12), 'gana', `${Math.round(100 * g.length / N)}%`.padStart(4), 'año', g.length ? (g.reduce((s, p) => s + p.ganoDia / 24, 0) / g.length).toFixed(1) : '-', 'pob', Math.round(m(p => p.pob)), 'alegría', m(p => p.alegria).toFixed(0), 'entorno', m(p => p.entorno).toFixed(0), 'limpia', `${(100 * m(p => p.limpiaAnual())).toFixed(0)}%`, 'caja', Math.round(m(p => p.dinero)), 'compras', Math.round(m(p => compras.get(p) ?? 0)), 'rescates', m(p => p.rescates).toFixed(1), 'eventos', m(p => p.eventos.length).toFixed(0), JSON.stringify(fines));
  }
}
