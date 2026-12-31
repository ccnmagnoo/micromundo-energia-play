// Líneas de puntos luminosos: qué central entrega energía a la ciudad en esta hora y cuánta.
import * as THREE from 'three/webgpu';
import { float, mrt, positionGeometry, smoothstep, vec3, vec4 } from 'three/tsl';
import { colorDe } from '../interfaz/rasgos.ts';
import { C, REGLAS } from '../sim/datos.ts';
import { altura, type Mapa } from '../sim/mapa.ts';
import type { Partida } from '../sim/motor.ts';
import { apoyo } from './centrales.ts';
import { Instancias } from './base.ts';

type Ruta = { a: THREE.Vector3; b: THREE.Vector3; alto: number; largo: number; color: THREE.Color; claro: THREE.Color; fuerza: number };
/** Tamaño de los puntos según los MW entregados: crece rápido al principio y se detiene cerca de 45 MW. */
export const grosor = (mw: number) => mw < .05 ? 0 : Math.min(1, .3 + .7 * Math.sqrt(mw / 45));
/** Punto del arco entre la central (0) y la ciudad (1). */
export const arco = (a: number, b: number, alto: number, f: number) => a + (b - a) * f + alto * 4 * f * (1 - f);

export class EscenaFlujos {
  grupo = new THREE.Group(); private puntos: Instancias; private rutas = new Map<number, Ruta>(); private paso = .8; private mat: THREE.MeshBasicNodeMaterial; private giro = new THREE.Euler();
  constructor(private m: Mapa, private quieto: boolean) {
    // No escribe normales ni profundidad: así no mancha la oclusión de lo que queda detrás.
    this.mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); const r = positionGeometry.xy.length();
    // Centro encendido, anillo del color de la fuente y borde oscuro, para que se lea igual sobre arena que de noche.
    this.mat.colorNode = vec3(float(.1).add(smoothstep(.78, .62, r).mul(.95)).add(smoothstep(.5, .1, r).mul(1.6))); this.mat.opacityNode = smoothstep(1, .7, r).mul(.45).add(smoothstep(.78, .66, r).mul(.55)); this.mat.mrtNode = mrt({ normal: vec4(0) });
    this.puntos = new Instancias(this.grupo, new THREE.CircleGeometry(1, 12), this.mat, 3000, false); this.puntos.malla.setColorAt(0, new THREE.Color('#ffffff')); // El material se compila con color por punto desde el primer cuadro.
  }
  aligerar(bajo: boolean) { this.paso = bajo ? 1.15 : .8; this.puntos.geometria(new THREE.CircleGeometry(1, bajo ? 7 : 12)); }
  private ruta(id: number, tipo: string, s: { i: number; j: number }): Ruta {
    const m = this.m, q = apoyo(m, tipo, s), g = Math.atan2(q.z + m.H - m.cj, q.x + m.H - m.ci) + (id % 5 - 2) * .12, r = REGLAS.ciudad.radio * (.3 + id % 3 * .1), i = m.ci + Math.cos(g) * r, j = m.cj + Math.sin(g) * r, /* Llega al borde más cercano del centro, para no amontonar todas las líneas en un punto. */ a = new THREE.Vector3(q.x, q.y + 1.1, q.z), b = new THREE.Vector3(i + .5 - m.H, altura(m, Math.floor(i), Math.floor(j)) + 1.5, j + .5 - m.H), d = a.distanceTo(b), color = new THREE.Color(colorDe(tipo));
    return { a, b, alto: 1.2 + d * .13, largo: d * 1.06, color: color.clone().lerp(new THREE.Color('#ffffff'), .05), claro: color.clone().lerp(new THREE.Color('#ffffff'), .55), fuerza: 0 };
  }
  /** `sola`: central elegida, que se destaca sobre las demás. */
  animar(p: Partida, dt: number, t: number, ver: boolean, sola: number | null, cam: THREE.OrthographicCamera, ancho: number) {
    const vivas = new Set<number>(), k = 1 - Math.exp(-dt * 4), n = this.puntos, tt = this.quieto ? 0 : t; let total = 0;
    for (const u of p.us) if (u.sitio) { vivas.add(u.id); let r = this.rutas.get(u.id); if (!r) this.rutas.set(u.id, r = this.ruta(u.id, u.tipo, u.sitio)); const meta = ver && p.lista(u) ? grosor(Math.abs(u.prod)) : 0; r.fuerza += (meta - r.fuerza) * k; if (r.fuerza > .02) total += r.largo / this.paso + 1; }
    for (const id of this.rutas.keys()) if (!vivas.has(id)) this.rutas.delete(id);
    // Con muchas centrales, los puntos se achican para no tapar la ciudad.
    const calma = Math.max(.62, Math.min(1, 1.12 - vivas.size * .012)), destaca = sola !== null && (this.rutas.get(sola)?.fuerza ?? 0) > .02; n.empezar(Math.ceil(total)); 
    // Los discos miran a la cámara y miden parecido en pantalla con cualquier acercamiento.
    const giro = this.giro.setFromQuaternion(cam.quaternion, 'YXZ'), radio = Math.max(.12, Math.min(.55, (cam.right - cam.left) / cam.zoom / ancho * 6.5));
    for (const u of p.us) {
      const r = this.rutas.get(u.id); if (!r || r.fuerza <= .02) continue; const hay = Math.max(2, Math.round(r.largo / this.paso)), entra = u.prod < 0 && C[u.tipo]!.tipo === 'almacen', z = radio * r.fuerza * (destaca ? u.id === sola ? 1.05 : .4 : calma);
      for (let q = 0; q < hay; q++) {
        const x = (q + tt * 1.5 / this.paso) % hay, f = x / hay, g = entra ? 1 - f : f, orden = ((q % 6) + 6) % 6, borde = Math.min(1, f * 9, (1 - f) * 9), luz = orden === 0; // Uno de cada seis puntos es más claro y grande: marca el sentido.
        n.poner(r.a.x + (r.b.x - r.a.x) * g, arco(r.a.y, r.b.y, r.alto, g), r.a.z + (r.b.z - r.a.z) * g, z * borde * (luz ? 1.5 : 1), undefined, undefined, giro.y, 0, luz ? r.claro : r.color, giro.x);
      }
    }
    n.terminar();
  }
}
