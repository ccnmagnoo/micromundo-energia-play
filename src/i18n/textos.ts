// Textos del juego. El modo escolar reemplaza solo lo que dice distinto.
import general from './es-general.json';
import escolar from './es-escolar.json';
import { C, M } from '../sim/datos.ts';

export const txt = general;
export const esc = escolar;
type Rama = { [k: string]: unknown };
function mezclar(a: Rama, b: Rama) { for (const [k, v] of Object.entries(b)) if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') mezclar(a[k] as Rama, v as Rama); else a[k] = v; }
export function usarModo(textos: 'general' | 'escolar') { if (textos === 'escolar') mezclar(general as Rama, escolar as Rama); }
/** Nombre visible de una central o mejora. */
export const nombre = (t: string) => (txt.nombres as Record<string, string>)[t] ?? (C[t] ?? M[t])!.nombre;
