import { expect, test } from 'vitest';
import { guardar, ingresosDe, leer } from '../src/estado/guardado.ts';
import { crearMapa } from '../src/sim/mapa.ts';
import { Partida, repetir } from '../src/sim/motor.ts';
test('una partida guardada conserva los ingresos con que empezó aunque cambie el balance', () => {
  const caja = new Map<string, string>(); (globalThis as any).localStorage = { getItem: (k: string) => caja.get(k) ?? null, setItem: (k: string, v: string) => caja.set(k, v) };
  const op = { semilla: 5, dif: 'experto', mapa: crearMapa(5) }, a = new Partida({ ...op, ingresos: .74 }), hoy = new Partida(op); a.aplicar({ a: 'mejorar', tipo: 'led' }); for (let h = 0; h < 480; h++) { a.paso(); hoy.paso(); }
  expect(guardar(a)).toBe(true); const g = leer()!, b = repetir({ ...op, ingresos: ingresosDe(g)! }, g.registro, g.t);
  expect(b.dinero).toBeCloseTo(a.dinero, 6); expect(b.sinMedalla).toBe(false); expect(hoy.ingresosGrado).toBeLessThan(.74);
  expect(ingresosDe({ dif: 'experto' })).toBe(.74); expect(ingresosDe({ dif: 'normal' })).toBeUndefined(); delete (globalThis as any).localStorage;
});
