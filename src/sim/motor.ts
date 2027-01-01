// Motor del juego: determinista, sin DOM ni Three.js. Avanza por horas y cierra índices, caja y población cada día.
import { B, C, DIF, EV, K, M, MOD, PREGUNTAS, REGLAS, metaEficiencia } from './datos.ts';
import type { Dificultad, Modo } from '../config/esquema.ts';
import { despachar, type Hora, type Orden, type Unidad } from './despacho.ts';
import { estacion, siguienteTiempo, sol, vientoHora, type Tiempo } from './clima.ts';
import type { Ajuste } from './ajuste.ts';
import { diasEvento, golpea, sortear, type Evento, type Respuesta, type TipoEvento } from './eventos.ts';
import { elegirPregunta } from './preguntas.ts';
import { buscarSitio, distanciaCiudad, fraccionTerreno, huella, revisar, type Mapa, type Sitio } from './mapa.ts';

export type Accion = { a: 'construir'; tipo: string; sitio: Sitio | null } | { a: 'mejorar'; tipo: string } | { a: 'retirar'; id: number }
  | { a: 'prestar'; monto: number } | { a: 'pagar'; monto: number } | { a: 'orden'; orden: Orden } | { a: 'responder'; n: number; resp: Respuesta } | { a: 'contestar'; opcion: number } | { a: 'poblar'; hab: number };
export type Registro = { t: number; accion: Accion };
export type Foto = Hora & Tiempo & { dia: number; hora: number; sol: number; vientoHora: number };
export type Dia = {
  dia: number; pob: number; dinero: number; S: number; A: number; limpia: number; fallo: number; falloMax: number;
  ingreso: number; costo: number; combustible: number; impuesto: number; co2: number; demanda: number; vertido: number; g: Record<string, number>;
  cuentas: { energia: number; vecinos: number; fijo: number; servicios: number; interes: number };
};
export type Pregunta = { id: string; dia: number; resp: number };
export type Resultado = { ok: true } | { ok: false; motivo: string };
export type Opciones = { dif?: string; modo?: string; semilla?: number; mapa?: Mapa | null; ajuste?: Ajuste | null;
  /** Ingresos del grado con que empezó una partida guardada, por si el balance cambió después. */ ingresos?: number;
  /** Sin eventos ni mínimos técnicos, para comparar con el motor de la SPEC. */ referencia?: boolean };
const FOSILES = ['carbon', 'diesel', 'ciclo'];
export const DIAS_ANIO = B.diasEstacion * K.estaciones.length;

export class Partida {
  readonly ingresosGrado: number;
  dia = 0; hora = 0; dinero: number; pob = B.poblacionInicial; alegria = B.indiceInicial.alegria; entorno = B.indiceInicial.entorno;
  us: Unidad[] = []; mej: Record<string, number> = {}; hist: Dia[] = []; horas: Foto[] = []; registro: Registro[] = [];
  malos = 0; bien = 0; ganoDia = -1; fin: '' | 'quiebra' | 'revocatoria' | 'colapso ambiental' = ''; plazoCumplido = false;
  deuda = 0; orden: Orden = 'limpio'; eventos: Evento[] = []; preguntas: Pregunta[] = []; rescates = 0; sinMedalla = false; ajuste: Ajuste | null; tiempo: Tiempo = { cielo: 'despejado', viento: 7, ola: .4 }; pronostico: Tiempo[] = [];
  dif: string; modoId: string; modo: Modo; d: Dificultad; semilla: number; mapa: Mapa | null; referencia: boolean; sinEventos: boolean;
  /** Contadores de toda la partida. Un corte son horas seguidas en que las centrales no alcanzan; los daños de un temporal no cuentan. */
  cortes = 0; horasCorte = 0; enCorte = false; molestias = 0; protestas = 0; private molestaDesde = new Map<number, number>();
  private azar: number; private ids = 1; private diaGen = 0;
  private ac = { D: 0, F: 0, fMax: 0, vert: 0, g: {} as Record<string, number>, co2: 0, aire: 0, comb: 0 };

