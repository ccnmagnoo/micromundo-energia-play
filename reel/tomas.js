// Graba las tomas del reel con las escenas reales del juego, cuadro por cuadro.
import { Mundo } from '@juego/escena/mundo.ts';
import { Partida } from '@juego/sim/motor.ts';
import { buscarSitio, crearMapa, distanciaCiudad, huella } from '@juego/sim/mapa.ts';
import { C } from '@juego/sim/datos.ts';
import { TOMAS } from './guion.js';

export const FPS = 30, ANCHO = 720, ALTO = 1280;
const sembrar = s => { let a = s >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Mismo criterio que la lupa del juego para elegir el lugar. */
function sugerir(p, tipo, extra = () => 0) { const m = p.mapa, bosque = s => huella(m, tipo, s).filter(k => m.tipo[k] === 'bosque').length; return buscarSitio(m, tipo, (s, r) => { const d = distanciaCiudad(m, tipo, s); return p.factorSitio(tipo, s) * 40 - bosque(s) * 2 - r.desnivel * 7 + Math.min(16, d) * C[tipo].rechazo * .2 - Math.max(0, d - 16) * .5 + extra(s, d); }); }
function preparar(x) {
  const p = new Partida({ semilla: x.semilla, dif: 'relajado', mapa: crearMapa(x.semilla) }); p.sinEventos = true; p.eventos = []; p.dinero = 1e6;
  if (x.sinDiesel) for (const u of [...p.us]) p.aplicar({ a: 'retirar', id: u.id });
  for (const [tipo, n, extra] of x.centrales ?? []) for (let k = 0; k < n; k++) { const s = sugerir(p, tipo, extra && ((s, d) => extra(s, d, p))); if (s) p.poner(tipo, s, -200); else console.log('sin sitio', tipo); }
  p.registro = []; p.pob = x.pob ?? 20000; p.entorno = x.entorno ?? 80; p.alegria = x.alegria ?? 75; p.mej = { ...x.mej }; p.dia = x.dia ?? 30; for (const u of p.us) if (u.tipo === 'hidro' || u.tipo === 'bateria') u.carga = (C[u.tipo].mwh ?? C[u.tipo].mw * 96) * .9;
  return p;
}
/** Calcula la producción de las centrales para una hora y un cielo, sin que avance la partida. */
function producir(p, hora, t) { const d = p.dia, pob = p.pob, e = p.entorno, a = p.alegria; p.tiempo = { ...p.tiempo, ...t }; p.hora = Math.min(22, Math.floor(hora)); p.paso(); Object.assign(p, { dia: d, pob, entorno: e, alegria: a, hora, tiempo: { ...p.tiempo, ...t } }); return p.horas.at(-1); }

window.nombres = Object.keys(TOMAS);
window.grabar = async (nombre, { solo = null } = {}) => {
  const x = TOMAS[nombre], l = document.querySelector('#l'); l.innerHTML = ''; sembrar(7); const p = preparar(x), e = { p, hora: x.hora ?? 12, cielo: x.cielo ?? 'despejado', viento: x.viento ?? 9, ola: .6, producir: (h, t) => producir(p, h, t) };
  producir(p, e.hora, e);
  const w = await Mundo.crear(l, p, 'alta', false); w.r.setPixelRatio(3); w.medir(ANCHO, ALTO, { izq: 0, der: 0, arriba: 0, abajo: 0 }); w.flujo = x.flujo ?? true; const m = p.mapa, c = w.camara; e.w = w;
  e.ciudad = { x: m.ci + .5 - m.H, z: m.cj + .5 - m.H }; e.central = (tipo, n = 0) => { const u = p.us.filter(u => u.tipo === tipo)[n], [a, b] = C[tipo].huella; return { x: u.sitio.i - m.H + a / 2, z: u.sitio.j - m.H + b / 2, y: m.h[(u.sitio.j + (b >> 1)) * (m.N + 1) + u.sitio.i + (a >> 1)], u }; };
  let cam; c.animar = () => { const { x, z, y = 1.5, az = 45, el = 30 } = cam, a = az * Math.PI / 180, b = el * Math.PI / 180, R = 130.6; c.foco.set(x, y, z); c.cam.position.set(x + Math.sin(a) * Math.cos(b) * R, y + Math.sin(b) * R, z + Math.cos(a) * Math.cos(b) * R); c.cam.lookAt(c.foco); c.cam.updateMatrixWorld(); };
  const sale = document.createElement('canvas'); sale.width = 1080; sale.height = 1920; const g = sale.getContext('2d'); g.imageSmoothingQuality = 'high';
  const N = Math.round(x.dura * FPS), cuadro = (t, dt) => { const k = Math.max(0, Math.min(1, t / x.dura)); cam = x.camara(k, e, t); if (!x.corte) { p.enCorte = false; p.horas.at(-1).falta = 0; } x.cada?.(t, e, dt); p.hora = e.hora; p.tiempo = { ...p.tiempo, cielo: e.cielo, viento: e.viento, ola: e.ola }; c.zoom = 96 / cam.ancho; c.giro = (cam.az ?? 45) * Math.PI / 180; c.proyectar(); w.r._nodes.nodeFrame.update(); w.cuadro(dt, 0, 1, { construir: null, sitio: null, unidad: null }, true); };
  for (let k = 0; k < 90; k++) { cuadro(-1, 1 / FPS); if (k % 15 === 0) await new Promise(r => setTimeout(r, 60)); }
  x.empieza?.(e); for (let k = 0; k < (x.adelanto ?? 0) * FPS; k++) cuadro(0, 1 / FPS);
  for (let k = 0; k < N; k++) {
    cuadro(k / FPS, 1 / FPS); if (solo && !solo.includes(k)) continue;
    g.drawImage(w.r.domElement, 0, 0, 1080, 1920); const b = await new Promise(r => sale.toBlob(r, 'image/jpeg', solo ? .85 : .96)); await fetch(`/guardar/${solo ? 'prueba/' + nombre + '-' : nombre + '/'}${String(k).padStart(4, '0')}.jpg`, { method: 'PUT', body: b });
  }
  const info = w.motorGrafico; w.post.liberar(); w.r.dispose(); l.innerHTML = ''; return `${nombre}: ${N} cuadros, ${info}`;
};
window.listo = true;
