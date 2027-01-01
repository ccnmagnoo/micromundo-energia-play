// Banda de sonido del reel con los instrumentos y efectos del juego, a 120 pulsos por minuto: un compás cada 2 s.
import { mezcla, aplicar } from '@juego/audio/sonido.ts';
import { Musica, SEG } from '@juego/audio/musica.ts';
import { Ambiente } from '@juego/audio/ambiente.ts';
import { tocar } from '@juego/audio/efectos.ts';
let sem = 9; Math.random = () => { sem = (sem + 0x6d2b79f5) | 0; let t = Math.imul(sem ^ (sem >>> 15), 1 | sem); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = 48000, c = new OfflineAudioContext(2, 30 * R, R), m = mezcla(c); aplicar(m, { musica: .58, ambiente: .62, efectos: .55, mudo: false }, 0, .001);
const mu = new Musica(c, m.canales.musica.bus, m.canales.musica.eco, m.ruido, 1), am = new Ambiente(c, m.canales.ambiente.bus, m.canales.ambiente.eco, m.ruido); for (const k of Object.keys(mu.capas)) mu.capas[k].gain.value = 1;
const P = .5, nota = (voz, compas, t, midi, dura, fuerza) => mu.tocar({ voz, t, midi, dura: dura * P / SEG, fuerza }, compas * 2 + t * P);
const D = [38, 57, 62, 66, 69], Bm = [35, 59, 62, 66, 71], G = [43, 59, 62, 67, 71], Ac = [45, 57, 61, 64, 69], Em = [40, 59, 64, 67, 71], Fm = [42, 57, 61, 66, 69];
//            0   1  2  3  4   5  6   7   8  9   10  11 12  13 14
const ARM = [Bm, G, D, D, Bm, G, Ac, Ac, D, Em, Fm, G, Ac, D, D];
const MEL = { 2: [[0, 78], [1, 81], [1.5, 78], [2, 74], [3, 76], [3.5, 78]], 3: [[0, 81], [1, 78], [2, 74], [2.5, 76], [3, 78]], 4: [[0, 78], [1, 74], [2, 71], [2.5, 74], [3, 76]], 5: [[0, 79], [1, 78], [2, 74], [2.5, 76], [3, 78]], 6: [[0, 76], [1, 81], [2, 85], [3, 81]], 7: [[0, 81], [1, 83], [2, 85], [3, 88]],
  8: [[0, 86], [.5, 85], [1, 81], [2, 78], [2.5, 81], [3, 78]], 9: [[0, 76], [1.5, 74], [3, 71]], 10: [[0, 73], [2, 69]], 11: [[0, 74], [.5, 79], [1, 83], [2, 81], [3, 79]], 12: [[0, 76], [.5, 81], [1, 85], [1.5, 88], [2, 85], [2.5, 88], [3, 90], [3.5, 91]], 13: [[0, 90], [1, 86], [1.5, 88], [2, 90], [3, 93]], 14: [[0, 90], [1, 86], [2, 86]] };
for (const [k, a] of ARM.entries()) {
  const triste = k === 0 || k === 9 || k === 10, fin = k === 14; for (const x of a.slice(1)) nota('colchon', k, 0, x, fin ? 5 : 4, triste ? .85 : .7);
  if (k) { nota('bajo', k, 0, a[0], 1.4, .8); if (!triste && !fin) { nota('bajo', k, 1.5, a[0], .5, .55); nota('bajo', k, 2, a[0] + (k % 2 ? 7 : 12), 1, .65); nota('bajo', k, 3, a[0] + 7, .8, .55); } }
  for (const [t, x] of MEL[k] ?? []) { nota('kalimba', k, t, x, 2, .85); if (k >= 11) nota('kalimba', k, t, x - 12, 2, .4); }
  if (k >= 2 && !fin) for (let q = 0; q < 8; q++) if (k !== 10 || q % 4 === 0) nota('marimba', k, q / 2, a[[1, 3, 2, 4, 3, 2, 4, 3][q]] + 12, .5, (q % 4 ? .55 : .8) * (triste ? .6 : 1));
  if (k === 7 || k === 12) for (let q = 0; q < 16; q++) nota('marimba', k, q / 4, a[1 + q % 4] + 12 + 12 * Math.floor(q / 8), .3, .3 + q * .025);
  if (k >= 2 && k !== 10 && !fin) for (const t of k === 9 ? [0, 2] : [0, 1, 2, 3]) nota('pulso', k, t, 36, .3, t % 2 ? .62 : .95);
  if ([8, 11, 13].includes(k)) nota('flauta', k, 0, k === 11 ? 83 : 81, 3.4, .75);
}
nota('pulso', 14, 0, 36, .3, .9);
// Un latido grave mientras la ciudad está a oscuras.
for (const t of [.5, 1.5]) nota('pulso', 0, t * 2, 36, .3, .35);
const ef = (e, t) => tocar(c, m.canales.efectos.bus, m.canales.efectos.eco, m.ruido, e, t);
ef('construir', 1.93); ef('mejora', 2.08); ef('listo', 4.1); for (const t of [6, 8, 10, 12]) ef('elegir', t + .02); for (const t of [14, 14.5, 15, 15.5]) ef('elegir', t); ef('moneda', 16.1); ef('alerta', 20.05); ef('acierto', 22.1); ef('victoria', 25.98);
// Tormenta: truenos y gotas sueltas del juego, sin ruido agudo.
am.retumbo(18.05); am.retumbo(19.2); for (let t = 18.1; t < 20; t += -Math.log(1 - Math.random() * .98) / 26) am.cae(t); for (const t of [4.9, 8.6, 10.7, 16.6, 17.3]) am.trino(t, 1);
// Explosiones suaves de los fuegos: golpe grave y corto.
for (let k = 0; k < 7; k++) { const t = 26.85 + k * .48, o = new OscillatorNode(c, { frequency: 120 }), g = new GainNode(c, { gain: 0 }); o.connect(g).connect(m.canales.efectos.bus); g.connect(m.canales.efectos.eco); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .25); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.start(t); o.stop(t + .55); }
const x = await c.startRendering(), L = x.getChannelData(0), Q = x.getChannelData(1), n = x.length, v = new DataView(new ArrayBuffer(44 + n * 4)), txt = (p, s) => [...s].forEach((h, k) => v.setUint8(p + k, h.charCodeAt(0)));
txt(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, R, true); v.setUint32(28, R * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n * 4, true);
let pico = 0; for (let k = 0; k < n; k++) { const f = k > n - R * .35 ? (n - k) / (R * .35) : 1; pico = Math.max(pico, Math.abs(L[k]), Math.abs(Q[k])); v.setInt16(44 + k * 4, Math.max(-1, Math.min(1, L[k] * f)) * 32767, true); v.setInt16(46 + k * 4, Math.max(-1, Math.min(1, Q[k] * f)) * 32767, true); }
await fetch('/guardar/sonido.wav', { method: 'PUT', body: v.buffer }); console.log('pico ' + pico.toFixed(3)); window.listo = true;
