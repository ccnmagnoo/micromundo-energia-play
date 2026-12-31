import { describe, expect, it } from 'vitest';
import { Partida, repetir } from '../src/sim/motor.ts';
import { crearMapa, buscarSitio } from '../src/sim/mapa.ts';
import { C, EV, MOD, PREGUNTAS } from '../src/sim/datos.ts';
import { aCodigo, deCodigo } from '../src/sim/ajuste.ts';
import difSpec from '../spec/config/dificultad.json' with { type: 'json' };
// @ts-ignore motor de referencia de la SPEC
import { Partida as Ref } from '../spec/sim/motor.ts';

const plan = (d: number) => [d === 0 && ['c', 'carbon'], d === 3 && ['m', 'led'], d % 40 === 5 && ['c', 'eolica'], d % 30 === 9 && ['c', 'solar'], d === 60 && ['c', 'bateria'], d % 90 === 70 && ['c', 'carbon'], d === 150 && ['c', 'hidro'], d === 200 && ['m', 'autosElec'], d === 210 && ['m', 'techosSolares']].filter(Boolean) as [string, string][];

describe('motor', () => {
  it.each([['normal', 1], ['experto', 7], ['relajado', 21]])('coincide con el motor de referencia (%s, semilla %i)', (dif, s) => {
    const { nombre: _n, ...ajuste } = (difSpec as Record<string, any>)[dif as string]; const a = new Partida({ dif, semilla: s as number, ajuste, referencia: true }), b = new Ref(dif, s);
    for (let d = 0; d < 360 && !b.fin; d++) {
      for (const [q, t] of plan(d)) { if (q === 'c') { a.aplicar({ a: 'construir', tipo: t, sitio: null }); b.construir(t); } else { a.aplicar({ a: 'mejorar', tipo: t }); b.mejorar(t); } }
      for (let h = 0; h < 24; h++) a.paso(); b.paso();
      expect(a.pob).toBeCloseTo(b.pob, 4); expect(a.dinero).toBeCloseTo(b.dinero, 4); expect(a.alegria).toBeCloseTo(b.alegria, 6); expect(a.entorno).toBeCloseTo(b.entorno, 6);
    }
    expect(a.us.length).toBeGreaterThan(5);
  });
  it('misma semilla y acciones dan la misma partida, y se puede reconstruir', () => {
    const op = { semilla: 5 }, a = new Partida({ ...op, mapa: crearMapa(5) });
    for (let k = 0; k < 24 * 80 + 7; k++) {
      if (k % 131 === 17) for (const tipo of ['eolica', 'solar']) { const s = buscarSitio(a.mapa!, tipo, s => -s.i); if (s) a.aplicar({ a: 'construir', tipo, sitio: s }); }
      if (k === 300) a.aplicar({ a: 'prestar', monto: 1000 }); if (k === 700) a.aplicar({ a: 'pagar', monto: 500 }); if (k === 500) a.aplicar({ a: 'orden', orden: 'barato' }); if (a.pendiente && k % 24 === 5) a.aplicar({ a: 'responder', n: a.pendiente.n, resp: 'b' });
      if (k === 900) a.aplicar({ a: 'retirar', id: 1 });
      a.paso();
    }
    const b = repetir({ ...op, mapa: crearMapa(5) }, a.registro, a.t);
    expect(a.eventos.length).toBeGreaterThan(2); expect(b.eventos).toEqual(a.eventos); expect(b.deuda).toBe(a.deuda); expect(b.t).toBe(a.t); expect(b.dinero).toBe(a.dinero); expect(b.pob).toBe(a.pob); expect(b.tiempo).toEqual(a.tiempo); expect([...b.mapa!.ocupado]).toEqual([...a.mapa!.ocupado]);
  });
  it('con cielo nublado la fotovoltaica marca 0 MW', () => {
    const p = new Partida({ semilla: 3, referencia: true }); p.aplicar({ a: 'construir', tipo: 'solar', sitio: null }); let nublados = 0, soleados = 0;
    for (let k = 0; k < 24 * 60; k++) { const f = p.paso()!; const g = f.gen.solar ?? 0; if (f.cielo === 'nublado') { nublados++; expect(g).toBe(0); } if (f.cielo === 'despejado' && f.hora === 12 && k > 72) { soleados++; expect(g).toBeGreaterThan(5); } }
    expect(nublados).toBeGreaterThan(0); expect(soleados).toBeGreaterThan(0);
  });
  it('comparar no altera la partida', () => {
    const p = new Partida({ semilla: 5, mapa: crearMapa(5) }), sitio = buscarSitio(p.mapa!, 'carbon', () => 0)!, antes = JSON.stringify([p.dinero, p.us, p.tiempo, [...p.mapa!.ocupado]]);
    const c = p.comparar({ a: 'construir', tipo: 'carbon', sitio })!;
    expect(c.dinero).toBeGreaterThan(0); expect(c.entorno).toBeLessThan(0); expect(JSON.stringify([p.dinero, p.us, p.tiempo, [...p.mapa!.ocupado]])).toBe(antes);
  });
  it('retirar devuelve 10 % y libera el terreno', () => {
    const p = new Partida({ semilla: 5, mapa: crearMapa(5) }), sitio = buscarSitio(p.mapa!, 'carbon', () => 0)!;
    p.aplicar({ a: 'construir', tipo: 'carbon', sitio }); expect(p.puedeConstruir('solar', sitio)).toEqual({ ok: false, motivo: 'ocupado' });
    const d = p.dinero; p.aplicar({ a: 'retirar', id: p.us.at(-1)!.id }); expect(p.dinero).toBeCloseTo(d + C.carbon!.capex * .1); expect(p.puedeConstruir('solar', sitio).ok).toBe(true);
  });
  it('construir sobre bosque cuesta y afecta lo mismo que en pradera', () => {
    const m = crearMapa(5), p = new Partida({ semilla: 5, mapa: m }), [w, d] = C.solar!.huella; let s = null;
    for (let j = 0; j + d <= m.N && !s; j++) for (let i = 0; i + w <= m.N && !s; i++) { let n = 0; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) if (m.tipo[(j + b) * m.N + i + a] === 'bosque') n++; if (n === w * d && p.puedeConstruir('solar', { i, j }).ok) s = { i, j }; }
    expect(s).not.toBeNull(); const antes = p.dinero; p.aplicar({ a: 'construir', tipo: 'solar', sitio: s }); expect(p.dinero).toBeCloseTo(antes - C.solar!.capex); expect(p.puedeConstruir('eolica', s).ok).toBe(false);
  });
  it('un préstamo respeta el tope, cobra interés y se paga', () => {
    const p = new Partida({ semilla: 2 }); expect(p.aplicar({ a: 'prestar', monto: 99999 }).ok).toBe(false); expect(p.aplicar({ a: 'prestar', monto: 4000 }).ok).toBe(true); expect(p.puedePedir).toBe(0);
    for (let h = 0; h < 24; h++) p.paso(); expect(p.hist[0]!.cuentas.interes).toBeCloseTo(4000 * .08 / 24); p.aplicar({ a: 'pagar', monto: 99999 }); expect(p.deuda).toBe(0);
  });
  it('el carbón encendido no baja de su mínimo y el balance de energía cierra', () => {
    for (const orden of ['limpio', 'barato'] as const) {
      const p = new Partida({ semilla: 9, ajuste: { dineroInicial: 90000 } }); p.d.volatilidadClima = 1; p.aplicar({ a: 'orden', orden });
      for (const tipo of ['carbon', 'carbon', 'solar', 'solar', 'eolica']) p.aplicar({ a: 'construir', tipo, sitio: null }); p.pob = 9000; p.aplicar({ a: 'construir', tipo: 'bateria', sitio: null }); p.aplicar({ a: 'construir', tipo: 'ciclo', sitio: null }); let minimo = false;
      for (let k = 0; k < 24 * 60; k++) {
        const f = p.paso()!, gen = Object.values(f.gen).reduce((a, b) => a + b, 0); expect(gen + f.descarga + f.falta).toBeCloseTo(f.demanda + f.carga + f.vertido, 6);
        for (const u of p.us) { if (u.tipo === 'carbon' && u.prod > 0) { expect(u.prod).toBeGreaterThanOrEqual(8 - 1e-9); if (u.prod < 8.001) minimo = true; } if (u.tipo === 'bateria') { expect(u.carga).toBeGreaterThanOrEqual(-1e-9); expect(u.carga).toBeLessThanOrEqual(40 + 1e-9); expect(Math.abs(u.prod)).toBeLessThanOrEqual(10 + 1e-9); } }
      }
      expect(minimo).toBe(true);
    }
  });
  it('los eventos respetan la cantidad por año y se resuelven solos sin costo de respuesta', () => {
    const p = new Partida({ semilla: 4, dif: 'experto', mapa: crearMapa(4) }); p.d.deudaMax = 1e9; p.modo = { ...p.modo, derrota: false }; for (let k = 0; k < 24 * 24 * 6; k++) p.paso();
    expect(p.eventos.length).toBeGreaterThan(10); expect(p.eventos.length).toBeLessThanOrEqual(24); for (const e of p.eventos.filter(e => e.dia < p.dia)) { expect(e.resp).toBe(EV[e.tipo].defecto); expect(e.solo).toBe(true); }
  });
  it('el modo escolar limita catálogos, rescata dos veces y pregunta cada año', () => {
    const p = new Partida({ semilla: 6, modo: 'escolar', mapa: crearMapa(6) }); expect(p.enCatalogo('nuclear')).toBe(false); expect(p.puedePedir).toBe(0); expect(() => new Partida({ modo: 'escolar', dif: 'experto' })).toThrow();
    for (let k = 0; k < 24 * 24 * 10; k++) { if (k % 600 === 0) p.dinero = -9000; p.paso(); const q = p.preguntaAbierta; if (q) { const d = p.dinero; p.aplicar({ a: 'contestar', opcion: PREGUNTAS[q.id]!.correcta }); expect(p.dinero).toBe(d + 150); } }
    expect(p.fin).toBe(''); expect(p.rescates).toBe(MOD.escolar!.rescates); expect(p.sinMedalla).toBe(true); expect(p.preguntas.length).toBeGreaterThanOrEqual(9); expect(new Set(p.preguntas.map(q => q.id)).size).toBe(p.preguntas.length);
  });
  it('el código de una partida personalizada va y vuelve', () => {
    const a = { dineroInicial: 12000, eventosPorAno: 0, metaLimpia: .9, impuestoCO2Anual: .03 }; expect(deCodigo(aCodigo('dificil', a))).toEqual({ dif: 'dificil', ajuste: a }); expect(aCodigo('normal', {})).toBe('1');
    for (const x of ['', 'zz', '9', '1-azzz', '1-?1', '1-a']) expect(deCodigo(x)).toBeNull();
  });
});
