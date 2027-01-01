import { z } from 'zod';
const pct = z.number().min(0).max(1);
export const Central = z.object({
  nombre: z.string(), tipo: z.enum(['despachable', 'variable', 'embalse', 'csp', 'almacen']),
  mw: z.number().positive(), mwh: z.number().positive().optional(), eficiencia: pct.optional(),
  capex: z.number().positive(), opexDia: z.number().min(0), combustibleMWh: z.number().min(0),
  co2KgMWh: z.number().min(0), aire: pct, rechazo: z.number().min(0).max(10), fatigaAnual: z.number(),
  eco: z.number().min(0), diasObra: z.int().min(1), minCarga: pct, desbloqueoPob: z.int().min(0),
  maxUnidades: z.int().positive().nullable(), terreno: z.string(), aprendizajeAnual: pct,
  huella: z.tuple([z.int().positive(), z.int().positive()]),
}).refine(c => c.tipo !== 'almacen' || (c.mwh !== undefined && c.eficiencia !== undefined), 'un almacén necesita mwh y eficiencia');
export const Mejora = z.object({
  nombre: z.string(), niveles: z.int().min(1).max(5), costoFijo: z.number().min(0), costoHab: z.number().min(0),
  desbloqueoPob: z.int().min(0), efecto: z.record(z.string(), z.number()), alegria: z.number(), eficiencia: z.boolean().default(false),
});
export const Dificultad = z.object({
  nombre: z.string(), dineroInicial: z.number().positive(), ingresos: z.number().min(0.5).max(2), capex: z.number().min(0.5).max(2),
  demandaAnual: z.number().min(0).max(0.1), volatilidadClima: z.number().min(0).max(2),
  impuestoCO2Inicial: z.number().min(0), impuestoCO2Anual: z.number().min(0), sensibilidadSocial: z.number().min(0.25).max(3),
  eventosPorAno: z.int().min(0).max(12), pronosticoDias: z.int().min(0).max(7), interesAnual: pct, deudaMax: z.number().min(0),
  metaAnio: z.int().min(5).max(100), metaPoblacion: z.int().positive(), metaLimpia: pct, metaIndice: z.number().min(0).max(100), metaEficiencia: z.int().positive(),
});
export const Modo = z.object({
  nombre: z.string(), edad: z.string(), grados: z.array(z.string()).min(1),
  centrales: z.array(z.string()).nullable(), mejoras: z.array(z.string()).nullable(),
  metaAnio: z.int().min(5).max(100).nullable(), escalaMetaPoblacion: z.number().positive(), escalaMetaLimpia: z.number().positive().max(1), escalaMetaEficiencia: z.number().positive().max(1), escalaIngresos: z.number().positive(), escalaDesbloqueo: z.number().positive(), escalaCrecimiento: z.number().positive(),
  derrota: z.boolean(), rescates: z.int().min(0), textos: z.enum(['general', 'escolar']), fichas: z.boolean(), preguntas: z.boolean(), compartir: z.boolean(),
});
export const Modos = z.record(z.string(), Modo);
export const Centrales = z.record(z.string(), Central);
export const Mejoras = z.record(z.string(), Mejora);
export const Dificultades = z.record(z.string(), Dificultad);
export type Central = z.infer<typeof Central>; export type Mejora = z.infer<typeof Mejora>; export type Dificultad = z.infer<typeof Dificultad>;
const pos = z.number().positive();
export const Terreno = z.object({
  lado: z.int().min(32).max(128),
  costa: z.object({ posicion: z.number(), variacion: pos, bahias: z.int().min(0).max(5) }),
  montanas: z.object({ inicio: pos, variacion: pos, alturaMin: pos, alturaMax: pos, nieveDesde: pos }),
  colinas: z.object({ umbral: pct, altura: pos }),
  bosques: z.object({ umbralHumedad: pct, limiteAltura: pos, claros: pct }),
  desierto: z.object({ umbralHumedad: pct }), rio: z.object({ ancho: pos, embalse: pos }),
  islas: z.object({ min: z.int().min(0), max: z.int().min(0) }).refine(i => i.max >= i.min),
  garantias: z.object({ construible: pct, bosque: pct, montana: pct, mar: pct, llanoArido: pct, sitiosViento: z.int().min(0), costaOleaje: z.int().min(0) }),
  intentosMax: z.int().positive(),
});

export const Reglas = z.object({
  reventa: pct, bonoSolarDesierto: pct, eolicaFueraDeColina: pct,
  rechazoDistancia: z.object({ cerca: pos, lejos: pos, minimo: pct }).refine(r => r.lejos > r.cerca, 'lejos debe superar a cerca'),
  ciudad: z.object({ radio: z.int().min(4).max(10), pobMaxLotes: pos }),
  pendienteMax: pos, terrenos: z.record(z.string(), z.array(z.string())),
  costaMax: pos, aguaMax: z.int().positive(),
  sitiosFijos: z.object({ hidro: z.int().positive(), geotermia: z.int().positive(), bombeo: z.int().positive() }), sitiosMinimos: z.record(z.string(), z.int().min(0)),
  minimosFosiles: z.boolean(), costoAlmacenMWh: z.number().min(0), prestamoPaso: pos,
  rescate: z.object({ dinero: pos, alegria: z.number().min(0).max(100) }), bonoPregunta: z.number().min(0),
  contadores: z.object({ corteMinimo: z.number().min(0).max(1) }),
  poblar: z.object({ alegriaMinima: z.number().min(0).max(100), opciones: z.array(z.object({ hab: z.int().positive(), precio: pos, alegria: pos, entorno: pos })).min(1) }),
});
const costo = z.object({ fijo: z.number().min(0), hab: z.number().min(0) });
const evento = { dias: z.int().positive(), defecto: z.enum(['a', 'b']), a: costo, b: costo };
/** La respuesta que se toma sola si nadie contesta tiene que ser gratis. */
const gratis = <T extends { defecto: 'a' | 'b'; a: { fijo: number; hab: number }; b: { fijo: number; hab: number } }>(e: T) => e[e.defecto].fijo + e[e.defecto].hab === 0;
const E = <S extends z.ZodRawShape>(s: S) => z.object({ ...evento, ...s });
export const Eventos = z.object({
  calor: E({ climatizacion: pos, climatizacionCampana: pos }).refine(gratis),
  sequia: E({ aporte: pct, topeGuardando: pct, respaldo: pct }).refine(gratis),
  combustible: E({ factor: pos, tarifa: pos, alegria: z.number().min(0) }).refine(gratis),
  temporal: E({ viento: pos, riesgo: pct, corte: pct, horas: z.tuple([z.int(), z.int()]), reparar: costo }).refine(gratis),
  protesta: E({ rechazoMin: pos, alegria: z.number().min(0) }).refine(gratis),
  subsidio: E({ descuento: pct, diasEspera: z.int().positive(), descuentoEspera: pct }).refine(gratis),
});
export const Preguntas = z.record(z.string(), z.object({ texto: z.string(), opciones: z.array(z.string()).length(3), correcta: z.int().min(0).max(2), explica: z.string() }));
export type Terreno = z.infer<typeof Terreno>; export type Modo = z.infer<typeof Modo>; export type Reglas = z.infer<typeof Reglas>;
