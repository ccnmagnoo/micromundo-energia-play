// La partida se guarda como semilla más lista de acciones, y se reconstruye repitiéndolas.
// Versión 2: las partidas del prototipo usaban otras reglas y no se pueden repetir; quedan intactas en su clave antigua.
import { z } from 'zod';
import type { Partida, Registro } from '../sim/motor.ts';

const CLAVE = 'micromundo-energia-play:partida-2';
const sitio = z.object({ i: z.int(), j: z.int() }).nullable(), t = z.int().min(0);
const accion = z.discriminatedUnion('a', [
  z.object({ a: z.literal('construir'), tipo: z.string(), sitio }), z.object({ a: z.literal('mejorar'), tipo: z.string() }), z.object({ a: z.literal('retirar'), id: z.int() }),
  z.object({ a: z.literal('prestar'), monto: z.number().positive() }), z.object({ a: z.literal('pagar'), monto: z.number().positive() }), z.object({ a: z.literal('orden'), orden: z.enum(['limpio', 'barato']) }),
  z.object({ a: z.literal('responder'), n: t, resp: z.enum(['a', 'b']) }), z.object({ a: z.literal('contestar'), opcion: t }), z.object({ a: z.literal('poblar'), hab: z.int().positive() }),
]);
const Guardada = z.object({ version: z.literal(2), semilla: z.int(), dif: z.string(), modo: z.string(), ajuste: z.record(z.string(), z.number()).nullable(), ingresos: z.number().positive().optional(), t, registro: z.array(z.object({ t, accion })) });
export type Guardada = z.infer<typeof Guardada> & { registro: Registro[] };

export function guardar(p: Partida) {
  const g: Guardada = { version: 2, semilla: p.semilla, dif: p.dif, modo: p.modoId, ajuste: p.ajuste as Record<string, number> | null, ingresos: p.ingresosGrado, t: p.t, registro: p.registro };
  try { localStorage.setItem(CLAVE, JSON.stringify(g)); return true; } catch { return false; }
}
/** Ingresos con que se jugó una partida guardada. Las de Experto anteriores a la 0.9.7 no lo anotaban y usaban 0,74. */
export const ingresosDe = (g: { dif: string; ingresos?: number | undefined }) => g.ingresos ?? (g.dif === 'experto' ? .74 : undefined);
export function leer(): Guardada | null {
  try { const r = Guardada.safeParse(JSON.parse(localStorage.getItem(CLAVE) ?? 'null')); return r.success ? r.data as Guardada : null; } catch { return null; }
}
export const borrar = () => { try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };
