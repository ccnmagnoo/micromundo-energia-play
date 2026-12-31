// Calidad gráfica automática: parte según el equipo y baja un nivel si el juego va lento.
import type { Calidad } from '../escena/posproceso.ts';
export const inicial = (tactil: boolean, lado: number): Calidad => tactil && lado < 1100 ? 'baja' : 'alta';
const BAJO: Record<Calidad, Calidad | null> = { alta: 'media', media: 'baja', baja: null };

/** Recibe la duración de cada cuadro, en ms, y avisa cuándo conviene bajar. Ignora la carga inicial y las pausas largas. */
export class Vigia {
  private espera = 2500; private suma = 0; private n = 0; private lentas = 0;
  /** Vuelve a empezar, por ejemplo después de cambiar de nivel o de volver a la pestaña. */
  reiniciar() { this.espera = 2500; this.suma = this.n = this.lentas = 0; }
  medir(ms: number, actual: Calidad): Calidad | null {
    if (ms > 1000) { this.reiniciar(); return null; } if (this.espera > 0) { this.espera -= ms; return null; }
    this.suma += ms; this.n++; if (this.suma < 2000) return null;
    const fps = 1000 * this.n / this.suma; this.suma = this.n = 0; this.lentas = fps < 38 ? this.lentas + 1 : 0;
    if (this.lentas < 2) return null; this.reiniciar(); return BAJO[actual];
  }
}
