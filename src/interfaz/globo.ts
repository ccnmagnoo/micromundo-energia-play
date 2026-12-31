// Globo contextual: explica un icono al pasar el cursor, enfocarlo o tocarlo.
import type { Partida } from '../sim/motor.ts';
import { globoDe } from './rasgos.ts';
import { $, pintar } from './dom.ts';

let clave = '';
const buscar = (e: Event) => (e.target as HTMLElement).closest?.<HTMLElement>('[data-tip],[data-globo]') ?? null;
export function iniciarGlobo(p: Partida) {
  const poner = (el: HTMLElement | null) => {
    const g = $('#globo'); clave = el?.dataset.k ?? ''; g.hidden = !el; if (!el) return; const { tip, globo } = el.dataset;
    if (globo) pintar(g, globoDe(p, globo)); else { const [t, ...x] = tip!.split('|'); pintar(g, `<b class="globo-t">${t}</b>${x.length ? `<p>${x.join('|')}</p>` : ''}`); }
    const r = el.getBoundingClientRect(), w = g.offsetWidth, h = g.offsetHeight, techo = globo ? $('#menu').getBoundingClientRect().top : r.top, y = techo - h - 10; g.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`; g.style.top = `${y < 8 ? r.bottom + 10 : y}px`;
  };
  // Con el dedo, el globo solo aparece en lo que no es un botón de acción, y se va solo.
  let dedo = false, reloj = 0; const accion = (el: HTMLElement) => !!(el.dataset.globo ?? el.dataset.h ?? el.dataset.orden);
  addEventListener('pointerdown', e => { dedo = e.pointerType !== 'mouse'; const el = buscar(e); clearTimeout(reloj); if (dedo) { poner(el && !accion(el) ? el : null); reloj = window.setTimeout(() => poner(null), 3000); } else if (el && accion(el)) poner(null); }, true);
  // Si el contenido cambia bajo un cursor quieto, el navegador también avisa: solo cuenta el movimiento real.
  let x = -1, y = -1; addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; });
  document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && (e.clientX !== x || e.clientY !== y)) { const el = buscar(e); if (el?.dataset.k !== clave || !el) poner(el?.getAttribute('aria-pressed') === 'true' && el.dataset.globo ? null : el); } });
  document.addEventListener('focusin', e => { const el = buscar(e); if (el?.matches(':focus-visible') && !dedo && !el.matches('dialog *')) poner(el); }); document.addEventListener('focusout', () => { if (!dedo) poner(null); });
  // La interfaz se redibuja con cada hora: el globo sigue al botón nuevo o se cierra si ya no existe.
  return () => { if (!clave) return; const el = document.querySelector<HTMLElement>(`[data-k="${clave}"]`); poner(el?.offsetWidth ? el : null); };
}
