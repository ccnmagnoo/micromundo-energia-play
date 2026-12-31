// Modelos de las centrales. Cada tipo es una geometría fundida que se dibuja con instancias.
import * as THREE from 'three/webgpu';
import { C, K } from '../sim/datos.ts';
import { alturas, esFijo, huella, type Mapa, type Sitio } from '../sim/mapa.ts';
import type { Partida } from '../sim/motor.ts';
import { caja, cil, cono, detalle, dosAguas, esencial, fundir, Instancias, liviano, material, pieza, pintarSombra, tubo } from './base.ts';

const H = '#d8d5cd', CREMA = '#f4ede0', GRIS = '#8b8f90', OSCURO = '#3f4448', TEJA = '#c8553d', AZUL = '#3d5a80', VERDE = '#588b8b', ACENTO = '#ffb703', BLANCO = '#f7f7f2', SUELO = '#a8a295';
type P3 = [number, number, number];
type Modelo = {
  geo: () => THREE.BufferGeometry[]; /** Rotores: x, y, z y tamaño. */ rotores?: [number, number, number, number][];
  /** x, y, z, tamaño y si es vapor blanco en vez de humo. */ humo?: [number, number, number, number, boolean?][];
  agua?: [number, number, number, number, number, number]; brillo?: [number, number, number, number];
  /** Ventanas que se encienden de noche: x, y, z, ancho, alto y fondo. */ vidrio?: [number, number, number, number, number, number][];
  /** Balizas rojas en lo más alto. */ baliza?: P3[]; /** Chorro de agua de la presa mientras genera. */ chorro?: [number, number, number, number][];
};
const planta = (t: string) => C[t]!.huella, plataforma = (t: string, c: string) => { const [w, d] = planta(t); return caja(w - .1, 1.6, d - .1, c, 0, -1.55, 0); };
const disco = (r: number, h: number, c: string, x: number, y: number, z: number, n = 12, r2 = r) => pieza(cil(r2, r, h, n), c, x, y + h / 2, z);
const techo = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, ry = 0) => pieza(dosAguas(w, h, d), c, x, y, z, ry);
/** Edificio con cornisa. */
const nave = (w: number, h: number, d: number, muro: string, cubierta: string, x: number, z: number, y = .05) => [caja(w, h, d, muro, x, y, z), caja(w + .08, .09, d + .08, cubierta, x, y + h, z), caja(w + .04, .1, d + .04, GRIS, x, y, z)];
/** Chimenea con franjas y boca oscura. */
const chimenea = (x: number, z: number, r: number, h: number, franja = TEJA, y = .05) => { const R = (q: number) => r * (1.55 - .55 * q), l = [disco(R(0) * 1.25, .16, GRIS, x, y, z), pieza(cil(r, R(0), h, 12), H, x, y + h / 2, z), disco(r * 1.1, .07, OSCURO, x, y + h, z)]; for (const q of [.68, .86]) l.push(pieza(cil(R(q + .07) * 1.05, R(q) * 1.05, h * .08, 12), franja, x, y + h * (q + .04), z)); return l; };
/** Torre de enfriamiento con cintura. */
const torreFria = (x: number, z: number, e: number) => { const perfil = [[.98, 0], [.84, .5], [.7, 1.05], [.62, 1.55], [.63, 1.95], [.72, 2.4]].map(([r, y]) => new THREE.Vector2(r! * e, y! * e)); return [pieza(new THREE.LatheGeometry(detalle.bajo ? [perfil[0]!, perfil[2]!, perfil[3]!, perfil[5]!] : perfil, detalle.bajo ? 10 : 20), H, x, .2, z), disco(1.02 * e, .16, GRIS, x, .05, z, 20), disco(.7 * e, .02, '#565b5e', x, .2 + 2.34 * e, z, 20), pieza(new THREE.TorusGeometry(.72 * e, .035 * e, 4, 20).rotateX(Math.PI / 2), BLANCO, x, .2 + 2.4 * e, z)]; };
const tanque = (x: number, z: number, r: number, h: number, c: string, y = .05) => [disco(r, h, c, x, y, z, 16), pieza(cono(r * 1.04, r * .35, 16), GRIS, x, y + h + r * .175, z), pieza(new THREE.TorusGeometry(r * 1.01, .02, 4, 16).rotateX(Math.PI / 2), GRIS, x, y + h * .5, z)];
/** Torre de alta tensión, por donde sale la electricidad. */
const pilon = (x: number, z: number, e = 1) => { const l: THREE.BufferGeometry[] = [], h = 1.5 * e; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) l.push(tubo([x + a * .15 * e, .05, z + b * .15 * e], [x + a * .03 * e, h, z + b * .03 * e], .016 * e, GRIS, 4)); for (const [y, w] of [[1.05, .34], [1.32, .24]] as const) l.push(caja(w * 2 * e, .035, .04, GRIS, x, y * e, z), ...[-1, 1].map(s => disco(.025, .09, ACENTO, x + s * w * e, y * e - .09, z, 5))); return l; };
const transformador = (x: number, z: number) => [caja(.3, .26, .24, VERDE, x, .05, z), ...[-.08, 0, .08].map(q => disco(.022, .12, CREMA, x + q, .31, z, 5))];
const camion = (x: number, z: number, c: string, ry = 0) => { const g = [caja(.42, .2, .22, c, -.06, .09, 0), caja(.16, .2, .21, BLANCO, .25, .07, 0), caja(.03, .08, .17, OSCURO, .33, .17, 0), ...[-.18, .02, .25].map(q => pieza(cil(.055, .055, .24, 8).rotateX(Math.PI / 2), OSCURO, q, .055, 0))]; for (const q of g) q.rotateY(ry).translate(x, .05, z); return g; };
const cerco = (w: number, d: number) => { const l = [caja(w, .02, .02, GRIS, 0, .2, d / 2), caja(.02, .02, d, GRIS, w / 2, .2, 0), caja(.02, .02, d, GRIS, -w / 2, .2, 0), caja(w, .02, .02, GRIS, 0, .2, -d / 2)]; for (const s of [-1, 1]) for (let k = 0; k <= 4; k++) l.push(caja(.025, .2, .025, GRIS, -w / 2 + w * k / 4, .02, s * d / 2), caja(.025, .2, .025, GRIS, s * w / 2, .02, -d / 2 + d * k / 4)); return l; };
const gondola = (x: number, y: number, z: number, e: number) => [caja(.21 * e, .21 * e, .52 * e, BLANCO, x, y - .1 * e, z + .02), caja(.215 * e, .05 * e, .3 * e, ACENTO, x, y - .1 * e, z - .05)];
const torreEolica = (x: number, z: number, e: number) => [pieza(cil(.055 * e, .13 * e, 3.6 * e, 10), BLANCO, x, 1.8 * e, z), ...gondola(x, 3.6 * e, z, e), disco(.3, .08, H, x, 0, z, 10, .24), caja(.07, .13, .02, GRIS, x, .06, z + .125 * e)];
const marina = (x: number, z: number, e: number) => [pieza(cil(.2, .26, 2.2, 12), ACENTO, x, -.55, z), disco(.42, .08, ACENTO, x, .5, z, 12), pieza(new THREE.TorusGeometry(.4, .015, 4, 12).rotateX(Math.PI / 2), BLANCO, x, .76, z), ...[0, 1, 2, 3, 4, 5].map(k => disco(.012, .18, BLANCO, x + Math.cos(k * 1.047) * .4, .58, z + Math.sin(k * 1.047) * .4, 4)), pieza(cil(.07 * e, .15 * e, 3.6 * e, 10), BLANCO, x, .55 + 1.8 * e, z), ...gondola(x, .55 + 3.6 * e, z, e)];

