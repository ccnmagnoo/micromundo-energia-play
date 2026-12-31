// Música generativa: tranquila, y con más instrumentos a medida que crece la ciudad. Sin archivos de audio.
// `compas` decide las notas y es determinista; `Musica` las toca.
import { rng } from '../sim/terreno.ts';

export type Animo = 'claro' | 'sombrio';
export type Voz = 'colchon' | 'kalimba' | 'bajo' | 'marimba' | 'pulso' | 'flauta';
export type Nota = { voz: Voz; /** Tiempos desde el inicio del compás. */ t: number; midi: number; dura: number; fuerza: number };
export const PULSOS = 66, TIEMPOS = 4, SEG = 60 / PULSOS;
/** Población desde la que entra cada voz. */
export const ENTRADA: Record<Voz, number> = { colchon: 0, kalimba: 0, bajo: 7000, marimba: 12000, pulso: 20000, flauta: 32000 };

// Re mayor y su relativa menor. Cada acorde: bajo y cuatro notas del colchón.
const CLARO = [[38, 57, 62, 64, 66], [35, 57, 62, 64, 66], [43, 59, 62, 66, 69], [45, 57, 62, 64, 71], [40, 59, 62, 64, 67], [42, 57, 61, 64, 69], [43, 59, 62, 66, 69], [45, 57, 61, 64, 71]];
const SOMBRIO = [[35, 54, 59, 62, 66], [43, 55, 59, 62, 66], [40, 55, 59, 64, 66], [42, 54, 57, 61, 64]];
const ESCALA = [62, 64, 66, 69, 71, 74, 76, 78, 81];

