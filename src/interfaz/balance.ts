import type { Foto, Partida } from '../sim/motor.ts';
import { txt } from '../i18n/textos.ts';
import { $cifras } from '../estado/almacenes.ts';
import { dec, ent } from './formato.ts';
import { COLOR } from './rasgos.ts';
import { icono } from './iconos.ts';
import { $, pintar } from './dom.ts';

// Orden fijo de apilado; los colores viven en rasgos.ts.
export const FUENTES = Object.entries(COLOR);
const GRUPO: Record<string, string[]> = { eolica: ['eolica', 'eolicaMarina'], solar: ['solar', 'techos', 'csp'], agua: ['hidro', 'undimotriz'], firme: ['geotermia', 'nuclear', 'biomasa'], gas: ['ciclo', 'respaldo'], carbon: ['carbon'], diesel: ['diesel'] };
const F = txt.fuentes as Record<string, string>, W = 480, H = 118, IZQ = 30, ALTO = 98;
const valor = (f: Foto, t: string) => t === 'reserva' ? f.descarga : GRUPO[t]!.reduce((s, k) => s + (f.gen[k] ?? 0), 0);
let fotos: (Foto | undefined)[] = [], foco = -1;
export function pintarBalance(p: Partida) {
  const hoy = p.hora === 0 ? p.dia - 1 : p.dia; fotos = Array.from({ length: 24 }, (_, h) => p.horas.findLast(f => f.hora === h && f.dia >= hoy - 1)); const ult = p.horas.at(-1);
  const max = Math.max(5, ...fotos.map(f => f ? Math.max(f.demanda, FUENTES.reduce((s, [t]) => s + valor(f, t), 0)) : 0)), paso = [2, 5, 10, 20, 25, 50, 100, 200].find(x => max / x <= 3.2) ?? 500, tope = Math.ceil(max / paso) * paso, y = (v: number) => ALTO - v / tope * (ALTO - 8), w = (W - IZQ) / 24;
  const usadas = FUENTES.filter(([t]) => fotos.some(f => f && valor(f, t) > .01)), hayFalta = fotos.some(f => f && f.falta > .01);
  let s = ''; for (let v = 0; v <= tope; v += paso) s += `<line x1="${IZQ}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="reja"/>${$cifras.get() ? `<text x="${IZQ - 6}" y="${y(v) + 3}" text-anchor="end">${v}</text>` : ''}`;
  fotos.forEach((f, h) => {
    if (!f) return; const x = IZQ + h * w; let ac = 0; const ayer = f.dia < hoy ? ' class="ayer"' : ''; s += `<g${ayer}>`;
    for (const [t, c] of FUENTES) { const v = valor(f, t); if (v < .01) continue; const a = y(ac), b = y(ac + v); ac += v; if (a - b > .4) s += `<rect x="${x + 1}" width="${w - 2}" y="${b}" height="${Math.max(.6, a - b - (a - b > 3 ? 1 : 0))}" fill="${c}" rx="1.5"/>`; }
    if (f.falta > .01) s += `<rect x="${x + 1.5}" width="${w - 3}" y="${y(ac + f.falta)}" height="${Math.max(1, y(ac) - y(ac + f.falta) - 1)}" class="falta" rx="1.5"/>`; s += '</g>';
  });
  s += `<path class="demanda" d="${fotos.map((f, h) => f ? `${h && fotos[h - 1] ? 'L' : 'M'}${(IZQ + (h + .5) * w).toFixed(1)} ${y(f.demanda).toFixed(1)}` : '').join('')}"/>`;
  for (const h of [0, 6, 12, 18, 23]) s += `<text x="${IZQ + (h + .5) * w}" y="${H - 5}" text-anchor="${h === 23 ? 'end' : 'middle'}"${h === 23 ? ` dx="${w / 2}"` : ''}>${h}:00</text>`;
  if (ult) s += `<path class="ahora" d="M${IZQ + (ult.hora + .5) * w} ${ALTO + 1}l3.500 5h-7z"/>`;
  s += fotos.map((_, h) => `<rect data-h="${h}" class="toque" x="${IZQ + h * w}" y="0" width="${w}" height="${ALTO}"/>`).join('');
  pintar($('#grafico'), `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Demanda y generación por fuente, hora a hora">${s}</svg>`);
  pintar($('#leyenda'), usadas.map(([t, c]) => `<span><i style="background:${c}"></i>${F[t]}</span>`).join('') + (hayFalta ? `<span><i class="i-falta"></i>${F.falta}</span>` : '') + '<span><i class="i-demanda"></i>Demanda</span>');
  $('#balance').hidden = !ult; if (ult) {
    const mal = ult.falta > .05, sobra = ult.vertido > .05, frase = mal ? 'Falta energía' : sobra ? 'Sobra energía' : 'La energía alcanza', cifras = $cifras.get();
    pintar($('#ahora'), `<span data-k="demanda" data-tip="Consumo|Lo que la ciudad usa ahora">${icono('casa')}<b>${cifras ? `${dec(ult.demanda)} MW` : 'Ahora'}</b></span><span class="chapa ${mal ? 'mal' : 'bien'}" data-k="alcanza" data-tip="${frase}|${mal ? 'Construye otra central o usa reservas' : sobra ? 'Una batería podría guardarla' : 'La red cubre lo que se usa'}">${icono(mal ? 'alerta' : 'ok')}${cifras ? mal ? `−${dec(ult.falta)}` : sobra ? `+${dec(ult.vertido)}` : '' : mal ? 'Falta' : sobra ? 'Sobra' : 'Alcanza'}</span>`);
  }
  if (!$('#tabla').hidden) pintar($('#tabla'), `<table><thead><tr><th>Hora</th><th>Demanda</th>${usadas.map(([t]) => `<th>${F[t]}</th>`).join('')}<th>Apagón</th></tr></thead><tbody>${fotos.map((f, h) => f ? `<tr><th>${h}:00</th><td>${dec(f.demanda)}</td>${usadas.map(([t]) => `<td>${dec(valor(f, t))}</td>`).join('')}<td>${dec(f.falta)}</td></tr>` : '').join('')}</tbody></table>`);
  detalle();
  const t = p.tiempo, fuerza = (v: number) => v < 4 ? 0 : v < 8 ? 1 : v < 14 ? 2 : 3;
  pintar($('#pronostico'), [[t, 'Hoy'] as const, ...p.pronostico.slice(0, p.d.pronosticoDias).map((x, k) => [x, k ? `En ${k + 1} días` : 'Mañana'] as const)].map(([x, n], k) => { const c = txt.cielo[x.cielo as keyof typeof txt.cielo]; return `<li class="c-${x.cielo}" data-k="dia-${k}" data-tip="${n}: ${c.toLowerCase()}|Viento de ${ent(x.viento)} m/s" aria-label="${n}: ${c}, viento ${ent(x.viento)} metros por segundo">${icono(x.cielo)}<span class="soplo" aria-hidden="true">${[1, 2, 3].map(q => `<i ${q <= fuerza(x.viento) ? 'class="si"' : ''}></i>`).join('')}</span></li>`; }).join(''));
}
function detalle() {
  const d = $('#detalle'), f = fotos[foco]; d.hidden = !f; if (!f) return;
  pintar(d, `<b>${foco}:00</b> · Demanda ${dec(f.demanda)} MW${FUENTES.filter(([t]) => valor(f, t) > .01).map(([t, c]) => `<span><i style="background:${c}"></i>${F[t]} ${dec(valor(f, t))}</span>`).join('')}${f.falta > .01 ? `<span><i class="i-falta"></i>Apagón ${dec(f.falta)}</span>` : ''}`);
  d.style.left = `${Math.max(16, Math.min(84, (IZQ + (foco + .5) * (W - IZQ) / 24) / W * 100))}%`;
}
export function iniciarBalance() {
  const g = $('#grafico'); g.addEventListener('pointermove', e => { const r = g.getBoundingClientRect(); foco = Math.floor(((e.clientX - r.left) / r.width * W - IZQ) / ((W - IZQ) / 24)); detalle(); }); g.addEventListener('pointerleave', () => { foco = -1; detalle(); });
  g.addEventListener('keydown', e => { const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!k) return; e.preventDefault(); e.stopPropagation(); foco = (Math.max(-1, foco) + k + 24) % 24; detalle(); }); g.addEventListener('blur', () => { foco = -1; detalle(); });
}
