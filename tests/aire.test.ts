import { expect, test } from 'vitest';
import { danos } from '../src/escena/aire.ts';
import { bisel, caja, dosAguas } from '../src/escena/base.ts';
import { conVidrio, MODELOS } from '../src/escena/centrales.ts';
import { C } from '../src/sim/datos.ts';

test('la bruma empieza bajo 50 y es máxima en 20; árboles y agua cambian bajo 40', () => {
  expect(danos(50).bruma).toBe(0); expect(danos(35).bruma).toBeCloseTo(.5); expect(danos(20).bruma).toBe(1); expect(danos(40).agua).toBe(0); expect(danos(41).arboles).toBe(0); expect(danos(20).agua).toBeGreaterThan(.7); expect(danos(80).aves).toBe(1); expect(danos(50).aves).toBe(0);
});
test('las piezas con bisel son cerradas y miran hacia afuera', () => {
  for (const g of [bisel(1, 2, 3, .1), bisel(1, 2, 3, .1, true), dosAguas(1, 1, 1), caja(1, 1, 1, '#fff')]) {
    const p = g.attributes.position!; let v = 0; const lados = new Map<string, number>(), k = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(4).replace('-0.0000', '0.0000')).join();
    for (let i = 0; i < p.count; i += 3) { const [a, b, c] = [0, 1, 2].map(q => [p.getX(i + q), p.getY(i + q), p.getZ(i + q)]) as [number[], number[], number[]]; v += (a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) - a[1]! * (b[0]! * c[2]! - b[2]! * c[0]!) + a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)) / 6; for (const [s, t] of [[0, 1], [1, 2], [2, 0]] as const) { const x = k(i + s), y = k(i + t); lados.set(x + y, (lados.get(x + y) ?? 0) + 1); lados.set(y + x, (lados.get(y + x) ?? 0) - 1); } }
    expect(v).toBeGreaterThan(.3); expect([...lados.values()].every(x => x === 0)).toBe(true);
  }
});
test('hay un modelo por central y ninguno pasa de 3.000 triángulos', () => { for (const t of Object.keys(C)) expect(conVidrio(MODELOS[t]!).attributes.position!.count / 3, t).toBeLessThanOrEqual(3000); });