/** El origen es el centro de la huella, a ras de la plataforma. */
export const MODELOS: Record<string, Modelo> = {
  carbon: {
    geo: () => [plataforma('carbon', SUELO), ...nave(1.25, 1.75, 1.15, CREMA, TEJA, -.95, -.95), caja(.5, .3, .5, GRIS, -.95, 1.89, -.95), ...nave(1.15, .85, 1.0, CREMA, OSCURO, .3, -1.05), tubo([-.32, .7, -.6], [-.32, .7, -.1], .07, GRIS), ...chimenea(-1.3, .3, .15, 3.45), ...chimenea(-.6, .3, .15, 3.45), caja(1.0, .3, .3, GRIS, -.95, .35, .28), ...torreFria(1.35, -.85, .56),
      pieza(cono(.72, .62, 9), '#2b2e30', 1.05, .36, 1.05), pieza(cono(.46, .42, 8), '#383b3d', .3, .26, 1.4), tubo([.95, .72, .95], [-.62, 1.5, -.45], .07, ACENTO, 4), tubo([.45, .05, .65], [.45, .95, .65], .03, GRIS, 4), tubo([-.1, .05, .1], [-.1, 1.2, .1], .03, GRIS, 4),
      ...[-1.45, -1.0, -.55].flatMap(x => [caja(.38, .2, .26, OSCURO, x, .12, 1.3), pieza(cono(.16, .1, 5), '#1f2224', x, .37, 1.3)]), caja(1.7, .03, .04, GRIS, -.95, .05, 1.2), caja(1.7, .03, .04, GRIS, -.95, .05, 1.4), ...transformador(.35, -.25), ...pilon(.95, .1, .8)],
    humo: [[-1.3, 3.6, .3, 1], [-.6, 3.6, .3, 1], [1.35, 1.6, -.85, .75, true]], baliza: [[-1.3, 3.62, .3], [-.6, 3.62, .3]], vidrio: [[-.95, 1.35, -.95, .95, .12, 1.18], [-.95, 1.0, -.95, 1.28, .12, .85], [.3, .5, -1.05, .85, .13, 1.03]],
  },
  diesel: {
    geo: () => [plataforma('diesel', SUELO), caja(.6, .5, .95, ACENTO, -.02, .08, -.3), caja(.56, .06, .5, OSCURO, -.02, .58, -.2), ...[-.5, -.38, -.26].map(z => caja(.62, .22, .05, OSCURO, -.02, .2, z)), tubo([.15, .55, -.62], [.15, 1.35, -.62], .05, GRIS), disco(.07, .05, OSCURO, .15, 1.33, -.62, 8), pieza(cil(.19, .19, .5, 12).rotateZ(Math.PI / 2), TEJA, 0, .32, .6), caja(.06, .14, .3, GRIS, -.15, .05, .6), caja(.06, .14, .3, GRIS, .15, .05, .6), tubo([0, .3, .42], [0, .3, .16], .03, GRIS)],
    humo: [[.15, 1.45, -.62, .55]],
  },
  solar: {
    geo: () => {
      const l = [plataforma('solar', '#c3b98a'), ...cerco(3.8, 3.8)]; for (let b = 0; b < 4; b++) for (let a = 0; a < 2; a++) { const x = -.9 + a * 1.8, z = -1.42 + b * .9; l.push(pieza(new THREE.BoxGeometry(1.68, .04, .7), detalle.bajo ? '#2b4676' : H, x, .36, z, 0, .5)); for (let k = 0; k < (detalle.bajo ? 0 : 4); k++) for (const s of [-1, 1]) l.push(pieza(new THREE.BoxGeometry(.38, .03, .31).translate(-.62 + k * .413, .025, s * .165), (k + b) % 3 ? '#27406b' : '#2f4d80', x, .36, z, 0, .5)); for (const s of [-.6, .6]) l.push(tubo([x + s, 0, z + .1], [x + s, .32, z + .02], .025, GRIS, 4)); }
      l.push(caja(.42, .3, .26, CREMA, 1.55, .05, 1.65), caja(.46, .05, .3, VERDE, 1.55, .35, 1.65)); return l;
    },
  },
  eolica: {
    geo: () => [...torreEolica(-.85, -.6, .95), ...torreEolica(.85, -.75, .85), ...torreEolica(.05, .85, 1.05), caja(.34, .22, .28, CREMA, 1.05, 0, 1.05), techo(.4, .12, .34, TEJA, 1.05, .22, 1.05)],
    rotores: [[-.85, 3.42, -.6, .95], [.85, 3.06, -.75, .85], [.05, 3.78, .85, 1.05]], baliza: [[-.85, 3.58, -.7], [.85, 3.2, -.85], [.05, 3.95, .75]],
  },
  ciclo: {
    geo: () => {
      const l = [plataforma('ciclo', SUELO)]; for (const z of [-1.15, .25]) l.push(...nave(1.35, .75, .85, CREMA, VERDE, -.45, z), caja(.34, .7, .7, GRIS, -1.45, .35, z), ...[0, 1, 2].map(k => caja(.03, .1, .62, OSCURO, -1.63, .45 + k * .18, z)), caja(.3, .32, .3, GRIS, -1.45, .05, z), caja(.8, 1.1, .75, '#a9adab', .78, .05, z), ...[.35, .7].map(y => caja(.84, .05, .79, OSCURO, .78, y, z)), ...chimenea(1.35, z, .13, 3.1, ACENTO), tubo([.3, .55, z], [.45, .55, z], .13, GRIS, 8));
      for (const x of [-1.2, -.3]) l.push(pieza(new THREE.SphereGeometry(.38, detalle.bajo ? 7 : 14, detalle.bajo ? 4 : 9), BLANCO, x, .55, 1.4), ...[0, 1, 2, 3].map(k => tubo([x + Math.cos(k * 1.57) * .32, .05, 1.4 + Math.sin(k * 1.57) * .32], [x + Math.cos(k * 1.57) * .32, .55, 1.4 + Math.sin(k * 1.57) * .32], .02, GRIS, 4))); l.push(tubo([-1.2, .16, .98], [.7, .16, .98], .045, ACENTO), tubo([.7, .16, .98], [.7, .16, .6], .045, ACENTO), ...transformador(.45, 1.45), ...pilon(1.15, 1.35, .85)); return l;
    },
    humo: [[1.35, 3.35, -1.15, .55, true], [1.35, 3.35, .25, .55, true]], vidrio: [[-.45, .45, -1.15, 1.0, .13, .88], [-.45, .45, .25, 1.0, .13, .88]], baliza: [[1.35, 3.27, -1.15], [1.35, 3.27, .25]],
  },
  biomasa: {
    geo: () => [plataforma('biomasa', '#a59468'), caja(1.25, .85, 1.0, '#7da05a', -.62, .05, -.65), techo(1.4, .5, 1.2, TEJA, -.62, .9, -.65), caja(.4, .5, .03, '#5f7d43', -.62, .05, -.14), ...chimenea(.25, -.95, .11, 2.4, '#7da05a'), ...tanque(1.0, -.75, .34, 1.15, CREMA), tubo([1.0, 1.4, -.75], [-.1, 1.2, -.7], .06, GRIS, 4),
      ...[0, 1, 2, 3, 4].map(k => pieza(cil(.13, .13, 1.0, 8).rotateX(Math.PI / 2), k % 2 ? '#a9713f' : '#8a5a30', -1.1 + k * .27, .18, .8)), ...[0, 1, 2, 3].map(k => pieza(cil(.13, .13, 1.0, 8).rotateX(Math.PI / 2), k % 2 ? '#8a5a30' : '#b98350', -.96 + k * .27, .41, .8)), ...[0, 1, 2].map(k => pieza(cil(.13, .13, 1.0, 8).rotateX(Math.PI / 2), '#a9713f', -.83 + k * .27, .64, .8)), pieza(cono(.42, .45, 9), '#c9a25f', .95, .27, .3), ...camion(.75, 1.1, '#7da05a')],
    humo: [[.25, 2.6, -.95, .55, true]], vidrio: [[-.62, .55, -.65, 1.28, .14, .5]],
  },
  eolicaMarina: { geo: () => [...marina(-1.2, -1.1, 1.45), ...marina(1.2, .9, 1.35)], rotores: [[-1.2, 5.77, -1.1, 1.45], [1.2, 5.41, .9, 1.35]], baliza: [[-1.2, 6, -1.25], [1.2, 5.62, .75]] },
  hidro: {
    geo: () => {
      const l = [caja(5.8, 1.9, .5, H, 0, -.8, 3.4), pieza(new THREE.BoxGeometry(5.8, 1.5, .5), '#c4c1b8', 0, .1, 3.75, 0, -.35), caja(5.9, .1, .7, GRIS, 0, 1.1, 3.4), caja(.35, 1.9, 6.9, '#9a8f7a', -2.8, -.9, 0), caja(.35, 1.9, 6.9, '#9a8f7a', 2.8, -.9, 0), caja(5.8, 1.9, .35, '#9a8f7a', 0, -.9, -3.4), caja(5.4, .5, 6.6, '#7b7362', 0, -.75, 0)];
      for (const x of [-1.5, -.5, .5]) l.push(caja(.16, 1.7, .6, GRIS, x, -.4, 3.85), caja(.6, .4, .08, ACENTO, x + .5, .7, 3.7)); l.push(caja(3.5, .08, .16, OSCURO, -.25, 1.42, 3.6), ...[-1.5, -.5, .5, 1.5].map(x => caja(.08, .3, .1, OSCURO, x, 1.18, 3.6)));
      for (const z of [3.1, 3.7]) { l.push(caja(5.9, .025, .025, BLANCO, 0, 1.4, z)); for (let k = 0; k <= 10; k++) l.push(caja(.025, .2, .025, BLANCO, -2.9 + k * .58, 1.2, z)); }
      l.push(caja(1.1, .65, .55, CREMA, 2.15, -.2, 3.95), techo(1.25, .22, .72, TEJA, 2.15, .45, 3.95), pieza(cil(.24, .28, 1.5, 12), H, -2.1, .85, 2.75), pieza(cono(.32, .28, 12), TEJA, -2.1, 1.74, 2.75), caja(.2, .06, .5, GRIS, -2.1, 1.12, 3.0)); return l;
    },
    agua: [0, -.2, -.05, 5.25, 1.1, 6.4], vidrio: [[2.15, .05, 3.95, .8, .16, .58], [-2.1, 1.35, 2.75, .3, .12, .3]], chorro: [[-1, .55, 3.75, .7], [0, .55, 3.75, .7]],
  },
  undimotriz: {
    geo: () => { const l: THREE.BufferGeometry[] = []; for (const z of [-1.3, 0, 1.3]) { for (const [x, c] of [[-.45, ACENTO], [.45, TEJA]] as const) l.push(pieza(cil(.2, .2, .62, 12).rotateZ(Math.PI / 2), c, x, .1, z), ...[-1, 1].map(s => pieza(new THREE.SphereGeometry(.2, detalle.bajo ? 6 : 10, detalle.bajo ? 3 : 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .55, 1).rotateZ(-s * Math.PI / 2), c, x + s * .31, .1, z)), caja(.3, .05, .16, OSCURO, x, .28, z)); l.push(pieza(cil(.1, .1, .2, 8).rotateZ(Math.PI / 2), OSCURO, 0, .1, z)); } l.push(disco(.16, .16, ACENTO, .82, -.02, .65, 8), tubo([.82, .1, .65], [.82, .75, .65], .025, H, 5)); return l; },
    baliza: [[.82, .8, .65]],
  },
  csp: {
    geo: () => {
      const l = [plataforma('csp', '#d0b684'), pieza(cil(.15, .3, 3.9, 14), H, 0, 2, 0), disco(.4, .12, GRIS, 0, .05, 0, 14), disco(.25, .1, GRIS, 0, 3.85, 0, 14), disco(.22, .36, OSCURO, 0, 4.0, 0, 14), disco(.26, .06, BLANCO, 0, 4.36, 0, 14), ...tanque(.88, -.4, .33, .62, CREMA), ...tanque(.88, .45, .33, .62, TEJA), ...nave(.65, .42, .5, CREMA, VERDE, -.8, 0), tubo([.55, .4, -.4], [.2, .4, 0], .035, ACENTO), tubo([.55, .4, .45], [.2, .4, 0], .035, ACENTO)];
      for (const [R, n] of [[1.62, 11], [2.15, 15], [2.68, 19]] as const) for (let k = 0, m = detalle.bajo ? Math.ceil(n * .7) : n; k < m; k++) { const a = (k + R) / m * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R; l.push(caja(.04, .24, .04, GRIS, x, .05, z), pieza(new THREE.BoxGeometry(.46, .035, .38).rotateX(.6), '#b6d9ee', x, .37, z, -a - Math.PI / 2), pieza(new THREE.BoxGeometry(.49, .02, .41).translate(0, -.025, 0).rotateX(.6), GRIS, x, .37, z, -a - Math.PI / 2)); } return l;
    }, brillo: [0, 4.55, 0, .3], vidrio: [[-.8, .28, 0, .45, .11, .53]], baliza: [[0, 4.48, 0]],
  },
  geotermia: {
    geo: () => [plataforma('geotermia', '#b08a63'), ...nave(1.2, .75, .85, CREMA, TEJA, -.55, -.75), ...[0, 1, 2].flatMap(k => { const z = -.95 + k * .62; return [caja(.62, .42, .56, H, .8, .05, z), disco(.23, .2, GRIS, .8, .47, z, 12, .26), disco(.2, .02, OSCURO, .8, .66, z, 12)]; }), ...[[-.95, .85], [.1, 1.0]].flatMap(([x, z]) => [disco(.24, .06, H, x!, .05, z!, 10), disco(.08, .42, ACENTO, x!, .1, z!, 8), pieza(new THREE.TorusGeometry(.09, .025, 4, 10).rotateX(Math.PI / 2), TEJA, x!, .56, z!)]), tubo([-.95, .3, .85], [-.95, .3, -.3], .06, ACENTO, 8), tubo([.1, .3, 1.0], [.1, .3, -.5], .06, ACENTO, 8), tubo([.1, .3, -.5], [0, .3, -.7], .06, ACENTO, 8), pieza(cil(.13, .13, .55, 10).rotateZ(Math.PI / 2), BLANCO, -.42, .34, .35), ...transformador(1.05, 1.1)],
    humo: [[.8, .75, -.95, .6, true], [.8, .75, -.33, .6, true], [.8, .75, .29, .6, true]], vidrio: [[-.55, .42, -.75, .9, .13, .88]],
  },
  nuclear: {
    geo: () => [plataforma('nuclear', '#a9a498'), ...torreFria(-1.4, -1.35, 1.2), ...torreFria(1.35, -1.4, 1.2), disco(.8, 1.05, CREMA, -1.25, .05, 1.35, 20), pieza(new THREE.SphereGeometry(.8, detalle.bajo ? 10 : 20, detalle.bajo ? 4 : 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .85, 1), H, -1.25, 1.1, 1.35), disco(.84, .1, ACENTO, -1.25, 1.02, 1.35, 20), caja(.5, .7, .9, GRIS, -.35, .05, 1.35), ...nave(1.7, .95, 1.1, CREMA, AZUL, 1.05, 1.35), ...[.55, 1.05, 1.55].map(x => disco(.12, .1, GRIS, x, 1.09, 1.35, 8)), ...chimenea(-.25, 2.2, .06, 2.4, TEJA), ...nave(.6, .45, .45, CREMA, AZUL, 0, .25), ...transformador(1.1, .35), ...transformador(1.55, .35), ...pilon(2.1, .3, .9)],
    humo: [[-1.4, 3.2, -1.35, 1.3, true], [1.35, 3.2, -1.4, 1.3, true]], vidrio: [[1.05, .55, 1.35, 1.35, .14, 1.13], [0, .3, .25, .42, .11, .48]], baliza: [[-.25, 2.58, 2.2]],
  },
  bombeo: {
    geo: () => { const l = [caja(4.8, 2, 5.8, '#8d8372', 0, -1.98, 0), pieza(cil(1.75, 2.05, 1.7, 22), '#9a8f7a', -.35, .85, -1.0), pieza(new THREE.TorusGeometry(1.68, .09, 5, 22).rotateX(Math.PI / 2), H, -.35, 1.72, -1.0), disco(1.6, .03, '#2fa3b0', -.35, 1.69, -1.0, 22), tubo([.75, 1.45, .15], [1.35, .35, 1.35], .11, ACENTO, 8), tubo([1.05, 1.45, 0], [1.65, .35, 1.35], .11, ACENTO, 8), ...[.35, .7].map(q => caja(.6, .1, .16, H, .9 + .6 * q, 1.32 - 1.1 * q, .08 + 1.27 * q)), ...nave(1.0, .65, .7, CREMA, AZUL, 1.5, 1.65, .02), caja(3.0, .28, 1.5, '#9a8f7a', -.75, .02, 1.95), ...pilon(1.75, 2.4, .7)]; return l; },
    agua: [-.75, .12, 1.95, 2.7, .22, 1.2], vidrio: [[1.5, .35, 1.65, .72, .13, .73]],
  },
  bateria: {
    geo: () => { const l = [plataforma('bateria', '#b3aea2')]; for (let b = 0; b < 3; b++) for (const x of [-.45, .45]) { const z = -.6 + b * .56; l.push(caja(.74, .06, .42, GRIS, x, .05, z), caja(.72, .42, .4, BLANCO, x, .1, z), caja(.73, .06, .405, '#8a6fe6', x, .4, z), ...[-.2, 0, .2].map(q => caja(.14, .24, .41, '#e4e2da', x + q, .14, z)), ...[-.18, .18].map(q => disco(.08, .03, OSCURO, x + q, .52, z, 10))); } l.push(caja(.04, .03, 1.5, ACENTO, 0, .05, -.05)); return l; },
    vidrio: [-.45, .45].flatMap(x => [0, 1, 2].map((b): [number, number, number, number, number, number] => [x, .22, -.6 + b * .56, .46, .04, .42])),
  },
};
/** Modelo liviano: sin piezas menores y con la sombra pintada. */
const simple = (m: Modelo) => liviano(() => pintarSombra(fundir(esencial(m.geo()))));
export const triangulosLivianos = (t: string) => simple(MODELOS[t]!).attributes.position!.count / 3;
/** Piezas fijas del modelo con sus ventanas apagadas: para retratos y vista previa. */
export const conVidrio = (m: Modelo) => fundir([...m.geo(), ...(m.vidrio ?? []).map(([x, y, z, w, h, d]) => pieza(new THREE.BoxGeometry(w, h, d), '#7fb0c6', x, y, z))]);
export const aspa = () => fundir([0, 1, 2].map(k => { const g = new THREE.BoxGeometry(.2, 1.6, .05, 1, detalle.bajo ? 1 : 3), p = g.attributes.position!; for (let q = 0; q < p.count; q++) { const v = p.getY(q) / 1.6 + .5, e = v < .05 ? .45 : v < .4 ? 1 : v < .8 ? .7 : .3; p.setXYZ(q, p.getX(q) * e + (1 - e) * .04, p.getY(q), p.getZ(q) * (1.3 - v)); } return pieza(g.translate(0, .86, 0).rotateZ(k * Math.PI * 2 / 3), '#fbfbf6'); }).concat(pieza(new THREE.SphereGeometry(.13, detalle.bajo ? 6 : 8, detalle.bajo ? 3 : 6), ACENTO)));

