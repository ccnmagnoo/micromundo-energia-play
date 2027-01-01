import { expect, test } from 'vitest';
import { recorrido, Senales } from '../src/escena/vecinos.ts';
const nada = { corte: false, protesta: false, molestias: 3, molestan: false };
test('cortes y protestas se alcanzan a ver aunque duren un instante', () => {
  const s = new Senales(3); s.paso(.1, { ...nada, corte: true, protesta: true }); s.paso(1, nada); expect(s.corte).toBeGreaterThan(0); expect(s.protesta).toBeGreaterThan(0); s.paso(10, nada); expect([s.corte, s.protesta]).toEqual([0, 0]);
});
test('las quejas salen en tanda por cada molestia nueva, y no al cargar la partida', () => {
  const s = new Senales(3); let n = 0; for (let k = 0; k < 100; k++) if (s.paso(.1, nada)) n++; expect(n).toBe(0);
  for (let k = 0; k < 100; k++) if (s.paso(.1, { ...nada, molestias: 4 })) n++; expect(n).toBe(6);
  for (let k = 0; k < 100; k++) if (s.paso(.1, { ...nada, molestias: 4, molestan: true })) n++; expect(n).toBeGreaterThan(7); expect(n).toBeLessThan(11);
});
test('la marcha dobla la esquina sin saltos', () => { let a = recorrido(0, 6, 1, -1); for (let s = .1; s <= 24; s += .1) { const b = recorrido(s, 6, 1, -1); expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(.15); a = b; } });
