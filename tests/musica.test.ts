import { expect, test } from 'vitest';
import { compas, ENTRADA, TIEMPOS } from '../src/audio/musica.ts';
import { FAMILIA } from '../src/audio/ambiente.ts';
import { C } from '../src/sim/datos.ts';

test('la música se repite igual con la misma semilla y queda dentro del compás y de la tonalidad', () => {
  const re = new Set([2, 4, 6, 7, 9, 11, 1]);
  for (const a of ['claro', 'sombrio'] as const) for (let n = 0; n < 64; n++) {
    const l = compas(n, 7, a); expect(compas(n, 7, a)).toEqual(l);
    for (const x of l) { expect(x.t).toBeGreaterThan(-.05); expect(x.t).toBeLessThan(TIEMPOS); expect(ENTRADA[x.voz]).toBeDefined(); if (x.voz !== 'pulso') expect(re.has(x.midi % 12)).toBe(true); }
  }
  expect(compas(3, 7, 'claro')).not.toEqual(compas(3, 8, 'claro'));
});
test('cada central tiene su sonido', () => { for (const t of Object.keys(C)) expect(FAMILIA[t], t).toBeDefined(); });
