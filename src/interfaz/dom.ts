const previo = new WeakMap<Element, string>();
/** Cambia el HTML solo si varió, y conserva el foco del teclado. */
export function pintar(el: Element, html: string) {
  if (previo.get(el) === html) return; const foco = el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.k : undefined;
  previo.set(el, html); el.innerHTML = html; if (foco) (el.querySelector(`[data-k="${foco}"]`) as HTMLElement | null)?.focus();
}
export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
