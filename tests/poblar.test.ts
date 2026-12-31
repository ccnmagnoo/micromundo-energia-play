import { describe, expect, it } from 'vitest';
import { Partida, repetir } from '../src/sim/motor.ts';
import { B, REGLAS } from '../src/sim/datos.ts';

describe('traer vecinos', () => {
  it('suma habitantes y cobra dinero, alegría y entorno, más mientras más llegan', () => {
    let antes = 0; for (const { hab } of REGLAS.poblar.opciones) {
      const p = new Partida({ semilla: 3 }); p.dinero = 1e5; const c = p.costoPoblar(hab)!, D = p.demandaMedia();
      expect(p.aplicar({ a: 'poblar', hab }).ok).toBe(true);
      expect(p.pob).toBe(B.poblacionInicial + hab); expect(p.dinero).toBeCloseTo(1e5 - c.precio); expect(p.demandaMedia()).toBeGreaterThan(D);
      expect(p.alegria).toBeCloseTo(B.indiceInicial.alegria - c.alegria); expect(p.entorno).toBeCloseTo(B.indiceInicial.entorno - c.entorno); expect(c.alegria).toBeGreaterThan(antes); antes = c.alegria;
    }
  });
  it('no deja comprar sin dinero, sin ánimo, sobre el máximo ni una cantidad inventada', () => {
    const p = new Partida({ semilla: 3 }), motivo = (hab = 250) => { const r = p.puedePoblar(hab); return r.ok ? '' : r.motivo; };
    p.dinero = 1; expect(motivo()).toBe('dinero'); p.dinero = 1e6; expect(motivo()).toBe(''); expect(motivo(777)).toBe('catalogo');
    p.alegria = 39; expect(motivo()).toBe('animo'); p.alegria = 80; p.pob = B.poblacionMax - 100; expect(motivo()).toBe('maximo');
  });
  it('se guarda y se reconstruye igual', () => {
    const a = new Partida({ semilla: 3 }); for (let h = 0; h < 200; h++) { if (h === 30) expect(a.aplicar({ a: 'poblar', hab: 250 }).ok).toBe(true); a.paso(); }
    const b = repetir({ semilla: 3 }, a.registro, a.t); expect(b.pob).toBe(a.pob); expect(b.dinero).toBe(a.dinero); expect(b.entorno).toBe(a.entorno);
  });
  it('la ganancia que anuncia coincide con las cuentas del día', () => {
    const dia = (hab: number) => { const p = new Partida({ semilla: 3 }); p.sinEventos = true; p.us.push(...[1, 2, 3].map(k => ({ ...structuredClone(p.us[0]!), id: 90 + k }))); p.pob += hab; for (let h = 0; h < 24; h++) p.paso(); return p.hist[0]!.cuentas; };
    const a = dia(0), b = dia(1000), g = new Partida({ semilla: 3 }).gananciaPoblar(1000);
    expect(b.servicios - a.servicios).toBeCloseTo(g.servicios); expect((b.energia + b.vecinos - a.energia - a.vecinos) / g.ingreso).toBeGreaterThan(.9); expect((b.energia + b.vecinos - a.energia - a.vecinos) / g.ingreso).toBeLessThan(1.1);
  });
});
