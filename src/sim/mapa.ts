// Territorio de una partida: relieve, sitio de la ciudad y casillas ocupadas. Sin gráficos.
import { C, REGLAS, TERRENO } from './datos.ts';
import { generar, suave, type Relieve } from './terreno.ts';

export type Sitio = { i: number; j: number };
export type Motivo = '' | 'fuera' | 'ocupado' | 'ciudad' | 'terreno' | 'pendiente' | 'sitio' | 'reservado' | 'agua';
export type Revision = { ok: boolean; motivo: Motivo; malas: number[]; desnivel: number };
/** `fijos`: los pocos lugares donde caben embalses, geotermia y bombeo. `agua`: casillas hasta el mar o el río más cercano. */
export type Mapa = Relieve & { semilla: number; ci: number; cj: number; ocupado: Int32Array; fijos: Record<string, Sitio[]>; reservado: Uint8Array; agua: Uint8Array };

const LLANO = new Set(['pradera', 'agricola']);
export const esFijo = (tipo: string): tipo is keyof typeof REGLAS.sitiosFijos => tipo in REGLAS.sitiosFijos;
const enMar = (tipo: string) => REGLAS.terrenos[C[tipo]!.terreno]?.[0] === 'mar';

/** Si al territorio le falta algún sitio obligatorio, prueba otro. La misma semilla da siempre el mismo. */
export function crearMapa(semilla: number): Mapa {
  for (let k = 0; k < TERRENO.intentosMax; k++) { const m = intentar(semilla + k * 104729); if (m) return { ...m, semilla }; }
  throw new Error(`Sin territorio válido para la semilla ${semilla}`);
}
function intentar(semilla: number): Mapa | null {
  const m = generar(TERRENO, semilla), { N, H, h, tipo } = m, an = N + 1, R = REGLAS.ciudad.radio;
  // La ciudad nace en el llano con más vecinos planos cerca del centro.
  let mejor = -Infinity, ci = H, cj = H;
  for (let j = R + 1; j < N - R - 1; j++) for (let i = R + 1; i < N - R - 1; i++) {
    let s = 0;
    for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) if (LLANO.has(tipo[(j + b) * N + i + a]!)) s++;
    s -= Math.hypot(i - H, j - H) * .6;
    if (s > mejor) { mejor = s; ci = i; cj = j; }
  }
  for (let j = 0; j < an; j++) for (let i = 0; i < an; i++) {
    const k = j * an + i, d = Math.max(Math.abs(i - ci - .5), Math.abs(j - cj - .5));
    if (d < R + 3 && h[k]! > .08) h[k]! += (.6 - h[k]!) * (1 - suave(R + .5, R + 3, d));
  }
  const mapa: Mapa = { ...m, semilla, ci, cj, ocupado: new Int32Array(N * N), fijos: {}, reservado: new Uint8Array(N * N), agua: distanciaAgua(tipo, N) };
  return ubicarFijos(mapa) && Object.entries(REGLAS.sitiosMinimos).every(([t, n]) => caben(mapa, t, n)) ? mapa : null;
}
function distanciaAgua(tipo: string[], N: number) {
  const d = new Uint8Array(N * N).fill(99); let borde: number[] = [];
  tipo.forEach((t, k) => { if (t === 'mar' || t === 'rio' || t === 'embalse') { d[k] = 0; borde.push(k); } });
  for (let n = 1; borde.length && n < 12; n++) {
    const sig: number[] = [];
    for (const k of borde) { const i = k % N; for (const q of [i ? k - 1 : -1, i < N - 1 ? k + 1 : -1, k - N, k + N]) if (q >= 0 && q < N * N && d[q] === 99) { d[q] = n; sig.push(q); } }
    borde = sig;
  }
  return d;
}
type Medida = { rio: number; agua: number; monte: number; lo: number; hi: number; medio: number };
function medir(m: Mapa, tipo: string, s: Sitio): Medida | null {
  const r: Medida = { rio: 0, agua: 0, monte: 0, lo: Infinity, hi: -Infinity, medio: 0 }, l = huella(m, tipo, s);
  for (const k of l) {
    const i = k % m.N, j = Math.floor(k / m.N), t = m.tipo[k]!; if (m.reservado[k] || enCiudad(m, i, j) || t === 'mar' || t === 'playa' || t === 'isla') return null;
    if (t === 'rio' || t === 'embalse') r.rio++; if (t === 'montana' || t === 'nieve') r.monte++;
    for (const y of alturas(m, i, j)) { r.lo = Math.min(r.lo, y); r.hi = Math.max(r.hi, y); r.medio += y / l.length / 4; }
  }
  return r;
}
const PUNTAJE: Record<string, (r: Medida, lejos: number, s: Sitio) => number> = {
  // Río arriba, donde el valle se cierra
  hidro: (r, _l, s) => r.rio < 5 ? -Infinity : r.medio * 3 + r.rio * .15 - s.j * .25,
  geotermia: (r, l) => r.rio || r.hi - r.lo > REGLAS.pendienteMax || l < 4 ? -Infinity : Math.min(3.5, r.medio) - (r.hi - r.lo) + r.monte * .1,
  bombeo: (r, l) => r.rio || r.monte < 15 || r.hi - r.lo < 1 ? -Infinity : -Math.abs(r.medio - 3.2) - Math.abs(r.hi - r.lo - 2.5) * .5 - l * .03,
};
function ubicarFijos(m: Mapa) {
  for (const [tipo, n] of Object.entries(REGLAS.sitiosFijos)) {
    const l: Sitio[] = m.fijos[tipo] = [], [w, d] = C[tipo]!.huella, aparte = tipo === 'geotermia' ? 10 : 0;
    while (l.length < n) {
      let mejor: Sitio | null = null, max = -Infinity;
      for (let j = 0; j + d <= m.N; j++) for (let i = 0; i + w <= m.N; i++) {
        const s = { i, j }; if (l.some(q => Math.hypot(q.i - i, q.j - j) < aparte)) continue; const r = medir(m, tipo, s); if (!r) continue;
        const p = PUNTAJE[tipo]!(r, distanciaCiudad(m, tipo, s), s); if (p > max) { max = p; mejor = s; }
      }
      if (!mejor) return false; l.push(mejor); asentar(m, tipo, mejor); for (const k of huella(m, tipo, mejor)) m.reservado[k] = 1;
    }
  }
  return true;
}
/** Suaviza el relieve bajo un sitio fijo: el embalse queda en un valle y el bombeo en una terraza. */
function asentar(m: Mapa, tipo: string, s: Sitio) {
  if (tipo === 'geotermia') return; const [w, d] = C[tipo]!.huella, an = m.N + 1, medio = medir(m, tipo, s)!.medio, techo = tipo === 'hidro' ? .8 : medio + .25, piso = tipo === 'hidro' ? -Infinity : medio - .25;
  for (let j = 0; j < an; j++) for (let i = 0; i < an; i++) {
    const f = Math.hypot(Math.max(0, s.i - i, i - s.i - w), Math.max(0, s.j - j, j - s.j - d)); if (f > 8) continue; const k = j * an + i;
    if (m.h[k]! < .08) continue; m.h[k] = Math.max(Math.min(m.h[k]!, techo + f * 1.5), piso - f * 1.5);
  }
  for (let j = 0; j < m.N; j++) for (let i = 0; i < m.N; i++) if (m.tipo[j * m.N + i] === 'nieve' && altura(m, i, j) < TERRENO.montanas.alturaMin) m.tipo[j * m.N + i] = 'montana';
}
/** ¿Hay lugar para n unidades sin que se pisen? */
function caben(m: Mapa, tipo: string, n: number) {
  const usadas = new Set<number>(); let c = 0;
  for (let j = 0; j < m.N && c < n; j++) for (let i = 0; i < m.N && c < n; i++) { const s = { i, j }; if (!revisar(m, tipo, s).ok) continue; const l = huella(m, tipo, s); if (l.some(k => usadas.has(k))) continue; l.forEach(k => usadas.add(k)); c++; }
  return c >= n;
}

