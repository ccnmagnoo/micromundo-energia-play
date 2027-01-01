// Vecinos nuevos: familias de meeples con maletas que entran por una calle y se reparten en las casas.
import * as THREE from 'three/webgpu';
import { alturas, enCiudad, type Mapa } from '../sim/mapa.ts';
import type { Partida } from '../sim/motor.ts';
import { REGLAS } from '../sim/datos.ts';
import { caja, fundir, Instancias, material } from './base.ts';
import { globo, lamina, meeple, plano, ROPA, type Cima } from './vecinos.ts';

const PASO = 1.7, FAMILIA = 3, CADA = 1000, PAUSA = 12; // Casillas por segundo, personas y habitantes por familia que llega sola, y segundos entre familias.
/** Meeples que entran según los habitantes que se trajeron: más gente, pero sin llenar la pantalla. */
export const cuantos = (hab: number) => Math.round(Math.min(26, 8 * Math.sqrt(hab / 250) + hab / 125));
/** Detecta a los que llegan. Cargar una partida no cuenta, y una población que baja y vuelve a subir tampoco. */
export class Censo {
  private vistas: number; private marca: number; private espera = 0;
  constructor(p: Pick<Partida, 'registro' | 'pob'>) { this.vistas = p.registro.length; this.marca = Math.floor(p.pob / CADA); }
  /** Cantidad de meeples de cada grupo que empieza a entrar ahora. */
  paso(p: Pick<Partida, 'registro' | 'pob'>, dt: number): number[] {
    const l = p.registro.slice(this.vistas).flatMap(r => r.accion.a === 'poblar' ? [cuantos(r.accion.hab)] : []), m = Math.floor(p.pob / CADA); this.vistas = p.registro.length; this.espera -= dt;
    if (m > this.marca) { this.marca = m; if (!l.length && this.espera <= 0) l.push(FAMILIA); } if (l.length) this.espera = PAUSA; return l;
  }
}
type Entrada = { eje: 0 | 1; linea: number; desde: number; largo: number };
type Persona = { casa: number; lado: number; sale: number; talla: number; ropa: THREE.Color; maleta: boolean; fase: number; cruza: number };
type Grupo = { e: Entrada; gente: Persona[]; t: number; fin: number };
const AGUA = ['mar', 'rio', 'embalse'];

