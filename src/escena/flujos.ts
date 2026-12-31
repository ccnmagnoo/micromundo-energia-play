// Líneas de puntos luminosos: qué central entrega energía a la ciudad en esta hora y cuánta.
import * as THREE from 'three/webgpu';
import { float, mrt, positionGeometry, smoothstep, vec3, vec4 } from 'three/tsl';
import { colorDe } from '../interfaz/rasgos.ts';
import { C, REGLAS } from '../sim/datos.ts';
import { altura, type Mapa } from '../sim/mapa.ts';
import type { Partida } from '../sim/motor.ts';
import type { Unidad } from '../sim/despacho.ts';
import { apoyo } from './centrales.ts';
import { Instancias } from './base.ts';

type Ruta = { a: THREE.Vector3; b: THREE.Vector3; metaA: THREE.Vector3; metaB: THREE.Vector3; alto: number; largo: number; color: THREE.Color; claro: THREE.Color; fuerza: number; /** Tamaño a plena potencia: fija la distancia entre puntos. */ pleno: number; firma: string };
export type Grupo = { id: number; tipo: string; us: Unidad[]; firma: string };
const CERCA = 3; // Casillas libres que puede haber entre dos centrales de un mismo grupo.
/** Tamaño de los puntos según los MW que entrega el grupo: crece rápido al principio y se detiene cerca de 250 MW. */
export const grosor = (mw: number) => mw < .05 ? 0 : Math.min(1.95, .3 + .7 * Math.sqrt(mw / 45));
/** Une las centrales terminadas del mismo tipo que están juntas. El grupo lleva el número de la más antigua. */
export function agrupar(us: Unidad[]): Grupo[] {
  const jefe = us.map((_, k) => k), raiz = (k: number): number => jefe[k] === k ? k : (jefe[k] = raiz(jefe[k]!));
  const libre = (a: number, la: number, b: number, lb: number) => Math.max(a - b - lb, b - a - la);
  for (let x = 0; x < us.length; x++) for (let y = 0; y < x; y++) {
    const a = us[x]!, b = us[y]!; if (a.tipo !== b.tipo) continue; const [w, d] = C[a.tipo]!.huella;
    if (Math.max(libre(a.sitio!.i, w, b.sitio!.i, w), libre(a.sitio!.j, d, b.sitio!.j, d)) <= CERCA) { const p = raiz(x), q = raiz(y); jefe[Math.max(p, q)] = Math.min(p, q); }
  }
  const l = new Map<number, Unidad[]>(); us.forEach((u, k) => { const r = raiz(k); if (!l.has(r)) l.set(r, []); l.get(r)!.push(u); });
  return [...l.values()].map(m => ({ id: Math.min(...m.map(u => u.id)), tipo: m[0]!.tipo, us: m, firma: m.map(u => u.id).join() }));
}
/** Punto del arco entre la central (0) y la ciudad (1). */
export const arco = (a: number, b: number, alto: number, f: number) => a + (b - a) * f + alto * 4 * f * (1 - f);

const suma = (g: Grupo) => g.us.reduce((s, u) => s + u.prod, 0);

