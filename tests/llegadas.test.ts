import { expect, test } from 'vitest';
import { Censo, cuantos } from '../src/escena/llegadas.ts';
const partida = (pob: number) => ({ pob, registro: [] as any[] }), trae = (hab: number) => ({ t: 0, accion: { a: 'poblar', hab } });
test('mientras más vecinos se traen, más meeples entran', () => { expect(cuantos(250)).toBeLessThan(cuantos(500)); expect(cuantos(500)).toBeLessThan(cuantos(1000)); expect(cuantos(1000)).toBeLessThanOrEqual(26); });
test('solo cuentan los grupos traídos después de cargar la partida', () => {
  const p = partida(5000); p.registro.push(trae(1000)); const c = new Censo(p); expect(c.paso(p, .1)).toEqual([]); p.registro.push(trae(250), { t: 0, accion: { a: 'mejorar', tipo: 'led' } }); p.pob = 5250; expect(c.paso(p, .1)).toEqual([cuantos(250)]); expect(c.paso(p, .1)).toEqual([]);
});
test('el crecimiento natural trae una familia cada 1.000 habitantes, sin repetirse', () => {
  const p = partida(5900), c = new Censo(p); p.pob = 6010; expect(c.paso(p, .1)).toEqual([3]); p.pob = 5990; c.paso(p, 20); p.pob = 6010; expect(c.paso(p, 20)).toEqual([]); p.pob = 7001; expect(c.paso(p, 1)).toEqual([3]); p.pob = 8001; expect(c.paso(p, 1)).toEqual([]);
});