  constructor({ dif = 'normal', modo = 'general', semilla = 1, mapa = null, ajuste = null, ingresos, referencia = false }: Opciones = {}) {
    const m = MOD[modo], b = DIF[dif] && { ...DIF[dif]!, ...(ingresos === undefined ? null : { ingresos }), ...ajuste }; if (!m || !b || !m.grados.includes(dif)) throw new Error(`El modo ${modo} no ofrece el grado ${dif}`);
    this.ingresosGrado = b.ingresos; this.dif = dif; this.modoId = modo; this.modo = m; this.semilla = semilla; this.mapa = mapa; this.referencia = this.sinEventos = referencia; this.ajuste = ajuste && Object.keys(ajuste).length ? ajuste : null; this.sinMedalla = !!this.ajuste;
    this.d = { ...b, metaAnio: m.metaAnio ?? b.metaAnio, ingresos: b.ingresos * (referencia ? 1 : m.escalaIngresos), metaLimpia: b.metaLimpia * m.escalaMetaLimpia, metaPoblacion: Math.round(b.metaPoblacion * m.escalaMetaPoblacion), metaEficiencia: metaEficiencia(modo, dif) };
    this.dinero = this.d.dineroInicial; this.azar = semilla >>> 0;
    for (const [t, n] of Object.entries(B.centralesIniciales)) for (let k = 0; k < n; k++) {
      const sitio = mapa && buscarSitio(mapa, t, s => -Math.abs(distanciaCiudad(mapa, t, s) - 2) - (this.mapa!.tipo[s.j * mapa.N + s.i] === 'bosque' ? 9 : 0) - this.us.reduce((a, u) => a + (Math.hypot(u.sitio!.i - s.i, u.sitio!.j - s.j) < 3 ? 1 : 0), 0));
      this.poner(t, sitio, 0);
    }
    this.amanecer();
  }

  // --- consultas
  get t() { return this.dia * 24 + this.hora; }
  get anio() { return this.dia / DIAS_ANIO; }
  get est() { return estacion(this.dia); }
  n(k: string) { return this.mej[k] ?? 0; }
  /** Mejoras que hacen gastar menos energía y que ofrece este modo. */
  get deEficiencia() { return Object.keys(M).filter(k => M[k]!.eficiencia && this.mejoraEnCatalogo(k)); }
  /** Medidas de eficiencia tomadas: cada nivel de una mejora de eficiencia cuenta como una. */
  get medidas() { return this.deEficiencia.reduce((s, k) => s + this.n(k), 0); }
  /** Parte del consumo eléctrico que se evita hoy gracias a esas medidas. */
  ahorro() { const con = this.demandaMedia(), mej = this.mej; this.mej = Object.fromEntries(Object.entries(mej).filter(([k]) => !M[k]!.eficiencia)); const sin = this.demandaMedia(); this.mej = mej; return 1 - con / sin; }
  cuenta(t: string) { return this.us.filter(u => u.tipo === t).length; }
  lista(u: Unidad) { return u.listaDia * 24 <= this.t; }
  capex(t: string) { return C[t]!.capex * this.d.capex * Math.max(.4, (1 - C[t]!.aprendizajeAnual) ** this.anio) * (1 - this.descuento(t)); }
  descuento(t: string) { const e = this.activo('subsidio'); return e?.central === t ? e.resp === 'b' ? EV.subsidio.descuentoEspera : EV.subsidio.descuento : 0; }
  /** Evento en curso de un tipo, si lo hay. */
  activo(t: TipoEvento) { return this.eventos.findLast(e => e.tipo === t && this.dia >= e.dia && this.dia < e.hasta); }
  get pendiente() { const n = this.eventos.findIndex(e => !e.resp); return n < 0 ? null : { n, e: this.eventos[n]! }; }
  get preguntaAbierta() { const q = this.preguntas.at(-1); return q && q.resp < 0 ? q : null; }
  costoResp(t: TipoEvento, r: Respuesta) { const c = EV[t][r]; return c.fijo + c.hab * this.pob; }
  get debe() { return this.deuda + Math.max(0, -this.dinero); }
  get puedePedir() { return this.modo.textos === 'general' ? Math.max(0, this.d.deudaMax - this.debe) : 0; }
  enCatalogo(t: string) { return t in C && (!this.modo.centrales || this.modo.centrales.includes(t)); }
  desbloqueo(t: string) { return (C[t] ?? M[t])!.desbloqueoPob * this.modo.escalaDesbloqueo; }
  mejoraEnCatalogo(k: string) { return k in M && (!this.modo.mejoras || this.modo.mejoras.includes(k)); }
  costoMej(k: string) { return (M[k]!.costoFijo + M[k]!.costoHab * this.pob) * this.d.capex; }
  impuesto() { return this.d.impuestoCO2Inicial + this.d.impuestoCO2Anual * this.anio; }
  limpiaAnual() { const u = this.hist.slice(-DIAS_ANIO); return u.length ? u.reduce((s, x) => s + x.limpia, 0) / u.length : 0; }