export const enCiudad = (m: Mapa, i: number, j: number) => Math.max(Math.abs(i - m.ci), Math.abs(j - m.cj)) <= REGLAS.ciudad.radio;
export const esCalle = (m: Mapa, i: number, j: number) => enCiudad(m, i, j) && ((i - m.ci + 60) % 4 === 2 || (j - m.cj + 60) % 4 === 2);

export function alturas(m: Mapa, i: number, j: number): [number, number, number, number] {
  const an = m.N + 1, k = j * an + i;
  return [m.h[k]!, m.h[k + 1]!, m.h[k + an]!, m.h[k + an + 1]!];
}
export const altura = (m: Mapa, i: number, j: number) => alturas(m, i, j).reduce((a, b) => a + b, 0) / 4;

/** Casillas de una central cuya esquina de menor índice está en el sitio. */
export function huella(m: Mapa, tipo: string, s: Sitio): number[] {
  const [w, d] = C[tipo]!.huella, l: number[] = [];
  for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) l.push((s.j + b) * m.N + s.i + a);
  return l;
}

export function revisar(m: Mapa, tipo: string, s: Sitio): Revision {
  const [w, d] = C[tipo]!.huella, fijo = esFijo(tipo), mar = enMar(tipo);
  if (s.i < 0 || s.j < 0 || s.i + w > m.N || s.j + d > m.N) return { ok: false, motivo: 'fuera', malas: [], desnivel: 0 };
  const l = huella(m, tipo, s);
  if (fijo && !m.fijos[tipo]!.some(q => q.i === s.i && q.j === s.j)) return { ok: false, motivo: 'sitio', malas: l, desnivel: 0 };
  const validos = REGLAS.terrenos[C[tipo]!.terreno] ?? [], costa = C[tipo]!.terreno === 'costa', malas: number[] = [];
  let motivo: Motivo = '', lo = Infinity, hi = -Infinity, agua = 99;
  for (const k of l) {
    const i = k % m.N, j = Math.floor(k / m.N); let mal: Motivo = '';
    if (m.ocupado[k]) mal = 'ocupado';
    else if (!fijo) {
      if (enCiudad(m, i, j)) mal = 'ciudad'; else if (m.reservado[k]) mal = 'reservado';
      else if (!validos.includes(m.tipo[k]!) || (costa && j + .5 - m.H - m.costa(i + .5 - m.H) > REGLAS.costaMax)) mal = 'terreno';
    }
    if (mal) { malas.push(k); motivo ||= mal; }
    agua = Math.min(agua, m.agua[k]!); for (const y of alturas(m, i, j)) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
  }
  if (!motivo && C[tipo]!.terreno === 'costa o río' && agua > REGLAS.aguaMax) { motivo = 'agua'; malas.push(...l); }
  if (!motivo && !fijo && !mar && hi - lo > REGLAS.pendienteMax) { motivo = 'pendiente'; malas.push(...l); }
  return { ok: !motivo, motivo, malas, desnivel: hi - lo };
}

