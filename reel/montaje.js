// Arma el reel: tomas, textos y marca, cuadro por cuadro.
import { icono } from '@juego/interfaz/iconos.ts';
import { colorDe } from '@juego/interfaz/rasgos.ts';
import logo from '@publico/icono.svg?raw';
import juego from '@juego/interfaz/juego.ts?raw';
const FPS = 30, W = 1080, H = 1920, CREMA = '#f6f0e3', ORO = '#f1c967', FONDO = '#0a3132', X = 84;
const lim = x => Math.max(0, Math.min(1, x)), sale = k => 1 - (1 - lim(k)) ** 3, rebote = k => { k = lim(k); return 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };
// toma, inicio, fin, [línea, línea en oro], opciones
const PLAN = [
  ['luz', 0, 4, null, { noche: 1 }], ['mundo', 4, 6, null, {}],
  ['carbon', 6, 8, null, { c: ['carbon', 'Carbón', 'El vapor mueve', 'una turbina.', 'Contamina'] }], ['hidro', 8, 10, null, { c: ['hidro', 'Represa', 'El agua mueve', 'una turbina.', 'Ocupa un valle'] }],
  ['eolica', 10, 12, null, { c: ['eolica', 'Viento', 'El aire mueve', 'las aspas.', 'Sin viento, se detiene'] }], ['solar', 12, 14, null, { c: ['solar', 'Sol', 'La luz mueve', 'electrones.', 'De noche, cero'] }],
  ['nuclear', 14, 14.5, null, { n: ['nuclear', 'Átomos'] }], ['geotermia', 14.5, 15, null, { n: ['geotermia', 'Calor de la Tierra'] }], ['undimotriz', 15, 15.5, null, { n: ['undimotriz', 'Olas'] }], ['csp', 15.5, 16, null, { n: ['csp', 'Espejos'] }],
  ['vecinos', 16, 18, ['Tu ciudad crece', 'y pide más.'], {}], ['tormenta', 18, 20, ['Se nubla y los paneles', 'se quedan sin sol.'], { noche: .6 }], ['apagon', 20, 22, ['Si falta energía,', 'hay apagones.'], { noche: 1 }],
  ['mezcla', 22, 24, ['Mezcla fuentes.', 'Guarda energía.'], {}], ['crece', 24, 26, ['Tú decides cómo', 'crece tu mundo.'], {}], ['final', 26, 30, null, { noche: 1 }],
];
const TEXTOS = [[.15, 1.95, ['¿Qué pasa cuando', 'prendes la luz?']], [2.15, 4, ['Esa energía viene', 'de alguna parte.']], ...PLAN.filter(p => p[3]).map(p => [p[1] + .05, p[2], p[3]])];

const svg = (s, n) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(Error('svg ' + s.slice(0, 200))); i.src = 'data:image/svg+xml,' + encodeURIComponent(s.replace('<svg', `<svg width="${n}" height="${n}"${s.includes('xmlns=') ? '' : ' xmlns="http://www.w3.org/2000/svg"'}`)); });
const dibujo = (n, color) => svg(icono(n).replace('<svg', `<svg fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`), 256);
const foto = s => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(Error(s)); i.src = s; });
const A = {}; // imágenes
async function cargar() {
  await Promise.all(['600 90px F', 'italic 600 90px F', '700 40px M', '800 40px M', '500 40px M'].map(f => document.fonts.load(f, 'áñ¿')));
  A.logo = await svg(logo, 512); A.chispa = await svg(juego.match(/<svg class="chispa".*?<\/svg>/)[0], 512); A.rayo = await dibujo('rayo', ORO); A.dev = await foto('/recursos/developer.jpg');
  for (const p of PLAN) { const q = (p[4].c ?? p[4].n)?.[0]; if (q) A[q] = await dibujo(q, FONDO); }
}
const capa = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); };
const g = capa(), b = capa(W / 4, H / 4), bl = capa(), br = capa(W / 4, H / 4);

