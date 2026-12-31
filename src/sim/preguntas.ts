// Preguntas del modo escolar: una por año, elegida según lo que pasó en la ciudad.
import { PREGUNTAS } from './datos.ts';
import { DIAS_ANIO, type Partida } from './motor.ts';

export function elegirPregunta(p: Partida): string {
  const u = p.hist.slice(-DIAS_ANIO), hay = (t: string) => p.us.some(x => x.tipo === t && p.lista(x)), usadas = new Set(p.preguntas.map(q => q.id)), sinGen = (t: string) => u.some(d => (d.g[t] ?? 0) < 1);
  // De lo más particular a lo más general
  const orden: [string, boolean][] = [
    ['apagon', u.some(d => d.falloMax > .03)], ['solarNublado', hay('solar') && sinGen('solar')], ['eolicaTemporal', hay('eolica') && p.eventos.some(e => e.tipo === 'temporal' && e.dia >= p.dia - DIAS_ANIO)],
    ['carbonHumo', p.us.some(x => x.tipo === 'carbon' && p.dia - x.listaDia > DIAS_ANIO)], ['autos', p.n('autosElec') > 0], ['agua', hay('hidro')], ['olas', hay('undimotriz')], ['geotermia', hay('geotermia')], ['gas', hay('ciclo')],
    ['solarNoche', hay('bateria')], ['eolicaCalma', hay('eolica')], ['led', p.n('led') > 0], ['aislamiento', p.n('aislamiento') > 0], ['transporte', p.n('transporte') > 0], ['parques', p.n('parques') > 0],
    ['punta', true], ['mezcla', true], ['solarNoche', true], ['led', true], ['carbonHumo', true], ['parques', true], ['transporte', true], ['aislamiento', true], ['agua', true],
  ];
  return orden.find(([id, si]) => si && !usadas.has(id))?.[0] ?? Object.keys(PREGUNTAS)[p.preguntas.length % Object.keys(PREGUNTAS).length]!;
}
