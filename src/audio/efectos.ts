// Efectos cortos de la interfaz, en la misma tonalidad de la música para que no choquen.
export type Efecto = 'clic' | 'elegir' | 'construir' | 'mejora' | 'retirar' | 'moneda' | 'error' | 'listo' | 'alerta' | 'evento' | 'pregunta' | 'acierto' | 'fallo' | 'victoria' | 'derrota';
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
export const EFECTOS: Efecto[] = ['clic', 'elegir', 'construir', 'mejora', 'retirar', 'moneda', 'error', 'listo', 'alerta', 'evento', 'pregunta', 'acierto', 'fallo', 'victoria', 'derrota'];
export function tocar(c: BaseAudioContext, salida: AudioNode, eco: AudioNode, ruido: AudioBuffer, e: Efecto, t = c.currentTime + .005) {
  const bus = new GainNode(c, { gain: 1 }), envio = new GainNode(c, { gain: .25 }); bus.connect(salida); bus.connect(envio).connect(eco);
  const nota = (m: number, a: number, cae: number, v: number, type: OscillatorType = 'sine', hasta = m) => { const o = new OscillatorNode(c, { type, frequency: hz(m) }), g = new GainNode(c, { gain: 0 }), i = t + a; o.connect(g).connect(bus); g.gain.setValueAtTime(0, i); g.gain.linearRampToValueAtTime(v, i + .005); g.gain.exponentialRampToValueAtTime(.0001, i + cae); if (hasta !== m) { o.frequency.setValueAtTime(hz(m), i); o.frequency.exponentialRampToValueAtTime(hz(hasta), i + cae * .7); } o.start(i); o.stop(i + cae + .02); };
  const golpe = (a: number, f: number, cae: number, v: number, type: BiquadFilterType = 'bandpass') => { const b = new AudioBufferSourceNode(c, { buffer: ruido }), p = new BiquadFilterNode(c, { type, frequency: f, Q: 1.2 }), g = new GainNode(c, { gain: 0 }), i = t + a; b.connect(p).connect(g).connect(bus); g.gain.setValueAtTime(v, i); g.gain.exponentialRampToValueAtTime(.0001, i + cae); b.start(i, a % 1, cae + .02); };
  const campana = (m: number, a: number, v: number, cae = .9) => { nota(m, a, cae, v); nota(m + 19, a, cae * .3, v * .22); };
  ({
    clic: () => { nota(81, 0, .05, .09); golpe(0, 2600, .02, .09); }, elegir: () => { nota(74, 0, .12, .13, 'triangle'); nota(78, .05, .16, .11, 'triangle'); },
    construir: () => { for (const [a, m] of [[0, 45], [.13, 47], [.26, 50]] as const) { golpe(a, 1500, .06, .4); nota(m, a, .16, .34, 'triangle', m - 7); } campana(74, .42, .15); campana(81, .5, .12); },
    mejora: () => [74, 78, 81, 86].forEach((m, k) => campana(m, k * .075, .14)), retirar: () => { golpe(0, 500, .5, .5, 'lowpass'); nota(50, 0, .5, .3, 'triangle', 33); golpe(.12, 900, .25, .18); },
    moneda: () => { campana(88, 0, .1, .4); campana(93, .07, .11, .7); }, error: () => { nota(52, 0, .14, .2, 'triangle'); nota(49, .12, .24, .2, 'triangle'); }, listo: () => { campana(69, 0, .13); campana(74, .11, .13); campana(78, .22, .14, 1.2); },
    alerta: () => { for (const a of [0, .24]) { nota(71, a, .2, .17, 'triangle'); nota(65, a, .2, .11, 'triangle'); } }, evento: () => { campana(62, 0, .17, 1.4); campana(69, .16, .17, 1.4); campana(67, .34, .17, 1.8); }, pregunta: () => { campana(74, 0, .13); campana(76, .13, .12); campana(81, .28, .14, 1.3); },
    acierto: () => [74, 78, 81, 86, 90].forEach((m, k) => campana(m, k * .09, .14)), fallo: () => { campana(66, 0, .13, .6); campana(64, .16, .13, .9); },
    victoria: () => { [62, 66, 69, 74, 78, 81, 86].forEach((m, k) => campana(m, k * .13, .15, 1.8)); for (const m of [50, 57, 62, 66, 69]) nota(m, .95, 3.2, .09, 'triangle'); }, derrota: () => [69, 66, 62, 59, 54].forEach((m, k) => campana(m, k * .28, .15, 1.6)),
  } satisfies Record<Efecto, () => void>)[e]();
}
