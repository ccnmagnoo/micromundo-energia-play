import { expect, test } from 'vitest';
import { crearMapa } from '../src/sim/mapa.ts';
import { M, MOD } from '../src/sim/datos.ts';
import { Partida } from '../src/sim/motor.ts';
const nueva = (modo = 'general', dif = 'normal') => { const p = new Partida({ semilla: 3, modo, dif, mapa: crearMapa(3) }); p.dinero = 1e6; p.pob = 60000; return p; };
test('las medidas sugeridas suben con la dificultad y son menos en el modo escolar', () => {
  const meta = (m: string) => MOD[m]!.grados.map(g => nueva(m, g).d.metaEficiencia); expect(meta('general')).toEqual([6, 8, 11, 14]); expect(meta('escolar')).toEqual([3, 4, 6]);
});
test('cada nivel de una mejora de eficiencia cuenta como una medida, y las demás no cuentan', () => {
  const p = nueva(); for (const tipo of ['led', 'led', 'parques', 'autosElec', 'techosSolares', 'redIntel']) expect(p.aplicar({ a: 'mejorar', tipo }).ok).toBe(true); expect(p.medidas).toBe(3); expect(p.ahorro()).toBeGreaterThan(0); expect(p.mej.led).toBe(2);
});
test('cada mejora marcada como eficiencia baja el consumo', () => {
  for (const k of nueva().deEficiencia) { const p = nueva(); p.mej = { autosElec: 1, [k]: M[k]!.niveles }; expect(p.ahorro(), k).toBeGreaterThan(0); } const p = nueva(); p.mej = { autosElec: 3 }; expect(p.ahorro()).toBe(0);
});