export function compas(n: number, semilla: number, animo: Animo): Nota[] {
  const ac = animo === 'claro' ? CLARO : SOMBRIO, acorde = ac[n % ac.length]!, l: Nota[] = [], r = rng(semilla * 131 + n), bloque = Math.floor(n / 8), calma = bloque % 4 === 3; // Uno de cada cuatro bloques descansa.
  for (const m of acorde.slice(1)) l.push({ voz: 'colchon', t: 0, midi: m, dura: 4, fuerza: .5 });
  l.push({ voz: 'bajo', t: 0, midi: acorde[0]!, dura: 2.4, fuerza: .7 }); if (n % 2) l.push({ voz: 'bajo', t: 2.5, midi: acorde[0]! + 7, dura: 1.3, fuerza: .45 });
  // Melodía: un motivo de dos compases por bloque, que vuelve con otra altura para que se recuerde.
  const motivo = rng(semilla * 17 + bloque * 7 + n % 2), giro = [0, 1, 0, -1][Math.floor(n / 2) % 4]!; let grado = 3 + Math.floor(motivo() * 3) + giro;
  for (let k = 0; k < 8; k++) {
    const suena = motivo() < (k % 2 ? .28 : .5), paso = Math.floor(motivo() * 5) - 2; if (!suena || (calma && k % 4)) continue;
    grado = Math.max(0, Math.min(ESCALA.length - 1, grado + paso)); let m = ESCALA[grado]!; if (k % 4 === 0) m = cercana(m, acorde); l.push({ voz: 'kalimba', t: k / 2 + (r() - .5) * .03, midi: m, dura: 1.6, fuerza: .55 + r() * .3 - (k % 2) * .12 });
  }
  if (!calma) {
    const orden = [1, 3, 2, 4, 3, 2, 4, 3]; for (let k = 0; k < 8; k++) if (k % 4 !== 3 || n % 2) l.push({ voz: 'marimba', t: k / 2, midi: acorde[orden[k]!]! + 12, dura: .5, fuerza: .3 + (k % 4 === 0 ? .15 : 0) });
    for (const t of [0, 2]) l.push({ voz: 'pulso', t, midi: 36, dura: .3, fuerza: t ? .4 : .55 }); for (let k = 1; k < 8; k += 2) l.push({ voz: 'pulso', t: k / 2, midi: 90, dura: .1, fuerza: .22 + (k % 4 === 3 ? .12 : 0) });
    if (n % 4 < 2) l.push({ voz: 'flauta', t: n % 4 ? 0 : 1, midi: cercana(n % 4 ? 74 : 78, acorde), dura: n % 4 ? 3.4 : 2.6, fuerza: .5 });
  }
  return l;
}
/** Nota del acorde más cercana, en cualquier octava. */
function cercana(m: number, acorde: number[]) { let mejor = m, d = 99; for (const a of acorde.slice(1)) for (let o = -24; o <= 36; o += 12) if (Math.abs(a + o - m) < d) { d = Math.abs(a + o - m); mejor = a + o; } return mejor; }

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
export class Musica {
  private capas = {} as Record<Voz, GainNode>; private filtro: BiquadFilterNode; private n = 0; private sig = 0; private animo: Animo = 'claro';
  constructor(private c: BaseAudioContext, salida: AudioNode, eco: AudioNode, private ruido: AudioBuffer, private semilla: number) {
    this.filtro = new BiquadFilterNode(c, { type: 'lowpass', frequency: 5200, Q: .3 }); this.filtro.connect(salida); const envio = new GainNode(c, { gain: .4 }); this.filtro.connect(envio).connect(eco);
    for (const v of Object.keys(ENTRADA) as Voz[]) { this.capas[v] = new GainNode(c, { gain: ENTRADA[v] ? 0 : 1 }); this.capas[v].connect(this.filtro); }
  }
  estado(pob: number, animo: Animo, noche: number, pausa: boolean) {
    const t = this.c.currentTime; this.animo = animo; for (const v of Object.keys(ENTRADA) as Voz[]) { const x = !ENTRADA[v] ? 1 : Math.max(0, Math.min(1, (pob - ENTRADA[v]) / (ENTRADA[v] * .25))); this.capas[v].gain.setTargetAtTime(x * (noche > .5 && (v === 'pulso' || v === 'marimba') ? .45 : 1) * (pausa && v === 'pulso' ? 0 : 1), t, 1.5); }
    this.filtro.frequency.setTargetAtTime(pausa ? 1500 : animo === 'sombrio' ? 2300 : noche > .5 ? 3200 : 5200, t, .8);
  }
  /** Programa lo que falta hasta `hasta`, en segundos del contexto. */
  programar(hasta: number) {
    if (this.sig < this.c.currentTime) this.sig = this.c.currentTime + .1;
    while (this.sig < hasta) { for (const x of compas(this.n, this.semilla, this.animo)) if (this.capas[x.voz].gain.value > .01 || !ENTRADA[x.voz]) this.tocar(x, Math.max(this.c.currentTime, this.sig + x.t * SEG)); this.n++; this.sig += TIEMPOS * SEG; }
  }
  private osc(type: OscillatorType, f: number, t: number, fin: number, a: AudioNode, detune = 0) { const o = new OscillatorNode(this.c, { type, frequency: f, detune }); o.connect(a); o.start(t); o.stop(fin); return o; }
  private tocar(x: Nota, t: number) {
    const f = hz(x.midi), d = x.dura * SEG, g = new GainNode(this.c, { gain: 0 }), s = this.capas[x.voz], v = x.fuerza, golpe = (nivel: number, cae: number) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(nivel * v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + cae); };
    if (x.voz === 'colchon') { const p = new BiquadFilterNode(this.c, { type: 'lowpass', frequency: 750, Q: .5 }); p.connect(g).connect(s); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.085 * v, t + 1.3); g.gain.setValueAtTime(.085 * v, t + d - .2); g.gain.linearRampToValueAtTime(0, t + d + 1.8); p.frequency.setValueAtTime(500, t); p.frequency.linearRampToValueAtTime(950, t + d * .6); for (const q of [-6, 6]) this.osc('sawtooth', f, t, t + d + 1.9, p, q); }
    else if (x.voz === 'kalimba') { const pan = new StereoPannerNode(this.c, { pan: (x.midi % 7 - 3) * .13 }); g.connect(pan).connect(s); golpe(.24, 2); this.osc('sine', f, t, t + 2.1, g); const h = new GainNode(this.c, { gain: 0 }); h.gain.setValueAtTime(.3, t); h.gain.exponentialRampToValueAtTime(.001, t + .22); h.connect(g); this.osc('sine', f * 3.01, t, t + .25, h); }
    else if (x.voz === 'marimba') { g.connect(s); golpe(.15, .55); this.osc('sine', f, t, t + .6, g); const h = new GainNode(this.c, { gain: 0 }); h.gain.setValueAtTime(.35, t); h.gain.exponentialRampToValueAtTime(.001, t + .06); h.connect(g); this.osc('sine', f * 3.98, t, t + .08, h); }
    else if (x.voz === 'bajo') { g.connect(s); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.26 * v, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + d + .3); this.osc('triangle', f, t, t + d + .35, g); this.osc('sine', f * 2, t, t + d + .35, g); }
    else if (x.voz === 'flauta') { g.connect(s); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1 * v, t + .35); g.gain.setValueAtTime(.1 * v, t + d - .5); g.gain.linearRampToValueAtTime(0, t + d + .3); const o = this.osc('triangle', f, t, t + d + .35, g), vib = new GainNode(this.c, { gain: 0 }); vib.gain.setValueAtTime(0, t + .5); vib.gain.linearRampToValueAtTime(9, t + 1.4); vib.connect(o.detune); this.osc('sine', 4.8, t, t + d + .35, vib); }
    else if (x.midi < 60) { g.connect(s); golpe(.34, .28); const o = this.osc('sine', 105, t, t + .3, g); o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(48, t + .09); }
    else { const p = new BiquadFilterNode(this.c, { type: 'highpass', frequency: 6500 }), b = new AudioBufferSourceNode(this.c, { buffer: this.ruido }); b.connect(p).connect(g).connect(s); golpe(.12, .07); b.start(t, (x.t * .7) % 2, .1); }
  }
}
