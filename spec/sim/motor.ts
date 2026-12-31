// Motor de referencia: puro, determinista, sin DOM ni Three.js. 1 paso = 1 día (24 horas internas).
import { readFileSync } from 'node:fs';
const j = (f: string) => JSON.parse(readFileSync(new URL(`../config/${f}.json`, import.meta.url), 'utf8'));
export const C = j('centrales'), M = j('mejoras'), K = j('clima'), DIF = j('dificultad'), MOD = j('modos'), B = j('base');
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export type Unidad = { tipo: string; listaDia: number; carga: number; };
export class Partida {
  dia = 0; dinero: number; pob = B.poblacionInicial; alegria = B.indiceInicial.alegria; entorno = B.indiceInicial.entorno;
  us: Unidad[] = []; mej: Record<string, number> = {}; cielo = 'despejado'; viento = 7; ola = 0.4;
  h: any = { limpia: 0, fallo: 0, ingreso: 0, costo: 0, demanda: 0, falloMax: 0 }; hist: any[] = []; malos = 0; fin = ''; r: () => number; d: any; bien = 0; ganoDia = -1;
  dif: string;
  modo: any;
  constructor(dif: string, seed = 1, modo = 'general') { this.dif = dif; const m = this.modo = MOD[modo]; if (!m.grados.includes(dif)) throw new Error(`El modo ${modo} no ofrece el grado ${dif}`); const b = DIF[dif]; this.d = { ...b, metaAnio: m.metaAnio ?? b.metaAnio, ingresos: b.ingresos * m.escalaIngresos, metaLimpia: b.metaLimpia * m.escalaMetaLimpia, metaPoblacion: Math.round(b.metaPoblacion * m.escalaMetaPoblacion) }; this.dinero = this.d.dineroInicial; this.r = rng(seed); for (const [t, n] of Object.entries(B.centralesIniciales) as [string, number][]) for (let i = 0; i < n; i++) this.us.push({ tipo: t, listaDia: 0, carga: 0 }); }
  get anio() { return this.dia / (B.diasEstacion * 4); }
  get est() { return K.estaciones[Math.floor(this.dia / B.diasEstacion) % 4]; }
  n(k: string) { return this.mej[k] ?? 0; }
  cuenta(t: string) { return this.us.filter(u => u.tipo === t).length; }
  capex(t: string) { return C[t].capex * this.d.capex * Math.max(0.4, (1 - C[t].aprendizajeAnual) ** this.anio); }
  disponible(t: string) { return (!this.modo.centrales || this.modo.centrales.includes(t)) && this.pob >= C[t].desbloqueoPob * this.modo.escalaDesbloqueo; }
  puede(t: string) { const c = C[t]; return this.disponible(t) && (c.maxUnidades === null || this.cuenta(t) < c.maxUnidades) && this.dinero >= this.capex(t); }
  construir(t: string) { if (!this.puede(t)) return false; this.dinero -= this.capex(t); this.us.push({ tipo: t, listaDia: this.dia + C[t].diasObra, carga: (C[t].mwh ?? (t === 'hidro' ? C[t].mw * 96 : C[t].mw * 8)) * 0.5 }); return true; }
  retirar(t: string) { const i = this.us.findIndex(u => u.tipo === t); if (i >= 0) this.us.splice(i, 1); }
  costoMej(k: string) { return (M[k].costoFijo + M[k].costoHab * this.pob) * this.d.capex; }
  mejorar(k: string) { const c = this.costoMej(k); if ((this.modo.mejoras && !this.modo.mejoras.includes(k)) || this.pob < M[k].desbloqueoPob * this.modo.escalaDesbloqueo || this.n(k) >= M[k].niveles || this.dinero < c) return false; this.dinero -= c; this.mej[k] = this.n(k) + 1; return true; }
  co2tax() { return this.d.impuestoCO2Inicial + this.d.impuestoCO2Anual * this.anio; } // cr por t
  usos() { const k = B.kwHab, n = (x: string) => this.n(x), g = (1 + this.d.demandaAnual) ** this.anio;
    return { ilum: k.iluminacion * (1 - .20 * n('led')) * g, clim: k.climatizacion * (1 - .13 * n('aislamiento')) * (1 - .12 * n('bombasCalor')) * g, eq: k.equipos * (1 - .13 * n('equipos')) * g, ind: k.industria * (1 - .12 * n('industria')) * g,
      transp: B.transporteKwHab * (1 - .12 * n('transporte')), ev: .30 * n('autosElec') }; }
  demandaMedia(fClim = 1) { const u = this.usos(); return this.pob / 1000 * (u.ilum + u.clim * fClim + u.eq + u.ind + u.transp * u.ev * (1 - B.ahorroElectrico)) / (1 - B.perdidasRed + .02 * this.n('redIntel')); }
  clima() { const e = this.est; if (this.r() > K.persistencia) { const p = K.probCielo[e], v = this.d.volatilidadClima; let ps = Object.entries(p).map(([k, x]: any) => [k, (k === 'despejado' || k === 'parcial') ? x : x * v]) as [string, number][]; const s = ps.reduce((a, b) => a + b[1], 0); let q = this.r() * s; for (const [k, x] of ps) { q -= x; if (q <= 0) { this.cielo = k; break; } } }
    const ruido = (this.r() + this.r() + this.r()) / 1.5 - 1; this.viento = Math.max(0, .45 * this.viento + .55 * K.vientoMedio[e] * (1 + 1.0 * this.d.volatilidadClima * ruido)); if (this.cielo === 'tormenta') this.viento = Math.max(this.viento, 14 + 14 * this.r()); this.ola = .7 * this.ola + .3 * Math.min(1, this.viento / 13); }
  fv(h: number) { const [a, b] = K.horasSol[this.est]; return h <= a || h >= b ? 0 : Math.sin(Math.PI * (h - a) / (b - a)); }
  eol(v: number) { const c = K.vientoCurva; return v < c.arranque || v > c.corte ? 0 : Math.min(1, ((v - c.arranque) / (c.nominal - c.arranque)) ** 2); }
  paso() {
    if (this.fin && this.fin !== 'victoria') return; this.clima();
    const act = this.us.filter(u => u.listaDia <= this.dia), cielo = K.cielo[this.cielo], fc = K.climatizacion[this.est], base = this.demandaMedia(fc), pen = 1 - .20 * this.n('captura'), tax = this.co2tax();
    const g: Record<string, number> = {}; let D = 0, F = 0, vert = 0, fMax = 0; const suma = (t: string, x: number) => g[t] = (g[t] ?? 0) + x;
    const lluvia = cielo.lluvia; for (const u of act) if (u.tipo === 'hidro') u.carga = Math.min(C.hidro.mw * 96, u.carga + C.hidro.mw * 24 * (.32 + .45 * lluvia));
    const alm = act.filter(u => C[u.tipo].tipo === 'almacen');
    const desp = act.filter(u => C[u.tipo].tipo === 'despachable').sort((a, b) => cv(a) - cv(b)); function cv(u: Unidad) { return C[u.tipo].combustibleMWh + tax * C[u.tipo].co2KgMWh / 1000; }
    for (let h = 0; h < 24; h++) {
      let perf = B.perfilHora[h]; perf = 1 + (perf - 1) * (1 - .06 * 2.5 * this.n('redIntel')); const d = base * perf; let q = d; D += d;
      const v = this.viento * (1 + .15 * Math.sin(h / 3.8)), s = this.fv(h);
      const techo = .15 * this.n('techosSolares') * this.pob / 1000 * s * cielo.solar; suma('techos', techo); q -= techo;
      for (const u of act) { const c = C[u.tipo]; let p = 0; if (u.tipo === 'solar') p = c.mw * s * cielo.solar; if (u.tipo === 'eolica') p = c.mw * this.eol(v); if (u.tipo === 'eolicaMarina') p = c.mw * this.eol(v * 1.15); if (u.tipo === 'undimotriz') p = c.mw * this.ola ** 1.5; if (p) { suma(u.tipo, p); q -= p; } if (c.tipo === 'csp') u.carga = Math.min(c.mw * 8, u.carga + c.mw * 2.0 * s * cielo.csp); }
      // base firme limpia, luego embalses y almacenamiento reservados para la punta, luego fósil
      const limpios = desp.filter(u => C[u.tipo].co2KgMWh < 100), sucios = desp.filter(u => C[u.tipo].co2KgMWh >= 100);
      for (const u of limpios) { const c = C[u.tipo], p = Math.max(c.mw * c.minCarga, Math.min(c.mw, Math.max(0, q))); suma(u.tipo, p); q -= p; }
      for (const u of act) if (C[u.tipo].tipo === 'csp' || u.tipo === 'hidro') { const p = Math.min(C[u.tipo].mw, u.carga, Math.max(0, q)); u.carga -= p; suma(u.tipo, p); q -= p; }
      if (q < 0) { for (const a of alm) { const c = C[a.tipo], p = Math.min(c.mw, -q, (c.mwh - a.carga) / c.eficiencia); if (p > 0) { a.carga += p * c.eficiencia; q += p; } } vert += Math.max(0, -q); q = 0; }
      for (const a of alm) { const p = Math.min(C[a.tipo].mw, a.carga, q); a.carga -= p; q -= p; }
      for (const u of sucios) { const c = C[u.tipo], p = Math.min(c.mw * (c.aire >= .2 && u.tipo !== 'biomasa' ? pen : 1), Math.max(0, q)); suma(u.tipo, p); q -= p; }
      F += Math.max(0, q); fMax = Math.max(fMax, q / d);
    }
    let co2 = 0, aire = 0, costo = 0; for (const [t, e] of Object.entries(g)) { if (t === 'techos') continue; const c = C[t], fos = ['carbon', 'diesel', 'ciclo'].includes(t); co2 += e * c.co2KgMWh * (fos ? 1 - .85 * this.n('captura') : 1); aire += e * c.aire * (1 - .30 * this.n('filtros')); costo += e * c.combustibleMWh; }
    for (const u of act) costo += C[u.tipo].opexDia; costo += co2 / 1000 * tax + B.serviciosHabDia * this.pob * (this.pob / 20000) ** B.serviciosExp;
    const U = this.usos(), tr = U.transp * this.pob / 1000 * 24 * (1 - U.ev), co2T = tr * B.transporteCO2KgMWh; const hab = this.pob;
    const iAire = Math.min(1, (aire + tr * B.transporteAire) / (hab / 1000 * 24 * B.aireRef)), iCO2 = Math.min(1, (co2 + co2T) / (hab * B.co2RefKgHabDia)), eco = this.us.reduce((s, u) => s + C[u.tipo].eco, 0), iEco = Math.min(1, eco / B.ecoRef);
    const w = B.pesosEntorno, At = Math.min(100, 100 - w.aire * iAire - w.co2 * iCO2 - w.eco * iEco + 3 * this.n('parques')); this.entorno += (At - this.entorno) * B.inerciaEntorno;
    const mwT = Math.max(1, act.reduce((s, u) => s + C[u.tipo].mw, 0)); const rech = act.reduce((s, u) => { const c = C[u.tipo], edad = (this.dia - u.listaDia) / 24; return s + c.rechazo * Math.min(B.fatigaMax, Math.max(.3, 1 + c.fatigaAnual * edad)) * c.mw / mwT; }, 0) * 1.6;
    const fallo = F / D, mejA = Object.entries(this.mej).reduce((s, [k, n]) => s + M[k].alegria * n, 0); const St = Math.max(0, Math.min(100, B.alegriaBase + B.pesoEntornoEnAlegria * (this.entorno - 60) - this.d.sensibilidadSocial * (rech + 220 * fallo) + Math.min(B.alegriaMejorasMax, mejA))); this.alegria += (St - this.alegria) * B.inerciaAlegria;
    const mad = 1 + Math.min(B.madurezMax, B.madurezAnual * this.anio); const ingreso = this.d.ingresos * ((D - F) * B.tarifaMWh + hab * B.impuestoHabDia * (.4 + 1.2 * this.alegria / 100) * (.6 + .8 * this.entorno / 100) * mad);
    this.dinero += ingreso - costo; if (this.dinero < 0) this.dinero += this.dinero * this.d.interesAnual / 24;
    this.pob = Math.max(500, this.pob * (1 + B.crecimientoDia * this.modo.escalaCrecimiento * (this.alegria - 40) / 60 * (1 - this.pob / B.poblacionMax)) );
    const gen = Object.values(g).reduce((a, b) => a + b, 0), foss = (g.carbon ?? 0) + (g.diesel ?? 0) + (g.ciclo ?? 0); this.h = { limpia: 1 - foss / Math.max(1, D - F), fallo, falloMax: fMax, ingreso, costo, demanda: D / 24, vert: vert / Math.max(1, gen), g }; this.hist.push({ dia: this.dia, pob: this.pob, dinero: this.dinero, S: this.alegria, A: this.entorno, ...this.h });
    this.dia++;
    const mal = this.dinero < -this.d.deudaMax || this.alegria < B.derrota.alegria || this.entorno < B.derrota.entorno; this.malos = mal ? this.malos + 1 : 0; if (this.malos >= B.derrota.dias && this.modo.derrota) this.fin = this.dinero < -this.d.deudaMax ? 'quiebra' : this.alegria < B.derrota.alegria ? 'revocatoria' : 'colapso ambiental';
    const u = this.hist.slice(-24), limpiaA = u.reduce((s, x) => s + x.limpia, 0) / u.length; const ok = this.pob >= this.d.metaPoblacion && limpiaA >= this.d.metaLimpia && this.alegria >= this.d.metaIndice && this.entorno >= this.d.metaIndice && this.dinero >= 0; this.bien = ok ? this.bien + 1 : 0; if (this.bien >= 24 && this.ganoDia < 0 && this.anio <= this.d.metaAnio) { this.ganoDia = this.dia; }
  }
}
