// Retratos de las centrales para los botones. Solo se usa en desarrollo: `await juego.miniaturas()` devuelve los PNG que van en public/centrales.
import * as THREE from 'three/webgpu';
import { aspa, conVidrio, MODELOS } from './centrales.ts';
import { C } from '../sim/datos.ts';
import { caja, fundir, material } from './base.ts';

export async function miniaturas(lado = 192) {
  const r = new THREE.WebGPURenderer({ antialias: true, alpha: true, forceWebGL: true }); r.setPixelRatio(1); r.setSize(lado, lado); r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true; await r.init(); const salida: Record<string, string> = {};
  for (const [t, m] of Object.entries(MODELOS)) {
    const e = new THREE.Scene(), g = new THREE.Group(), mat = material({ vertexColors: true }), [w, d] = C[t]!.huella, geos = [conVidrio(m)]; e.add(g, new THREE.HemisphereLight('#eaf6ff', '#c9a26a', 1.7));
    if (C[t]!.terreno === 'mar' || C[t]!.terreno === 'costa') geos.push(caja(w, .2, d, '#2c9fae', 0, -.24)); if (m.agua) { const [x, y, z, a, b, c] = m.agua; geos.push(caja(a, b, c, '#35b3bf', x, y, z)); }
    const o = fundir(geos), p = o.attributes.position!; for (let k = 0; k < p.count; k++) p.setY(k, Math.max(-.22, p.getY(k))); g.add(new THREE.Mesh(o, mat));
    for (const [x, y, z, s] of m.rotores ?? []) { const a = new THREE.Mesh(aspa(), mat); a.position.set(x, y, z + .32); a.scale.setScalar(s * 1.05); a.rotation.z = x; g.add(a); }
    const sol = new THREE.DirectionalLight('#fff1d6', 3.2); sol.position.set(9, 14, 4); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sol.shadow.normalBias = .03; e.add(sol); g.traverse(x => { x.castShadow = x.receiveShadow = true; });
    // Encuadre: proyecta los vértices y ajusta la cámara a lo que ocupan.
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 100); cam.position.set(30, 26, 30); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); g.updateMatrixWorld(true); const b = new THREE.Box3(), v = new THREE.Vector3();
    for (const x of g.children as THREE.Mesh[]) { const q = x.geometry.attributes.position!; for (let k = 0; k < q.count; k++) b.expandByPoint(v.fromBufferAttribute(q, k).applyMatrix4(x.matrixWorld).applyMatrix4(cam.matrixWorldInverse)); }
    const s = Math.max(b.max.x - b.min.x, b.max.y - b.min.y) * .53, cx = (b.max.x + b.min.x) / 2, cy = (b.max.y + b.min.y) / 2; Object.assign(cam, { left: cx - s, right: cx + s, top: cy + s, bottom: cy - s }); cam.updateProjectionMatrix();
    r.render(e, cam); salida[t] = r.domElement.toDataURL('image/png');
  }
  r.dispose(); return salida;
}
