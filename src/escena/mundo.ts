// Une terreno, ciudad, centrales, clima y cámara. Lee la partida, nunca la modifica.
import * as THREE from 'three/webgpu';
import { K } from '../sim/datos.ts';
import { esFijo, huella, revisar, type Sitio } from '../sim/mapa.ts';
import type { Partida } from '../sim/motor.ts';
import { C } from '../sim/datos.ts';
import { Aire } from './aire.ts';
import { Camara } from './camara.ts';
import { apoyo, EscenaCentrales } from './centrales.ts';
import { EscenaClima } from './clima.ts';
import { Ciudad } from './edificios.ts';
import { EscenaFlujos } from './flujos.ts';
import { Calendario, EscenaFuegos } from './fuegos.ts';
import { crearPosproceso, SOMBRA, type Calidad } from './posproceso.ts';
import { EscenaLlegadas } from './llegadas.ts';
import { EscenaVecinos } from './vecinos.ts';
import { EscenaTerreno } from './terreno.ts';

export class Mundo {
  escena = new THREE.Scene(); camara: Camara; private terreno: EscenaTerreno; private aire: Aire; private ciudad: Ciudad; private centrales: EscenaCentrales; private clima: EscenaClima; private flujos: EscenaFlujos; private fuegos: EscenaFuegos; private vecinos: EscenaVecinos; private llegadas: EscenaLlegadas; private calendario: Calendario; private atraso = 0; /** Mostrar las líneas de energía. */ flujo = true; private post!: ReturnType<typeof crearPosproceso>; private despejadas = new Set<number>(); private rayo = new THREE.Raycaster(); private t = 0; private sombra = 0; fps = 0;
  private constructor(private r: THREE.WebGPURenderer, private p: Partida, reducir: boolean) {
    const m = p.mapa!; this.camara = new Camara(r.domElement, reducir); this.aire = new Aire(m); this.terreno = new EscenaTerreno(m, this.aire); this.ciudad = new Ciudad(m); this.centrales = new EscenaCentrales(m); this.clima = new EscenaClima(this.escena); this.flujos = new EscenaFlujos(m, reducir); this.fuegos = new EscenaFuegos(m, reducir); this.vecinos = new EscenaVecinos(m, reducir, p.molestias); this.llegadas = new EscenaLlegadas(m, reducir, p); this.calendario = new Calendario(Math.floor(p.anio));
    this.escena.add(this.aire.grupo, this.terreno.grupo, this.ciudad.grupo, this.centrales.grupo, this.flujos.grupo, this.fuegos.grupo, this.vecinos.grupo, this.llegadas.grupo); this.camara.centrar((m.ci - m.H) * .35, (m.cj - m.H) * .35 + 2, 1);
  }
  static async crear(donde: HTMLElement, p: Partida, calidad: Calidad, reducir: boolean) {
    const r = new THREE.WebGPURenderer({ antialias: true, forceWebGL: new URLSearchParams(location.search).get('webgl') === '1' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02;
    r.domElement.setAttribute('aria-label', 'Mapa de la ciudad'); r.domElement.setAttribute('role', 'img'); donde.append(r.domElement); await r.init();
    const w = new Mundo(r, p, reducir); w.calidad(calidad); return w;
  }
  get motorGrafico() { return (this.r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2'; }
  get noche() { return this.clima.noche; }
  get dibujos() { return this.r.info.render; }
  calidad(c: Calidad) {
    this.r.setPixelRatio(Math.min(devicePixelRatio, c === 'alta' ? 2 : c === 'media' ? 1.25 : 1.5)); const s = this.clima.sol.shadow, bajo = c === 'baja'; for (const x of [this.aire, this.terreno, this.ciudad, this.centrales, this.clima, this.flujos, this.fuegos, this.vecinos, this.llegadas]) x.aligerar(bajo); s.autoUpdate = !bajo; s.needsUpdate = true; this.sombra = 0; if (!this.post) s.mapSize.set(SOMBRA[c], SOMBRA[c]); /* Cambiar el tamaño después deja a WebGPU con una textura liberada. */ this.centrales.particulas = c === 'alta' ? 1 : c === 'media' ? .6 : .35; this.post?.liberar(); this.post = crearPosproceso(this.r, this.escena, this.camara.cam, c);
  }
  medir(w: number, h: number, margen: { izq: number; der: number; arriba: number; abajo: number }) { if (w !== this.camara.ancho || h !== this.camara.alto) this.r.setSize(w, h); this.camara.medir(w, h, margen); }
  /** Casilla bajo un punto de la pantalla. */
  casilla(x: number, y: number): Sitio | null {
    this.rayo.setFromCamera(new THREE.Vector2(x / this.camara.ancho * 2 - 1, 1 - y / this.camara.alto * 2), this.camara.cam); const q = this.rayo.intersectObject(this.terreno.suelo)[0]?.point, m = this.p.mapa!; if (!q) return null;
    const i = Math.floor(q.x + m.H), j = Math.floor(q.z + m.H); return i < 0 || j < 0 || i >= m.N || j >= m.N ? null : { i, j };
  }
  /** Esquina de la huella con el cursor al centro. Las centrales de sitio fijo saltan al más cercano. */
  esquina(tipo: string, s: Sitio): Sitio { if (esFijo(tipo)) { const [a, b] = C[tipo]!.huella, d = (q: Sitio) => Math.hypot(q.i + a / 2 - s.i, q.j + b / 2 - s.j); return this.p.mapa!.fijos[tipo]!.toSorted((x, y) => d(x) - d(y))[0]!; } const [w, d] = C[tipo]!.huella, N = this.p.mapa!.N; return { i: Math.max(0, Math.min(N - w, s.i - Math.floor(w / 2))), j: Math.max(0, Math.min(N - d, s.j - Math.floor(d / 2))) }; }
  /** Punto de la pantalla sobre el techo de una central. */
  pantalla(tipo: string, s: Sitio) { const a = apoyo(this.p.mapa!, tipo, s), v = new THREE.Vector3(a.x, a.y + 1.6, a.z).project(this.camara.cam); return { x: (v.x + 1) / 2 * this.camara.ancho, y: (1 - v.y) / 2 * this.camara.alto }; }
  /** Posición horizontal de la ciudad en la pantalla. */
  get ciudadX() { const m = this.p.mapa!; return (new THREE.Vector3(m.ci + .5 - m.H, 1, m.cj + .5 - m.H).project(this.camara.cam).x + 1) / 2 * this.camara.ancho; }
  irA(s: Sitio) { const H = this.p.mapa!.H; this.camara.centrar(s.i - H + 2, s.j - H + 2, Math.max(1.4, this.camara.zoom)); }

  cuadro(dt: number, frac: number, vel: number, sel: { construir: string | null; sitio: Sitio | null; unidad: number | null }, ciclo: boolean) {
    const p = this.p, m = p.mapa!, f = p.horas.at(-1); this.t += dt * (vel ? Math.sqrt(vel) : .25); this.fps = this.fps ? this.fps + (1 / Math.max(.001, dt) - this.fps) * .05 : 1 / Math.max(.001, dt);
    for (const u of p.us) if (u.sitio && !this.despejadas.has(u.id)) { this.despejadas.add(u.id); this.terreno.despejar(huella(m, u.tipo, u.sitio)); }
    const viento = p.tiempo.viento, hora = p.hora + frac; this.terreno.oleaje.value += (.35 + p.tiempo.ola - this.terreno.oleaje.value) * Math.min(1, dt);
    // Mientras duran los fuegos la luz se queda en medianoche; después alcanza a la hora real con un amanecer rápido. Solo cambia la luz, no la partida.
    if (this.calendario.cambio(p.anio)) this.fuegos.lanzar(); this.atraso = this.fuegos.activo ? hora : Math.max(0, this.atraso - dt * 6); const luz = (hora - this.atraso + 24) % 24;
    this.clima.animar(p.tiempo.cielo, viento, luz, K.horasSol[p.est]!, dt, this.t, sel.construir ? .16 : this.camara.zoom > 1.6 ? .4 : .88, ciclo && !sel.construir, this.aire.bruma);
    this.aire.animar(p.entorno, dt, this.t, viento, this.clima.noche, ['lluvia', 'tormenta', 'nieve'].includes(p.tiempo.cielo), !!sel.construir, this.camara.zoom);
    this.ciudad.actualizar(p.pob, this.vecinos.apagon(f ? f.falta / f.demanda : 0), p.mej); this.vecinos.animar(p, dt, this.ciudad.cimas, this.ciudad.radio, this.camara.cam, this.camara.ancho, !sel.construir); const marcha = this.vecinos.cortadas; this.llegadas.animar(p, dt, this.ciudad.cimas, this.ciudad.radio, this.camara.cam, this.camara.ancho, !sel.construir, marcha); const llega = this.llegadas.cortadas;
    this.ciudad.animar(this.t, p.pob, this.clima.noche, this.vecinos.titubeo, { x: [...marcha.x, ...llega.x], z: [...marcha.z, ...llega.z] }); this.centrales.animar(p, dt * (vel ? 1 : .15), this.t, viento, sel.unidad, sel.construir, this.clima.noche, this.camara.cam, this.camara.ancho);
    this.flujos.animar(p, dt, this.t, this.flujo && !sel.construir, sel.unidad, this.camara.cam, this.camara.ancho);
    this.fuegos.animar(dt, this.camara.cam, this.camara.ancho);
    if (sel.construir && sel.sitio) { const r = revisar(m, sel.construir, sel.sitio); this.centrales.mostrarFantasma(sel.construir, sel.sitio, r.malas); } else this.centrales.mostrarFantasma('', null, []);
    if (!this.clima.sol.shadow.autoUpdate && (this.sombra += dt) > .25) { this.sombra = 0; this.clima.sol.shadow.needsUpdate = true; } // En calidad baja la sombra se rehace cuatro veces por segundo.
    this.camara.animar(dt); this.post.render();
  }
}
