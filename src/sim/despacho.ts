// Reparto de la generación en una hora, según el orden de despacho elegido.
import { C, K, REGLAS } from './datos.ts';
import { curvaEolica } from './clima.ts';

export type Unidad = {
  id: number; tipo: string; listaDia: number; inicioDia: number; carga: number;
  /** Potencia entregada en la última hora, en MW. Negativa si un almacén está cargando. */
  prod: number;
  sitio: { i: number; j: number } | null;
  /** Multiplicador de producción por el lugar elegido, y peso del rechazo por distancia. */
  factor: number; pesoRechazo: number;
};
export type Hora = { demanda: number; gen: Record<string, number>; descarga: number; carga: number; vertido: number; falta: number };
export type Orden = 'limpio' | 'barato';
type Entorno = { cielo: string; viento: number; ola: number; sol: number; techoMW: number; impuesto: number; potenciaFosil: number; orden: Orden; minimos: boolean; topeEmbalse: number; factorCombustible: number; respaldoMW: number };

export function despachar(act: Unidad[], demanda: number, e: Entorno): Hora {
  const gen: Record<string, number> = {}, cielo = K.cielo[e.cielo]!; let q = demanda, vertido = 0, descarga = 0, carga = 0;
  const suma = (t: string, x: number) => { gen[t] = (gen[t] ?? 0) + x; };
  const da = (u: Unidad, p: number) => { u.prod = p; suma(u.tipo, p); q -= p; };
  for (const u of act) u.prod = 0;
  if (e.techoMW > 0) { const t = e.techoMW * e.sol * cielo.solar; suma('techos', t); q -= t; }
  // 1. Variables
  for (const u of act) {
    const c = C[u.tipo]!; let p = 0;
    if (u.tipo === 'solar') p = c.mw * e.sol * cielo.solar * u.factor;
    if (u.tipo === 'eolica') p = c.mw * curvaEolica(e.viento) * u.factor;
    if (u.tipo === 'eolicaMarina') p = c.mw * curvaEolica(e.viento * 1.15);
    if (u.tipo === 'undimotriz') p = c.mw * e.ola ** 1.5;
    if (p) da(u, p);
    if (c.tipo === 'csp') u.carga = Math.min(c.mw * 8, u.carga + c.mw * 2 * e.sol * cielo.csp);
  }
  const costo = (u: Unidad) => C[u.tipo]!.combustibleMWh * e.factorCombustible + e.impuesto * C[u.tipo]!.co2KgMWh / 1000;
  const desp = act.filter(u => C[u.tipo]!.tipo === 'despachable').sort((a, b) => costo(a) - costo(b));
  // 2. Base limpia con mínimo técnico
  for (const u of desp) { const c = C[u.tipo]!; if (c.co2KgMWh < 100) da(u, Math.max(c.mw * c.minCarga, Math.min(c.mw, Math.max(0, q)))); }
  // 3. Concentración solar y embalses, si tienen reserva
  for (const u of act) if (C[u.tipo]!.tipo === 'csp' || C[u.tipo]!.tipo === 'embalse') { const p = Math.min(C[u.tipo]!.mw * (C[u.tipo]!.tipo === 'embalse' ? e.topeEmbalse : 1), u.carga, Math.max(0, q)); u.carga -= p; da(u, p); }
  // 4. Lo que sobra carga los almacenes; el resto se vierte
  const alm = act.filter(u => C[u.tipo]!.tipo === 'almacen');
  const cargar = (x: number) => {
    for (const u of alm) {
      if (u.prod > 0) continue; const c = C[u.tipo]!, p = Math.min(c.mw + u.prod, x, (c.mwh! - u.carga) / c.eficiencia!);
      if (p > 0) { u.carga += p * c.eficiencia!; x -= p; carga += p; u.prod -= p; }
    }
    vertido += Math.max(0, x);
  };
  if (q < 0) { cargar(-q); q = 0; }
  // 5 y 6. Reservas y combustibles. «Más limpio» usa antes las reservas; «más barato» las compara por costo.
  const fuentes = [...alm.map(u => ({ u, c: e.orden === 'limpio' ? -1 : REGLAS.costoAlmacenMWh })), ...desp.filter(u => C[u.tipo]!.co2KgMWh >= 100).map(u => ({ u, c: costo(u) }))].sort((a, b) => a.c - b.c), prendidas: Unidad[] = [];
  for (const { u } of fuentes) {
    const c = C[u.tipo]!;
    if (c.tipo === 'almacen') { if (u.prod < 0) continue; const p = Math.min(c.mw, u.carga, q); if (p > 0) { u.carga -= p; q -= p; descarga += p; u.prod = p; } continue; }
    const max = c.mw * (c.aire >= .2 && u.tipo !== 'biomasa' ? e.potenciaFosil : 1), min = e.minimos ? max * c.minCarga : 0, p = Math.min(max, Math.max(0, q));
    if (p <= 1e-9) { if (!e.minimos) da(u, 0); continue; }
    if (p >= min) da(u, p);
    else {
      // Una central encendida no baja de su mínimo: ceden las que ya estaban, luego las reservas, y lo que sobre se guarda o se pierde.
      let sobra = min - p; da(u, min); q = 0;
      for (const v of prendidas.toReversed()) { const cede = Math.min(sobra, Math.max(0, v.prod - C[v.tipo]!.mw * C[v.tipo]!.minCarga)); v.prod -= cede; gen[v.tipo]! -= cede; sobra -= cede; }
      for (const v of alm) if (v.prod > 0 && sobra > 0) { const cede = Math.min(sobra, v.prod); v.prod -= cede; v.carga += cede; descarga -= cede; sobra -= cede; }
      if (sobra > 1e-9) cargar(sobra);
    }
    prendidas.push(u);
  }
  if (e.respaldoMW > 0 && q > 0) { const p = Math.min(e.respaldoMW, q); suma('respaldo', p); q -= p; }
  // 7. Lo que falte es apagón
  return { demanda, gen, descarga, carga, vertido, falta: Math.max(0, q) };
}
