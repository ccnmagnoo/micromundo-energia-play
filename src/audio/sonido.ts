// Mezcla y ajustes del sonido. El navegador solo permite sonar después del primer toque o tecla.
import { rng } from '../sim/terreno.ts';
import { Ambiente, type Estado } from './ambiente.ts';
import { tocar, type Efecto } from './efectos.ts';
import { Musica } from './musica.ts';

export type Canal = 'musica' | 'ambiente' | 'efectos';
export type Ajustes = Record<Canal, number> & { mudo: boolean };
const CLAVE = 'micromundo-energia-play:sonido', BASE: Ajustes = { musica: .6, ambiente: .6, efectos: .7, mudo: false }, NIVEL: Record<Canal, number> = { musica: 1.5, ambiente: 1.1, efectos: 1 };

/** Ruido rosado de tres segundos y sala corta, hechos una vez y compartidos. */
export function mezcla(c: BaseAudioContext) {
  const r = rng(5), n = c.sampleRate * 3, ruido = c.createBuffer(1, n, c.sampleRate), x = ruido.getChannelData(0); let a = 0, b = 0, d = 0; for (let k = 0; k < n; k++) { const w = r() * 2 - 1; a = .997 * a + w * .03; b = .963 * b + w * .075; d = .57 * d + w * .3; x[k] = (a + b + d + w * .1) * .9; }
  const union = Math.floor(c.sampleRate * .1); for (let k = 0; k < union; k++) { const f = k / union; x[n - union + k] = x[n - union + k]! * (1 - f) + x[k]! * f; } // El bucle empalma sin chasquido.
  const s = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate); for (let q = 0; q < 2; q++) { const y = s.getChannelData(q); let lp = 0; for (let k = 0; k < y.length; k++) { const v = k / y.length; lp += ((r() * 2 - 1) - lp) * (.55 - .4 * v); y[k] = lp * (1 - v) ** 2.6; } }
  const final = new DynamicsCompressorNode(c, { threshold: -14, ratio: 5, knee: 10, attack: .004, release: .25 }), general = new GainNode(c, { gain: 1 }), eco = new ConvolverNode(c, { buffer: s }); general.connect(final).connect(c.destination);
  const canal = (): { bus: GainNode; eco: GainNode } => { const bus = new GainNode(c, { gain: 0 }), e = new GainNode(c, { gain: 0 }); bus.connect(general); e.connect(eco); return { bus, eco: e }; }; const regreso = new GainNode(c, { gain: .6 }); eco.connect(regreso).connect(general);
  return { ruido, general, canales: { musica: canal(), ambiente: canal(), efectos: canal() } satisfies Record<Canal, unknown> };
}
export type Mezcla = ReturnType<typeof mezcla>;
export function aplicar(m: Mezcla, a: Ajustes, t: number, k = .08) { for (const n of ['musica', 'ambiente', 'efectos'] as const) for (const g of [m.canales[n].bus, m.canales[n].eco]) g.gain.setTargetAtTime(a[n] ** 1.6 * NIVEL[n], t, k); m.general.gain.setTargetAtTime(a.mudo ? 0 : 1, t, k); }

export class Sonido {
  ajustes: Ajustes = { ...BASE }; private c: AudioContext | null = null; private m: Mezcla | null = null; private musica: Musica | null = null; private ambiente: Ambiente | null = null; private ultimo = 0; private e: Estado | null = null;
  constructor(private semilla: number) {
    try { const g = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Ajustes>; for (const k of ['musica', 'ambiente', 'efectos'] as const) if (typeof g[k] === 'number' && g[k] >= 0 && g[k] <= 1) this.ajustes[k] = g[k]; this.ajustes.mudo = g.mudo === true; } catch { /* sin almacenamiento */ }
    const despertar = () => this.iniciar(); for (const n of ['pointerup', 'keydown', 'click']) addEventListener(n, despertar, { capture: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.c?.suspend(); else void this.c?.resume(); });
  }
  get activo() { return this.c?.state === 'running'; }
  private iniciar() {
    if (this.c) { if (this.c.state === 'suspended' && !document.hidden) void this.c.resume(); return; }
    try { this.c = new AudioContext({ latencyHint: 'playback' }); } catch { return; } const c = this.c, m = this.m = mezcla(c); aplicar(m, this.ajustes, c.currentTime, .6);
    this.musica = new Musica(c, m.canales.musica.bus, m.canales.musica.eco, m.ruido, this.semilla); this.ambiente = new Ambiente(c, m.canales.ambiente.bus, m.canales.ambiente.eco, m.ruido); if (this.e) this.estado(this.e);
    setInterval(() => { if (c.state !== 'running') return; this.musica!.programar(c.currentTime + 1.6); this.ambiente!.programar(); }, 250);
  }
  estado(e: Estado) { this.e = e; if (!this.c) return; this.ambiente!.estado(e); this.musica!.estado(e.pob, e.alegria < 32 || e.entorno < 35 ? 'sombrio' : 'claro', e.noche, e.pausa); }
  /** `suave` cede el paso a otro efecto que acaba de sonar. */
  efecto(e: Efecto, suave = false) { const c = this.c; if (!c || c.state !== 'running' || this.ajustes.mudo || !this.ajustes.efectos) return; const t = c.currentTime; if (suave && t - this.ultimo < .5) return; this.ultimo = t; tocar(c, this.m!.canales.efectos.bus, this.m!.canales.efectos.eco, this.m!.ruido, e); }
  ajustar(a: Partial<Ajustes>) { Object.assign(this.ajustes, a); try { localStorage.setItem(CLAVE, JSON.stringify(this.ajustes)); } catch { /* sin almacenamiento */ } if (this.c) aplicar(this.m!, this.ajustes, this.c.currentTime); }
}
