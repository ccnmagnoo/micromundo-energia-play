import { expect, test } from 'vitest';
import { crearMapa } from '../src/sim/mapa.ts';
import { Partida, repetir } from '../src/sim/motor.ts';
const nueva = () => { const p = new Partida({ semilla: 3, dif: 'normal', mapa: crearMapa(3) }); p.sinEventos = true; return p; };
test('horas seguidas sin energía son un solo corte', () => {
  const p = nueva(), us = p.us; p.us = []; for (let k = 0; k < 5; k++) p.paso(); expect([p.cortes, p.horasCorte]).toEqual([1, 5]);
  p.us = us; p.pob = 1000; p.paso(); expect(p.enCorte).toBe(false); p.us = []; p.paso(); expect([p.cortes, p.horasCorte]).toEqual([2, 6]);
});
test('una central suma una molestia al empezar a molestar y otra por cada año que siga', () => {
  const p = nueva(), dias = (n: number) => { for (let h = 0; h < 24 * n; h++) { p.pob = 5000; p.paso(); } }, n = p.us.length; for (const u of p.us) u.pesoRechazo = 3; expect(p.molestan().length).toBe(n);
  dias(1); expect(p.molestias).toBe(n); dias(23); expect(p.molestias).toBe(n); dias(1); expect(p.molestias).toBe(2 * n);
  for (const u of p.us) u.pesoRechazo = 0; dias(30); expect(p.molestias).toBe(2 * n); for (const u of p.us) u.pesoRechazo = 3; dias(1); expect(p.molestias).toBe(3 * n);
});
test('los contadores se recuperan al cargar una partida', () => {
  const op = { semilla: 9, dif: 'experto', mapa: crearMapa(9) }, a = new Partida(op); for (let h = 0; h < 24 * 60; h++) { if (h % 240 === 12) a.aplicar({ a: 'poblar', hab: 1000 }); a.paso(); } const b = repetir(op, a.registro, a.t);
  expect(a.cortes + a.molestias).toBeGreaterThan(0); expect([b.cortes, b.horasCorte, b.molestias, b.protestas]).toEqual([a.cortes, a.horasCorte, a.molestias, a.protestas]);
});
