import { readFileSync } from 'node:fs';
import { generar } from './terreno.js';
const c = JSON.parse(readFileSync(new URL('../config/terreno.json', import.meta.url), 'utf8')); const S = 300, L: any[] = []; let mal = 0;
for (let s = 1; s <= S; s++) try { L.push(generar(c, s)); } catch { mal++; }
console.log('mapas', S, 'sin solución', mal, 'intentos medio', (L.reduce((a, m) => a + m.intentos, 0) / L.length).toFixed(1), 'máx', Math.max(...L.map(m => m.intentos)));
for (const k of Object.keys(c.garantias)) { const v = L.map(m => m.est[k]).sort((a, b) => a - b); console.log(k.padEnd(13), [0, .5, 1].map(q => v[Math.min(v.length - 1, Math.floor(q * v.length))].toFixed(3)).join('  ')); }
