// Carga y valida toda la configuración. Un valor inválido lanza un error aquí, y también detiene la compilación.
import base from '../config/base.json' with { type: 'json' };
import centrales from '../config/centrales.json' with { type: 'json' };
import mejoras from '../config/mejoras.json' with { type: 'json' };
import clima from '../config/clima.json' with { type: 'json' };
import dificultad from '../config/dificultad.json' with { type: 'json' };
import modos from '../config/modos.json' with { type: 'json' };
import terreno from '../config/terreno.json' with { type: 'json' };
import reglas from '../config/reglas.json' with { type: 'json' };
import eventos from '../config/eventos.json' with { type: 'json' };
import preguntas from '../config/preguntas.json' with { type: 'json' };
import { Centrales, Mejoras, Dificultades, Modos, Terreno, Reglas, Eventos, Preguntas } from '../config/esquema.ts';

export const B = base;
export const C = Centrales.parse(centrales);
export const M = Mejoras.parse(mejoras);
export const DIF = Dificultades.parse(dificultad);
export const MOD = Modos.parse(modos);
export const TERRENO = Terreno.parse(terreno);
export const REGLAS = Reglas.parse(reglas);
export const EV = Eventos.parse(eventos);
export const PREGUNTAS = Preguntas.parse(preguntas);

/** Medidas de eficiencia que se sugieren para ganar. Es un consejo: no cambia las condiciones de victoria. */
export const metaEficiencia = (modo: string, dif: string) => Math.round(DIF[dif]!.metaEficiencia * MOD[modo]!.escalaMetaEficiencia);

type Cielo = { solar: number; csp: number; lluvia: number };
export type Clima = {
  estaciones: string[]; cielo: Record<string, Cielo>; probCielo: Record<string, Record<string, number>>; persistencia: number;
  horasSol: Record<string, [number, number]>; vientoMedio: Record<string, number>;
  vientoCurva: { arranque: number; nominal: number; corte: number }; climatizacion: Record<string, number>;
};
export const K = clima as unknown as Clima;

const existe = (lista: readonly string[] | null, cat: Record<string, unknown>, donde: string) => {
  for (const k of lista ?? []) if (!(k in cat)) throw new Error(`${donde}: "${k}" no existe en el catálogo`);
};
for (const [k, m] of Object.entries(MOD)) { existe(m.centrales, C, k); existe(m.mejoras, M, k); existe(m.grados, DIF, k); }
for (const [k, m] of Object.entries(MOD)) { const hay = Object.entries(M).reduce((s, [t, x]) => s + (x.eficiencia && (!m.mejoras || m.mejoras.includes(t)) ? x.niveles : 0), 0); for (const g of m.grados) if (metaEficiencia(k, g) > hay) throw new Error(`${k}, ${g}: se sugieren más medidas de eficiencia que las ${hay} que existen`); }
existe(Object.keys(REGLAS.sitiosFijos), C, 'sitiosFijos'); existe(Object.keys(REGLAS.sitiosMinimos), C, 'sitiosMinimos');
for (const [k, n] of Object.entries(REGLAS.sitiosFijos)) if (C[k]!.maxUnidades === null || C[k]!.maxUnidades! > n) throw new Error(`"${k}" admite más unidades que sitios tiene el mapa`);
for (const [k, c] of Object.entries(C)) if (!(k in REGLAS.sitiosFijos) && !REGLAS.terrenos[c.terreno]) throw new Error(`Falta el terreno de "${k}" en reglas.json`);
