// Señal de "en construcción": un anillo que gira sobre la central, como el de una página que carga.
import * as THREE from 'three/webgpu';
import { atan, color, cos, float, fract, max, mix, mrt, positionGeometry, sin, smoothstep, uniform, vec2, vec4 } from 'three/tsl';
import { Instancias } from './base.ts';

const VUELTA = 1.15; // Segundos por vuelta.
export class SenalObra {
  private discos: Instancias; private angulo = uniform(0); private giro = new THREE.Euler(); private radio = 1;
  constructor(grupo: THREE.Group) {
    // Se dibuja encima de todo, para que un bosque o un cerro no la tapen. No escribe normales ni profundidad.
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false }), p = positionGeometry.xy, r = p.length(), TAU = Math.PI * 2;
    const banda = smoothstep(.19, .14, r.sub(.68).abs()), cola = fract(atan(p.y, p.x).div(TAU).add(this.angulo)).oneMinus(), punta = vec2(cos(this.angulo.mul(-TAU)), sin(this.angulo.mul(-TAU)));
    const arco = max(banda.mul(smoothstep(.12, .8, cola)), smoothstep(.19, .14, p.sub(punta.mul(.68)).length())), fondo = smoothstep(1, .94, r).mul(.68), pista = banda.mul(.16);
    mat.colorNode = mix(mix(color('#082a2d'), color('#f6f0e3'), pista), color('#ffd766').mul(1.35), arco); mat.opacityNode = max(fondo, arco, float(0)); mat.mrtNode = mrt({ normal: vec4(0) });
    this.discos = new Instancias(grupo, new THREE.PlaneGeometry(2, 2), mat, 12, false); this.discos.malla.renderOrder = 7;
  }
  /** `dt` ya viene frenado cuando el juego está en pausa: la obra tampoco avanza. */
  empezar(cupo: number, dt: number, cam: THREE.OrthographicCamera, ancho: number) {
    this.angulo.value = (this.angulo.value + dt / VUELTA) % 1; this.giro.setFromQuaternion(cam.quaternion, 'YXZ'); this.radio = Math.max(.7, Math.min(2.2, (cam.right - cam.left) / cam.zoom / ancho * 23)); this.discos.empezar(cupo);
  }
  poner(x: number, y: number, z: number) { const r = this.radio; this.discos.poner(x, y, z, r, r, r, this.giro.y, 0, undefined, this.giro.x); }
  terminar() { this.discos.terminar(); }
}