  puedeConstruir(t: string, sitio: Sitio | null): Resultado {
    const c = C[t]; if (!c || !this.enCatalogo(t)) return { ok: false, motivo: 'catalogo' };
    if (this.pob < this.desbloqueo(t)) return { ok: false, motivo: 'poblacion' };
    if (c.maxUnidades !== null && this.cuenta(t) >= c.maxUnidades) return { ok: false, motivo: 'maximo' };
    if (this.mapa) { if (!sitio) return { ok: false, motivo: 'fuera' }; const r = revisar(this.mapa, t, sitio); if (!r.ok) return { ok: false, motivo: r.motivo }; }
    return this.dinero >= this.capex(t) ? { ok: true } : { ok: false, motivo: 'dinero' };
  }
  puedeMejorar(k: string): Resultado {
    const m = M[k]; if (!m || !this.mejoraEnCatalogo(k)) return { ok: false, motivo: 'catalogo' };
    if (this.pob < this.desbloqueo(k)) return { ok: false, motivo: 'poblacion' };
    if (this.n(k) >= m.niveles) return { ok: false, motivo: 'maximo' };
    return this.dinero >= this.costoMej(k) ? { ok: true } : { ok: false, motivo: 'dinero' };
  }

  /** Precio y molestias inmediatas de traer vecinos. El precio sube con la ciudad; en una ciudad grande, el mismo grupo se nota menos. */
  costoPoblar(hab: number) {
    const o = REGLAS.poblar.opciones.find(o => o.hab === hab), peso = Math.min(1.2, Math.sqrt(B.poblacionInicial / this.pob));
    return o ? { precio: o.precio * (.75 + this.pob / (4 * B.poblacionInicial)) * this.d.capex, alegria: o.alegria * peso, entorno: o.entorno * peso } : null;
  }
  /** Gasto diario en servicios. Crece más rápido que la población. */
  private servicios(hab: number) { return B.serviciosHabDia * hab * (hab / 20000) ** B.serviciosExp; }
  /** Lo que pagan al día los vecinos, según su alegría, el entorno y los años de la ciudad. */
  private aporte(hab: number) { const madurez = 1 + Math.min(B.madurezMax, B.madurezAnual * this.anio); return this.d.ingresos * (hab * B.impuestoHabDia * (.4 + 1.2 * this.alegria / 100) * (.6 + .8 * this.entorno / 100) * madurez); }
  /** Cambio diario con más vecinos, a la alegría y el entorno de hoy y si la energía alcanza. No incluye el combustible. */
  gananciaPoblar(hab: number) {
    const mw = this.demandaMedia() * hab / this.pob;
    return { mw, ingreso: this.aporte(hab) + this.d.ingresos * mw * 24 * B.tarifaMWh, servicios: this.servicios(this.pob + hab) - this.servicios(this.pob) };
  }
  puedePoblar(hab: number): Resultado {
    const c = this.costoPoblar(hab); if (!c) return { ok: false, motivo: 'catalogo' };
    if (this.pob + hab > B.poblacionMax) return { ok: false, motivo: 'maximo' };
    if (this.alegria < REGLAS.poblar.alegriaMinima) return { ok: false, motivo: 'animo' };
    return this.dinero >= c.precio ? { ok: true } : { ok: false, motivo: 'dinero' };
  }

