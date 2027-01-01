// Cámara isométrica: giro de 45°, elevación de 30°, rotación en pasos de 90° y zoom hacia el cursor.
import * as THREE from 'three/webgpu';

/** Píxeles que mide una casilla con el acercamiento máximo y al ir a una central: iguales en cualquier pantalla, para que en un teléfono las figuras no queden diminutas. */
const CERCA = 44, VISITA = 16;

export class Camara {
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 320); foco = new THREE.Vector3(0, 1.5, 0); zoom = 1; private giro = Math.PI / 4; private meta = Math.PI / 4; private desde = 0; private hasta = 0; private t = 1; ancho = 1; alto = 1; private dedos = new Map<number, { x: number; y: number }>(); private teclas = new Set<string>();
  arrastrado = false; private margen = { izq: 0, der: 0, arriba: 0, abajo: 0 };
  constructor(private el: HTMLElement, private reducir: boolean) {
    el.addEventListener('pointerdown', e => { this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.arrastrado = false; this.recorrido = 0; try { el.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ } });
    el.addEventListener('pointermove', e => this.mover(e)); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => this.dedos.delete((e as PointerEvent).pointerId));
    el.addEventListener('wheel', e => { e.preventDefault(); this.acercar(Math.exp(-e.deltaY * .0012), e.clientX, e.clientY); }, { passive: false });
    addEventListener('keydown', e => { if (!(e.target as HTMLElement).closest?.('input,select,dialog')) this.teclas.add(e.key.toLowerCase()); }); addEventListener('keyup', e => this.teclas.delete(e.key.toLowerCase())); addEventListener('blur', () => this.teclas.clear());
  }
  private recorrido = 0; private anguloDedos = 0;
  private mover(e: PointerEvent) {
    const a = this.dedos.get(e.pointerId); if (!a) return; const dx = e.clientX - a.x, dy = e.clientY - a.y;
    if (this.dedos.size === 2) {
      const [p, q] = [...this.dedos.values()] as [{ x: number; y: number }, { x: number; y: number }], antes = Math.hypot(p.x - q.x, p.y - q.y), ang0 = Math.atan2(p.y - q.y, p.x - q.x); a.x = e.clientX; a.y = e.clientY;
      this.acercar(Math.hypot(p.x - q.x, p.y - q.y) / Math.max(1, antes), (p.x + q.x) / 2, (p.y + q.y) / 2); let da = Math.atan2(p.y - q.y, p.x - q.x) - ang0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      this.anguloDedos += da; if (Math.abs(this.anguloDedos) > .6) { this.rotar(this.anguloDedos > 0 ? -1 : 1); this.anguloDedos = 0; } this.arrastrado = true; return;
    }
    this.anguloDedos = 0; a.x = e.clientX; a.y = e.clientY; this.recorrido += Math.hypot(dx, dy); if (this.recorrido > 6) this.arrastrado = true; if (this.arrastrado) this.desplazar(-dx, -dy);
  }
  /** Desplaza el foco en píxeles de pantalla. */
  desplazar(px: number, py: number) {
    const u = this.unidadPx(), d = new THREE.Vector3(Math.cos(this.giro), 0, -Math.sin(this.giro)).multiplyScalar(px * u), v = new THREE.Vector3(Math.sin(this.giro), 0, Math.cos(this.giro)).multiplyScalar(py * u / Math.sin(Math.PI / 6));
    this.foco.add(d).add(v); this.foco.x = Math.max(-34, Math.min(34, this.foco.x)); this.foco.z = Math.max(-34, Math.min(34, this.foco.z));
  }
  private unidadPx() { return (this.cam.right - this.cam.left) / this.ancho; }
  acercar(f: number, x = this.centroX, y = this.centroY) {
    const z = Math.max(.5, Math.min(this.tope, this.zoom * f)), k = 1 - this.zoom / z; this.desplazar((x - this.centroX) * k, (y - this.centroY) * k); this.zoom = z; this.proyectar();
  }
  /** Un toque de los botones + y −: cinco llevan de la vista general al máximo. */
  paso(n: number) { this.acercar(this.tope ** (n / 5)); }
  rotar(n: number) { this.meta += n * Math.PI / 2; this.desde = this.giro; this.hasta = this.meta; this.t = this.reducir ? .999 : 0; }
  /** Centra una central sin alejar la vista; `y` es la altura de su terreno. */
  visitar(x: number, y: number, z: number) { this.centrar(x, z, Math.max(VISITA * this.base, this.zoom), y); }
  centrar(x: number, z: number, zoom = this.zoom, y = 1.5) { this.foco.set(x, y, z); this.zoom = zoom; this.proyectar(); }
  /** Los márgenes son los píxeles tapados por paneles: el foco queda al centro de lo visible. */
  medir(w: number, h: number, margen = this.margen) { this.ancho = w; this.alto = h; this.margen = margen; this.zoom = Math.min(this.zoom, this.tope); this.proyectar(); }
  private get centroX() { return (this.ancho + this.margen.izq - this.margen.der) / 2; }
  private get centroY() { return (this.alto + this.margen.arriba - this.margen.abajo) / 2; }
  /** Casillas por píxel en la vista general, con zoom 1. */
  private get base() { const { ancho: w, alto: h, margen: m } = this; return Math.max(96 / Math.max(300, w - m.izq - m.der), 58 / Math.max(220, h - m.arriba - m.abajo)); }
  get tope() { return Math.max(3, CERCA * this.base); }
  private proyectar() { const { ancho: w, alto: h } = this, u = this.base / this.zoom, c = this.cam; c.left = -this.centroX * u; c.right = (w - this.centroX) * u; c.top = this.centroY * u; c.bottom = -(h - this.centroY) * u; c.updateProjectionMatrix(); }
  animar(dt: number) {
    const k = this.teclas, v = 620 * dt, x = +(k.has('d') || k.has('arrowright')) - +(k.has('a') || k.has('arrowleft')), y = +(k.has('s') || k.has('arrowdown')) - +(k.has('w') || k.has('arrowup')); if (x || y) this.desplazar(x * v, y * v);
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / .3); const e = 1 - (1 - this.t) ** 3; this.giro = this.desde + (this.hasta - this.desde) * e; }
    this.cam.position.set(this.foco.x + Math.sin(this.giro) * 113.14, this.foco.y + 65.32, this.foco.z + Math.cos(this.giro) * 113.14); this.cam.lookAt(this.foco); this.cam.updateMatrixWorld();
  }
}
