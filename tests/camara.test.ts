import { beforeAll, expect, test } from 'vitest';
import { Camara } from '../src/escena/camara.ts';
beforeAll(() => { globalThis.addEventListener ??= (() => {}) as typeof addEventListener; });
const en = (w: number, h: number) => { const c = new Camara({ addEventListener() {} } as unknown as HTMLElement, true); c.medir(w, h); return c; }, px = (c: Camara) => c.ancho / (c.cam.right - c.cam.left);
test('al máximo acercamiento una casilla mide lo mismo en un teléfono que en un computador', () => {
  for (const [w, h] of [[360, 740], [390, 844], [844, 390], [1440, 860]] as const) { const c = en(w, h); c.acercar(99); expect(px(c)).toBeCloseTo(44, 0); c.acercar(.001); expect(c.zoom).toBe(.5); }
});
test('cinco toques del botón + llevan de la vista general al máximo', () => { const c = en(390, 844); for (let k = 0; k < 5; k++) c.paso(1); expect(c.zoom).toBeCloseTo(c.tope, 5); for (let k = 0; k < 5; k++) c.paso(-1); expect(c.zoom).toBeCloseTo(1, 5); });
test('ir a una central acerca la vista pero nunca la aleja, y girar el teléfono respeta el tope', () => {
  const c = en(390, 844); c.visitar(3, 2, 4); expect(px(c)).toBeCloseTo(16, 1); c.acercar(99); c.visitar(3, 2, 4); expect(px(c)).toBeCloseTo(44, 1); c.medir(1440, 860); expect(c.zoom).toBeLessThanOrEqual(c.tope);
});
