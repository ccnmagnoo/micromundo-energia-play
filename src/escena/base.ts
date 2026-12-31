import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Tonos de cada terreno, de claro a oscuro y muy cercanos entre sí: la escena los mezcla con ruido suave, sin saltos entre caras. */
export const PALETA: Record<string, string[]> = {
  desierto: ['#e0c38c', '#d9b97f', '#d3b177'], playa: ['#ead9ac', '#e3d09d'],
  pradera: ['#a9bb74', '#9fb36c', '#95aa65'], agricola: ['#bdbd74', '#b0b76f', '#a5b16b'],
  bosque: ['#7a9f61', '#6f965b', '#668d56'], colina: ['#a0b06e', '#96a968', '#8fa264'], montana: ['#a3978a', '#988c7f', '#8d8276'],
  nieve: ['#f3f4ee', '#e9eeec'], mar: ['#cdb887', '#c2ab7a'], isla: ['#a3b472', '#94a967'], rio: ['#aaa67c', '#9ea073'], embalse: ['#a8a07b', '#9d9574'],
};
export const MUROS = ['#f4ede0', '#f2c9a1', '#e8a598', '#bfd8d2', '#f6dd9b'], TECHOS = ['#c8553d', '#588b8b', '#8d5b4c', '#3d5a80'];

export const material = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: '#fff', roughness: .92, flatShading: true, ...o });

/** Malla de caras sueltas con un color por vértice. */
export function mallaCaras(pos: number[], col: number[] | null, mat: THREE.Material) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

/** Con `bajo`, las piezas se construyen con menos lados y sin bisel. Se enciende solo mientras se arma la versión liviana. */
export const detalle = { bajo: false };
export function liviano<T>(f: () => T): T { detalle.bajo = true; try { return f(); } finally { detalle.bajo = false; } }
const lados = (n: number) => detalle.bajo ? Math.max(5, Math.ceil(n * .5)) : n;
export const cil = (a: number, b: number, h: number, n = 10) => new THREE.CylinderGeometry(a, b, h, lados(n));
export const cono = (r: number, h: number, n = 8) => new THREE.ConeGeometry(r, h, lados(n));
/** Quita las piezas que de lejos no se distinguen: barandas, tubos finos, patas y aros. */
export function esencial(l: THREE.BufferGeometry[]) {
  return l.filter(g => { g.computeBoundingBox(); const s = g.boundingBox!.getSize(new THREE.Vector3()), [c, b, a] = [s.x, s.y, s.z].toSorted((x, y) => x - y) as [number, number, number], n = g.attributes.position!.count / 3; return b >= .13 && a >= .22 && !(c < .1 && n > 60); });
}
/** Sombra pintada: oscurece hacia el suelo, en lugar de la oclusión ambiental. */
export function pintarSombra(g: THREE.BufferGeometry, alto = .5, fuerza = .32) { const p = g.attributes.position!, c = g.attributes.color!; for (let k = 0; k < p.count; k++) { const q = 1 - fuerza * (1 - Math.max(0, Math.min(1, p.getY(k) / alto))); c.setXYZ(k, c.getX(k) * q, c.getY(k) * q, c.getZ(k) * q); } return g; }
/** Caja unitaria sin tapas, para ventanas. */
export function faja() { const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0).toNonIndexed(), p = g.attributes.position!, n = g.attributes.normal!, pos: number[] = [], nor: number[] = []; for (let k = 0; k < p.count; k++) if (Math.abs(n.getY(k)) < .5) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); nor.push(n.getX(k), n.getY(k), n.getZ(k)); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return o; }

