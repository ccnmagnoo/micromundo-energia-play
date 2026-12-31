// Luz del día, nubes, lluvia y nieve según el estado de la simulación.
import * as THREE from 'three/webgpu';
import { rng } from '../sim/terreno.ts';
import { Instancias, material } from './base.ts';

type Ambiente = { sol: string; fuerza: number; cielo: string; suelo: string; relleno: number; fondo: string; nubes: number; tono: string };
const A: Record<string, Ambiente> = {
  despejado: { sol: '#ffe2ab', fuerza: 3.1, cielo: '#d9f4e7', suelo: '#87693f', relleno: 1.55, fondo: '#123f3d', nubes: 4, tono: '#ffffff' },
  parcial: { sol: '#ffe6bb', fuerza: 2.5, cielo: '#d5ebe6', suelo: '#80694a', relleno: 1.65, fondo: '#17423f', nubes: 10, tono: '#ffffff' },
  nublado: { sol: '#dfe8f0', fuerza: .7, cielo: '#c3d0d8', suelo: '#6f6a60', relleno: 2.1, fondo: '#33484d', nubes: 20, tono: '#b9c2c9' },
  lluvia: { sol: '#cfdce8', fuerza: .55, cielo: '#aabcc9', suelo: '#5f625f', relleno: 1.95, fondo: '#2b3f47', nubes: 22, tono: '#98a4ad' },
  tormenta: { sol: '#b9c6d8', fuerza: .4, cielo: '#8f9fb0', suelo: '#50545a', relleno: 1.7, fondo: '#1f2e38', nubes: 26, tono: '#6f7b86' },
  nieve: { sol: '#eef4fa', fuerza: .9, cielo: '#dfe9f1', suelo: '#8c9298', relleno: 2.2, fondo: '#44585f', nubes: 20, tono: '#dbe3e8' },
};
export class EscenaClima {
  sol = new THREE.DirectionalLight('#ffe2ab', 3.1); private cielo = new THREE.HemisphereLight('#d9f4e7', '#87693f', 1.55); private rel = new THREE.DirectionalLight('#78d8cf', .5);
  private fondo = new THREE.Color('#123f3d'); private nubes: Instancias; private gotas: Instancias; private copos: Instancias; private mNube = material({ transparent: true, opacity: .9 }); private lista: { x: number; z: number; y: number; b: [number, number, number, number][] }[] = []; private azar: number[] = []; private c = new THREE.Color(); private sucio = new THREE.Color('#4a4634'); private velado = new THREE.Color('#f0b878'); private cuantas = 4; noche = 0;
  constructor(private escena: THREE.Scene) {
    const r = rng(77); escena.background = this.fondo; this.rel.position.set(30, 20, 40); escena.add(this.cielo, this.sol, this.sol.target, this.rel);
    this.sol.castShadow = true; Object.assign(this.sol.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 170 }); this.sol.shadow.bias = -.0008; this.sol.shadow.normalBias = .06;
    this.nubes = new Instancias(escena, new THREE.IcosahedronGeometry(1, 1), this.mNube, 200); this.gotas = new Instancias(escena, new THREE.BoxGeometry(.025, .7, .025), new THREE.MeshBasicMaterial({ color: '#cfe6f2', transparent: true, opacity: .55 }), 520, false); this.copos = new Instancias(escena, new THREE.OctahedronGeometry(.07), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 520, false);
    for (let k = 0; k < 26; k++) this.lista.push({ x: r() * 78, z: -32 + r() * (k < 10 ? 26 : 56), y: 13.5 + r() * 2.5, b: Array.from({ length: 4 + Math.floor(r() * 3) }, (_, e) => [e * 1.05, r() * .5, r() * 1.1, .8 + r() * .9]) });
    for (let k = 0; k < 520 * 3; k++) this.azar.push(r());
  }
  private bajo = false;
  aligerar(bajo: boolean) { if (bajo === this.bajo) return; this.bajo = bajo; this.nubes.geometria(new THREE.IcosahedronGeometry(1, bajo ? 0 : 1)); }
  animar(cielo: string, viento: number, hora: number, horas: [number, number], dt: number, t: number, opacidad: number, ciclo: boolean, bruma = 0) {
    const a = A[cielo] ?? A.despejado!, k = 1 - Math.exp(-dt * 1.6), [am, at] = horas, f = ciclo ? Math.max(0, Math.min(1, (hora - am) / (at - am))) : .32, alto = ciclo ? Math.sin(Math.PI * f) : .84, dia = ciclo ? Math.min(1, Math.max(0, alto) * 3) : 1; this.noche = 1 - dia;
    const ang = (f - .5) * 2.1; this.sol.position.set(Math.sin(ang) * 46, 18 + 34 * Math.max(.25, alto), 26); this.sol.color.lerp(this.c.set(dia < .5 ? '#9fb8e8' : a.sol).lerp(this.velado, bruma * .5 * dia), k); this.sol.intensity += (a.fuerza * (1 - .25 * bruma) * (.3 + .7 * dia) - this.sol.intensity) * k;
    this.cielo.color.lerp(this.c.set(a.cielo).lerp(new THREE.Color('#6f8fc4'), this.noche * .75), k); this.cielo.groundColor.lerp(this.c.set(a.suelo), k); this.cielo.intensity += (a.relleno * (.8 + .2 * dia) - this.cielo.intensity) * k; this.rel.intensity = .5 * dia + .15; this.fondo.lerp(this.c.set(a.fondo).lerp(this.sucio, bruma * .55).multiplyScalar(1 - .45 * this.noche), k);
    this.cuantas += (a.nubes - this.cuantas) * k; this.mNube.opacity += (opacidad - this.mNube.opacity) * Math.min(1, dt * 5); this.mNube.color.lerp(this.c.set(a.tono), k);
    this.nubes.empezar(); this.lista.forEach((n, q) => { const e = Math.max(0, Math.min(1, this.cuantas - q)); if (!e) return; const x = ((n.x + t * (.12 + viento * .035)) % 78) - 39, borde = Math.min(1, (39 - Math.abs(x)) / 6); for (const [bx, by, bz, s] of n.b) { const z = s * e * borde; if (z > .05) this.nubes.poner(x + bx, n.y + by, n.z + bz, z, z * .62, z); } }); this.nubes.terminar();
    const llueve = (cielo === 'lluvia' ? 340 : cielo === 'tormenta' ? 520 : 0) * (this.bajo ? .4 : 1), nieva = cielo === 'nieve' ? (this.bajo ? 180 : 420) : 0, z = this.azar, inc = Math.min(.5, viento * .022);
    this.gotas.empezar(); for (let q = 0; q < llueve; q++) { const y = 14 - ((z[q * 3 + 2]! * 14 + t * 17) % 14); this.gotas.poner(z[q * 3]! * 64 - 32 - y * inc, y, z[q * 3 + 1]! * 64 - 32, 1, 1, 1, 0, inc); } this.gotas.terminar();
    this.copos.empezar(); for (let q = 0; q < nieva; q++) { const y = 14 - ((z[q * 3 + 2]! * 14 + t * 2.2) % 14); this.copos.poner(z[q * 3]! * 64 - 32 + Math.sin(t + q) * .4, y, z[q * 3 + 1]! * 64 - 32); } this.copos.terminar();
  }
}
