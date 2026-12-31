// Lo que el estado del entorno cambia en la maqueta: pasto y árboles secos, agua turbia, bruma sobre la ciudad y aves.
import * as THREE from 'three/webgpu';
import { attribute, float, hash, instanceIndex, mix, mrt, mx_noise_float, normalView, positionWorld, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { rng } from '../sim/terreno.ts';
import type { Mapa } from '../sim/mapa.ts';
import { Instancias, pieza, fundir } from './base.ts';

const rampa = (x: number, desde: number, hasta: number) => Math.max(0, Math.min(1, (desde - x) / (desde - hasta)));
/** De 0 (sano) a 1 (lo peor), según el entorno. La SPEC fija 50 a 20 para la bruma y 40 para árboles y agua. */
export const danos = (entorno: number) => ({ pasto: rampa(entorno, 50, 20), arboles: rampa(entorno, 40, 15), agua: rampa(entorno, 40, 15), bruma: rampa(entorno, 50, 20), aves: rampa(100 - entorno, 45, 25) });

export class Aire {
  grupo = new THREE.Group(); bruma = 0; private pasto = uniform(0); private arboles = uniform(0); private agua = uniform(0); private velo = uniform(0); private tono = uniform(new THREE.Color('#a8946e'));
  private nubes: Instancias; private aves: Instancias; private cuantas = 0; private lista: { x: number; z: number; y: number; s: number; f: number }[] = [];
  private inicio = true; private cx: number; private cz: number; private c = new THREE.Color();
  constructor(private m: Mapa) {
    this.cx = m.ci - m.H + .5; this.cz = m.cj - m.H + .5; const r = rng(m.semilla + 41);
    // Cada mancha se desvanece hacia el borde, así que no se ven esferas.
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); mat.colorNode = this.tono; mat.opacityNode = normalView.z.abs().pow(1.8).mul(this.velo); mat.mrtNode = mrt({ normal: vec4(0) });
    this.nubes = new Instancias(this.grupo, new THREE.IcosahedronGeometry(1, 2), mat, 40, false); this.nubes.malla.renderOrder = 4;
    for (let k = 0; k < 26; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 12; this.lista.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: 1.4 + r() * 2.2, s: 3.2 + r() * 3, f: r() * 6 }); }
    const ala = (s: number) => pieza(new THREE.ConeGeometry(.07, .34, 3).rotateZ(Math.PI / 2 * s).scale(1, .3, 1), '#ffffff', -s * .17, 0, 0);
    this.aves = new Instancias(this.grupo, fundir([ala(1), ala(-1)]), new THREE.MeshStandardMaterial({ color: '#fbfaf2', flatShading: true, side: THREE.DoubleSide }), 24, false);
  }
  private bajo = false;
  aligerar(bajo: boolean) { if (bajo === this.bajo) return; this.bajo = bajo; this.nubes.geometria(new THREE.IcosahedronGeometry(1, bajo ? 1 : 2)); }
  /** Suelo: el verde pasa a paja y lo demás apenas cambia. */
  pintarSuelo(mat: THREE.MeshStandardNodeMaterial) {
    mat.vertexColors = false; const c = attribute<'vec3'>('color', 'vec3'), verde = smoothstep(-.02, .06, c.g.sub(c.r)).add(smoothstep(.09, .2, c.g.sub(c.b)).mul(smoothstep(-.1, -.01, c.g.sub(c.r)))).clamp(0, 1), luz = c.r.add(c.g).mul(.5), mancha = mx_noise_float(positionWorld.xz.mul(.22)).mul(.35).add(.5);
    mat.colorNode = mix(c, vec3(1.32, .98, .5).mul(luz), verde.mul(smoothstep(mancha.sub(.35), mancha.add(.4), this.pasto.mul(1.15))).mul(.85));
  }
  /** Árboles: cada uno se seca en su momento. Multiplica el color propio de la especie. */
  pintarArbol(mat: THREE.MeshStandardNodeMaterial) { const q = hash(instanceIndex).mul(.75); mat.colorNode = mix(vec3(1), vec3(1.5, .84, .8), smoothstep(q, q.add(.25), this.arboles)); }
  /** Agua: pierde el turquesa en todo el mapa y se ensucia más cerca de la ciudad. */
  pintarAgua(mat: THREE.MeshStandardNodeMaterial) {
    mat.vertexColors = false; const c = attribute<'vec3'>('color', 'vec3'), p = positionWorld.xz, d = p.sub(vec2(this.cx, this.cz)).length().add(mx_noise_float(p.mul(.16)).mul(7)), cerca = smoothstep(26, 9, d), luz = c.g.add(c.b).mul(.5);
    const apagada = mix(c, vec3(.42, .62, .55).mul(luz), this.agua.mul(.6)); mat.colorNode = mix(apagada, vec3(.62, .5, .22).mul(luz.mul(.6).add(.1)), cerca.mul(this.agua).mul(float(.88)));
  }
  animar(entorno: number, dt: number, t: number, viento: number, noche: number, lluvia: boolean, despejar: boolean, zoom: number) {
    const o = danos(entorno), k = this.inicio ? 1 : 1 - Math.exp(-dt * .8), va = (u: { value: number }, v: number) => { u.value += (v - u.value) * k; }; this.inicio = false;
    va(this.pasto, o.pasto); va(this.arboles, o.arboles); va(this.agua, o.agua); this.bruma += (o.bruma - this.bruma) * k; va(this.velo, this.bruma * (this.bajo ? .4 : .28) * (despejar ? .3 : zoom > 1.6 ? .6 : 1) * (lluvia ? .6 : 1));
    this.tono.value.set('#b9ab93').lerp(this.c.set('#3a3a40'), noche * .8); this.nubes.empezar();
    if (this.bruma > .01) for (const q of this.bajo ? this.lista.slice(0, 15) : this.lista) { const x = ((q.x + 14 + t * (.05 + viento * .012)) % 28) - 14, borde = Math.min(1, (14 - Math.abs(x)) / 4), s = q.s * borde; if (s > .1) this.nubes.poner(this.cx + x, 1 + q.y + Math.sin(t * .2 + q.f) * .2, this.cz + q.z, s, s * .34, s); } this.nubes.terminar();
    // Bandadas: salen de día, con buen aire y sin lluvia.
    this.cuantas += ((noche > .5 || lluvia ? 0 : o.aves * 18) - this.cuantas) * Math.min(1, dt * .6); this.aves.empezar();
    for (let q = 0; q < Math.round(this.cuantas); q++) { const g = q % 3, n = Math.floor(q / 3), a = t * (.11 + g * .025) + g * 2.1 - n * .075, R = 11 + g * 5 + (n % 2 ? 1 : -1) * n * .22, aleteo = Math.sin(t * 9 + q * 1.7) * .5; this.aves.poner(Math.cos(a) * R + (g - 1) * 8, 6.5 + g * .8 + Math.sin(a * 3) * .5, Math.sin(a) * R * .8 + 4, 1.5, 1.5 + aleteo * 3, 1.5, -a, aleteo * .25); }
    this.aves.terminar();
  }
}
