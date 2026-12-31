import { readFileSync } from 'node:fs';
import { Centrales, Mejoras, Dificultades, Modos, Terreno } from '../config/esquema.ts';
const j = (f: string) => JSON.parse(readFileSync(new URL(`../config/${f}.json`, import.meta.url), 'utf8'));
Terreno.parse(j('terreno')); Centrales.parse(j('centrales')); Mejoras.parse(j('mejoras')); Dificultades.parse(j('dificultad')); 
const modos = Modos.parse(j('modos')); // null = catálogo completo; todo nombre debe existir
for (const m of Object.values(modos)) for (const [lista, cat] of [[m.centrales, 'centrales'], [m.mejoras, 'mejoras'], [m.grados, 'dificultad']] as const) for (const k of lista ?? []) if (!(k in j(cat))) throw new Error(`${m.nombre}: "${k}" no existe en ${cat}.json`);
console.log('Configuración válida');