  // --- acciones
  aplicar(accion: Accion): Resultado {
    const t = this.t; let r: Resultado = { ok: true };
    if (accion.a === 'construir') {
      r = this.puedeConstruir(accion.tipo, accion.sitio);
      if (r.ok) {
        this.dinero -= this.capex(accion.tipo);
        this.poner(accion.tipo, accion.sitio, this.dia + this.hora / 24 + C[accion.tipo]!.diasObra);
      }
    } else if (accion.a === 'mejorar') {
      r = this.puedeMejorar(accion.tipo);
      if (r.ok) { this.dinero -= this.costoMej(accion.tipo); this.mej[accion.tipo] = this.n(accion.tipo) + 1; }
    } else if (accion.a === 'poblar') {
      r = this.puedePoblar(accion.hab);
      if (r.ok) { const c = this.costoPoblar(accion.hab)!; this.dinero -= c.precio; this.pob += accion.hab; this.alegria = Math.max(0, this.alegria - c.alegria); this.entorno = Math.max(0, this.entorno - c.entorno); }
    } else if (accion.a === 'retirar') {
      const k = this.us.findIndex(u => u.id === accion.id);
      if (k < 0) r = { ok: false, motivo: 'catalogo' };
      else {
        const [u] = this.us.splice(k, 1) as [Unidad]; this.dinero += C[u.tipo]!.capex * this.d.capex * REGLAS.reventa;
        if (this.mapa && u.sitio) for (const c of huella(this.mapa, u.tipo, u.sitio)) { this.mapa.ocupado[c] = 0; if (this.mapa.tipo[c] === 'bosque') this.mapa.tipo[c] = 'pradera'; }
        const e = this.eventos.find(e => !e.resp && e.unidad === u.id); if (e) { e.resp = 'a'; e.hasta = this.dia; }
      }
    } else if (accion.a === 'prestar') {
      if (accion.monto > 0 && accion.monto <= this.puedePedir + 1e-6) { this.dinero += accion.monto; this.deuda += accion.monto; } else r = { ok: false, motivo: 'credito' };
    } else if (accion.a === 'pagar') {
      const x = Math.min(accion.monto, this.deuda); if (x > 0 && this.dinero >= x) { this.dinero -= x; this.deuda -= x; if (this.deuda < 1e-6) this.deuda = 0; } else r = { ok: false, motivo: 'dinero' };
    } else if (accion.a === 'orden') {
      if (this.modo.textos === 'general') this.orden = accion.orden; else r = { ok: false, motivo: 'catalogo' };
    } else if (accion.a === 'responder') r = this.responder(accion.n, accion.resp);
    else {
      const q = this.preguntaAbierta; if (!q) r = { ok: false, motivo: 'catalogo' };
      else { q.resp = accion.opcion; if (accion.opcion === PREGUNTAS[q.id]!.correcta) this.dinero += REGLAS.bonoPregunta; }
    }
    if (r.ok) this.registro.push({ t, accion });
    return r;
  }
  private responder(n: number, resp: Respuesta): Resultado {
    const e = this.eventos[n]; if (!e || e.resp) return { ok: false, motivo: 'catalogo' }; const costo = this.costoResp(e.tipo, resp);
    if (costo > 0 && this.dinero < costo) return { ok: false, motivo: 'dinero' };
    this.dinero -= costo; e.resp = resp;
    if (e.tipo === 'combustible' && resp === 'b') this.alegria = Math.max(0, this.alegria - EV.combustible.alegria);
    if (e.tipo === 'protesta' && resp === 'b') this.alegria = Math.max(0, this.alegria - EV.protesta.alegria);
    if (e.tipo === 'subsidio' && resp === 'b') e.hasta = e.dia + EV.subsidio.diasEspera;
    if (e.tipo === 'temporal' && resp === 'b' && golpea(this, e)) this.dinero -= EV.temporal.reparar.fijo + EV.temporal.reparar.hab * this.pob;
    return { ok: true };
  }
  private poner(tipo: string, sitio: Sitio | null, listaDia: number) {
    const c = C[tipo]!, m = this.mapa, u: Unidad = { id: this.ids++, tipo, listaDia, inicioDia: this.dia + this.hora / 24, carga: (c.mwh ?? (tipo === 'hidro' ? c.mw * 96 : c.mw * 8)) * .5, prod: 0, sitio, factor: 1, pesoRechazo: 1 };
    if (m && sitio) {
      const q = REGLAS.rechazoDistancia, f = Math.max(0, Math.min(1, (distanciaCiudad(m, tipo, sitio) - q.cerca) / (q.lejos - q.cerca)));
      u.pesoRechazo = 1 - (1 - q.minimo) * f; u.factor = this.factorSitio(tipo, sitio);
      for (const k of huella(m, tipo, sitio)) m.ocupado[k] = u.id;
    }
    this.us.push(u);
  }
  factorSitio(tipo: string, s: Sitio) {
    if (!this.mapa) return 1;
    if (tipo === 'solar') return 1 + REGLAS.bonoSolarDesierto * fraccionTerreno(this.mapa, tipo, s, 'desierto');
    if (tipo === 'eolica') { const f = fraccionTerreno(this.mapa, tipo, s, 'colina'); return f + (1 - f) * REGLAS.eolicaFueraDeColina; }
    return 1;
  }

