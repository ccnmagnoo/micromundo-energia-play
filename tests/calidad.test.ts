import { expect, test } from 'vitest';
import { inicial, Vigia } from '../src/estado/calidad.ts';
import { triangulosLivianos } from '../src/escena/centrales.ts';
import { C } from '../src/sim/datos.ts';
const correr = (v: Vigia, ms: number, seg: number, c: 'alta' | 'media' | 'baja') => { for (let t = 0; t < seg * 1000; t += ms) { const x = v.medir(ms, c); if (x) return x; } return null; };
test('la calidad automática baja solo si el juego va lento de forma sostenida', () => {
  expect(correr(new Vigia(), 16.7, 60, 'alta')).toBe(null); expect(correr(new Vigia(), 40, 10, 'alta')).toBe('media'); expect(correr(new Vigia(), 40, 10, 'media')).toBe('baja'); expect(correr(new Vigia(), 40, 30, 'baja')).toBe(null);
  const v = new Vigia(); correr(v, 16.7, 4, 'alta'); expect(correr(v, 40, 2.1, 'alta')).toBe(null); expect(correr(v, 16.7, 20, 'alta')).toBe(null);
  expect(inicial(true, 390)).toBe('baja'); expect(inicial(false, 390)).toBe('alta'); expect(inicial(true, 1400)).toBe('alta');
});
test('cada central tiene un modelo liviano de menos de 1.200 triángulos', () => { for (const t of Object.keys(C)) { expect(triangulosLivianos(t), t).toBeGreaterThan(10); expect(triangulosLivianos(t), t).toBeLessThan(1200); } });