export function apoyo(m: Mapa, tipo: string, s: Sitio) {
  const [w, d] = C[tipo]!.huella, plano = tipo !== 'eolica' && tipo !== 'bombeo'; let hi = -Infinity, lo = Infinity, sum = 0, n = 0;
  for (const k of huella(m, tipo, s)) for (const y of alturas(m, k % m.N, Math.floor(k / m.N))) { hi = Math.max(hi, y); lo = Math.min(lo, y); sum += y; n++; }
  return { x: s.i + w / 2 - m.H, z: s.j + d / 2 - m.H, y: C[tipo]!.terreno === 'mar' || C[tipo]!.terreno === 'costa' ? 0 : tipo === 'hidro' ? Math.max(0, lo + .4) : plano ? hi : sum / n };
}

export class EscenaCentrales {
  grupo = new THREE.Group(); private tipos: Record<string, Instancias> = {}; private aspas: Instancias; private humo: Instancias; private obra: Instancias; private giro = new Map<number, number>();
  private fantasma = new THREE.Group(); private tipoFantasma = ''; private casillas: Instancias; private marca: Instancias; private aguas: Instancias; private brillos: Instancias; private mBrillo = new THREE.MeshBasicMaterial({ color: '#fff0b0' });
  private vidrios: Instancias; private balizas: Instancias; private chorros: Instancias; private mVidrio = material({ color: '#7fb0c6', emissive: '#ffd27a', emissiveIntensity: 0, roughness: .4 });
  private gris = new THREE.Color('#4a4b4d'); /** Parte de las partículas que se dibujan, según la calidad. */ particulas = 1; private claro = new THREE.Color('#d9d9d2'); private c = new THREE.Color();

