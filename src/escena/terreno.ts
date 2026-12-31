// Relieve facetado, corte con estratos, agua y vegetación. Basado en spec/referencia/escena-terreno.js.
import * as THREE from 'three/webgpu';
import { positionLocal, sin, time, uniform, vec3 } from 'three/tsl';
import { TERRENO } from '../sim/datos.ts';
import { rng, suave } from '../sim/terreno.ts';
import { altura, enCiudad, esCalle, huella, type Mapa } from '../sim/mapa.ts';
import type { Aire } from './aire.ts';
import { fundir, mallaCaras, material, PALETA, pieza, pintarSombra } from './base.ts';

export class EscenaTerreno {
  grupo = new THREE.Group(); suelo: THREE.Mesh; oleaje = uniform(.4);
  private plantas = new Map<number, { m: THREE.InstancedMesh; k: number }[]>();

  constructor(private m: Mapa, private aire: Aire) {
    const { N, H, h, tipo, f, alt } = m, an = N + 1, r = rng(m.semilla + 99), pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)]!;
    const V = (i: number, j: number) => [i - H, h[j * an + i]!, j - H], c = new THREE.Color();
    let pos: number[] = [], col: number[] = []; const termal = new Set(m.fijos.geotermia!.flatMap(s => huella(m, 'geotermia', s)));
    // Color de casilla: recorre su paleta con ruido amplio. Luego cada cara lo mezcla con sus vecinas para que los bordes se fundan.
    const paletas = Object.fromEntries(Object.entries(PALETA).map(([t, l]) => [t, l.map(x => new THREE.Color(x))])), tonal = (t: string, q: number, d = new THREE.Color()) => { const l = paletas[t]!, x = Math.max(0, Math.min(.999, q)) * (l.length - 1), k = Math.floor(x); return d.copy(l[k]!).lerp(l[k + 1]!, x - k); };
    const manto = (i: number, j: number) => suave(.25, .75, f(i / 11 + 40, j / 11 + 300, 2)), calle = (i: number, j: number) => esCalle(m, i, j) && h[j * an + i]! > .3 && (tipo[j * N + i] === 'pradera' || tipo[j * N + i] === 'agricola');
    const casilla = Array.from({ length: N * N }, (_, q) => { const i = q % N, j = Math.floor(q / N), v = manto(i, j), c = tonal(tipo[q]!, v); return tipo[q] === 'montana' ? c.lerp(tonal('desierto', v), .75 * (1 - suave(1.4, 3.2, h[j * an + i]!))) : c; }), roca = new THREE.Color(), nieve = new THREE.Color();
    const esquinas = Array.from({ length: an * an }, (_, q) => { const i = q % an, j = Math.floor(q / an), s = new THREE.Color(0, 0, 0); let n = 0; for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]] as const) if (a >= 0 && b >= 0 && a < N && b < N) { s.add(casilla[b * N + a]!); n++; } return s.multiplyScalar(1 / n); });
    // Normal suave por vértice: en lo llano manda sobre la cara y evita el damero de luces; en la montaña se conserva la faceta.
    const Y = (i: number, j: number) => h[Math.max(0, Math.min(N, j)) * an + Math.max(0, Math.min(N, i))]!, lisa = (i: number, j: number) => new THREE.Vector3(Y(i - 1, j) - Y(i + 1, j), 2, Y(i, j - 1) - Y(i, j + 1)).normalize(), nor: number[] = [], e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const t = tipo[j * N + i]!, P: [number, number][] = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], tr = (i + j) % 2 ? [[0, 2, 1], [1, 2, 3]] : [[0, 2, 3], [0, 3, 1]], alto = t === 'montana' || t === 'nieve';
      for (const T of tr) {
        const v = T.map(k => V(...P[k]!)), ys = v.map(q => q[1]!), med = (ys[0]! + ys[1]! + ys[2]!) / 3, inc = Math.max(...ys) - Math.min(...ys); pos.push(...v.flat());
        if (calle(i, j)) c.set('#7b7d74');
        else {
          c.setRGB(0, 0, 0); for (const k of T) c.add(esquinas[P[k]![1] * an + P[k]![0]]!); c.multiplyScalar(1 / 3).lerp(casilla[j * N + i]!, .35);
          if (alto) { const q = manto(i, j), linea = TERRENO.montanas.nieveDesde + (f(i / 6 + 90, j / 6, 2) - .5) * 1.6; tonal('montana', q, roca); tonal('nieve', q, nieve); roca.lerp(c, .9 * (1 - suave(1.6, 3.6, med))); c.copy(roca).lerp(nieve, suave(linea - 1, linea + .7, med) * (1 - .4 * suave(1.8, 3.4, inc))); }
          c.offsetHSL(0, 0, (r() - .5) * .012);
        }
        if (termal.has(j * N + i)) c.lerp(new THREE.Color('#dcb98a'), .6);
        e1.set(v[1]![0]! - v[0]![0]!, ys[1]! - ys[0]!, v[1]![2]! - v[0]![2]!); e2.set(v[2]![0]! - v[0]![0]!, ys[2]! - ys[0]!, v[2]![2]! - v[0]![2]!); const cara = e1.clone().cross(e2).normalize();
        for (const k of T) { const s = lisa(...P[k]!).lerp(cara, alto ? .6 : .22).normalize(); nor.push(s.x, s.y, s.z); col.push(c.r, c.g, c.b); }
      }
    }
    const mSuelo = new THREE.MeshStandardNodeMaterial({ roughness: .92 }); aire.pintarSuelo(mSuelo); this.suelo = mallaCaras(pos, col, mSuelo); this.suelo.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); this.grupo.add(this.suelo);

    // Corte lateral con estratos y base de maqueta
    pos = []; col = []; const est: [number, number, string][] = [[0, .45, '#a87b4d'], [.45, 1.2, '#8d6540'], [1.2, 99, '#6f4f35']];
    const lado = (A: number[], Z: number[]) => { for (const [a, b, cc] of est) { const y = (v: number[], q: number) => Math.max(-3.4, v[1]! - q); pos.push(A[0]!, y(A, a), A[2]!, A[0]!, y(A, b), A[2]!, Z[0]!, y(Z, b), Z[2]!, A[0]!, y(A, a), A[2]!, Z[0]!, y(Z, b), Z[2]!, Z[0]!, y(Z, a), Z[2]!); c.set(cc); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); } };
    for (let i = 0; i < N; i++) { lado(V(i, N), V(i + 1, N)); lado(V(N, i + 1), V(N, i)); lado(V(i + 1, 0), V(i, 0)); lado(V(0, i), V(0, i + 1)); }
    this.grupo.add(mallaCaras(pos, col, material({ vertexColors: true })));
    const base = new THREE.Mesh(new THREE.BoxGeometry(N + 2.4, 1.6, N + 2.4), material({ color: '#d7ae70' })); base.position.y = -4.1; base.receiveShadow = true; this.grupo.add(base);

    // Agua: color por profundidad y espuma irregular
    pos = []; col = []; const K = 2, hondo = new THREE.Color('#0b5c74'), orilla = new THREE.Color('#3cc3c2'), espuma = new THREE.Color('#eafffb');
    const ola = (x: number, z: number) => -.02 + (f(x / 2.3, z / 1.4 + 500, 2) - .5) * .2 * suave(0, 5, z - m.costa(x));
    for (let j = 0; j < N * K; j++) for (let i = 0; i < N * K; i++) {
      const X = i / K - H, Z = j / K - H, s = 1 / K, prof = -alt(X + s / 2, Z + s / 2); if (prof < -.12) continue;
      const v = [[X, Z], [X, Z + s], [X + s, Z + s], [X + s, Z]].map(([a, b]) => [a!, ola(a!, b!), b!]);
      for (const [n, T] of [[v[0]!, v[1]!, v[2]!], [v[0]!, v[2]!, v[3]!]].entries()) {
        pos.push(...T.flat()); c.copy(orilla).lerp(hondo, suave(.2, 2.2, prof + (f(X / 6, Z / 6 + 700, 2) - .5) * .9)); c.offsetHSL(0, 0, (r() - .5) * .01);
        if (Z > m.costa(X) - .5 && (prof < .16 + f(X, Z, 1) * .16 || (n === 0 && prof > .5 && f(X / 1.6, Z / .5 + 900, 1) > .955))) c.lerp(espuma, prof > .5 ? .32 : .6);
        for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
      }
    }
    const mAgua = new THREE.MeshStandardNodeMaterial({ roughness: .35, flatShading: true }); aire.pintarAgua(mAgua);
    const onda = sin(time.mul(1.3).add(positionLocal.x.mul(.9)).add(positionLocal.z.mul(1.7))).add(sin(time.mul(.8).sub(positionLocal.x.mul(1.4)).add(positionLocal.z.mul(.7))));
    mAgua.positionNode = positionLocal.add(vec3(0, onda.mul(this.oleaje).mul(.045), 0));
    const agua = mallaCaras(pos, col, mAgua); agua.castShadow = false; this.grupo.add(agua);
    pos = []; const a = (A: number[], Z: number[]) => pos.push(A[0]!, -.06, A[1]!, A[0]!, -3.3, A[1]!, Z[0]!, -3.3, Z[1]!, A[0]!, -.06, A[1]!, Z[0]!, -3.3, Z[1]!, Z[0]!, -.06, Z[1]!);
    a([-H, H + .02], [H, H + .02]); a([H + .02, H], [H + .02, m.costa(H - .5)]); a([-H - .02, m.costa(-H + .5)], [-H - .02, H]);
    const costado = mallaCaras(pos, null, material({ color: '#1f8f9f', transparent: true, opacity: .72, roughness: .3 })); costado.castShadow = false; this.grupo.add(costado);

    this.vegetacion(r, pick);
  }

  private matas: { e: string; m: THREE.InstancedMesh }[] = []; private bajo = false;
  aligerar(bajo: boolean) { if (bajo === this.bajo) return; this.bajo = bajo; const l = this.especies(bajo); for (const x of this.matas) { x.m.geometry = l[x.e]![0]; x.m.castShadow = !bajo || x.e !== 'roca' && x.e !== 'cactus'; } }
  private especies(bajo: boolean): Record<string, [THREE.BufferGeometry, string[]]> {
    const blanco = '#ffffff', cono = (a: number, b: number, y: number) => pieza(new THREE.ConeGeometry(a, b, bajo ? 5 : 6, 1, bajo), blanco, 0, y, 0), bola = (a: number, x: number, y: number, z: number) => pieza(new THREE.IcosahedronGeometry(a, 0), blanco, x, y, z), copa = (l: THREE.BufferGeometry[]) => bajo ? pintarSombra(fundir(l), 1.1, .35) : fundir(l);
    return {
      pino: [copa(bajo ? [cono(.36, 1.0, .7), cono(.23, .8, 1.2)] : [cono(.36, .8, .62), cono(.28, .65, 1), cono(.18, .5, 1.34)]), ['#3e6d4b', '#2f5f45', '#4c7a4c']], alerce: [copa(bajo ? [cono(.24, 1.5, 1)] : [cono(.24, 1.2, .85), cono(.17, .8, 1.35)]), ['#5d8a4a', '#48784a']],
      hoja: [copa(bajo ? [bola(.38, .04, .68, .02)] : [bola(.36, 0, .72, 0), bola(.25, .2, .55, .1)]), ['#6b9256', '#7c9f55', '#94a354', '#b59a52']],
      cactus: [fundir([pieza(new THREE.CylinderGeometry(.06, .08, .6, bajo ? 4 : 5), blanco, 0, .3, 0), ...bajo ? [] : [pieza(new THREE.CylinderGeometry(.035, .04, .26, 5).rotateZ(1.1), blanco, .12, .32, 0)]]), ['#56865e']],
      roca: [pieza((bajo ? new THREE.IcosahedronGeometry(1, 0) : new THREE.DodecahedronGeometry(1, 0)).scale(1, .7, 1), blanco, 0, .3, 0), ['#96856f', '#85796a', '#a5947b']],
    };
  }
  private vegetacion(r: () => number, pick: <T>(l: T[]) => T) {
    const m = this.m, { N, H, h, tipo, f } = m, an = N + 1;
    const especies = this.especies(false);
    const inst: Record<string, [number, number, number, number, number][]> = {};
    const y = (x: number, z: number) => altura(m, Math.min(N - 1, Math.max(0, Math.floor(x + H))), Math.min(N - 1, Math.max(0, Math.floor(z + H))));
    const pon = (e: string, x: number, z: number, s: number, yy = y(x, z) - .06) => { (inst[e] ??= []).push([x, yy, z, s, Math.floor(z + H) * N + Math.floor(x + H)]); };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const t = tipo[j * N + i]!, x = i - H, z = j - H, Y = h[j * an + i]!; if (enCiudad(m, i, j) || (m.reservado[j * N + i] && t !== 'bosque')) continue;
      if (t === 'bosque') { const n = 1 + +(r() < .75) + +(r() < .3); for (let k = 0; k < n; k++) pon(Y > 2.4 ? 'pino' : f(x / 6 + 30, z / 6, 2) > .56 ? 'hoja' : r() < .3 ? 'alerce' : 'pino', x + r(), z + r(), .7 + r() * .75); }
      else if ((t === 'pradera' || t === 'colina' || t === 'isla') && r() < .1) pon(r() < .7 ? 'hoja' : 'pino', x + r(), z + r(), .6 + r() * .5);
      else if (t === 'desierto' && r() < .1) pon('cactus', x + r(), z + r(), .7 + r() * .7); else if (t === 'montana' && Y < 4.5 && r() < .1) pon('pino', x + r(), z + r(), .5 + r() * .4);
    }
    for (let k = 0; k < 260; k++) {
      const x = (r() - .5) * N * .98, co = m.costa(x), z = r() < .45 ? co + (r() - .3) * 1.6 : -H + r() * (co + H); if (z >= H - 1 || z < -H) continue; const t = tipo[Math.floor(z + H) * N + Math.floor(x + H)]!;
      if (['mar', 'playa', 'montana', 'desierto', 'rio'].includes(t) && (t !== 'mar' || z < co + 1.5)) pon('roca', x, z, .12 + r() * .34, Math.max(-.1, y(x, z)));
    }
    const D = new THREE.Object3D(), c = new THREE.Color();
    for (const [e, l] of Object.entries(inst)) {
      const [g, tonos] = especies[e]!, mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: .92, flatShading: true }), o = new THREE.InstancedMesh(g, mat, l.length); if (e !== 'roca') this.aire.pintarArbol(mat);
      l.forEach(([x, Y, z, s, t], k) => {
        D.position.set(x, Y, z); D.rotation.set((r() - .5) * .1, r() * 6.3, (r() - .5) * .1); D.scale.set(s, s * (.85 + r() * .4), s); D.updateMatrix(); o.setMatrixAt(k, D.matrix); o.setColorAt(k, c.set(pick(tonos)).offsetHSL(0, 0, (r() - .5) * .03));
        const p = this.plantas.get(t); if (p) p.push({ m: o, k }); else this.plantas.set(t, [{ m: o, k }]);
      });
      this.matas.push({ e, m: o }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.grupo.add(o);
    }
  }
  /** Quita árboles y rocas de las casillas donde se construye. */
  despejar(casillas: number[]) {
    const nada = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const t of casillas) { for (const p of this.plantas.get(t) ?? []) { p.m.setMatrixAt(p.k, nada); p.m.instanceMatrix.needsUpdate = true; } this.plantas.delete(t); }
  }
}
