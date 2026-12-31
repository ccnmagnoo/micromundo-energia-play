// Oclusión ambiental GTAO con filtro de ruido, en tres calidades.
import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, vec3, vec4 } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';

export type Calidad = 'alta' | 'media' | 'baja';
export const SOMBRA: Record<Calidad, number> = { alta: 2048, media: 1024, baja: 1024 };

export function crearPosproceso(r: THREE.WebGPURenderer, escena: THREE.Scene, cam: THREE.OrthographicCamera, calidad: Calidad): { render: () => void; liberar: () => void } {
  if (calidad === 'baja') return { render: () => r.render(escena, cam), liberar: () => {} };
  const rp = new THREE.RenderPipeline(r), p = pass(escena, cam), salidas = mrt({ output, normal: vec4(normalView, 1) }); salidas.setBlendMode('normal', new THREE.BlendMode(THREE.NormalBlending)); p.setMRT(salidas); // Con mezcla, la bruma puede no escribir normales y no mancha la oclusión.
  const color = p.getTextureNode('output'), n = p.getTextureNode('normal'), z = p.getTextureNode('depth'), a = ao(z, n, cam);
  a.radius.value = 1.8; a.scale.value = 1.4; a.samples.value = calidad === 'alta' ? 16 : 8; a.resolutionScale = calidad === 'alta' ? 1 : .5;
  const d = denoise(a.getTextureNode(), { depth: z, normal: n, camera: cam }); rp.outputNode = color.mul(vec4(vec3(d.r.pow(1.5)), 1));
  return { render: () => rp.render(), liberar: () => { rp.dispose(); p.dispose(); a.dispose(); d.dispose(); } };
}
