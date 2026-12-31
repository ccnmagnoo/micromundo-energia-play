import { expect, test } from 'vitest';
import { Guia, LECTURA, semillaConNubes } from '../src/estado/guia.ts';
import { crearMapa } from '../src/sim/mapa.ts';
import { Partida } from '../src/sim/motor.ts';
import escolar from '../src/i18n/es-escolar.json';
let k = 3; const azar = () => (k = k * 16807 % 2147483647) / 2147483647;
/** Juega la guía como lo haría una persona y devuelve los pasos y los segundos de reloj a 1x. */
function jugar(tipo: string, dif: string, modo: string, semilla: number) {
  const p = new Partida({ semilla, dif, modo, ajuste: null }), g = new Guia(p), pasos: string[] = []; let horas = 0; g.empezar();
  for (let n = 0; g.activa && n < 2000; n++) {
    if (pasos.at(-1) !== g.paso) pasos.push(g.paso!);
    if (LECTURA.includes(g.paso!)) g.seguir(); else if (g.paso === 'elegir') g.revisar(true); else if (g.paso === 'colocar') { expect(p.aplicar({ a: 'construir', tipo, sitio: null }).ok).toBe(true); g.revisar(false); } else if (g.paso === 'led') { expect(p.aplicar({ a: 'mejorar', tipo: 'led' }).ok).toBe(true); g.revisar(false); } else { p.paso(); horas++; g.revisar(false); }
  }
  return { pasos, horas, g };
}
test('la guía llega al final con cualquier primera central, en menos de 5 minutos a 1x', () => {
  for (const [modo, dif] of [['general', 'normal'], ['general', 'experto'], ['escolar', 'relajado']] as const) for (const tipo of ['carbon', 'solar', 'eolica']) for (let i = 0; i < 6; i++) {
    const { pasos, horas, g } = jugar(tipo, dif, modo, i * 31 + 1); expect(pasos.filter(x => x !== 'espera')).toEqual(['diesel', 'elegir', 'colocar', 'obra', 'clima', 'led', 'baja', 'meta']); expect(horas).toBeLessThan(200); expect(g.ahorro).toBeGreaterThan(.02);
  }
});
test('el mapa de la primera partida trae el día nublado a tiempo', () => { for (let i = 0; i < 12; i++) { const semilla = semillaConNubes({ dif: 'normal', modo: 'general' }, azar); expect(jugar('solar', 'normal', 'general', semilla).g.motivo).toBe('nubes'); const a = new Partida({ semilla, dif: 'normal', modo: 'general', ajuste: null }), b = new Partida({ semilla, dif: 'normal', modo: 'general', ajuste: null, mapa: crearMapa(semilla) }); for (let h = 0; h < 96; h++) { a.paso(); b.paso(); } expect(b.tiempo).toEqual(a.tiempo); } });
test('en modo escolar cada frase de la guía tiene 15 palabras o menos', () => { for (const s of JSON.stringify(escolar.guia).match(/"[^"]+"/g)!) for (const f of s.split(/[.!?:]/)) expect(f.trim().split(/\s+/).length, f).toBeLessThanOrEqual(15); });
