import { expect, test } from 'vitest';
import { alcance, Calendario, DURA } from '../src/escena/fuegos.ts';
test('los fuegos salen una vez por año nuevo y no al cargar una partida', () => {
  const c = new Calendario(3); expect([3.2, 3.99, 4, 4.01, 4.9, 5].map(a => c.cambio(a))).toEqual([false, false, true, false, false, true]); expect(c.cambio(4.9)).toBe(false);
});
test('las chispas se abren rápido y se frenan, y todo termina en pocos segundos', () => { expect(alcance(0)).toBe(0); expect(alcance(.3)).toBeGreaterThan(.5); expect(alcance(2)).toBeLessThan(1); expect(DURA).toBeLessThan(10); });