  // --- tiempo
  private r = this.crearAzar();
  private usos() {
    const k = B.kwHab, n = (x: string) => this.n(x), g = (1 + this.d.demandaAnual) ** this.anio;
    return { ilum: k.iluminacion * (1 - .20 * n('led')) * g, clim: k.climatizacion * (1 - .13 * n('aislamiento')) * (1 - .12 * n('bombasCalor')) * g, eq: k.equipos * (1 - .13 * n('equipos')) * g, ind: k.industria * (1 - .12 * n('industria')) * g, transp: B.transporteKwHab * (1 - .12 * n('transporte')), ev: .30 * n('autosElec') };
  }
  demandaMedia(fClim = 1) { const u = this.usos(); return this.pob / 1000 * (u.ilum + u.clim * fClim + u.eq + u.ind + u.transp * u.ev * (1 - B.ahorroElectrico)) / (1 - B.perdidasRed + .02 * this.n('redIntel')); }
  private anunciar() {
    const d = this.dia % DIAS_ANIO, a = Math.floor(this.anio); if (this.sinEventos) return;
    if (this.modo.preguntas && d === 0 && a > 0) this.preguntas.push({ id: elegirPregunta(this), dia: this.dia, resp: -1 });
    if (!diasEvento(this.semilla, a, this.d.eventosPorAno, DIAS_ANIO).includes(d)) return;
    const e = sortear(this); if (!e) return; this.eventos.push(e); if (e.tipo === 'protesta') { this.protestas++; this.molestias++; } if (e.tipo === 'temporal') this.tiempo = { ...this.tiempo, cielo: 'tormenta', viento: EV.temporal.viento };
  }
  private amanecer() {
    while (this.pronostico.length <= this.d.pronosticoDias) { this.pronostico.push(siguienteTiempo(this.pronostico.at(-1) ?? this.tiempo, this.diaGen++, this.d.volatilidadClima, this.r)); }
    this.tiempo = this.pronostico.shift()!; this.anunciar();
    for (const u of this.us) if (u.tipo === 'hidro' && this.lista(u)) u.carga = Math.min(C.hidro!.mw * 96, u.carga + C.hidro!.mw * 24 * (.32 + .45 * K.cielo[this.tiempo.cielo]!.lluvia) * (this.activo('sequia') ? EV.sequia.aporte : 1));
    this.ac = { D: 0, F: 0, fMax: 0, vert: 0, g: {}, co2: 0, aire: 0, comb: 0 };
  }