  constructor(private m: Mapa) {
    const mat = material({ vertexColors: true }); for (const [t, x] of Object.entries(MODELOS)) this.tipos[t] = new Instancias(this.grupo, fundir(x.geo()), mat, 48);
    this.aspas = new Instancias(this.grupo, aspa(), material({ vertexColors: true }), 40);
    this.aguas = new Instancias(this.grupo, new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0).toNonIndexed(), material({ color: '#2fa3b0', roughness: .3 }), 8, false); this.brillos = new Instancias(this.grupo, new THREE.IcosahedronGeometry(1, 2), this.mBrillo, 8, false);
    const cubo = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); this.vidrios = new Instancias(this.grupo, cubo, this.mVidrio, 160, false); this.balizas = new Instancias(this.grupo, new THREE.OctahedronGeometry(.07), new THREE.MeshBasicMaterial({ color: '#ff4a36' }), 160, false); this.chorros = new Instancias(this.grupo, cubo, material({ color: '#e6fbfa', transparent: true, opacity: .8 }), 60, false);
    this.humo = new Instancias(this.grupo, new THREE.IcosahedronGeometry(.3, 1), material({ transparent: true, opacity: .82 }), 1000);
    this.obra = new Instancias(this.grupo, fundir([caja(1, .04, 1, ACENTO, 0, 1), ...[[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]].map(([x, z]) => caja(.03, 1, .03, ACENTO, x, 0, z))]), mat, 12);
    const losa = new THREE.BoxGeometry(.9, .06, .9).toNonIndexed();
    this.casillas = new Instancias(this.grupo, losa, new THREE.MeshBasicMaterial({ transparent: true, opacity: .75, depthTest: false }), 64, false); this.casillas.malla.renderOrder = 5;
    this.marca = new Instancias(this.grupo, new THREE.BoxGeometry(1, .06, 1).toNonIndexed(), new THREE.MeshBasicMaterial({ color: '#ffb703' }), 40, false);
    this.fantasma.visible = false; this.grupo.add(this.fantasma);
  }

  private bajo = false;
  /** Cambia entre los modelos completos y los livianos. */
  aligerar(bajo: boolean) {
    if (bajo === this.bajo) return; this.bajo = bajo; for (const [t, x] of Object.entries(MODELOS)) this.tipos[t]!.geometria(bajo ? simple(x) : fundir(x.geo()));
    this.aspas.geometria(bajo ? liviano(aspa) : aspa()); this.humo.geometria(new THREE.IcosahedronGeometry(.3, bajo ? 0 : 1), !bajo);
  }

  animar(p: Partida, dt: number, t: number, viento: number, seleccion: number | null, eligiendo: string | null, noche: number) {
    this.mVidrio.emissiveIntensity = noche * 1.4; const cupo = p.us.length * 3; this.vidrios.empezar(cupo); this.balizas.empezar(cupo); this.chorros.empezar();
    const ahora = p.dia + p.hora / 24, porTipo: Record<string, typeof p.us> = {}; for (const u of p.us) if (u.sitio) (porTipo[u.tipo] ??= []).push(u);
    for (const [k, inst] of Object.entries(this.tipos)) { const l = porTipo[k] ?? []; inst.empezar(l.length); }
    const marco = (a: { x: number; y: number; z: number }, w: number, d: number) => { this.marca.poner(a.x, a.y + .02, a.z - d / 2, w + .1, 1, .1); this.marca.poner(a.x, a.y + .02, a.z + d / 2, w + .1, 1, .1); this.marca.poner(a.x - w / 2, a.y + .02, a.z, .1, 1, d); this.marca.poner(a.x + w / 2, a.y + .02, a.z, .1, 1, d); };
    this.obra.empezar(p.us.length); this.aguas.empezar(); this.brillos.empezar(); this.aspas.empezar((porTipo.eolica?.length ?? 0) * 3 + (porTipo.eolicaMarina?.length ?? 0) * 2); this.humo.empezar(); this.marca.empezar();
    for (const u of p.us) {
      if (!u.sitio) continue; const mod = MODELOS[u.tipo]; if (!mod) continue; const a = apoyo(this.m, u.tipo, u.sitio), [w, d] = C[u.tipo]!.huella, lista = p.lista(u);
      const avance = lista ? 1 : Math.max(.08, Math.min(1, (ahora - u.inicioDia) / Math.max(.01, u.listaDia - u.inicioDia)));
      if (u.tipo === 'undimotriz') a.y += Math.sin(t * 1.6 + u.id) * .1 * p.tiempo.ola;
      this.tipos[u.tipo]!.poner(a.x, a.y, a.z, 1, avance, 1);
      if (mod.agua && lista) { const [x, y, z, w, h, d] = mod.agua, lleno = u.carga / (C[u.tipo]!.mwh ?? C[u.tipo]!.mw * 96); this.aguas.poner(a.x + x, a.y + y, a.z + z, w, h * (.12 + .88 * lleno), d); }
      if (mod.brillo && lista && p.horas.at(-1)?.sol && K.cielo[p.tiempo.cielo]!.csp > 0) { const [x, y, z, e] = mod.brillo, q = e * (1 + Math.sin(t * 3) * .06); this.brillos.poner(a.x + x, a.y + y, a.z + z, q); }
      if (lista) for (const [x, y, z, w, h, d] of mod.vidrio ?? []) this.vidrios.poner(a.x + x, a.y + y, a.z + z, w, h, d);
      if (lista && noche > .35 && Math.sin(t * 2.4 + u.id) > -.2) for (const [x, y, z] of mod.baliza ?? []) this.balizas.poner(a.x + x, a.y + y, a.z + z);
      if (lista && u.prod > .02 * C[u.tipo]!.mw) for (const [x, y, z, e] of mod.chorro ?? []) for (let q = 0; q < 6; q++) { const f = (t * .7 + q / 6) % 1; this.chorros.poner(a.x + x + Math.sin(q * 5) * .04, a.y + y - f * f * 1.1, a.z + z + .12 + f * .5, e * (.8 + f * .2), .16, .1, 0, 0); }
      if (!lista) this.obra.poner(a.x, a.y, a.z, w - .3, 2.2, d - .3);
      if (u.id === seleccion) marco(a, w, d);
      const mw = C[u.tipo]!.mw, uso = lista ? Math.min(1, Math.max(0, u.prod) / mw) : 0;
      if (mod.rotores) {
        const g = (this.giro.get(u.id) ?? u.id) - dt * (uso > 0 ? .6 + uso * 4 : 0); this.giro.set(u.id, g);
        mod.rotores.forEach(([x, y, z, e], k) => this.aspas.poner(a.x + x, a.y + y * avance, a.z + z + .32, e * avance, e * avance, e, 0, g + k));
      }
      if (mod.humo && uso > .02) for (const [k, [x, y, z, e, vapor]] of mod.humo.entries()) {
        const sucio = !vapor, limpio = .3 * (p.mej.filtros ?? 0), n = Math.max(3, Math.round((sucio ? 6 + uso * 12 * (1 - limpio) : 4 + uso * 5) * this.particulas)), alto = sucio ? 4.2 : 2.6, largo = sucio ? 1 : .55; // El humo sucio sube más, llega más lejos y los filtros lo aclaran.
        for (let q = 0; q < n; q++) { const f = (t * .16 + q / n + u.id * .37 + k * .21) % 1, s = e * (.35 + f * (sucio ? 2.1 : 1.5)) * (.55 + uso * .6) * Math.min(1, (1 - f) * 4); this.c.copy(vapor ? this.claro : this.gris).lerp(this.claro, vapor ? 0 : Math.min(.9, limpio + f * .4)); this.humo.poner(a.x + x + f * f * viento * .5 * largo, a.y + y + f * alto * (1 - Math.min(.4, viento * .018)), a.z + z + Math.sin(q * 2.4 + t) * .08 * f, s, s, s, q, 0, this.c); }
      }
    }
    // Sitios especiales: vapor en las zonas termales libres y marco en los que se pueden elegir.
    for (const [tipo, l] of Object.entries(this.m.fijos)) for (const [k, s] of l.entries()) {
      const [w, d] = C[tipo]!.huella; if (this.m.ocupado[(s.j + (d >> 1)) * this.m.N + s.i + (w >> 1)]) continue; const a = apoyo(this.m, tipo, s);
      if (tipo === eligiendo && esFijo(tipo)) marco({ ...a, y: Math.max(a.y, .9) + Math.sin(t * 3) * .06 }, w, d);
      if (tipo === 'geotermia') for (let q = 0; q < 6; q++) { const f = (t * .1 + q / 6 + k * .3) % 1, e = (.25 + f * .7) * Math.min(1, (1 - f) * 3); this.humo.poner(a.x + (q % 3 - 1) * .8 + f * f * viento * .12, a.y + f * 1.6, a.z + (q % 2 - .5) * 1.1, e, e, e, q, 0, this.claro); }
    }
    this.vidrios.terminar(); this.balizas.terminar(); this.chorros.terminar(); this.aguas.terminar(); this.brillos.terminar();
    for (const i of Object.values(this.tipos)) i.terminar(); this.obra.terminar(); this.aspas.terminar(); this.humo.terminar(); this.marca.terminar();
  }

  mostrarFantasma(tipo: string, s: Sitio | null, malas: number[]) {
    if (!s) { this.fantasma.visible = false; this.casillas.empezar(); this.casillas.terminar(); return; }
    if (tipo !== this.tipoFantasma) {
      this.fantasma.clear(); this.tipoFantasma = tipo; const mod = MODELOS[tipo]!, mat = material({ vertexColors: true, transparent: true, opacity: .62 });
      this.fantasma.add(new THREE.Mesh(conVidrio(mod), mat)); for (const [x, y, z, e] of mod.rotores ?? []) { const b = new THREE.Mesh(aspa(), mat); b.position.set(x, y, z + .32); b.scale.setScalar(e); this.fantasma.add(b); }
    }
    for (const o of this.fantasma.children) o.renderOrder = 6; const a = apoyo(this.m, tipo, s); this.fantasma.position.set(a.x, a.y + .04, a.z); this.fantasma.visible = true; const mal = new Set(malas), c = new THREE.Color();
    this.casillas.empezar(); for (const k of huella(this.m, tipo, s)) { const i = k % this.m.N, j = Math.floor(k / this.m.N); this.casillas.poner(i - this.m.H + .5, Math.max(0, ...alturas(this.m, i, j)) + .08, j - this.m.H + .5, 1, 1, 1, 0, 0, c.set(mal.has(k) ? '#d8352a' : '#3fae5a')); } this.casillas.terminar();
  }
}
