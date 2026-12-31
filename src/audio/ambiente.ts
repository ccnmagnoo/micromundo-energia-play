// Sonido de fondo según el estado: mar, viento, lluvia, aves, grillos, tráfico, industria y las centrales cercanas.
export type Familia = 'fosil' | 'aspas' | 'agua' | 'vapor' | 'electrico';
export type Estado = { pob: number; alegria: number; entorno: number; noche: number; viento: number; cielo: string; ola: number; /** Parte de la demanda cubierta con humo, de 0 a 1. */ fosil: number; zoom: number; pausa: boolean; cerca: Partial<Record<Familia, { g: number; pan: number }>> };
export const FAMILIA: Record<string, Familia> = { carbon: 'fosil', diesel: 'fosil', ciclo: 'fosil', biomasa: 'fosil', eolica: 'aspas', eolicaMarina: 'aspas', hidro: 'agua', bombeo: 'agua', undimotriz: 'agua', geotermia: 'vapor', nuclear: 'vapor', solar: 'electrico', csp: 'electrico', bateria: 'electrico' };
const lim = (x: number) => Math.max(0, Math.min(1, x));
type Capa = { g: GainNode; pan?: StereoPannerNode; filtro?: BiquadFilterNode };

export class Ambiente {
  private capas: Record<string, Capa> = {}; private e: Estado | null = null; private ave = 0; private grillo = 0; private gota = 0; private trueno = 0;
  constructor(private c: BaseAudioContext, private salida: AudioNode, private eco: AudioNode, private ruido: AudioBuffer) {
    this.soplo('mar', 'lowpass', 480, .4, .13); this.soplo('viento', 'bandpass', 420, .9, .19, false, 1200); this.soplo('lluvia', 'bandpass', 480, .4, .07, false, 1100); this.soplo('trafico', 'lowpass', 170, .5); this.soplo('industria', 'lowpass', 120, 1);
    this.tono('industria', 50, 'sawtooth', .05);
    this.soplo('fosil', 'lowpass', 210, 1.2, 0, true); this.tono('fosil', 41, 'triangle', .3); this.soplo('aspas', 'bandpass', 300, 1.4, .9, true); this.soplo('agua', 'bandpass', 650, .5, .21, true, 1500); this.soplo('vapor', 'bandpass', 700, .6, .16, true, 1400); this.soplo('electrico', 'bandpass', 3000, 3, 0, true); this.tono('electrico', 100, 'triangle', .35); this.tono('electrico', 200, 'sine', .2);
  }
  /** Ruido filtrado en bucle; `vaiven` son los hercios de una ola lenta sobre el volumen y `techo` corta los agudos, que cansan como siseo. */
  private soplo(n: string, type: BiquadFilterType, frequency: number, Q: number, vaiven = 0, lado = false, techo = 0) {
    const c = this.c, g = new GainNode(c, { gain: 0 }), filtro = new BiquadFilterNode(c, { type, frequency, Q }), b = new AudioBufferSourceNode(c, { buffer: this.ruido, loop: true }), pan = lado ? new StereoPannerNode(c) : undefined, m = new GainNode(c, { gain: vaiven ? .65 : 1 }); b.connect(filtro); if (techo) filtro.connect(new BiquadFilterNode(c, { type: 'lowpass', frequency: techo, Q: .3 })).connect(new BiquadFilterNode(c, { type: 'lowpass', frequency: techo * 1.6, Q: .3 })).connect(m); else filtro.connect(m); m.connect(g); if (pan) g.connect(pan).connect(this.salida); else g.connect(this.salida); b.start(0, Object.keys(this.capas).length * .37 % 3);
    if (vaiven) { const o = new OscillatorNode(c, { frequency: vaiven }), p = new GainNode(c, { gain: .35 }); o.connect(p).connect(m.gain); o.start(); } this.capas[n] = { g, filtro, ...pan && { pan } };
  }
  private tono(n: string, frequency: number, type: OscillatorType, nivel: number) { const o = new OscillatorNode(this.c, { type, frequency }), g = new GainNode(this.c, { gain: nivel * .3 }); o.connect(g).connect(this.capas[n]!.g); o.start(); }
  estado(e: Estado) {
    this.e = e; const t = this.c.currentTime, q = e.pausa ? .45 : 1, z = .6 + .4 * lim((e.zoom - .8) / 1.4), va = (n: string, v: number, k = 1.2) => this.capas[n]!.g.gain.setTargetAtTime(v * q, t, k);
    va('mar', (.06 + .07 * lim(e.ola)) * (1.3 - .5 * z)); va('viento', .02 + .16 * lim((e.viento - 3) / 18)); this.capas.viento!.filtro!.frequency.setTargetAtTime(280 + e.viento * 26, t, 2);
    va('lluvia', e.cielo === 'tormenta' ? .1 : e.cielo === 'lluvia' ? .05 : 0, 2); va('trafico', .25 * lim(e.pob / 70000) ** .6 * z * (1 - .55 * e.noche)); va('industria', .17 * lim(e.fosil) * lim(.3 + e.pob / 30000) * z);
    const n = { fosil: .27, aspas: .3, agua: .16, vapor: .1, electrico: .12 }; for (const f of Object.keys(n) as Familia[]) { const x = e.cerca[f]; va(f, (x?.g ?? 0) * n[f], .4); this.capas[f]!.pan!.pan.setTargetAtTime(x?.pan ?? 0, t, .3); }
  }
  /** Sonidos sueltos: se llama varias veces por segundo. */
  programar() {
    const e = this.e, t = this.c.currentTime; if (!e || e.pausa) return; const mal = e.cielo === 'lluvia' || e.cielo === 'tormenta' || e.cielo === 'nieve';
    if (t > this.ave) { const vida = lim((e.entorno - 25) / 60) * (1 - e.noche) * (mal ? .1 : 1); this.ave = t + 1.2 + Math.random() * 5 / Math.max(.15, vida); if (vida > .08) this.trino(t + .05, vida); }
    if (t > this.grillo) { this.grillo = t + .9 + Math.random() * 1.6; if (e.noche > .6 && !mal && e.entorno > 35) this.cri(t + .05); }
    const gotas = e.cielo === 'tormenta' ? 16 : e.cielo === 'lluvia' ? 9 : 0; if (!gotas) this.gota = t + 1.5; else for (this.gota = Math.max(this.gota, t); this.gota < t + .4; this.gota += -Math.log(1 - Math.random() * .98) / gotas) this.cae(this.gota + .02);
    if (e.cielo !== 'tormenta') this.trueno = t + 2 + Math.random() * 6; else if (t > this.trueno) { this.trueno = t + 9 + Math.random() * 16; this.retumbo(t + .05); }
  }
  private suelto(nivel: number, pan: number) { const g = new GainNode(this.c, { gain: 0 }), p = new StereoPannerNode(this.c, { pan }), s = new GainNode(this.c, { gain: nivel }); g.connect(p).connect(s).connect(this.salida); s.connect(this.eco); return g; }
  private trino(t: number, vida: number) {
    const g = this.suelto(.05 * (.5 + vida * .5), Math.random() * 1.6 - .8), base = 2300 + Math.random() * 1700, n = 2 + Math.floor(Math.random() * 5), o = new OscillatorNode(this.c, { type: 'sine', frequency: base }), sube = Math.random() < .5 ? 1.22 : .84; o.connect(g); o.start(t);
    for (let k = 0; k < n; k++) { const a = t + k * .13, f = base * (1 + (Math.random() - .5) * .12); o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f * sube, a + .07); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(1, a + .015); g.gain.linearRampToValueAtTime(0, a + .09); } o.stop(t + n * .13 + .1);
  }
  /** Una gota: tono corto que cae, como sobre hojas o un charco. */
  private cae(t: number) { const g = this.suelto(.006 + Math.random() * .016, Math.random() * 1.8 - .9), f = 520 + Math.random() ** 2 * 1100, o = new OscillatorNode(this.c, { type: 'sine', frequency: f }); o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + .07); o.frequency.setValueAtTime(f * 1.25, t); o.frequency.exponentialRampToValueAtTime(f, t + .04); o.start(t); o.stop(t + .08); }
  private cri(t: number) { const g = this.suelto(.012, Math.random() * 1.4 - .7), o = new OscillatorNode(this.c, { type: 'sine', frequency: 4300 + Math.random() * 300 }); o.connect(g); o.start(t); for (let k = 0; k < 6; k++) { const a = t + k * .055; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(1, a + .01); g.gain.linearRampToValueAtTime(0, a + .035); } o.stop(t + .4); }
  private retumbo(t: number) { const g = this.suelto(.55, Math.random() - .5), f = new BiquadFilterNode(this.c, { type: 'lowpass', frequency: 190 }), b = new AudioBufferSourceNode(this.c, { buffer: this.ruido }); b.connect(f).connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .12); g.gain.linearRampToValueAtTime(.35, t + .6); g.gain.linearRampToValueAtTime(.6, t + .9); g.gain.exponentialRampToValueAtTime(.001, t + 3.4); f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(70, t + 3); b.start(t, 0, 3.5); }
}