  /** Avanza una hora y devuelve la foto de esa hora. */
  paso(): Foto | null {
    if (this.fin) return null;
    const h = this.hora, act = this.us.filter(u => this.lista(u)), perfil = 1 + (B.perfilHora[h]! - 1) * (1 - .06 * 2.5 * this.n('redIntel'));
    const calor = this.activo('calor'), seco = this.activo('sequia'), caro = this.activo('combustible'), golpe = this.activo('temporal');
    const demanda = this.demandaMedia(K.climatizacion[this.est]! * (calor ? calor.resp === 'a' ? EV.calor.climatizacionCampana : EV.calor.climatizacion : 1)) * perfil, s = sol(this.est, h), v = vientoHora(this.tiempo.viento, h);
    const antes = this.enCorte; for (const u of this.us) u.prod = 0;
    const corte = golpe && golpe.resp !== 'a' && h >= EV.temporal.horas[0] && h < EV.temporal.horas[1] && golpea(this, golpe) ? EV.temporal.corte : 0;
    const x = despachar(act, demanda * (1 - corte), { cielo: this.tiempo.cielo, viento: v, ola: this.tiempo.ola, sol: s, techoMW: .15 * this.n('techosSolares') * this.pob / 1000, impuesto: this.impuesto(), potenciaFosil: 1 - .20 * this.n('captura'),
      orden: this.orden, minimos: REGLAS.minimosFosiles && !this.referencia, topeEmbalse: seco && seco.resp !== 'b' ? EV.sequia.topeGuardando : 1, factorCombustible: caro ? EV.combustible.factor : 1, respaldoMW: seco?.resp === 'b' ? EV.sequia.respaldo * demanda / perfil : 0 });
    this.enCorte = x.falta > demanda * REGLAS.contadores.corteMinimo; if (this.enCorte) { this.horasCorte++; if (!antes) this.cortes++; }
    x.demanda = demanda; x.falta += demanda * corte;
    const a = this.ac; a.D += demanda; a.F += x.falta; a.vert += x.vertido; a.fMax = Math.max(a.fMax, x.falta / demanda);
    for (const [t, e] of Object.entries(x.gen)) a.g[t] = (a.g[t] ?? 0) + e;
    const foto: Foto = { ...x, ...this.tiempo, dia: this.dia, hora: h, sol: s, vientoHora: v };
    this.horas.push(foto); if (this.horas.length > 48) this.horas.shift();
    this.hora++; if (this.hora === 24) { this.cerrarDia(act); this.hora = 0; this.dia++; this.revisarFin(); if (!this.fin) this.amanecer(); }
    return foto;
  }

