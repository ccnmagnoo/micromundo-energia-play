import { expect, it } from 'vitest';
import { generar } from '../src/sim/terreno.ts';
import { crearMapa, revisar, buscarSitio } from '../src/sim/mapa.ts';
import { C, REGLAS, TERRENO } from '../src/sim/datos.ts';
// @ts-ignore generador de referencia de la SPEC
import { generar as ref } from '../spec/sim/terreno.js';

it('coincide con el generador de la SPEC', () => { for (const s of [1, 7, 42]) { const a = generar(TERRENO, s), b = ref(TERRENO, s); expect(a.tipo).toEqual(b.tipo); expect([...a.h]).toEqual([...b.h]); } });
it('veinte semillas seguidas dan mapas válidos con sitio para cada central', () => {
  const vistos = new Set<string>();
  for (let s = 1; s <= 20; s++) {
    const m = crearMapa(s); vistos.add(m.tipo.join()); for (const t of ['bosque', 'montana', 'rio', 'mar']) expect(m.tipo).toContain(t);
    for (const c of Object.keys(C)) expect(buscarSitio(m, c, () => 0), `${c} en la semilla ${s}`).not.toBeNull();
    for (const [t, n] of Object.entries(REGLAS.sitiosFijos)) expect(m.fijos[t]).toHaveLength(n);
  }
  expect(vistos.size).toBe(20);
});
it('no deja construir en la ciudad ni en el mar', () => { const m = crearMapa(7); expect(revisar(m, 'carbon', { i: m.ci, j: m.cj }).motivo).toBe('ciudad'); expect(revisar(m, 'carbon', { i: 30, j: 60 }).ok).toBe(false); });