export class EscenaFlujos {
  private grupos: Grupo[] = []; private firma = '';
  grupo = new THREE.Group(); private puntos: Instancias; private rutas = new Map<number, Ruta>(); private paso = .8; private mat: THREE.MeshBasicNodeMaterial; private giro = new THREE.Euler();
  constructor(private m: Mapa, private quieto: boolean) {
    // No escribe normales ni profundidad: así no mancha la oclusión de lo que queda detrás.
    this.mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); const r = positionGeometry.xy.length();
    // Centro encendido, anillo del color de la fuente y borde oscuro, para que se lea igual sobre arena que de noche.
    this.mat.colorNode = vec3(float(.1).add(smoothstep(.78, .62, r).mul(.95)).add(smoothstep(.5, .1, r).mul(1.6))); this.mat.opacityNode = smoothstep(1, .7, r).mul(.45).add(smoothstep(.78, .66, r).mul(.55)); this.mat.mrtNode = mrt({ normal: vec4(0) });
    this.puntos = new Instancias(this.grupo, new THREE.CircleGeometry(1, 12), this.mat, 3000, false); this.puntos.malla.setColorAt(0, new THREE.Color('#ffffff')); // El material se compila con color por punto desde el primer cuadro.
  }
  aligerar(bajo: boolean) { this.paso = bajo ? 1.15 : .8; this.puntos.geometria(new THREE.CircleGeometry(1, bajo ? 7 : 12)); }
  private ruta(g: Grupo): Ruta {
    // La línea sale de la central más cercana al medio del grupo y llega al borde más cercano del centro de la ciudad.
    const m = this.m, l = g.us.map(u => apoyo(m, u.tipo, u.sitio!)), mx = l.reduce((s, p) => s + p.x, 0) / l.length, mz = l.reduce((s, p) => s + p.z, 0) / l.length, q = l.reduce((x, p) => Math.hypot(p.x - mx, p.z - mz) < Math.hypot(x.x - mx, x.z - mz) ? p : x);
    const h = Math.atan2(q.z + m.H - m.cj, q.x + m.H - m.ci) + (g.id % 5 - 2) * .12, r = REGLAS.ciudad.radio * (.3 + g.id % 3 * .1), i = m.ci + Math.cos(h) * r, j = m.cj + Math.sin(h) * r;
    const a = new THREE.Vector3(q.x, q.y + 1.1, q.z), b = new THREE.Vector3(i + .5 - m.H, altura(m, Math.floor(i), Math.floor(j)) + 1.5, j + .5 - m.H), d = a.distanceTo(b), color = new THREE.Color(colorDe(g.tipo)), blanco = new THREE.Color('#ffffff');
    return { a: a.clone(), b: b.clone(), metaA: a, metaB: b, alto: 1.2 + d * .13, largo: d * 1.06, color: color.clone().lerp(blanco, .05), claro: color.clone().lerp(blanco, .55), fuerza: 0, pleno: grosor(g.us.length * C[g.tipo]!.mw), firma: g.firma };
  }
  /** `sola`: central elegida; la línea de su grupo se destaca sobre las demás. */
  animar(p: Partida, dt: number, t: number, ver: boolean, sola: number | null, cam: THREE.OrthographicCamera, ancho: number) {
    const listas = p.us.filter(u => u.sitio && p.lista(u)), firma = listas.map(u => u.id).join(); if (firma !== this.firma) { this.firma = firma; this.grupos = agrupar(listas); }
    const vivas = new Set<number>(), k = 1 - Math.exp(-dt * 4), n = this.puntos, tt = this.quieto ? 0 : t, hueco = (r: Ruta) => this.paso * Math.max(1, r.pleno * 1.2); let total = 0;
    for (const g of this.grupos) {
      vivas.add(g.id); let r = this.rutas.get(g.id); if (!r) this.rutas.set(g.id, r = this.ruta(g));
      if (r.firma !== g.firma) { const x = this.ruta(g); this.rutas.set(g.id, r = { ...x, a: r.a, b: r.b, fuerza: r.fuerza }); } // Si el grupo cambia, la línea se corre a su nuevo lugar sin saltar.
      r.a.lerp(r.metaA, k); r.b.lerp(r.metaB, k); r.fuerza += ((ver ? grosor(Math.abs(suma(g))) : 0) - r.fuerza) * k; if (r.fuerza > .02) total += r.largo / hueco(r) + 2;
    }
    for (const id of this.rutas.keys()) if (!vivas.has(id)) this.rutas.delete(id);
    // Con muchas líneas, los puntos se achican para no tapar la ciudad.
    const elegido = sola === null ? undefined : this.grupos.find(g => g.us.some(u => u.id === sola))?.id, calma = Math.max(.62, Math.min(1, 1.12 - vivas.size * .012)), destaca = elegido !== undefined && this.rutas.get(elegido)!.fuerza > .02; n.empezar(Math.ceil(total));
    // Los discos miran a la cámara y miden parecido en pantalla con cualquier acercamiento.
    const giro = this.giro.setFromQuaternion(cam.quaternion, 'YXZ'), radio = Math.max(.12, Math.min(.55, (cam.right - cam.left) / cam.zoom / ancho * 6.5));
    for (const g of this.grupos) {
      const r = this.rutas.get(g.id)!; if (r.fuerza <= .02) continue; const paso = hueco(r), hay = Math.max(2, Math.round(r.largo / paso)), entra = suma(g) < 0, z = radio * r.fuerza * (destaca ? g.id === elegido ? 1.05 : .4 : calma);
      for (let q = 0; q < hay; q++) {
        const x = (q + tt * 1.5 / paso) % hay, f = x / hay, e = entra ? 1 - f : f, orden = ((q % 6) + 6) % 6, borde = Math.min(1, f * 9, (1 - f) * 9), luz = orden === 0; // Uno de cada seis puntos es más claro y grande: marca el sentido.
        n.poner(r.a.x + (r.b.x - r.a.x) * e, arco(r.a.y, r.b.y, r.alto, e), r.a.z + (r.b.z - r.a.z) * e, z * borde * (luz ? 1.35 : 1), undefined, undefined, giro.y, 0, luz ? r.claro : r.color, giro.x);
      }
    }
    n.terminar();
  }
}
