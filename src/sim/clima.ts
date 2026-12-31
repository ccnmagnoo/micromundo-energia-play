// Clima diario. Solo consume el azar de la partida, así que el pronóstico se puede calcular por adelantado.
import { B, K } from './datos.ts';

export type Tiempo = { cielo: string; viento: number; ola: number };
export const estacion = (dia: number) => K.estaciones[Math.floor(dia / B.diasEstacion) % 4]!;

export function siguienteTiempo(t: Tiempo, dia: number, volatilidad: number, r: () => number): Tiempo {
  const e = estacion(dia); let { cielo } = t;
  if (r() > K.persistencia) {
    const ps = Object.entries(K.probCielo[e]!).map(([k, x]) => [k, k === 'despejado' || k === 'parcial' ? x : x * volatilidad] as const);
    let q = r() * ps.reduce((a, b) => a + b[1], 0);
    for (const [k, x] of ps) { q -= x; if (q <= 0) { cielo = k; break; } }
  }
  const ruido = (r() + r() + r()) / 1.5 - 1;
  let viento = Math.max(0, .45 * t.viento + .55 * K.vientoMedio[e]! * (1 + 1.0 * volatilidad * ruido));
  if (cielo === 'tormenta') viento = Math.max(viento, 14 + 14 * r());
  return { cielo, viento, ola: .7 * t.ola + .3 * Math.min(1, viento / 13) };
}

/** Altura del sol de 0 a 1 a una hora del día. */
export function sol(estac: string, h: number) {
  const [a, b] = K.horasSol[estac]!;
  return h <= a || h >= b ? 0 : Math.sin(Math.PI * (h - a) / (b - a));
}
export const vientoHora = (v: number, h: number) => v * (1 + .15 * Math.sin(h / 3.8));
export function curvaEolica(v: number) {
  const c = K.vientoCurva;
  return v < c.arranque || v > c.corte ? 0 : Math.min(1, ((v - c.arranque) / (c.nominal - c.arranque)) ** 2);
}