  private cerrarDia(act: Unidad[]) {
    for (const [n, e] of this.eventos.entries()) if (!e.resp) { this.responder(n, EV[e.tipo].defecto); e.solo = true; }
    const sigue = new Set(this.molestan(act).map(u => u.id)); for (const id of this.molestaDesde.keys()) if (!sigue.has(id)) this.molestaDesde.delete(id);
    for (const id of sigue) { const d = this.molestaDesde.get(id) ?? this.dia; this.molestaDesde.set(id, d); if ((this.dia - d) % DIAS_ANIO === 0) this.molestias++; }
    const caro = this.activo('combustible');
    const { D, F, g, vert, fMax } = this.ac, tax = this.impuesto(), hab = this.pob; let co2 = 0, aire = 0, combustible = 0;
    for (const [t, e] of Object.entries(g)) { if (t === 'techos') continue; if (t === 'respaldo') { co2 += e * C.ciclo!.co2KgMWh; continue; } const c = C[t]!; co2 += e * c.co2KgMWh * (FOSILES.includes(t) ? 1 - .85 * this.n('captura') : 1); aire += e * c.aire * (1 - .30 * this.n('filtros')); combustible += e * c.combustibleMWh * (caro ? EV.combustible.factor : 1); }
    const fijo = act.reduce((s, u) => s + C[u.tipo]!.opexDia, 0), impuesto = co2 / 1000 * tax, servicios = this.servicios(hab), interes = this.deuda * this.d.interesAnual / DIAS_ANIO;
    const costo = combustible + fijo + impuesto + servicios + interes;
    const U = this.usos(), tr = U.transp * hab / 1000 * 24 * (1 - U.ev), co2T = tr * B.transporteCO2KgMWh;
    const iAire = Math.min(1, (aire + tr * B.transporteAire) / (hab / 1000 * 24 * B.aireRef)), iCO2 = Math.min(1, (co2 + co2T) / (hab * B.co2RefKgHabDia));
    const iEco = Math.min(1, (this.us.reduce((s, u) => s + C[u.tipo]!.eco, 0)) / B.ecoRef), w = B.pesosEntorno;
    this.entorno += (Math.min(100, 100 - w.aire * iAire - w.co2 * iCO2 - w.eco * iEco + 3 * this.n('parques')) - this.entorno) * B.inerciaEntorno;
    const fallo = F / D, mejoras = Object.entries(this.mej).reduce((s, [k, n]) => s + M[k]!.alegria * n, 0);
    const meta = Math.max(0, Math.min(100, B.alegriaBase + B.pesoEntornoEnAlegria * (this.entorno - 60) - this.d.sensibilidadSocial * (this.rechazo(act) + 220 * fallo) + Math.min(B.alegriaMejorasMax, mejoras)));
    this.alegria += (meta - this.alegria) * B.inerciaAlegria;
    const energia = this.d.ingresos * (D - F) * B.tarifaMWh * (caro?.resp === 'b' ? EV.combustible.tarifa : 1), vecinos = this.aporte(hab), ingreso = energia + vecinos;
    this.dinero += ingreso - costo; if (this.dinero < 0) this.dinero += this.dinero * this.d.interesAnual / 24;
    this.pob = Math.max(500, this.pob * (1 + B.crecimientoDia * this.modo.escalaCrecimiento * (this.alegria - 40) / 60 * (1 - this.pob / B.poblacionMax)));
    const gen = Object.values(g).reduce((a, b) => a + b, 0), fos = FOSILES.reduce((s, t) => s + (g[t] ?? 0), 0);
    this.hist.push({ dia: this.dia, pob: this.pob, dinero: this.dinero, S: this.alegria, A: this.entorno, limpia: Math.max(0, 1 - fos / Math.max(1, D - F)), fallo, falloMax: fMax, ingreso, costo, combustible, impuesto, co2, demanda: D / 24, vertido: vert / Math.max(1, gen), g, cuentas: { energia, vecinos, fijo, servicios, interes } });
  }
  /** Rechazo medio a las centrales, ponderado por potencia, antigüedad y distancia a la ciudad. */
  rechazo(act = this.us.filter(u => this.lista(u))) {
    const mw = Math.max(1, act.reduce((s, u) => s + C[u.tipo]!.mw, 0));
    return act.reduce((s, u) => s + this.rechazoDe(u) * C[u.tipo]!.mw / mw, 0) * 1.6;
  }
  rechazoDe(u: Unidad) { const c = C[u.tipo]!, edad = Math.max(0, this.dia - u.listaDia) / 24; return c.rechazo * Math.min(B.fatigaMax, Math.max(.3, 1 + c.fatigaAnual * edad)) * u.pesoRechazo; }
  /** Centrales que hoy molestan a los vecinos: las mismas que pueden causar una protesta. Cada una suma una molestia al empezar y otra por cada año que siga así. */
  molestan(act = this.us.filter(u => this.lista(u))) { return act.filter(u => this.rechazoDe(u) >= EV.protesta.rechazoMin); }
  private revisarFin() {
    const x = B.derrota, d = this.d, quiebra = this.debe > d.deudaMax + 1e-6, triste = this.alegria < x.alegria;
    this.malos = quiebra || triste || this.entorno < x.entorno ? this.malos + 1 : 0;
    if (this.malos >= x.dias && this.modo.derrota) this.fin = quiebra ? 'quiebra' : triste ? 'revocatoria' : 'colapso ambiental';
    // En modo escolar la ciudad recibe ayuda. Agotada la ayuda, sigue sin medalla.
    if (this.malos >= x.dias && !this.modo.derrota && (quiebra || triste)) { if (this.rescates < this.modo.rescates) { this.rescates++; this.deuda = 0; this.dinero = Math.max(this.dinero, REGLAS.rescate.dinero); this.alegria = Math.max(this.alegria, REGLAS.rescate.alegria); this.malos = 0; } else this.sinMedalla = true; }
    const ok = this.pob >= d.metaPoblacion && this.limpiaAnual() >= d.metaLimpia && this.alegria >= d.metaIndice && this.entorno >= d.metaIndice && this.dinero >= 0 && this.deuda === 0;
    this.bien = ok ? this.bien + 1 : 0;
    if (this.bien >= DIAS_ANIO && this.ganoDia < 0 && this.anio <= d.metaAnio) this.ganoDia = this.dia;
    if (this.anio >= d.metaAnio) this.plazoCumplido = true;
  }
  get medalla() { if (this.ganoDia < 0 || this.sinMedalla) return ''; const f = this.ganoDia / DIAS_ANIO / this.d.metaAnio; return f < .7 ? 'oro' : f < .85 ? 'plata' : 'bronce'; }

