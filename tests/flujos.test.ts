import { expect, test } from 'vitest';
import { arco, grosor } from '../src/escena/flujos.ts';
test('la línea de energía aparece solo si la central entrega, y crece con la potencia', () => { expect(grosor(0)).toBe(0); expect(grosor(2)).toBeGreaterThan(.3); expect(grosor(.02)).toBe(0); expect(grosor(20)).toBeGreaterThan(grosor(5)); expect(grosor(500)).toBe(1); });
test('el arco parte en la central y llega a la ciudad', () => { expect(arco(1, 3, 2, 0)).toBe(1); expect(arco(1, 3, 2, 1)).toBe(3); expect(arco(1, 3, 2, .5)).toBe(4); });
