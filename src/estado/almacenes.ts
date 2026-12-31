import { atom } from 'nanostores';
import type { Sitio } from '../sim/mapa.ts';
import type { Calidad } from '../escena/posproceso.ts';

export type Seleccion = { q: 'nada' } | { q: 'construir'; tipo: string; sitio: Sitio | null } | { q: 'unidad'; id: number } | { q: 'mejora'; tipo: string } | { q: 'finanzas' } | { q: 'poblar'; hab: number };
export const $sel = atom<Seleccion>({ q: 'nada' });
export type Familia = 'convencional' | 'renovable' | 'almacenar' | 'mejoras';
/** Familia abierta en el muelle de construcción. */
export const $familia = atom<Familia>('renovable');
export const $velocidad = atom<0 | 1 | 2 | 4>(0);
/** Cambia cada vez que la partida avanza una hora o recibe una acción. */
export const $pulso = atom(0);
export const $calidad = atom<Calidad>('alta');
export const $ciclo = atom(true);
/** Detener el reloj cuando llega un evento. */
export const $pausarEventos = atom(true);
/** En modo escolar las cifras se muestran a pedido. */
export const $cifras = atom(true);
export const $avisos = atom<{ id: number; texto: string; tono: 'bien' | 'alerta' | 'info' }[]>([]);
let n = 0;
export function avisar(texto: string, tono: 'bien' | 'alerta' | 'info' = 'info') {
  if ($avisos.get().some(a => a.texto === texto)) return; const id = ++n;
  $avisos.set([...$avisos.get().slice(-1), { id, texto, tono }]); setTimeout(() => cerrarAviso(id), 8000);
}
export const cerrarAviso = (id: number) => $avisos.set($avisos.get().filter(a => a.id !== id));