function escena([n, ini, fin, , o], t, alfa = 1) {
  const k = Math.floor((t - ini) * FPS + 1e-4), im = window.cuadros.get(n + k), esc = 1 + .035 * (1 - sale((t - ini) / .45)); if (!im) throw Error(`falta ${n} ${k}`);
  const w = W * esc, h = H * esc, x = (W - w) / 2, y = (H - h) * .55, no = o.noche ?? 0; g.save(); g.globalAlpha = alfa;
  g.filter = `contrast(${1.05 + .13 * no}) saturate(${1.07 + .1 * no}) brightness(${1.02 + .12 * no})`; g.drawImage(im, x, y, w, h); g.filter = 'none';
  // Foco de maqueta: arriba y abajo se desenfocan.
  b.filter = 'none'; b.drawImage(im, x / 4, y / 4, w / 4, h / 4); b.filter = `blur(3.2px) contrast(${1.05 + .13 * no}) saturate(${1.07 + .1 * no}) brightness(${1.02 + .12 * no})`; b.drawImage(im, x / 4, y / 4, w / 4, h / 4); b.filter = 'none';
  bl.globalCompositeOperation = 'copy'; bl.drawImage(b.canvas, 0, 0, W, H); bl.globalCompositeOperation = 'destination-in'; const m = bl.createLinearGradient(0, 0, 0, H); for (const [p, a] of [[0, 1], [.2, .9], [.36, 0], [.78, 0], [1, .95]]) m.addColorStop(p, `rgba(0,0,0,${a})`); bl.fillStyle = m; bl.fillRect(0, 0, W, H); if (n !== 'mundo') g.drawImage(bl.canvas, 0, 0);
  if (no) { br.globalCompositeOperation = 'copy'; br.filter = 'contrast(2.6) brightness(.55) blur(7px)'; br.drawImage(im, x / 4, y / 4, w / 4, h / 4); br.filter = 'none'; g.globalCompositeOperation = 'screen'; g.globalAlpha = alfa * .5 * no; g.drawImage(br.canvas, 0, 0, W, H); }
  g.restore();
}
function velo(a, hasta = 860) { const q = g.createLinearGradient(0, 0, 0, hasta); for (const [p, v] of [[0, .9], [.45, .74], [.75, .32], [1, 0]]) q.addColorStop(p, `rgba(7,38,40,${v * a})`); g.fillStyle = q; g.fillRect(0, 0, W, hasta); }
/** Línea que sube desde su propia base, como en un rótulo. */
function linea(s, x, y, tam, font, color, k, centro = false, ancho = W - 2 * X) {
  g.font = font.replace('#', tam); const m = g.measureText(s).width; if (m > ancho) { tam = Math.floor(tam * ancho / m); g.font = font.replace('#', tam); } const e = sale(k); if (e <= 0) return tam;
  g.save(); g.beginPath(); g.rect(0, y - tam * 1.02, W, tam * 1.36); g.clip(); g.globalAlpha *= Math.min(1, e * 1.6); g.fillStyle = color; g.textAlign = centro ? 'center' : 'left'; g.shadowColor = 'rgba(4,26,28,.55)'; g.shadowBlur = 18; g.fillText(s, centro ? W / 2 : x, y + (1 - e) * tam * 1.1); g.restore(); return tam;
}
const TIT = '600 #px F', TITI = 'italic 600 #px F';
function titular([a, c], t, ini, fin, y = 372, tam = 104) { const fuera = lim((fin - t) / .1); g.save(); g.globalAlpha = fin % 2 ? fuera : 1; g.font = TIT.replace('#', tam); const w1 = g.measureText(a).width; g.font = TITI.replace('#', tam); const s = Math.min(1, (W - 2 * X) / Math.max(w1, g.measureText(c).width)); tam = Math.floor(tam * s); linea(a, X, y, tam, TIT, CREMA, (t - ini) / .38); linea(c, X, y + tam * 1.14, tam, TITI, ORO, (t - ini - .12) / .38); g.restore(); }
const loseta = (im, x, y, n, color, k) => { const e = rebote(k); if (k <= 0) return; g.save(); g.translate(x + n / 2, y + n / 2); g.scale(e, e); g.fillStyle = color; g.beginPath(); g.roundRect(-n / 2, -n / 2, n, n, n * .25); g.fill(); g.drawImage(im, -n * .31, -n * .31, n * .62, n * .62); g.restore(); };
function pildora(s, x, y, k) { const e = sale(k); if (e <= 0) return; g.save(); g.globalAlpha = e; g.font = '700 42px M'; const w = g.measureText(s).width + 64; g.translate(0, (1 - e) * 24); g.fillStyle = 'rgba(11,41,44,.9)'; g.strokeStyle = 'rgba(214,236,224,.28)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, w, 84, 42); g.fill(); g.stroke(); g.fillStyle = CREMA; g.textBaseline = 'middle'; g.fillText(s, x + 32, y + 44); g.restore(); }
function marca(x, y, n, k) { const e = rebote(k); if (k <= 0) return; g.save(); g.translate(x + n / 2, y + n / 2); g.scale(e, e); g.shadowColor = 'rgba(3,20,22,.45)'; g.shadowBlur = 40; g.shadowOffsetY = 12; g.drawImage(A.logo, -n / 2, -n / 2, n, n); g.restore(); }
function chispa(x, y, n, t, k) { if (k <= 0) return; const e = rebote(k), s = Math.sin(t * 6); g.save(); g.translate(x, y - Math.abs(Math.sin(t * 5)) * n * .06); g.rotate(s * .07); g.scale(e, e); g.shadowColor = 'rgba(255,190,40,.55)'; g.shadowBlur = 46; g.drawImage(A.chispa, -n / 2, -n, n, n); g.restore(); }
function firma(y, k) {
  const e = sale(k); if (e <= 0) return; g.save(); g.globalAlpha = e; const w = 520, h = 132, x = (W - w) / 2; g.fillStyle = 'rgba(11,41,44,.82)'; g.strokeStyle = 'rgba(214,236,224,.26)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); g.stroke();
  const r = 54, cx = x + 66, cy = y + h / 2, c = g.createConicGradient(3.5, cx, cy); [['#facc15', 0], ['#22c55e', .33], ['#38bdf8', .66], ['#facc15', 1]].forEach(([q, p]) => c.addColorStop(p, q)); g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, r - 5, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, r - 9, 0, 7); g.clip(); const f = A.dev, d = 2 * (r - 9), q = d / Math.min(f.width, f.height), fw = f.width * q, fh = f.height * q; g.drawImage(f, cx - d / 2 - (fw - d) * .5, cy - d / 2 - (fh - d) * .3, fw, fh); g.restore();
  g.fillStyle = CREMA; g.textBaseline = 'alphabetic'; g.font = '800 42px M'; g.fillText('Hecho por Carlos', x + 142, y + 62); g.globalAlpha = e * .85; g.font = '500 31px M'; g.fillText('Desarrollo y diseño', x + 142, y + 103); g.restore();
}
function pintar(t) {
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = FONDO; g.fillRect(0, 0, W, H); const n = PLAN.findIndex(p => t >= p[1] - 1e-6 && t < p[2] - 1e-6), p = PLAN[n], [id, ini, fin, , o] = p, u = t - ini; escena(p, t);
  const prev = PLAN[n - 1]; if (prev && u < .24 && ['mundo', 'final', 'vecinos', 'mezcla'].includes(id)) escena(prev, t, 1 - u / .24);
  if (id !== 'mundo') velo(id === 'final' ? 1.08 : 1, id === 'final' ? 1150 : 900);
  for (const [a, z, l] of TEXTOS) if (t >= a && t < z) titular(l, t, a, z);
  if (id === 'luz') chispa(900, 800, 190, t, (t - 2) / .35);
  if (id === 'mundo') { marca(X, 236, 132, (u - .05) / .35); g.textBaseline = 'alphabetic'; linea('Micromundo', X + 164, 296, 62, '800 #px M', ORO, (u - .12) / .35); linea('Energía Play', X + 164, 364, 62, '800 #px M', ORO, (u - .2) / .35); linea('Construye tu ciudad.', X, 540, 96, TIT, CREMA, (u - .3) / .38); linea('Elige su energía.', X, 650, 96, TITI, ORO, (u - .45) / .38); }
  if (o.c) { const [q, nom, a, c, pero] = o.c, col = colorDe(q); loseta(A[q], X, 228, 116, col, u / .3); linea(nom, X + 148, 312, 72, '800 #px M', CREMA, (u - .04) / .3); linea(a, X, 486, 104, TIT, CREMA, (u - .1) / .34); linea(c, X, 604, 104, TITI, ORO, (u - .2) / .34); pildora(pero, X, 664, (u - .7) / .3); }
  if (o.n) { const [q, nom] = o.n; loseta(A[q], X, 300, 150, colorDe(q), (u + .08) / .24); linea(nom, X, 590, 118, TIT, CREMA, (u + .06) / .22); }
  if (id === 'mezcla') chispa(930, 800, 170, t, (u - .35) / .35);
  if (id === 'final') {
    marca((W - 250) / 2, 214, 250, (u - .15) / .45); linea('Micromundo', 0, 606, 128, TIT, CREMA, (u - .35) / .45, true); linea('Energía Play', 0, 742, 128, TITI, ORO, (u - .5) / .45, true);
    linea('Aprende cómo funciona la', 0, 850, 48, '700 #px M', CREMA, (u - .9) / .4, true); linea('energía, jugando.', 0, 914, 48, '700 #px M', CREMA, (u - 1) / .4, true); firma(1456, (u - 1.5) / .5); chispa(862, 340, 180, t, (u - 1.2) / .4);
  }
}
window.montar = async (desde, hasta, paso = 1, carpeta = 'final') => {
  for (let f = desde; f < hasta; f += paso) {
    const t = f / FPS, n = PLAN.findIndex(p => t >= p[1] - 1e-6 && t < p[2] - 1e-6); window.cuadros = new Map();
    await Promise.all([n, n - 1].filter(k => k === n || (k >= 0 && t - PLAN[n][1] < .25)).map(async q => { const [id, ini] = PLAN[q], k = Math.floor((t - ini) * FPS + 1e-4); try { window.cuadros.set(id + k, await foto(`/tomas/${id}/${String(k).padStart(4, '0')}.jpg`)); } catch (e) { if (q === n) throw e; } }));
    pintar(t); const bb = await new Promise(r => g.canvas.toBlob(r, 'image/jpeg', .98)); await fetch(`/guardar/${carpeta}/${String(f).padStart(4, '0')}.jpg`, { method: 'PUT', body: bb });
  }
};
await cargar(); window.listo = true;
