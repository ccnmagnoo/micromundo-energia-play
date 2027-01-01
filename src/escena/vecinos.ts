// Lo que pasa con los vecinos se ve en la ciudad: cortes de energía, quejas y protestas.
import * as THREE from 'three/webgpu';
import { instanceIndex, mrt, positionGeometry, positionLocal, sin, texture, uniform, uv, vec3, vec4 } from 'three/tsl';
import type { Mapa } from '../sim/mapa.ts';
import type { Partida } from '../sim/motor.ts';
import { icono } from '../interfaz/iconos.ts';
import { caja, fundir, Instancias, material, pieza } from './base.ts';

/** Techo de un edificio de la ciudad. `zona` decide a quién le toca el corte. */
export type Cima = { x: number; y: number; z: number; zona: number };
const SIGUE = { corte: 2.5, protesta: 7 }; // Segundos reales que la animación sigue al terminar el hecho: a 8x, una hora dura un parpadeo.
const QUEJA = { vida: 2.6, cada: 3.6, rafaga: .35, max: 6 }; // Duración, pausa entre quejas sueltas, pausa en una tanda y cuántas trae.

/** Decide qué se muestra. Cargar una partida no cuenta como queja nueva. */
export class Senales {
  corte = 0; protesta = 0; private tanda = 0; private espera = 0;
  constructor(private vistas: number) {}
  /** Devuelve true cuando toca que aparezca una queja. */
  paso(dt: number, e: { corte: boolean; protesta: boolean; molestias: number; molestan: boolean }) {
    this.corte = e.corte ? SIGUE.corte : Math.max(0, this.corte - dt); this.protesta = e.protesta ? SIGUE.protesta : Math.max(0, this.protesta - dt);
    if (e.molestias > this.vistas) { this.tanda = QUEJA.max; this.espera = 0; } this.vistas = e.molestias; this.espera -= dt;
    if (this.espera > 0 || !(this.tanda || e.molestan)) return false; if (this.tanda) this.tanda--; this.espera = this.tanda ? QUEJA.rafaga : QUEJA.cada; return true;
  }
}
/** Calles por las que pasa la marcha: las dos del lado de la cámara, unidas en la esquina. `s` va de 0 a 4L. */
export function recorrido(s: number, L: number, sx: number, sz: number) { return s < 2 * L ? { x: sx * (s - L), z: sz * L, dx: sx, dz: 0 } : { x: sx * L, z: sz * (3 * L - s), dx: 0, dz: -sz }; }

