// Generador de terreno: puro y determinista. La misma semilla da el mismo mapa en el motor y en la escena.
// Es el generador de spec/sim/terreno.js con tipos; tests/terreno.test.ts comprueba que ambos coinciden.
import type { Terreno } from '../config/esquema.ts';
export type Ruido = (x: number, y: number, o?: number) => number;
export type Relieve = {
  N: number; H: number; h: Float32Array; tipo: string[]; est: Record<string, number>;
  costa: (x: number) => number; humedad: (x: number, z: number) => number; alt: (x: number, z: number) => number;
  rio: (z: number) => number; embalse: { x: number; z: number }; f: Ruido;
};
export const rng = (s: number) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const suave = (a: number, b: number, v: number) => { const x = Math.max(0, Math.min(1, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
export function ruido(sem: number): Ruido {
  const g = (i: number, j: number) => { let t = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(sem, 1274126177); t = Math.imul(t ^ (t >>> 13), 1103515245); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const n = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = suave(0, 1, x - i), v = suave(0, 1, y - j); return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  return (x, y, o = 3) => { let s = 0, a = 1, t = 0; for (let k = 0; k < o; k++) { s += a * n(x, y); t += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / t; };
}
function intento(c: Terreno, sem: number): Relieve {
  const N = c.lado, H = N / 2, r = rng(sem), f = ruido(sem), an = N + 1;
  const bah = Array.from({ length: c.costa.bahias }, () => ({ x: (r() - .5) * N * .9, a: (r() < .6 ? -1 : 1) * (3 + r() * 4), w: 4 + r() * 5 }));
  const costa = (x: number) => c.costa.posicion + (f(x / 15, 3.3) - .5) * 2 * c.costa.variacion + bah.reduce((s, b) => s + b.a * Math.exp(-(((x - b.x) / b.w) ** 2)), 0) + (f(x / 2.5, 8.1, 2) - .5) * 1.6;
  const pie = (x: number) => c.montanas.inicio + (f(x / 11, 40.7) - .5) * 2 * c.montanas.variacion;
  const r0 = (r() - .5) * N * .5, rio = (z: number) => r0 + (f(z / 11, 71.3, 2) - .5) * 20;
  const zE = costa(r0) - pie(r0) - 1.5, xE = rio(zE), islas = Array.from({ length: c.islas.min + Math.floor(r() * (c.islas.max - c.islas.min + 1)) }, () => { const x = (r() - .5) * N * .82; return { x, z: Math.min(H - 3.5, costa(x) + 7 + r() * 6), w: 1.6 + r() * 1.9, h: 1.1 + r() * 1.5 }; });
  const lado = r() < .5 ? 1 : -1; // de qué lado queda el desierto
  const humedad = (x: number, z: number) => .55 * f(x / 13 + 50, z / 13, 3) + .45 * suave(-H, H, x * lado);
  const alt = (x: number, z: number) => {
    const d = costa(x) - z; let h;
    if (d < 0) { h = -.25 - Math.min(2.2, -d * .28); for (const i of islas) { const g = Math.exp(-(((x - i.x) ** 2 + (z - i.z) ** 2) / i.w ** 2)); h += (i.h - h + (f(x / 1.7, z / 1.7, 1) - .5) * .4) * g; } return h; }
    const t = suave(0, 15, d - pie(x)), cr = 1 - Math.abs(2 * f(x / 8.5, z / 8.5, 4) - 1), pico = Math.max(0, (cr - .45) / .55);
    h = .5 + suave(0, 2.5, d) * .12 + (f(x / 5, z / 5, 2) - .5) * .22;
    h += suave(c.colinas.umbral - .05, c.colinas.umbral + .14, f(x / 7 + 90, z / 7, 2)) * c.colinas.altura * suave(4, 8, d);
    h += t * (c.montanas.alturaMin * .55 + pico ** 1.35 * (c.montanas.alturaMax - 1));
    const dr = Math.abs(x - rio(z)); if (z > zE - 1) h = Math.min(h, -.32 + suave(c.rio.ancho * .55, c.rio.ancho * 1.6 + t * 4, dr) * (h + .32));
    const de = Math.hypot(x - xE, z - zE); h = Math.min(h, -.35 + suave(c.rio.embalse * .7, c.rio.embalse * 1.45, de) * (h + .35)); return h;
  };
  const h = new Float32Array(an * an); for (let j = 0; j < an; j++) for (let i = 0; i < an; i++) h[j * an + i] = alt(i - H, j - H);
  const tipo = new Array<string>(N * N), cu: Record<string, number> = {}; let viento = 0, oleaje = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const v = [h[j * an + i], h[j * an + i + 1], h[(j + 1) * an + i], h[(j + 1) * an + i + 1]], m = (v[0] + v[1] + v[2] + v[3]) / 4, p = Math.max(...v) - Math.min(...v), x = i + .5 - H, z = j + .5 - H, d = costa(x) - z, hu = humedad(x, z); let t: string;
    if (d < 0) t = m > .1 ? 'isla' : 'mar'; else if (Math.min(...v) < .08) t = Math.hypot(x - xE, z - zE) < c.rio.embalse * 1.5 ? 'embalse' : 'rio'; else if (m > c.montanas.nieveDesde) t = 'nieve';
    else if (m > c.montanas.alturaMin || p > 1.15) t = hu > c.bosques.umbralHumedad && m < c.bosques.limiteAltura && p < 1.7 ? 'bosque' : 'montana'; else if (d < 1.6) t = 'playa';
    else if (hu < c.desierto.umbralHumedad) t = 'desierto'; else if (hu > c.bosques.umbralHumedad && f(x / 4.5, z / 4.5 + 200, 2) > c.bosques.claros + .06) t = 'bosque'; else if (m > 1.25) t = 'colina'; else t = hu > .47 ? 'agricola' : 'pradera';
    tipo[j * N + i] = t; cu[t] = (cu[t] ?? 0) + 1; if (t === 'colina') viento++; if (d < 0 && d > -2) oleaje++;
  }
  const T = N * N, q = (...k: string[]) => k.reduce((s, x) => s + (cu[x] ?? 0), 0) / T; const est = { construible: q('pradera', 'agricola', 'desierto', 'colina'), bosque: q('bosque'), montana: q('montana', 'nieve'), mar: q('mar'), llanoArido: q('desierto'), sitiosViento: viento, costaOleaje: oleaje };
  return { N, H, h, tipo, est, costa, humedad, alt, rio, embalse: { x: xE, z: zE }, f };
}
export function generar(c: Terreno, semilla: number): Relieve & { semilla: number; intentos: number } { for (let k = 0; k < c.intentosMax; k++) { const m = intento(c, semilla + k * 7919); if (Object.entries(c.garantias).every(([q, v]) => m.est[q] >= v)) return { ...m, semilla, intentos: k + 1 }; } throw new Error(`Sin mapa válido para la semilla ${semilla}`); }
