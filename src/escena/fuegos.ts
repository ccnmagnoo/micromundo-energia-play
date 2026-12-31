// Fuegos artificiales sobre la ciudad cuando empieza un año nuevo.
import * as THREE from 'three/webgpu';
import { float, mrt, positionGeometry, smoothstep, vec3, vec4 } from 'three/tsl';
import { altura, type Mapa } from '../sim/mapa.ts';
import { Instancias } from './base.ts';

const COLORES = ['#ffc94f', '#ff7a6b', '#7cc0f2', '#96d468', '#c3a6ff', '#5fdac0'].map(x => new THREE.Color(x)), CLARO = new THREE.Color('#fff3d0');
const ALTO = 9, COHETES = 13, CADA = .48, SUBE = .85, ABRE = 1.9; // Altura mínima, cantidad, y segundos entre cohetes, de subida y de explosión.
/** Segundos que dura el espectáculo completo. Va en tiempo real: dura lo mismo a 1x que a 8x. */
export const DURA = (COHETES - 1) * CADA + SUBE + ABRE;
/** Avance de una chispa: sale rápido y se frena en el aire. `s` son segundos desde la explosión. */
export const alcance = (s: number) => 1 - Math.exp(-s * 2.6);
/** Avisa una sola vez por cada año que empieza. Cargar una partida o deshacer no cuenta. */
export class Calendario {
  constructor(private ano: number) {}
  cambio(anio: number) { const a = Math.floor(anio), si = a > this.ano; this.ano = a; return si; }
}

type Cohete = { t: number; x: number; z: number; y: number; radio: number; a: THREE.Color; b: THREE.Color; giro: number; anillo: boolean };
export class EscenaFuegos {
  grupo = new THREE.Group(); private puntos: Instancias; private cohetes: Cohete[] = []; private t = Infinity; private chispas = 72; private estela = 4; private giro = new THREE.Euler();
  constructor(private m: Mapa, private quieto: boolean) {
    // Punto encendido con halo del mismo color: se lee de noche y también a pleno sol. No escribe normales ni profundidad.
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), r = positionGeometry.xy.length();
    mat.colorNode = vec3(float(.95).add(smoothstep(.45, .05, r).mul(1.1))); mat.opacityNode = smoothstep(1, .3, r).mul(.4).add(smoothstep(.55, .42, r).mul(.6)); mat.mrtNode = mrt({ normal: vec4(0) });
    this.puntos = new Instancias(this.grupo, new THREE.CircleGeometry(1, 8), mat, 2400, false); this.puntos.malla.setColorAt(0, CLARO); this.puntos.malla.renderOrder = 6; this.puntos.terminar();
  }
  aligerar(bajo: boolean) { this.chispas = bajo ? 40 : 72; this.estela = bajo ? 2 : 4; }
  get activo() { return this.t < DURA - .5; }
  lanzar() {
    const m = this.m, suelo = altura(m, Math.floor(m.ci), Math.floor(m.cj)), azar = Math.random; this.t = 0;
    // Cada cohete sale a un lado distinto del anterior, y los tres últimos cierran casi juntos.
    this.cohetes = Array.from({ length: COHETES }, (_, k) => { const h = k * 2.4 + azar() * .6, d = 1 + azar() * 6, c = Math.floor(azar() * COLORES.length), fin = k >= COHETES - 3; return { t: fin ? (COHETES - 4 + (k - COHETES + 4) * .4) * CADA + .5 : k * CADA, x: m.ci + .5 - m.H + Math.cos(h) * d, z: m.cj + .5 - m.H + Math.sin(h) * d, y: suelo + ALTO + azar() * 5, radio: (fin ? 6 : 4.2) + azar() * 1.4, a: COLORES[c]!, b: COLORES[(c + 1 + Math.floor(azar() * (COLORES.length - 1))) % COLORES.length]!, giro: azar() * 6, anillo: k % 4 === 2 }; });
  }
  animar(dt: number, cam: THREE.OrthographicCamera, ancho: number) {
    if (this.t > DURA) return; this.t += Math.min(dt, .1); const n = this.puntos, N = this.chispas, giro = this.giro.setFromQuaternion(cam.quaternion, 'YXZ'), z = Math.max(.07, Math.min(.3, (cam.right - cam.left) / cam.zoom / ancho * 4.6));
    const punto = (x: number, y: number, w: number, s: number, c: THREE.Color) => { if (s > .01) n.poner(x, y, w, s, undefined, undefined, giro.y, 0, c, giro.x); }; n.empezar();
    for (const q of this.cohetes) {
      const s = this.t - q.t, e = s - SUBE; if (s < 0 || e > ABRE) continue;
      if (e < 0) { if (!this.quieto) for (let k = 0; k < 7; k++) { const f = Math.max(0, s - k * .035) / SUBE, sube = 1 - (1 - f) ** 2; punto(q.x, q.y - ALTO + ALTO * sube, q.z, z * (1 - k * .12), CLARO); } continue; }
      // Con movimiento reducido, la flor aparece ya abierta y solo se enciende y se apaga con suavidad.
      const vida = e / ABRE, brillo = this.quieto ? Math.sin(Math.PI * vida) : Math.min(1, (1 - vida) * 1.7), estela = this.quieto ? 1 : this.estela;
      for (let k = 0; k < N; k++) {
        // Direcciones repartidas parejo en una esfera, o en un anillo inclinado.
        const h = k * 2.39996 + q.giro, v = q.anillo ? Math.sin(k / N * Math.PI * 2) * .45 : 1 - 2 * (k + .5) / N, p = q.anillo ? 1 : Math.sqrt(1 - v * v), w = q.anillo ? k / N * Math.PI * 2 : h, l = q.radio * (q.anillo ? 1.1 : .86 + (k * 7 % 5) * .035), c = k % 3 ? q.a : q.b;
        for (let j = 0; j < estela; j++) { const u = this.quieto ? .7 : e - j * .06; if (u < 0) break; const g = alcance(u) * l; punto(q.x + Math.cos(w) * p * g, q.y + v * g - u * u * .55, q.z + Math.sin(w) * p * g, z * brillo * (1 - j * .2), e < .16 ? CLARO : c); }
      }
    }
    n.terminar();
  }
}