/** Distancia en casillas desde el centro de la central hasta el borde de la ciudad. */
export function distanciaCiudad(m: Mapa, tipo: string, s: Sitio): number {
  const [w, d] = C[tipo]!.huella, R = REGLAS.ciudad.radio + .5;
  const dx = Math.max(0, Math.abs(s.i + w / 2 - m.ci - .5) - R), dz = Math.max(0, Math.abs(s.j + d / 2 - m.cj - .5) - R);
  return Math.hypot(dx, dz);
}

export function fraccionTerreno(m: Mapa, tipo: string, s: Sitio, cual: string): number {
  const l = huella(m, tipo, s); return l.filter(k => m.tipo[k] === cual).length / l.length;
}

/** Mejor sitio libre según un puntaje. Determinista: ante empates gana el primero. */
export function buscarSitio(m: Mapa, tipo: string, puntaje: (s: Sitio, r: Revision) => number): Sitio | null {
  let mejor: Sitio | null = null, max = -Infinity;
  if (esFijo(tipo)) { for (const s of m.fijos[tipo]!) { const r = revisar(m, tipo, s), p = r.ok ? puntaje(s, r) : -Infinity; if (p > max) { max = p; mejor = s; } } return mejor; }
  for (let j = 0; j < m.N; j++) for (let i = 0; i < m.N; i++) {
    const s = { i, j }, r = revisar(m, tipo, s); if (!r.ok) continue;
    const p = puntaje(s, r); if (p > max) { max = p; mejor = s; }
  }
  return mejor;
}