/** Pinta una geometría con un color por vértice, para fundir piezas en una sola malla. */
export function pieza(g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, ry = 0, rx = 0) {
  const p = g.index ? g.toNonIndexed() : g; p.rotateX(rx).rotateY(ry).translate(x, y, z); p.deleteAttribute('uv');
  const c = new THREE.Color(color), n = p.attributes.position!.count, a = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) a.set([c.r, c.g, c.b], k * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3)); return p;
}
/** Caja con las aristas cortadas a 45°: el filo atrapa la luz y da aspecto de maqueta. `solo` limita el corte a las aristas verticales. */
export function bisel(w: number, h: number, d: number, b = Math.min(.05, Math.min(w, h, d) * .14), solo = false) {
  const pos: number[] = [], M = [w / 2, h / 2, d / 2], v = (s: number[], fuera: number) => s.map((q, k) => q * (k === fuera || (solo && k === 1) ? M[k]! : M[k]! - b));
  const cara = (l: number[][], n: number[]) => { const a = new THREE.Vector3(...l[0]! as [number, number, number]), e1 = new THREE.Vector3(...l[1]! as [number, number, number]).sub(a), e2 = new THREE.Vector3(...l[2]! as [number, number, number]).sub(a), o = e1.cross(e2).dot(new THREE.Vector3(...n as [number, number, number])) > 0 ? l : l.toReversed(); for (let k = 1; k < o.length - 1; k++) pos.push(...o[0]!, ...o[k]!, ...o[k + 1]!); };
  const signo = (a: number, sa: number, c: number, sc: number, e: number, se: number) => { const s = [0, 0, 0]; s[a] = sa; s[c] = sc; s[e] = se; return s; };
  for (const a of [0, 1, 2]) { const c = (a + 1) % 3, e = (a + 2) % 3; for (const s of [-1, 1]) {
    // En las tapas de `solo`, la cara es el octógono completo.
    if (solo && a === 1) { const l: number[][] = []; for (const [p, q] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) { const g = signo(1, s, 0, p, 2, q); l.push(...(p * q > 0 ? [v(g, 0), v(g, 2)] : [v(g, 2), v(g, 0)])); } cara(l, [0, s, 0]); }
    else cara([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([p, q]) => v(signo(a, s, c, p!, e, q!), a)), signo(a, s, c, 0, e, 0));
    for (const q of [-1, 1]) if (!solo || e === 1) cara([v(signo(a, s, c, q, e, 1), a), v(signo(a, s, c, q, e, -1), a), v(signo(a, s, c, q, e, -1), c), v(signo(a, s, c, q, e, 1), c)], signo(a, s, c, q, e, 0));
  } }
  if (!solo) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z]; cara([v(s, 0), v(s, 1), v(s, 2)], s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
export const caja = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, ry = 0) => pieza(detalle.bajo || Math.min(w, h, d) < .2 ? new THREE.BoxGeometry(w, h, d) : bisel(w, h, d), color, x, y + h / 2, z, ry);
/** Techo a dos aguas con alero; la cumbrera corre a lo largo de x. */
export function dosAguas(w: number, h: number, d: number) {
  const a = w / 2, c = d / 2, g = new THREE.BufferGeometry(), A = [-a, 0, c], B = [a, 0, c], C = [a, 0, -c], D = [-a, 0, -c], E = [-a, h, 0], F = [a, h, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute([A, B, F, A, F, E, C, D, E, C, E, F, B, C, F, D, A, E, A, D, C, A, C, B].flat(), 3)); g.computeVertexNormals(); return g;
}
/** Tubo recto entre dos puntos. */
export function tubo(p: [number, number, number], q: [number, number, number], r: number, color: string, n = 6) {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), l = a.distanceTo(b), g = new THREE.CylinderGeometry(r, r, l, n).toNonIndexed(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); const m = a.add(b).multiplyScalar(.5); return pieza(g, color, m.x, m.y, m.z);
}
export const cilindro = (a: number, b: number, h: number, color: string, x = 0, y = 0, z = 0, n = 10) => pieza(cil(a, b, h, n), color, x, y + h / 2, z);
export const fundir = (l: THREE.BufferGeometry[]) => mergeGeometries(l)!;

/** Grupo de instancias que crece solo. */
export class Instancias {
  malla: THREE.InstancedMesh; private o = new THREE.Object3D(); n = 0;
  constructor(private padre: THREE.Object3D, private geo: THREE.BufferGeometry, private mat: THREE.Material, private cupo = 32, private sombra = true) { this.malla = this.crear(cupo); }
  private crear(cupo: number) { const m = new THREE.InstancedMesh(this.geo, this.mat, cupo); m.count = 0; m.castShadow = m.receiveShadow = this.sombra; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.padre.add(m); return m; }
  geometria(g: THREE.BufferGeometry, sombra = this.sombra) { this.geo = g; this.sombra = sombra; this.malla.geometry = g; this.malla.castShadow = sombra; }
  empezar(cupo = 0) { if (cupo > this.cupo) { this.padre.remove(this.malla); this.malla.dispose(); this.cupo = Math.ceil(cupo * 1.5); this.malla = this.crear(this.cupo); } this.n = 0; }
  poner(x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, ry = 0, rz = 0, color?: THREE.Color, rx = 0) {
    if (this.n >= this.cupo) return; const o = this.o; o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.scale.set(sx, sy, sz); o.updateMatrix(); this.malla.setMatrixAt(this.n, o.matrix);
    if (color) this.malla.setColorAt(this.n, color); this.n++;
  }
  terminar() { this.malla.count = this.n; this.malla.visible = this.n > 0; this.malla.instanceMatrix.needsUpdate = true; if (this.malla.instanceColor) this.malla.instanceColor.needsUpdate = true; }
}