  // --- comparar antes de comprar
  /** Copia independiente con otro clima futuro, para no revelar el que viene. */
  copia(semilla: number): Partida {
    const p = Object.create(Partida.prototype) as Partida, { mapa, r: _r, ...datos } = this;
    Object.assign(p, structuredClone(datos)); p.mapa = mapa && { ...mapa, ocupado: mapa.ocupado.slice(), tipo: mapa.tipo.slice() };
    p.r = p.crearAzar(); p.azar = semilla >>> 0; p.pronostico = []; p.diaGen = p.dia + 1;
    return p;
  }
  private crearAzar() { return () => { const a = this.azar = (this.azar + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /** Efecto de una acción a un año de operación, contra no hacer nada con el mismo clima. */
  comparar(accion: Accion) {
    const obra = accion.a === 'construir' ? C[accion.tipo]!.diasObra : 0, dias = DIAS_ANIO + obra, sem = 4242;
    const a = this.copia(sem), b = this.copia(sem); for (const p of [a, b]) { p.dinero += 1e6; p.sinEventos = true; p.eventos = []; }
    const id = a.ids; if (!a.aplicar(accion).ok) return null;
    let mwh = 0; for (let k = 0; k < dias * 24; k++) { a.paso(); b.paso(); if (accion.a === 'construir') mwh += Math.max(0, a.us.find(u => u.id === id)?.prod ?? 0); }
    const neto = (p: Partida) => { const u = p.hist.slice(-DIAS_ANIO); return u.reduce((s, x) => s + x.ingreso - x.costo, 0) / u.length; };
    return { dinero: neto(a) - neto(b), alegria: a.alegria - b.alegria, entorno: a.entorno - b.entorno, mwMedio: mwh / (DIAS_ANIO * 24) };
  }
}

/** Reconstruye una partida guardada repitiendo sus acciones. */
export function repetir(op: Opciones, registro: Registro[], hasta: number): Partida {
  const p = new Partida(op); let k = 0;
  while (p.t <= hasta) {
    while (k < registro.length && registro[k]!.t === p.t) p.aplicar(registro[k++]!.accion);
    if (p.t === hasta || !p.paso()) break;
  }
  return p;
}