/** Textura con un icono del juego. El dibujo llega un instante después, cuando el navegador lo convierte. */
export function lamina(pintar: (c: CanvasRenderingContext2D) => void, n: string, color: string, caja: [number, number, number], w = 128, h = 128) {
  const e = document.createElement('canvas'); e.width = w; e.height = h; const c = e.getContext('2d')!, t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; pintar(c);
  const poner = (q: string) => { const f = new Image(); f.onload = () => { c.clearRect(0, 0, w, h); pintar(c); c.drawImage(f, ...[caja[0], caja[1], caja[2], caja[2]] as const); t.needsUpdate = true; }; f.src = `data:image/svg+xml,${encodeURIComponent(icono(q).replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"`))}`; };
  poner(n); return { t, poner };
}
export const globo = (borde: string) => (c: CanvasRenderingContext2D) => { c.beginPath(); c.arc(64, 54, 48, Math.PI * .62, Math.PI * .38); c.lineTo(64, 124); c.closePath(); c.fillStyle = '#0b2f32'; c.fill(); c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = borde; c.stroke(); };
const pancarta = (c: CanvasRenderingContext2D) => { c.fillStyle = '#f3e4bd'; c.fillRect(0, 0, 128, 96); c.lineWidth = 8; c.strokeStyle = '#c8553d'; c.strokeRect(4, 4, 120, 88); };
export const plano = (t: THREE.Texture, encima: boolean) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: encima, depthWrite: !encima, depthTest: !encima, side: THREE.DoubleSide }), x = texture(t, uv()); m.colorNode = x.rgb; m.opacityNode = x.a; if (encima) m.mrtNode = mrt({ normal: vec4(0) }); return m; };

/** Ficha de juego de mesa: cabeza redonda, brazos abiertos y dos piernas. */
export function meeple(bajo: boolean) {
  const s = new THREE.Shape(); s.moveTo(-.17, 0); s.lineTo(-.045, 0); s.lineTo(0, .09); s.lineTo(.045, 0); s.lineTo(.17, 0); s.lineTo(.1, .2); s.lineTo(.21, .25); s.quadraticCurveTo(.23, .33, .16, .335); s.lineTo(.08, .345);
  s.absarc(0, .42, .095, -.75, Math.PI + .75, false); s.lineTo(-.16, .335); s.quadraticCurveTo(-.23, .33, -.21, .25); s.lineTo(-.1, .2); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: .13, bevelEnabled: false, curveSegments: bajo ? 3 : 7 }).translate(0, 0, -.065);
}
export const ROPA = ['#e4572e', '#ffc94f', '#4a8fd0', '#6fae4c', '#a56bc8', '#f0e0c0'].map(x => new THREE.Color(x)), TELAS = ['#e4572e', '#ffc94f', '#5fdac0'].map(x => new THREE.Color(x));

export class EscenaVecinos {
  grupo = new THREE.Group(); private senales: Senales; private cuantos = 26; private gente: Instancias; private palos: Instancias; private carteles: Instancias; private banderas: Instancias; private globosCorte: Instancias; private globosQueja: Instancias; private chispas: Instancias;
  private quejas: { c: Cima; t: number }[] = []; private turno = 0; private reloj = uniform(0); private t = 0; private marcha = 0; private inicio = 0; private globosMarcha: Instancias; private luz = 0; private giro = new THREE.Euler(); private letrero: ReturnType<typeof lamina>; private tipo = ''; private ruta = { L: 2, sx: 1, sz: 1 }; private cruz = new THREE.Color('#ffd766');
  constructor(private m: Mapa, private quieto: boolean, molestias: number) {
    this.senales = new Senales(molestias); this.letrero = lamina(pancarta, 'protesta', '#c8553d', [25, 9, 78], 128, 96); const cara = new THREE.PlaneGeometry(2, 2).translate(0, 1, 0);
    this.gente = new Instancias(this.grupo, meeple(false), material(), 40); this.palos = new Instancias(this.grupo, caja(.022, .5, .022, '#8d6a45'), material({ vertexColors: true }), 40, false);
    this.carteles = new Instancias(this.grupo, new THREE.PlaneGeometry(.38, .285), plano(this.letrero.t, false), 20, false);
    // La tela ondea más lejos del palo.
    const tela = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: .9 }), onda = sin(positionGeometry.x.mul(14).sub(this.reloj.mul(7)).add(instanceIndex.toFloat().mul(1.7))).mul(positionGeometry.x).mul(.22); tela.positionNode = positionLocal.add(vec3(onda.mul(.4), onda, onda.mul(-.4)));
    this.banderas = new Instancias(this.grupo, new THREE.PlaneGeometry(.34, .2, 5, 1).translate(.17, 0, 0), tela, 20, false);
    this.globosCorte = new Instancias(this.grupo, cara, plano(lamina(globo('#ff9f8a'), 'corte', '#ffd766', [26, 16, 76]).t, true), 8, false); this.globosQueja = new Instancias(this.grupo, cara, plano(lamina(globo('#ffc94f'), 'cara0', '#ff9f8a', [30, 20, 68]).t, true), 12, false); this.globosMarcha = new Instancias(this.grupo, cara, plano(lamina(globo('#e4572e'), 'protesta', '#ffd766', [32, 20, 66]).t, true), 2, false); for (const g of [this.globosCorte, this.globosQueja, this.globosMarcha]) g.malla.renderOrder = 7;
    this.chispas = new Instancias(this.grupo, new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: '#ffe08a' }), 40, false);
    for (const q of [this.gente, this.banderas]) q.malla.setColorAt(0, this.cruz); for (const q of this.todas) q.terminar();
  }
  private get todas() { return [this.gente, this.palos, this.carteles, this.banderas, this.globosCorte, this.globosQueja, this.globosMarcha, this.chispas]; }
  aligerar(bajo: boolean) { this.cuantos = bajo ? 16 : 26; this.gente.geometria(meeple(bajo), !bajo); }
  /** Parte de la ciudad que se ve a oscuras durante un corte. */
  apagon(falta: number) { return this.senales.corte ? Math.max(.25, falta) : falta; }
  /** Brillo de las ventanas que siguen encendidas: titubea durante un corte, sin destellos. */
  get titubeo() { return this.quieto ? 1 - .35 * this.luz : 1 - this.luz * (.3 + .25 * Math.sin(this.t * 5) * Math.sin(this.t * 2.3)); }
  /** Calles cortadas por la marcha, para desviar los autos. */
  get cortadas() { const { L, sx, sz } = this.ruta; return this.marcha > .05 ? { x: [sx * L], z: [sz * L] } : { x: [], z: [] }; }

  animar(p: Partida, dt: number, cimas: Cima[], radio: number, cam: THREE.OrthographicCamera, ancho: number, globos: boolean) {
    const real = Math.min(dt, .1), s = this.senales, ev = p.activo('protesta'), nueva = s.paso(real, { corte: p.enCorte, protesta: !!ev, molestias: p.molestias, molestan: p.molestan().length > 0 }), k = 1 - Math.exp(-real * 5), t = this.t += real, n = cimas.length;
    if (!this.quieto) this.reloj.value = t; this.luz += ((s.corte ? 1 : 0) - this.luz) * k; for (const q of this.todas) q.empezar();
    const g = this.giro.setFromQuaternion(cam.quaternion, 'YXZ'), z = Math.max(.34, Math.min(1.3, (cam.right - cam.left) / cam.zoom / ancho * 16)), pon = (q: Instancias, c: Cima, e: number, sube = 0) => { if (e > .02) q.poner(c.x, c.y + .1 + sube * z, c.z, z * e, undefined, undefined, g.y, 0, undefined, g.x); };
    // Cortes: globos con el rayo tachado sobre los barrios a oscuras y chispas que caen de los techos.
    if (n && this.luz > .03) {
      const oscuras = cimas.filter(c => c.zona < .25), l = oscuras.length ? oscuras : cimas, cuantos = Math.min(4, l.length);
      for (let q = 0; q < cuantos; q++) {
        const c = l[Math.floor((q + .5) * l.length / cuantos)]!, f = t * 1.4 + q * 1.9; if (globos) pon(this.globosCorte, c, this.luz * (this.quieto ? 1 : 1 + .09 * Math.sin(f * 2)), this.quieto ? 0 : .12 * Math.sin(f));
        if (!this.quieto) for (let j = 0; j < 7; j++) { const e = (f * .7 + q * .3) % 1, a = j * 2.4 + q, v = e * (.5 + j % 3 * .18); this.chispas.poner(c.x + Math.cos(a) * v, c.y + .1 + e * .7 - e * e * 1.7, c.z + Math.sin(a) * v, .05 * (1 - e) * this.luz); }
      }
    }
    // Quejas: una cara molesta que asoma de una casa y se va. Salen de a una, o en tanda cuando empieza una molestia nueva.
    if (nueva && n) { this.turno = (this.turno + Math.max(1, Math.floor(n * .382))) % n; this.quejas.push({ c: cimas[this.turno]!, t: 0 }); }
    this.quejas = this.quejas.filter(q => (q.t += real) < QUEJA.vida); if (globos) for (const q of this.quejas) { const f = q.t / QUEJA.vida, e = Math.min(1, f * 7, (1 - f) * 5); pon(this.globosQueja, q.c, e * .92 * (this.quieto || f > .3 ? 1 : 1 + .25 * Math.sin(f / .3 * Math.PI)), this.quieto ? 0 : f * .5); }
    // Protestas: la marcha recorre las calles del lado de la cámara.
    if (ev && this.marcha < .05) { this.inicio = t; this.ruta = { L: radio > 7 ? 6 : 2, sx: Math.sign(Math.sin(g.y)) || 1, sz: Math.sign(Math.cos(g.y)) || 1 }; const u = p.us.find(u => u.id === ev.unidad)?.tipo ?? 'protesta'; if (u !== this.tipo) { this.tipo = u; this.letrero.poner(u); } }
    this.marcha += ((s.protesta && n ? 1 : 0) - this.marcha) * k; if (this.marcha > .03) { const c = this.marchar(g.y, t, Math.max(1.15, Math.min(2, (cam.right - cam.left) / cam.zoom / ancho * 36))); if (globos) pon(this.globosMarcha, c, this.marcha * 1.1, this.quieto ? 0 : .08 * Math.sin(t * 3)); }
    for (const q of this.todas) q.terminar();
  }
  /** `z` agranda a la gente cuando se mira de lejos. Devuelve el punto sobre el centro de la marcha. */
  private marchar(yaw: number, t: number, z: number): Cima {
    const { L, sx, sz } = this.ruta, m = this.m, cx = m.ci - m.H + .5, cz = m.cj - m.H + .5, sep = .42 * z, N = Math.min(this.cuantos, 2 * Math.floor(2.6 * L / sep)), largo = N / 2 * sep, total = 4 * L, avance = this.quieto ? 0 : (t - this.inicio) * .55;
    for (let k = 0; k < N; k++) {
      // Dos filas algo desordenadas, con el grupo centrado en la esquina al empezar.
      const fila = Math.floor(k / 2), s = ((2 * L + largo / 2 - fila * sep + Math.sin(k * 5.1) * .07 + avance) % total + total) % total, q = recorrido(s, L, sx, sz), lado = ((k % 2 ? .17 : -.17) + Math.sin(k * 3.7) * .04) * z, e = z * this.marcha * Math.min(1, s * 2, (total - s) * 2) * (.95 + k * 7 % 5 * .04); if (e < .05) continue;
      const paso = this.quieto ? 0 : t * 7 + k * 1.9, x = cx + q.x - q.dz * lado, zz = cz + q.z + q.dx * lado, y = .64 + Math.abs(Math.sin(paso)) * .07 * z, rumbo = Math.atan2(q.dx, q.dz), frente = yaw + Math.atan2(Math.sin(rumbo - yaw), Math.cos(rumbo - yaw)) * .3, vaiven = Math.sin(paso) * .13;
      this.gente.poner(x, y, zz, e, undefined, undefined, frente, vaiven, ROPA[k * 5 % ROPA.length]); if (k % 3 === 2) continue;
      // El cartel o la bandera van en alto, en la mano del lado derecho de la pantalla.
      const px = x + Math.cos(yaw) * .22 * e, pz = zz - Math.sin(yaw) * .22 * e, py = y + .3 * e, sube = this.quieto ? 0 : Math.abs(Math.sin(paso * .5)) * .06; this.palos.poner(px, py + sube, pz, e);
      if (k % 3) this.banderas.poner(px, py + sube + .41 * e, pz, e, undefined, undefined, yaw, 0, TELAS[Math.floor(k / 3) % TELAS.length]); else this.carteles.poner(px, py + sube + .52 * e, pz, e, undefined, undefined, yaw, vaiven * .7);
    }
    const q = recorrido(((2 * L + avance) % total + total) % total, L, sx, sz); return { x: cx + q.x, y: .64 + 1.05 * z, z: cz + q.z, zona: 0 };
  }
}