export class EscenaLlegadas {
  grupo = new THREE.Group(); private censo: Censo; private gente: Instancias; private maletas: Instancias; private globos: Instancias; private grupos: Grupo[] = []; private giro = new THREE.Euler();
  constructor(private m: Mapa, private quieto: boolean, p: Partida) {
    this.censo = new Censo(p); this.gente = new Instancias(this.grupo, meeple(false), material(), 60); this.maletas = new Instancias(this.grupo, fundir([caja(.15, .11, .07, '#9a5f3a', 0, -.055), caja(.155, .02, .075, '#e0b25c', 0, -.01), caja(.06, .025, .02, '#5d3a25', 0, .055)]), material({ vertexColors: true }), 40, false);
    this.globos = new Instancias(this.grupo, new THREE.PlaneGeometry(2, 2).translate(0, 1, 0), plano(lamina(globo('#7cc0f2'), 'gente', '#f6f0e3', [30, 20, 68]).t, true), 6, false); this.globos.malla.renderOrder = 7; this.gente.malla.setColorAt(0, ROPA[0]!); for (const q of [this.gente, this.maletas, this.globos]) q.terminar();
  }
  aligerar(bajo: boolean) { this.gente.geometria(meeple(bajo), !bajo); }
  /** Calles por las que entra un grupo grande: los autos las dejan libres. */
  get cortadas() { const l = this.grupos.filter(g => g.gente.length > FAMILIA); return { x: l.filter(g => g.e.eje === 1).map(g => g.e.linea), z: l.filter(g => g.e.eje === 0).map(g => g.e.linea) }; }
  private suelo(x: number, z: number) {
    const m = this.m, a = x + m.H, b = z + m.H, i = Math.max(0, Math.min(m.N - 1, Math.floor(a))), j = Math.max(0, Math.min(m.N - 1, Math.floor(b))); if (enCiudad(m, i, j)) return .64;
    const [p, q, r, s] = alturas(m, i, j), u = a - i, v = b - j; return (p * (1 - u) + q * u) * (1 - v) + (r * (1 - u) + s * u) * v;
  }
  private punto(e: Entrada, s: number, lado = 0) { const m = this.m, cx = m.ci - m.H + .5, cz = m.cj - m.H + .5; return e.eje ? { x: cx + e.linea + lado, z: cz + s } : { x: cx + s, z: cz + e.linea + lado }; }
  /** Elige la calle: del lado de la cámara, con terreno seco y libre afuera, con casas a los lados y sin una protesta encima. */
  private entrada(cimas: Cima[], radio: number, sx: number, sz: number, ocupadas: { x: number[]; z: number[] }) {
    const m = this.m, R = REGLAS.ciudad.radio; let mejor: { e: Entrada; casas: number[]; v: number } | null = null;
    for (const L of [6, 2]) for (const eje of [0, 1] as const) for (const signo of [1, -1]) for (const d of [1, -1]) {
      const linea = L * signo, e: Entrada = { eje, linea, desde: d, largo: 0 };
      for (let k = R + 1; k <= R + 6; k++) { const i = m.ci + (eje ? linea : d * k), j = m.cj + (eje ? d * k : linea), q = j * m.N + i; if (i < 0 || j < 0 || i >= m.N || j >= m.N || m.ocupado[q] || AGUA.includes(m.tipo[q]!) || Math.abs(this.suelo(i - m.H + .5, j - m.H + .5) - .64) > .45 * (k - R) + .3) break; e.largo++; }
      const casas = cimas.flatMap((c, k) => { const o = this.punto(e, 0), lejos = Math.abs(eje ? c.x - o.x : c.z - o.z); return lejos > .5 && lejos < 1.5 ? [k] : []; }), cerca = signo === (eje ? sx : sz), pisada = (eje ? ocupadas.x : ocupadas.z).includes(linea);
      if (casas.length < 2) continue; const v = Math.min(4, e.largo) * 2 + (cerca ? 5 : 0) + (L === 6 ? radio > 7 ? 3 : -2 : 0) + Math.min(4, casas.length / 2) - (pisada ? 9 : 0) + Math.random() * 1.5; if (!mejor || v > mejor.v) mejor = { e, casas, v };
    }
    return mejor;
  }
  private entrar(n: number, cimas: Cima[], radio: number, yaw: number, z: number, ocupadas: { x: number[]; z: number[] }) {
    const r = this.entrada(cimas, radio, Math.sign(Math.sin(yaw)) || 1, Math.sign(Math.cos(yaw)) || 1, ocupadas); if (!r) return; const { e, casas } = r, o = this.punto(e, 0), ini = e.desde * (REGLAS.ciudad.radio + .5 + e.largo); let fin = 0;
    const gente = Array.from({ length: n }, (_, k): Persona => {
      const c = cimas[casas[(k * 5 + Math.floor(k / 3)) % casas.length]!]!, casa = e.eje ? c.z - o.z : c.x - o.x, cruza = e.eje ? c.x - o.x : c.z - o.z, sale = (Math.floor(k / 2) * .46 + Math.sin(k * 5.1) * .06) * z / PASO; fin = Math.max(fin, sale + (Math.abs(ini - casa) + Math.abs(cruza)) / PASO);
      return { casa, cruza, lado: ((k % 2 ? .16 : -.16) + Math.sin(k * 3.7) * .04) * z, sale, talla: k % 3 === 2 ? .68 : .95 + k % 2 * .08, ropa: ROPA[(k * 5 + n) % ROPA.length]!, maleta: k % 3 !== 2, fase: k * 1.9 };
    });
    this.grupos.push({ e, gente, t: 0, fin: this.quieto ? 4 : fin });
  }
  animar(p: Partida, dt: number, cimas: Cima[], radio: number, cam: THREE.OrthographicCamera, ancho: number, globos: boolean, ocupadas: { x: number[]; z: number[] }) {
    const real = Math.min(dt, .1), g = this.giro.setFromQuaternion(cam.quaternion, 'YXZ'), px = (cam.right - cam.left) / cam.zoom / ancho, z = Math.max(1.05, Math.min(1.8, px * 33)), zg = Math.max(.34, Math.min(1.3, px * 16));
    for (const n of this.censo.paso(p, real)) if (cimas.length && this.grupos.length < 4) { const c = this.cortadas; this.entrar(n, cimas, radio, g.y, z, { x: [...ocupadas.x, ...c.x], z: [...ocupadas.z, ...c.z] }); }
    this.grupos = this.grupos.filter(q => (q.t += real) < q.fin); this.gente.empezar(this.grupos.reduce((s, q) => s + q.gente.length, 0)); this.maletas.empezar(this.gente.malla.instanceMatrix.count); this.globos.empezar();
    for (const q of this.grupos) {
      const ini = q.e.desde * (REGLAS.ciudad.radio + .5 + q.e.largo); let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [k, h] of q.gente.entries()) {
        // Con movimiento reducido, el grupo aparece quieto en la calle y se desvanece.
        const a = this.quieto ? Math.min(Math.abs(ini - h.casa), q.e.largo * .5 + 1 + Math.floor(k / 2) * .46 * z) : (q.t - h.sale) * PASO; if (a < 0) continue; const recto = Math.abs(ini - h.casa), d = Math.sign(h.casa - ini), total = recto + Math.abs(h.cruza), dobla = a > recto && !this.quieto; if (!this.quieto && a >= total) continue;
        const s = dobla ? h.casa : ini + d * a, f = dobla ? (a - recto) / Math.abs(h.cruza) : 0, w = this.punto(q.e, s, h.lado * (1 - f) + h.cruza * f), e = z * h.talla * (this.quieto ? Math.min(1, q.t * 3, (q.fin - q.t) * 3) : Math.min(1, a * 2, (total - a) * 2.2)); if (e < .04) continue;
        const paso = this.quieto ? 0 : q.t * 9 + h.fase, y = this.suelo(w.x, w.z) + Math.abs(Math.sin(paso)) * .07 * z, [dx, dz] = dobla === (q.e.eje === 1) ? [dobla ? Math.sign(h.cruza) : d, 0] : [0, dobla ? Math.sign(h.cruza) : d], rumbo = Math.atan2(dx, dz), frente = g.y + Math.atan2(Math.sin(rumbo - g.y), Math.cos(rumbo - g.y)) * .3, vaiven = Math.sin(paso) * .12;
        this.gente.poner(w.x, y, w.z, e, undefined, undefined, frente, vaiven, h.ropa); if (h.maleta) this.maletas.poner(w.x + (Math.cos(g.y) * .2 + Math.sin(g.y) * .16) * e, y + .15 * e, w.z + (Math.cos(g.y) * .16 - Math.sin(g.y) * .2) * e, e * 1.5, undefined, undefined, g.y, -vaiven); sx += w.x; sy += y; sz += w.z; n++;
      }
      if (n && globos) { const e = zg * Math.min(1, q.t * 4, (q.fin - q.t) * 3) * (q.gente.length > FAMILIA ? 1 : .8); if (e > .02) this.globos.poner(sx / n, sy / n + .62 * z + (this.quieto ? 0 : .07 * Math.sin(q.t * 3)), sz / n, e, undefined, undefined, g.y, 0, undefined, g.x); }
    }
    for (const q of [this.gente, this.maletas, this.globos]) q.terminar();
  }
}
