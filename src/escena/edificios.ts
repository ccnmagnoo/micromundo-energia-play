// La ciudad: crece con la población, de caserío a metrópolis. Todo con instancias.
import * as THREE from 'three/webgpu';
import { mrt, positionGeometry, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import { REGLAS } from '../sim/datos.ts';
import { rng } from '../sim/terreno.ts';
import { altura, enCiudad, esCalle, type Mapa } from '../sim/mapa.ts';
import type { Cima } from './vecinos.ts';
import { bisel, caja, dosAguas, faja, fundir, Instancias, material, MUROS, pieza, pintarSombra, TECHOS } from './base.ts';

type Lote = { x: number; z: number; y: number; d: number; muro: THREE.Color; techo: THREE.Color; alto: number; giro: number; tamano: number; zona: number };
type Auto = { linea: number; eje: 0 | 1; fase: number; v: number; color: THREE.Color };

const c = (x: string) => new THREE.Color(x), COLORES = { zocalo: c('#a39d92'), cornisa: c('#e6dfd0'), metal: c('#8f9698'), ladrillo: c('#a5644c'), puerta: c('#6b4a35'), arbusto: c('#6b9256') };
/** Lotes con edificio propio, contados desde el centro. */
const CIVICO = 1, PLAZA = 4, PLAZA2 = 21;
const cuerpo = (bajo: boolean) => { const g = pieza(bajo ? new THREE.BoxGeometry(1, 1, 1) : bisel(1, 1, 1, .07, true), '#ffffff', 0, .5, 0); return bajo ? pintarSombra(g, 1, .3) : g; };
const ayuntamiento = () => { const l = [caja(.98, .08, .98, '#cfc8ba'), caja(.84, .6, .62, '#f4ede0', 0, .08, -.08), pieza(dosAguas(.62, .24, .96), '#c8553d', 0, .68, -.08, Math.PI / 2), caja(.6, .05, .2, '#e6dfd0', 0, .5, .32), pieza(dosAguas(.62, .16, .24), '#e6dfd0', 0, .55, .32), caja(.27, 1.35, .27, '#f2c9a1', 0, .08, -.2), caja(.33, .06, .33, '#e6dfd0', 0, 1.43, -.2), pieza(new THREE.ConeGeometry(.24, .42, 4).rotateY(Math.PI / 4), '#588b8b', 0, 1.7, -.2), pieza(new THREE.CylinderGeometry(.085, .085, .3, 14).rotateX(Math.PI / 2), '#fbfaf2', 0, 1.24, -.2), pieza(new THREE.BoxGeometry(.015, .06, .31), '#3f4448', 0, 1.265, -.2), pieza(new THREE.CylinderGeometry(.008, .008, .3, 4), '#8f9698', 0, 2.0, -.2), pieza(new THREE.BoxGeometry(.16, .09, .012), '#ffb703', .08, 2.09, -.2), caja(.16, .3, .04, '#6b4a35', 0, .08, .235)]; for (const x of [-.24, -.08, .08, .24]) l.push(pieza(new THREE.CylinderGeometry(.025, .03, .42, 8), '#fbfaf2', x, .29, .38)); for (const x of [-.31, .31]) l.push(caja(.12, .2, .03, '#7fb0c6', x, .28, .24)); return fundir(l); };
const plazoleta = () => { const l = [caja(.98, .06, .98, '#8fb062'), caja(.98, .02, .2, '#dccfae', 0, .055), caja(.2, .022, .98, '#dccfae', 0, .055), pieza(new THREE.CylinderGeometry(.22, .24, .12, 14), '#e6dfd0', 0, .12, 0), pieza(new THREE.CylinderGeometry(.18, .18, .02, 14), '#35b3bf', 0, .18, 0), pieza(new THREE.CylinderGeometry(.03, .05, .22, 8), '#e6dfd0', 0, .26, 0), pieza(new THREE.CylinderGeometry(.09, .03, .05, 10), '#bff0ee', 0, .38, 0)]; for (const [x, z, s] of [[-.32, -.32, 1], [.33, -.31, .85], [-.31, .33, .9], [.32, .32, 1.05]] as const) l.push(pieza(new THREE.CylinderGeometry(.02, .03, .2, 5), '#7a5a3c', x, .15, z), pieza(new THREE.IcosahedronGeometry(.17 * s, 0), s > .95 ? '#6b9256' : '#83a552', x, .36, z)); for (const x of [-.3, .3]) l.push(caja(.18, .05, .06, '#a9713f', x, .08, .15)); return fundir(l); };

export class Ciudad {
  grupo = new THREE.Group(); private lotes: Lote[] = []; private autos: Auto[] = []; private ultima = -1;
  private mVentana = material({ color: '#8fc1d9', emissive: '#ffd27a', emissiveIntensity: 0 });
  private muros: Instancias; private techos: Instancias; private planos: Instancias; private ventanas: Instancias; private oscuras: Instancias; private coches: Instancias; private tranvias: Instancias; private estelas: Instancias; private aguas2: Instancias; private piezas: Instancias; private civico: Instancias; private plaza: Instancias; private postes: Instancias; private focos: Instancias; private halos: Instancias; private balizas: Instancias; private mFoco = new THREE.MeshBasicMaterial({ color: '#cfd6d2' }); private mHalo = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); private brillo = uniform(0); private faroles: { x: number; y: number; z: number; d: number }[] = []; private altas: [number, number, number][] = []; radio = 0; /** Techos construidos, para poner señales encima. */ cimas: Cima[] = []; private paneles: Instancias; private arboles: Instancias; private mejoras = ''; private n = { autos: 0, bus: 0 }; private apagadas = 0; private cFoco = new THREE.Color('#ffe2a0'); private tranvia = new THREE.Color('#2f9e8f');

  constructor(private m: Mapa) {
    const r = rng(m.semilla + 313), R = REGLAS.ciudad.radio, cubo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0).toNonIndexed(); let previo = '';
    for (let j = m.cj - R; j <= m.cj + R; j++) for (let i = m.ci - R; i <= m.ci + R; i++) {
      if (!enCiudad(m, i, j) || esCalle(m, i, j) || !['pradera', 'agricola', 'desierto', 'bosque', 'colina'].includes(m.tipo[j * m.N + i]!)) continue;
      let muro = 0, techo = 0; do { muro = Math.floor(r() * MUROS.length); techo = Math.floor(r() * TECHOS.length); } while (`${muro}${techo}` === previo); previo = `${muro}${techo}`;
      this.lotes.push({ x: i - m.H + .5, z: j - m.H + .5, y: altura(m, i, j) - .04, d: Math.hypot(i - m.ci, j - m.cj) + r() * 1.6, muro: new THREE.Color(MUROS[muro]), techo: new THREE.Color(TECHOS[techo]), alto: r(), giro: r() < .5 ? 0 : Math.PI / 2, tamano: .88 + r() * .2, zona: r() });
    }
    this.lotes.sort((a, b) => a.d - b.d);
    // Un farol en cada esquina de las manzanas.
    for (let j = m.cj - R; j <= m.cj + R; j++) for (let i = m.ci - R; i <= m.ci + R; i++) if (esCalle(m, i, j) && ((i - m.ci + 60) % 4 === 2) !== ((j - m.cj + 60) % 4 === 2) && (i + j) % 2 && altura(m, i, j) > .3) { const enX = (i - m.ci + 60) % 4 === 2, s = (Math.floor((i + j) / 2) % 2 ? 1 : -1) * .44; this.faroles.push({ x: i - m.H + .5 + (enX ? s : 0), y: altura(m, i, j) - .02, z: j - m.H + .5 + (enX ? 0 : s), d: Math.hypot(i - m.ci, j - m.cj) }); }
    this.muros = new Instancias(this.grupo, cuerpo(false), material({ vertexColors: true }), 420); this.planos = new Instancias(this.grupo, cubo, material(), 260); this.piezas = new Instancias(this.grupo, cubo, material(), 1800); this.aguas2 = new Instancias(this.grupo, dosAguas(1, 1, 1), material(), 260); this.balizas = new Instancias(this.grupo, new THREE.OctahedronGeometry(.06), new THREE.MeshBasicMaterial({ color: '#ff4a36' }), 40, false);
    const mv = material({ vertexColors: true }); this.civico = new Instancias(this.grupo, ayuntamiento(), mv, 1); this.plaza = new Instancias(this.grupo, plazoleta(), mv, 2);
    this.postes = new Instancias(this.grupo, fundir([caja(.03, .46, .03, '#4b5254'), caja(.12, .025, .03, '#4b5254', .04, .45)]), mv, 90, false); this.focos = new Instancias(this.grupo, new THREE.BoxGeometry(.08, .03, .06), this.mFoco, 90, false); this.halos = new Instancias(this.grupo, new THREE.CircleGeometry(.85, 20).rotateX(-Math.PI / 2), this.mHalo, 90, false);
    this.mHalo.colorNode = vec3(1, .72, .34); this.mHalo.opacityNode = smoothstep(.85, 0, positionGeometry.xz.length()).pow(1.6).mul(this.brillo); this.mHalo.mrtNode = mrt({ normal: vec4(0) });
    this.techos = new Instancias(this.grupo, new THREE.ConeGeometry(.62, .42, 4).rotateY(Math.PI / 4).translate(0, .21, 0), material(), 260);
    this.ventanas = new Instancias(this.grupo, faja(), this.mVentana, 3200, false); this.oscuras = new Instancias(this.grupo, faja(), material({ color: '#4e6b78' }), 3200, false); this.coches = new Instancias(this.grupo, fundir([caja(1, .5, 1, '#ffffff', 0, .12), pieza(new THREE.BoxGeometry(.56, .4, .86), '#6f8790', -.04, .78, 0), pieza(new THREE.BoxGeometry(.5, .06, .84), '#ffffff', -.04, 1.0, 0), ...[-.3, .3].map(x => pieza(new THREE.BoxGeometry(.2, .24, 1.04), '#33383a', x, .12, 0))]), mv, 60); this.tranvias = new Instancias(this.grupo, fundir([caja(1, .8, 1, '#ffffff', 0, .1), pieza(new THREE.BoxGeometry(.94, .26, 1.03), '#5b7480', 0, .62, 0), pieza(new THREE.BoxGeometry(.8, .1, .6), '#e9e4d6', 0, .95, 0)]), mv, 8); this.estelas = new Instancias(this.grupo, cubo, new THREE.MeshBasicMaterial({ color: '#5fe08a', transparent: true, opacity: .75 }), 60, false);
    this.paneles = new Instancias(this.grupo, cubo, material({ color: '#27406b', roughness: .4 }), 260, false); this.arboles = new Instancias(this.grupo, new THREE.IcosahedronGeometry(.2, 0).translate(0, .3, 0), material(), 260);
    const tonos = ['#f4ede0', '#c8553d', '#3d5a80', '#ffb703', '#588b8b'];
    for (let k = 0; k < 44; k++) this.autos.push({ linea: Math.floor(r() * 4) * 4 - 6, eje: r() < .5 ? 0 : 1, fase: r() * 100, v: .7 + r() * .7, color: new THREE.Color(tonos[k % tonos.length]) });
  }
  private bajo = false;
  aligerar(bajo: boolean) { if (bajo === this.bajo) return; this.bajo = bajo; this.muros.geometria(cuerpo(bajo)); this.piezas.malla.castShadow = !bajo; this.piezas.geometria(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0).toNonIndexed(), !bajo); this.halos.geometria(new THREE.CircleGeometry(.85, bajo ? 9 : 20).rotateX(-Math.PI / 2)); this.ultima = -1; }
  /** Reconstruye solo si la población cambió lo suficiente, o si cambió el apagón. */
  actualizar(pob: number, apagon: number, mej: Record<string, number>) {
    const paso = Math.round(Math.log(pob) * 40), ap = Math.round(apagon * 8) / 8, clave = JSON.stringify(mej), g = (k: string) => mej[k] ?? 0; if (paso === this.ultima && ap === this.apagadas && clave === this.mejoras) return; this.mejoras = clave;
    // Lo que se compra para la ciudad se ve: luz más blanca, fachadas claras, paneles, árboles, autos con estela y tranvías.
    this.mVentana.emissive.set('#ffb45c').lerp(new THREE.Color('#eef3ff'), g('led') / 3); this.n = { autos: g('autosElec') / 3, bus: g('transporte') }; const claro = .14 * g('aislamiento'), blanco = new THREE.Color('#ffffff'), verde = ['#6b9256', '#83a552', '#5d8a4a'].map(x => new THREE.Color(x)), muro = new THREE.Color(); this.ultima = paso; this.apagadas = ap;
    const n = Math.round(this.lotes.length * Math.min(1, .1 + .9 * Math.sqrt(pob / REGLAS.ciudad.pobMaxLotes))), torres = Math.max(0, (pob - 8000) / 9000) ** .6 * 1.9, altoMax = Math.min(5, .8 + pob / 14000);
    for (const q of [this.muros, this.techos, this.planos, this.ventanas, this.oscuras, this.paneles, this.arboles, this.piezas, this.aguas2, this.civico, this.plaza]) q.empezar(); this.altas = []; this.cimas = []; this.radio = 0; const z = this.piezas, C = COLORES;
    for (const [k, l] of this.lotes.slice(0, n).entries()) {
      this.radio = Math.max(this.radio, l.d); if (k === CIVICO) { this.civico.poner(l.x, l.y, l.z); continue; } if (k === PLAZA || k === PLAZA2) { this.plaza.poner(l.x, l.y, l.z, 1, 1, 1, l.giro); continue; }
      const v = l.zona < ap ? this.oscuras : this.ventanas, sol = l.giro * 7.31 % 1 * .5 + l.alto * .5 < g('techosSolares') * .3; muro.copy(l.muro).lerp(blanco, claro);
      if (l.zona * 13.7 % 1 < g('parques') * .3) this.arboles.poner(l.x + .43, l.y, l.z + .43, 1 + l.alto * .5, 1.2 + l.alto * .7, 1 + l.alto * .5, l.zona * 6, 0, verde[Math.floor(l.alto * 2.99)]);
      if (l.d < torres) {
        // Torre: zócalo, cuerpo y, si es alta, un cuerpo superior más angosto. Tres remates distintos.
        const a = Math.max(.9, (.45 + .55 * l.alto) * altoMax * (1 - .45 * l.d / Math.max(1, torres))), w = .8 * l.tamano, escalon = a > 2.1 && l.zona > .35, a1 = escalon ? a * (.5 + l.alto * .2) : a, w2 = w * .72, pisos = (desde: number, hasta: number, ancho: number) => { for (let k = desde; k < hasta - .16; k += .36) { v.poner(l.x, l.y + k, l.z, ancho + .025, .17, ancho * .74); v.poner(l.x, l.y + k, l.z, ancho * .74, .17, ancho + .025); } };
        z.poner(l.x, l.y, l.z, w + .1, .2, w + .1, 0, 0, C.zocalo); this.muros.poner(l.x, l.y, l.z, w, a1, w, 0, 0, muro); pisos(.3, a1, w); z.poner(l.x, l.y + a1, l.z, w + .05, .06, w + .05, 0, 0, C.cornisa);
        if (escalon) { this.muros.poner(l.x, l.y + a1, l.z, w2, a - a1, w2, 0, 0, muro); pisos(a1 + .14, a, w2); z.poner(l.x, l.y + a, l.z, w2 + .05, .05, w2 + .05, 0, 0, l.techo); }
        const wt = escalon ? w2 : w, y = l.y + a + .05; this.cimas.push({ x: l.x, y: y + .2, z: l.z, zona: l.zona });
        if (sol) this.paneles.poner(l.x - .06, y + .08, l.z + .06, wt * .66, .04, wt * .56, 0, 0, undefined, .25);
        else if (l.giro && a > 1.6) this.techos.poner(l.x, y, l.z, wt * 1.05, .9, wt * 1.05, 0, 0, l.techo); else { this.planos.poner(l.x + wt * .16, y, l.z - wt * .16, wt * .36, .16, wt * .36, 0, 0, l.techo); z.poner(l.x - wt * .22, y, l.z + wt * .2, .13, .09, .16, 0, 0, C.metal); z.poner(l.x + wt * .2, y, l.z + wt * .26, .1, .07, .1, 0, 0, C.metal); }
        if (a > 3) { z.poner(l.x - wt * .3, y, l.z - wt * .3, .025, .6, .025, 0, 0, C.metal); this.altas.push([l.x - wt * .3, y + .64, l.z - wt * .3]); }
      } else if (pob > 6000 && l.d < torres + 1.7) {
        // Edificio de barrio: dos o tres pisos, local con toldo y azotea.
        const p = l.alto > .5 ? 3 : 2, a = .1 + p * .3, w = .8 * l.tamano, d = w * .92; this.muros.poner(l.x, l.y, l.z, w, a, d, 0, 0, muro); z.poner(l.x, l.y + a, l.z, w + .06, .06, d + .06, 0, 0, l.techo); z.poner(l.x, l.y, l.z, w + .04, .06, d + .04, 0, 0, C.zocalo);
        this.cimas.push({ x: l.x, y: l.y + a + .15, z: l.z, zona: l.zona });
        for (let k = 1; k < p; k++) for (const s of [-.25, .25]) { v.poner(l.x + s * w, l.y + .13 + k * .3, l.z, w * .26, .15, d + .02); v.poner(l.x, l.y + .13 + k * .3, l.z + s * d, w + .02, .15, d * .26); } v.poner(l.x, l.y + .08, l.z, w * .8, .17, d + .02); v.poner(l.x, l.y + .08, l.z, w + .02, .17, d * .8);
        z.poner(l.x, l.y + .27, l.z + d / 2 + .05, w * .9, .025, .14, 0, 0, l.techo, .35); z.poner(l.x + w / 2 + .05, l.y + .27, l.z, .14, .025, d * .9, 0, -.35, l.techo); if (sol) this.paneles.poner(l.x, l.y + a + .12, l.z, w * .6, .04, d * .5, 0, 0, undefined, .3); else { z.poner(l.x - .16, l.y + a + .05, l.z - .14, .2, .13, .2, 0, 0, C.cornisa); z.poner(l.x + .18, l.y + a + .05, l.z + .12, .12, .08, .12, 0, 0, C.metal); }
      } else {
        // Casa: dos aguas o cuatro aguas, puerta, chimenea y a veces un segundo piso.
        const alta = l.alto > .62, a = alta ? .58 : .36 + l.alto * .1, w = .7 * l.tamano, g = l.giro, d = w * .82, P = (x: number, zz: number): [number, number] => g ? [l.x + zz, l.z - x] : [l.x + x, l.z + zz]; this.muros.poner(l.x, l.y, l.z, w, a, d, g, 0, muro);
        const h = .26 + l.alto * .12; this.cimas.push({ x: l.x, y: l.y + a + h, z: l.z, zona: l.zona }); if (l.zona < .7) { this.aguas2.poner(l.x, l.y + a - .01, l.z, w * 1.14, h, d * 1.24, g, 0, l.techo); } else this.techos.poner(l.x, l.y + a - .01, l.z, w * 1.32, h * 2.2, w * 1.14, g, 0, l.techo);
        const [cx, cz] = P(w * .26, -d * .2); z.poner(cx, l.y + a + h * .3, cz, .09, h * .85, .09, 0, 0, C.ladrillo); const [px, pz] = P(-w * .18, d / 2 + .005); z.poner(px, l.y, pz, .13, .24, .03, g, 0, l.zona < .4 ? C.puerta : l.techo); const [ex, ez] = P(-w * .18, d / 2 + .06); z.poner(ex, l.y, ez, .2, .04, .12, g, 0, C.zocalo);
        for (let k = 0; k < (alta ? 2 : 1); k++) { const y = l.y + .13 + k * .25, [vx, vz] = P(w * .18, 0); v.poner(vx, y, vz, .16, .13, d + .02, g); for (const s of [-.2, .2]) { const [q, u] = P(0, s * d); v.poner(q, y, u, w + .02, .13, .13, g); } if (k) { const [q, u] = P(-w * .18, 0); v.poner(q, y, u, .16, .13, d + .02, g); } }
        if (sol) { const [q, u] = P(0, d * .3); this.paneles.poner(q, l.y + a + h * .5, u, w * .6, .03, d * .42, g, 0, undefined, Math.atan2(h, d * .62)); } if (l.zona > .3 && l.zona < .55) z.poner(l.x - .42, l.y, l.z + .4, .1, .12, .1, l.zona * 9, 0, C.arbusto);
      }
    }
    for (const q of [this.muros, this.techos, this.planos, this.ventanas, this.oscuras, this.paneles, this.arboles, this.piezas, this.aguas2, this.civico, this.plaza]) q.terminar();
    this.postes.empezar(); this.focos.empezar(); this.halos.empezar(); const luz = ap < .5; for (const f of this.faroles) if (f.d < this.radio - .6) { this.postes.poner(f.x, f.y, f.z); this.focos.poner(f.x + .08, f.y + .45, f.z); if (luz) this.halos.poner(f.x + .08, f.y + .09, f.z); } this.postes.terminar(); this.focos.terminar(); this.halos.terminar();
  }
  /** `titubeo` baja la luz durante un corte; `cortadas` son las calles que ocupa una protesta o un grupo que llega. */
  animar(t: number, pob: number, noche: number, titubeo = 1, cortadas: { x: number[]; z: number[] } = { x: [], z: [] }) {
    this.mVentana.emissiveIntensity = noche * 1.5 * titubeo; const enc = this.apagadas < .5 ? noche * titubeo : 0; this.brillo.value = enc * .55; this.mFoco.color.set('#cfd6d2').lerp(this.cFoco, enc); this.balizas.empezar(); if (noche > .35 && Math.sin(t * 2.4) > -.2) for (const [x, y, z] of this.altas) this.balizas.poner(x, y, z); this.balizas.terminar(); const m = this.m, n = Math.min(44, Math.round(6 + pob / 1100)), L = 2 * REGLAS.ciudad.radio + 1, y = .66;
    this.tranvias.empezar(); this.coches.empezar(); this.estelas.empezar();
    for (const [k, a] of this.autos.slice(0, n).entries()) {
      if ((a.eje ? cortadas.z : cortadas.x).includes(a.linea)) continue;
      const ida = a.fase * 10 % 2 < 1 ? 1 : -1, p = ((t * a.v + a.fase) % L) * ida - ida * L / 2, q = a.linea + .5 + ida * .2, cx = m.ci - m.H, cz = m.cj - m.H;
      if (a.eje) this.coches.poner(cx + p + .5, y, cz + q, .34, .15, .18, ida > 0 ? 0 : Math.PI, 0, a.color); else this.coches.poner(cx + q, y, cz + p + .5, .34, .15, .18, -ida * Math.PI / 2, 0, a.color);
      if (k % 10 < this.n.autos * 9) { const s = p - ida * .34; if (a.eje) this.estelas.poner(cx + s + .5, y + .03, cz + q, .3, .05, .1); else this.estelas.poner(cx + q, y + .03, cz + s + .5, .1, .05, .3); }
    }
    const cx = m.ci - m.H, cz = m.cj - m.H; for (let k = 0; k < this.n.bus * 2; k++) { const s = ((t * .9 + k * 5.3) % L) - L / 2 + .5, lin = [-2, 2, -6, 6, -2, 2][k]! + .5; if ((k % 2 ? cortadas.z : cortadas.x).includes(lin - .5)) continue; if (k % 2) this.tranvias.poner(cx + s, y, cz + lin, 1.1, .34, .26, 0, 0, this.tranvia); else this.tranvias.poner(cx + lin, y, cz + s, 1.1, .34, .26, Math.PI / 2, 0, this.tranvia); }
    this.tranvias.terminar(); this.coches.terminar(); this.estelas.terminar();
  }
}
