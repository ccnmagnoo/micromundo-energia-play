// Guía inicial: decide en qué paso va el jugador mirando la partida. No cambia ninguna regla del juego.
import { DIAS_ANIO, Partida } from '../sim/motor.ts';
import { C } from '../sim/datos.ts';

export type Paso = 'diesel' | 'elegir' | 'colocar' | 'obra' | 'espera' | 'clima' | 'led' | 'baja' | 'meta';
export type Motivo = 'nubes' | 'noche' | 'viento' | 'humo' | 'firme';
/** Pasos que se leen con el reloj detenido y se cierran con un botón. */
export const LECTURA: Paso[] = ['diesel', 'clima', 'baja', 'meta'];
export const PRIMERAS = ['carbon', 'solar', 'eolica'];
export const CUBIERTO = ['nublado', 'lluvia', 'tormenta', 'nieve'];
const ORDEN: Paso[] = ['diesel', 'elegir', 'obra', 'espera', 'clima', 'led', 'baja', 'meta'];

export class Guia {
  paso: Paso | null = null; motivo: Motivo = 'firme'; tipo = 'solar';
  /** Energía que dejó de pedir la ciudad con las luces LED, de 0 a 1. */
  ahorro = 0;
  private antes = 0;
  constructor(private p: Partida) {}
  get activa() { return this.paso !== null; }
  /** Avance para los puntos de la tarjeta: hechos y total. */
  get avance(): [number, number] { return [Math.max(0, ORDEN.indexOf(this.paso === 'colocar' ? 'elegir' : this.paso ?? 'meta')), ORDEN.length]; }
  empezar() { this.paso = 'diesel'; this.antes = this.ahorro = 0; }
  terminar() { this.paso = null; }
  /** Cierra un paso de lectura. */
  seguir() {
    if (this.paso === 'diesel') this.paso = 'elegir'; else if (this.paso === 'clima') this.paso = this.p.n('led') ? 'meta' : 'led'; else if (this.paso === 'baja') this.paso = 'meta'; else if (this.paso === 'meta') this.paso = null;
    this.revisar(false);
  }
  /** Se llama con cada hora, acción o cambio de selección. Devuelve si cambió de paso. */
  revisar(construyendo: boolean): boolean {
    const p = this.p, antes = this.paso;
    if (antes === 'elegir' || antes === 'colocar' || antes === 'obra') {
      const mias = p.us.filter(u => u.tipo !== 'diesel'), lista = mias.findLast(u => p.lista(u));
      if (lista) { this.tipo = lista.tipo; this.paso = 'espera'; } else if (mias.length) { this.tipo = mias.at(-1)!.tipo; this.paso = 'obra'; } else this.paso = construyendo ? 'colocar' : 'elegir';
    }
    if (this.paso === 'espera') { const m = this.causa(); if (m) { this.motivo = m; this.paso = 'clima'; } }
    if (this.paso === 'led') { if (p.n('led')) { this.ahorro = this.antes ? 1 - p.demandaMedia() / this.antes : 0; this.paso = 'baja'; } else this.antes = p.demandaMedia(); }
    return this.paso !== antes;
  }
  /** Lo que enseña la primera central. La solar espera su primer día nublado y, si no viene pronto, la noche. */
  private causa(): Motivo | null {
    const p = this.p, h = p.hora; if (this.tipo === 'eolica') return 'viento'; if (this.tipo !== 'solar') return C[this.tipo]!.co2KgMWh > 300 ? 'humo' : 'firme';
    if (CUBIERTO.includes(p.tiempo.cielo) && h >= 9 && h < 17) return 'nubes';
    const viene = p.pronostico[0], pronto = CUBIERTO.includes(p.tiempo.cielo) && h < 9 || !!viene && CUBIERTO.includes(viene.cielo);
    return !pronto && (h >= 21 || h < 5) ? 'noche' : null;
  }
}

/** Busca un mapa cuyo primer día nublado llegue justo cuando la primera solar ya funciona. */
export function semillaConNubes(op: { dif: string; modo: string }, azar = Math.random) {
  let s = 1; for (let k = 0; k < 60; k++) {
    s = 1 + Math.floor(azar() * 9999); const p = new Partida({ semilla: s, ajuste: null, ...op }), cielo: string[] = [];
    while (p.dia < 4 && p.dia < DIAS_ANIO) { p.paso(); if (p.hora === 12) cielo[p.dia] = p.tiempo.cielo; }
    if (!CUBIERTO.includes(cielo[2]!) && CUBIERTO.includes(cielo[3]!)) return s;
  } return s;
}
