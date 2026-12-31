import { expect, test } from 'vitest';
import { C } from '../src/sim/datos.ts';
import { agrupar, arco, grosor } from '../src/escena/flujos.ts';
test('la línea de energía aparece solo si la central entrega, y crece con la potencia', () => { expect(grosor(0)).toBe(0); expect(grosor(2)).toBeGreaterThan(.3); expect(grosor(.02)).toBe(0); expect(grosor(20)).toBeGreaterThan(grosor(5)); expect(grosor(120)).toBeGreaterThan(grosor(60)); expect(grosor(9000)).toBeLessThan(2); });
test('el arco parte en la central y llega a la ciudad', () => { expect(arco(1, 3, 2, 0)).toBe(1); expect(arco(1, 3, 2, 1)).toBe(3); expect(arco(1, 3, 2, .5)).toBe(4); });
test('las centrales vecinas del mismo tipo comparten una sola línea', () => {
  const u = (id: number, tipo: string, i: number, j: number) => ({ id, tipo, sitio: { i, j }, listaDia: 0, inicioDia: 0, carga: 0, prod: 1, factor: 1, pesoRechazo: 1 }), [w] = C.solar!.huella;
  const g = agrupar([u(1, 'solar', 0, 0), u(2, 'solar', w, 0), u(3, 'solar', 2 * w + 1, 0), u(4, 'solar', 40, 40), u(5, 'eolica', 0, 6)]).map(x => x.firma);
  expect(g.toSorted()).toEqual(['1,2,3', '4', '5']); // La 1 y la 3 no se tocan: las une la 2.
});
