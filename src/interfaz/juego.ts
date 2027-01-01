// Punto de entrada del juego: reloj, acciones y conexión entre motor, escena e interfaz.
import { B, C, DIF, M, MOD, PREGUNTAS, REGLAS } from '../sim/datos.ts';
import { aCodigo, deCodigo } from '../sim/ajuste.ts';
import { buscarSitio, crearMapa, distanciaCiudad, huella, revisar, type Sitio } from '../sim/mapa.ts';
import { DIAS_ANIO, Partida, repetir, type Accion } from '../sim/motor.ts';
import { $avisos, $calidad, $ciclo, $cifras, $familia, $pausarEventos, type Familia, $pulso, $sel, $velocidad, avisar, cerrarAviso } from '../estado/almacenes.ts';
import { borrar, guardar, ingresosDe, leer } from '../estado/guardado.ts';
import { FAMILIA, type Familia as Voz } from '../audio/ambiente.ts';
import type { Efecto } from '../audio/efectos.ts';
import { Sonido, type Canal } from '../audio/sonido.ts';
import { Mundo } from '../escena/mundo.ts';
import type { Calidad } from '../escena/posproceso.ts';
import { inicial, Vigia } from '../estado/calidad.ts';
import { Guia, LECTURA, semillaConNubes, type Paso } from '../estado/guia.ts';
import { nombre, txt, usarModo } from '../i18n/textos.ts';
import { pintarEvento, pintarPregunta, pintarResumen } from './evento.ts';
import { iniciarBalance, pintarBalance } from './balance.ts';
import { niveles } from './rasgos.ts';
import { anillo, detalleCortes, detalleEficiencia, detalleMolestias, pintarBarra } from './barra.ts';
import { pintarFicha } from './ficha.ts';
import { iniciarGlobo } from './globo.ts';
import { pintarGuia } from './guia.ts';
import { icono } from './iconos.ts';
import { pintarMenu } from './menu.ts';
import { $, pintar } from './dom.ts';
import { ent, pct } from './formato.ts';

const q = new URLSearchParams(location.search), reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
const previa = q.get('continuar') === '1' ? leer() : null, GUIA = 'micromundo-energia-play:guia';
// La guía se ofrece la primera vez. Si se cierra a medias, sigue al continuar la partida.
let guiada: string | null = null; try { guiada = localStorage.getItem(GUIA); } catch { /* sin almacenamiento */ }
const anotarGuia = (x: 'curso' | 'hecha') => { guiada = x; try { localStorage.setItem(GUIA, x); } catch { /* sin almacenamiento */ } };
// Lo que pide la dirección, si es válido; si no, público general en Normal.
const pedido = previa ? null : deCodigo(q.get('codigo') ?? ''), modo = previa?.modo ?? (q.get('modo') === 'escolar' ? 'escolar' : 'general');
const dif = previa?.dif ?? (modo === 'general' && pedido ? pedido.dif : MOD[modo]!.grados.includes(q.get('dif') ?? '') ? q.get('dif')! : 'normal'), ajuste = previa ? previa.ajuste : modo === 'general' ? pedido?.ajuste ?? null : null;
const semilla = previa?.semilla ?? (Math.abs(Math.trunc(Number(q.get('semilla')))) || (guiada === 'hecha' ? 1 + Math.floor(Math.random() * 9999) : semillaConNubes({ dif, modo })));
usarModo(MOD[modo]!.textos); const escolar = MOD[modo]!.textos === 'escolar', A = txt.avisos; document.body.classList.toggle('escolar', escolar); $cifras.set(!escolar);
function abrir() {
  const op = { semilla, dif, modo, ajuste, mapa: crearMapa(semilla) }; if (!previa) return new Partida(op);
  const antes = ingresosDe(previa), r = repetir(antes === undefined ? op : { ...op, ingresos: antes }, previa.registro, previa.t);
  // Si cambiaron las reglas, las acciones guardadas pueden dejar de valer.
  if (r.registro.length !== previa.registro.length) avisar('Las reglas cambiaron desde que guardaste: algunas compras no se pudieron repetir.', 'alerta'); return r;
}
const p = abrir(); if (!previa) history.replaceState(null, '', `?modo=${modo}&dif=${dif}&semilla=${semilla}${p.ajuste ? `&codigo=${aCodigo(dif, p.ajuste)}` : ''}${q.get('webgl') ? '&webgl=1' : ''}`);
const CHISPA = '<svg class="chispa" viewBox="0 0 40 40" aria-hidden="true"><path d="M22 2L6 23h10l-3 15 20-23H22z" fill="#ffb703" stroke="#113a38" stroke-width="2.2" stroke-linejoin="round"/><circle cx="16.500" cy="17" r="1.700" fill="#113a38"/><circle cx="23" cy="17" r="1.700" fill="#113a38"/><path d="M16.500 21q3 3 6 0" fill="none" stroke="#113a38" stroke-width="1.800" stroke-linecap="round"/></svg>';
const guia = new Guia(p); let pasoVisto: Paso | null = null;
const listas = new Set(p.us.filter(u => p.lista(u)).map(u => u.id)), catalogo = [...Object.keys(C).filter(t => p.enCatalogo(t)), ...Object.keys(M).filter(k => p.mejoraEnCatalogo(k))], abiertas = new Set(catalogo.filter(t => p.pob >= p.desbloqueo(t))); let finVisto = false, plazoVisto = p.plazoCumplido, victoriaVista = p.ganoDia >= 0, fallosSeguidos = 0, rescates = p.rescates, sinAyuda = p.sinMedalla, eventosVistos = p.eventos.length, volver: 0 | 1 | 4 | 8 = 0;

const sonido = new Sonido(semilla), SUENA: Partial<Record<Accion['a'], Efecto>> = { construir: 'construir', mejorar: 'mejora', retirar: 'retirar', prestar: 'moneda', pagar: 'moneda', poblar: 'moneda' };
function hacer(a: Accion) { const r = p.aplicar(a); sonido.efecto(!r.ok ? 'error' : a.a === 'contestar' ? a.opcion === PREGUNTAS[p.preguntas.at(-1)!.id]!.correcta ? 'acierto' : 'fallo' : SUENA[a.a] ?? 'clic'); if (r.ok) { guardar(p); $pulso.set($pulso.get() + 1); } else avisar(((txt.motivos as Record<string, string>)[r.motivo] ?? r.motivo).replace('{n}', ent(REGLAS.poblar.alegriaMinima)), 'alerta'); return r.ok; }
const dias = (n: number) => n === 1 ? '1 día' : `${n} días`;
function alPasarHora() {
  const f = p.horas.at(-1)!;
  for (const u of p.us) if (p.lista(u) && !listas.has(u.id)) { listas.add(u.id); avisar(A.lista.replace('{n}', nombre(u.tipo)), 'bien'); }
  for (const t of catalogo) if (!abiertas.has(t) && p.pob >= p.desbloqueo(t)) { abiertas.add(t); avisar(A.desbloqueo.replace('{n}', nombre(t)), 'bien'); }
  if (f.falta / f.demanda > .02) { if (++fallosSeguidos === 2) avisar(A.apagon, 'alerta'); } else fallosSeguidos = 0;
  if (f.hora === 9 && !guia.activa && p.cuenta('solar') && f.gen.solar === undefined && ['nublado', 'lluvia', 'tormenta', 'nieve'].includes(f.cielo)) avisar(A.nublado);
  if (f.hora === 12 && !guia.activa && p.us.some(u => u.tipo === 'eolica' && p.lista(u)) && !f.gen.eolica) avisar(f.vientoHora > 25 ? A.corte : A.calma);
  if (p.eventos.length > eventosVistos) { eventosVistos = p.eventos.length; sonido.efecto('evento'); if ($pausarEventos.get() && $velocidad.get()) { volver = $velocidad.get(); $velocidad.set(0); } }
  if (f.hora !== 23) return; guardar(p); const e = p.eventos.at(-1); if (e?.solo && e.dia === f.dia && e.tipo !== 'subsidio') avisar(A.solo.replace('{n}', txt.eventos[e.tipo].titulo.replace(/[¡!]/g, '')));
  if (p.rescates > rescates) { rescates = p.rescates; const n = p.modo.rescates - rescates; avisar(A.rescate.replace('{n}', n === 0 ? 'Era la última ayuda.' : n === 1 ? 'Queda 1 ayuda más.' : `Quedan ${n} ayudas más.`), 'alerta'); } else if (p.sinMedalla && !sinAyuda && !p.ajuste) { sinAyuda = true; avisar(A.sinAyuda, 'alerta'); }
  if (escolar && p.entorno < 25 && p.dia % 12 === 0) avisar((A as { colapso?: string }).colapso ?? '', 'alerta'); const u = p.hist.at(-1)!;
  if (u.dinero < 0 && p.dia % 6 === 0) avisar(A.deuda, 'alerta'); if (p.dia % DIAS_ANIO === 12 && p.us.some(u => u.tipo === 'carbon' && p.dia - u.listaDia > 48)) avisar(A.carbonViejo);
  if (p.malos > 0 && (p.modo.derrota || p.rescates < p.modo.rescates && p.entorno >= 20)) avisar(A.peligro.replace('{n}', dias(Math.max(1, B.derrota.dias - p.malos))), 'alerta'); if (p.bien > 0 && p.bien % 6 === 1 && p.ganoDia < 0) avisar(A.metas.replace('{n}', dias(DIAS_ANIO - p.bien)), 'bien');
}
const DE_FIN: Record<string, string> = { victoria: 'ciudad', plazo: 'reloj', quiebra: 'dinero', revocatoria: 'cara0', 'colapso ambiental': 'nube' };
function mostrarFin(clave: keyof typeof txt.fin) {
  sonido.efecto(clave === 'victoria' ? 'victoria' : 'derrota'); $velocidad.set(0); const [t, d] = txt.fin[clave] as [string, string], libre = clave === 'victoria' || clave === 'plazo';
  const T = txt.interfaz, limpia = p.limpiaAnual(), dato = (k: string, ic: string, n: string, v: string, x: number, meta: string) => `<li class="${x >= 1 ? 'lograda' : ''}" style="--c:var(--${k})">${anillo(x, icono(ic) + (x >= 1 ? `<i class="hecho">${icono('ok')}</i>` : ''))}<b>${v}</b><span>${n}</span><small>Meta ${meta}</small></li>`;
  const suma = (ic: string, n: string, v: number, nota: string) => `<li class="${v ? '' : 'cero'}">${icono(ic)}<b>${ent(v)}</b><span>${n}<small>${nota}</small></span></li>`;
  const hechas = p.medidas, sugeridas = p.d.metaEficiencia, x = hechas / sugeridas, quienes = escolar ? `<span class="ideas" role="img" aria-label="${hechas} de ${sugeridas}">${Array.from({ length: Math.max(sugeridas, hechas) }, (_, k) => `<i class="${k < hechas ? 'si' : ''}">${icono('eficiencia')}</i>`).join('')}</span>` : `<span class="cuales">${p.deEficiencia.map(k => `<i class="${p.n(k) ? '' : 'no'}" title="${nombre(k)}: nivel ${p.n(k)} de ${M[k]!.niveles}">${icono(k)}${niveles(p, k)}</i>`).join('')}</span>`;
  const eficiencia = `<section class="eficiente ${x >= 1 ? 'lograda' : ''}" style="--c:var(--limpia)">${anillo(x, icono('eficiencia') + (x >= 1 ? `<i class="hecho">${icono('ok')}</i>` : ''))}<div><p><b>${hechas}</b> ${hechas === 1 ? escolar ? 'idea para ahorrar energía' : 'medida de eficiencia' : T.eficiencia.toLowerCase()}</p><small>${escolar ? `Chispa te sugirió ${sugeridas}` : `Sugeridas en ${DIF[dif]!.nombre}: ${sugeridas}`}. ${detalleEficiencia(p)}.</small></div>${quienes}</section>`;
  $('#fin-cuerpo').innerHTML = `<header class="fin-cab"><span class="sello ${clave} ${clave === 'victoria' ? p.medalla : ''}">${icono(DE_FIN[clave] ?? 'ciudad')}</span><div><h2>${t}</h2>${clave === 'victoria' && p.medalla ? `<p class="medalla ${p.medalla}">Medalla de ${p.medalla}, año ${Math.ceil(p.ganoDia / DIAS_ANIO)}</p>` : ''}</div></header><p>${d}</p>${clave === 'victoria' && !p.medalla ? `<p class="medalla">Sin medalla: ${p.ajuste ? 'es una partida personalizada' : 'la ciudad ya había usado toda la ayuda'}.</p>` : ''}
    <ul class="logros">${dato('gente', 'gente', 'Población', ent(p.pob), p.pob / p.d.metaPoblacion, ent(p.d.metaPoblacion))}${dato('alegria', 'alegria', T.alegria, ent(p.alegria), p.alegria / p.d.metaIndice, String(p.d.metaIndice))}${dato('entorno', 'entorno', T.entorno, ent(p.entorno), p.entorno / p.d.metaIndice, String(p.d.metaIndice))}${dato('limpia', 'rayo', 'Energía limpia', pct(limpia), limpia / p.d.metaLimpia, pct(p.d.metaLimpia))}</ul>${eficiencia}
    <ul class="balances">${suma('protesta', T.molestias, p.molestias, detalleMolestias(p))}${suma('corte', T.cortes, p.cortes, detalleCortes(p))}</ul>`;
  $('#fin-seguir').hidden = !libre; $('#fin-resumen').hidden = !escolar; if (!libre) borrar(); ($('#fin') as unknown as HTMLDialogElement).showModal();
}
function revisarFin() { if (p.fin && !finVisto) { finVisto = true; mostrarFin(p.fin); } else if (p.ganoDia >= 0 && !victoriaVista) { victoriaVista = true; plazoVisto = true; mostrarFin('victoria'); } else if (p.plazoCumplido && !plazoVisto) { plazoVisto = true; mostrarFin('plazo'); } }

function pintarTodo() { const s = $sel.get(); pintarBarra(p); pintarMenu(p, s.q === 'construir' ? s.tipo : s.q === 'mejora' ? `m:${s.tipo}` : s.q === 'poblar' ? 'vecinos' : ''); pintarFicha(p, s); pintarBalance(p); pintarEvento(p); pintarGuia(p, guia, s, escolar ? CHISPA : ''); seguirGlobo(); }
/** Lleva la guía al paso que corresponde. Los pasos de lectura detienen el reloj. */
function guiar() {
  if (!guia.activa && !pasoVisto) return; guia.revisar($sel.get().q === 'construir'); if (guia.paso === pasoVisto) return; const antes = pasoVisto; pasoVisto = guia.paso;
  if (!guia.paso) { anotarGuia('hecha'); if (!$velocidad.get() && !document.querySelector('dialog[open]')) $velocidad.set(1); return; }
  if (LECTURA.includes(guia.paso)) { volver = 0; $velocidad.set(0); if (antes) sonido.efecto('listo'); }
  if (['obra', 'clima', 'baja', 'meta'].includes(guia.paso)) $sel.set({ q: 'nada' });
}
function empezarGuia() { anotarGuia('curso'); $sel.set({ q: 'nada' }); guia.empezar(); guiar(); pintarTodo(); }
const seguirGlobo = iniciarGlobo(p); $familia.listen(pintarTodo);
$pulso.listen(() => { guiar(); pintarTodo(); }); $sel.listen(s => { document.body.dataset.sel = s.q; guiar(); pintarTodo(); });
$velocidad.subscribe(v => { for (const b of document.querySelectorAll<HTMLElement>('[data-vel]')) b.setAttribute('aria-pressed', String(+b.dataset.vel! === v)); document.body.classList.toggle('pausado', v === 0); });
$cifras.listen(pintarTodo); $cifras.subscribe(v => document.body.classList.toggle('con-cifras', v));
const abrirDialogo = (s: string) => { const d = $(s) as unknown as HTMLDialogElement; if (!d.open) d.showModal(); }, seguir = () => { if (volver && !p.fin) $velocidad.set(volver); volver = 0; };
function preguntar() { if (!p.preguntaAbierta || document.querySelector('dialog[open]')) return; if ($velocidad.get()) { volver = $velocidad.get(); $velocidad.set(0); } pintarPregunta(p); abrirDialogo('#pregunta'); sonido.efecto('pregunta'); }
$avisos.subscribe(l => pintar($('#avisos'), l.map(a => `<div class="aviso ${a.tono}">${escolar ? CHISPA : icono(a.tono === 'alerta' ? 'alerta' : a.tono === 'bien' ? 'ok' : 'info')}<span>${a.texto}</span><button data-aviso="${a.id}" aria-label="Cerrar aviso">×</button></div>`).join('')));

let avisoVisto = 0; $avisos.listen(l => { const a = l.at(-1); if (!a || a.id <= avisoVisto) return; avisoVisto = a.id; if (a.tono !== 'info') sonido.efecto(a.tono === 'bien' ? 'listo' : 'alerta', true); });
function silenciar(mudo = !sonido.ajustes.mudo) { sonido.ajustar({ mudo }); pintarSonido(); }
function pintarSonido() { const b = $('#boton-sonido'), { mudo } = sonido.ajustes; b.setAttribute('aria-pressed', String(mudo)); b.setAttribute('aria-label', mudo ? 'Activar el sonido' : 'Silenciar'); b.innerHTML = icono(mudo ? 'mudo' : 'sonido'); }
for (const x of document.querySelectorAll<HTMLInputElement>('[data-canal]')) { const k = x.dataset.canal as Canal; x.value = String(Math.round(sonido.ajustes[k] * 100)); x.addEventListener('input', () => { sonido.ajustar({ [k]: +x.value / 100, mudo: false }); pintarSonido(); }); if (k === 'efectos') x.addEventListener('change', () => sonido.efecto('elegir')); }
pintarSonido();
/** Lo que se oye: el estado de la ciudad y las centrales cerca del centro de la vista. */
function escuchar() {
  const m = mundo!, { foco, zoom } = m.camara, H = p.mapa!.H, f = p.horas.at(-1), cerca: Partial<Record<Voz, { g: number; pan: number }>> = {}, lupa = Math.max(0, Math.min(1, (zoom - 1) / 1.1));
  if (lupa) for (const u of p.us) if (u.sitio && p.lista(u) && Math.abs(u.prod) > .01) { const [w, d] = C[u.tipo]!.huella, g = lupa * Math.max(0, 1 - Math.hypot(u.sitio.i + w / 2 - H - foco.x, u.sitio.j + d / 2 - H - foco.z) / 13), v = FAMILIA[u.tipo]!; if (g > (cerca[v]?.g ?? 0)) cerca[v] = { g, pan: Math.max(-.7, Math.min(.7, (m.pantalla(u.tipo, u.sitio).x / innerWidth * 2 - 1) * .8)) }; }
  const humo = f ? ['carbon', 'diesel', 'ciclo', 'respaldo'].reduce((s, k) => s + (f.gen[k] ?? 0), 0) / Math.max(1, f.demanda) : 0;
  sonido.estado({ pob: p.pob, alegria: p.alegria, entorno: p.entorno, noche: m.noche, viento: p.tiempo.viento, cielo: p.tiempo.cielo, ola: p.tiempo.ola, fosil: humo, zoom, pausa: !$velocidad.get(), cerca });
}

const bosque = (tipo: string, s: Sitio) => huella(p.mapa!, tipo, s).filter(k => p.mapa!.tipo[k] === 'bosque').length;
function sugerir(tipo: string) { const m = p.mapa!; return buscarSitio(m, tipo, (s, r) => { const d = distanciaCiudad(m, tipo, s); return p.factorSitio(tipo, s) * 40 - bosque(tipo, s) * 2 - r.desnivel * 7 + Math.min(16, d) * C[tipo]!.rechazo * .2 - Math.max(0, d - 16) * .5; }); }
function construir() { const s = $sel.get(); if (s.q !== 'construir' || !s.sitio) return; if (hacer({ a: 'construir', tipo: s.tipo, sitio: s.sitio })) $sel.set(!guia.activa && p.puedeConstruir(s.tipo, sugerir(s.tipo)).ok ? { ...s, sitio: null } : { q: 'nada' }); }

document.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return; const d = b.dataset, s = $sel.get();
  if (d.central || d.mejora) sonido.efecto('elegir'); else if (!d.responder && !d.opcion && !d.prestar && !d.pagar && !d.orden && !['construir', 'mejorar', 'retirar', 'sonido', 'poblar'].includes(d.h ?? '')) sonido.efecto('clic');
  if (d.familia) { $familia.set(d.familia as Familia); $('#bandeja').scrollLeft = 0; return; }
  if (d.responder) { if (hacer({ a: 'responder', n: +d.n!, resp: d.responder as 'a' | 'b' })) seguir(); }
  else if (d.opcion) { if (hacer({ a: 'contestar', opcion: +d.opcion })) pintarPregunta(p); } else if (d.ver) { const u = p.us.find(u => u.id === +d.ver!); if (u) { $sel.set({ q: 'unidad', id: u.id }); if (u.sitio) mundo?.irA(u.tipo, u.sitio); } }
  else if (d.prestar) hacer({ a: 'prestar', monto: +d.prestar }); else if (d.pagar) hacer({ a: 'pagar', monto: +d.pagar }); else if (d.orden) hacer({ a: 'orden', orden: d.orden as 'limpio' | 'barato' });
  else if (d.hab) $sel.set({ q: 'poblar', hab: +d.hab }); else if (d.h === 'vecinos') $sel.set(s.q === 'poblar' ? { q: 'nada' } : { q: 'poblar', hab: REGLAS.poblar.opciones[0]!.hab });
  else if (d.h === 'poblar' && s.q === 'poblar') { if (hacer({ a: 'poblar', hab: s.hab })) avisar(A.vecinos.replace('{n}', ent(s.hab)), 'bien'); }
  else if (d.h === 'finanzas') $sel.set(s.q === 'finanzas' ? { q: 'nada' } : { q: 'finanzas' }); else if (d.h === 'cerrar-pregunta') { ($('#pregunta') as unknown as HTMLDialogElement).close(); seguir(); }
  else if (d.h === 'resumen') { pintarResumen(p); $velocidad.set(0); ($('#ajustes') as unknown as HTMLDialogElement).close(); abrirDialogo('#resumen'); } else if (d.h === 'imprimir') print();
  else if (d.central) { $sel.set(s.q === 'construir' && s.tipo === d.central ? { q: 'nada' } : { q: 'construir', tipo: d.central, sitio: null }); }
  else if (d.mejora) $sel.set(s.q === 'mejora' && s.tipo === d.mejora ? { q: 'nada' } : { q: 'mejora', tipo: d.mejora }); else if (d.vel) { volver = 0; $velocidad.set(+d.vel as 0 | 1 | 4 | 8); } else if (d.aviso) cerrarAviso(+d.aviso);
  else if (d.h === 'construir') construir(); else if (d.h === 'mejorar' && s.q === 'mejora') { if (hacer({ a: 'mejorar', tipo: s.tipo })) { avisar(`${nombre(s.tipo)}: nivel ${p.n(s.tipo)}.`, 'bien'); if (M[s.tipo]!.eficiencia && p.medidas === p.d.metaEficiencia) avisar(A.eficiencia.replace('{n}', ent(p.medidas)), 'bien'); if (s.tipo === 'autosElec') avisar(A.autos); } }
  else if (d.h === 'sugerir' && s.q === 'construir') { const x = sugerir(s.tipo); if (x) { $sel.set({ ...s, sitio: x }); mundo?.irA(s.tipo, x); } else avisar('No queda un lugar válido en el mapa.', 'alerta'); }
  else if (d.h === 'retirar' && s.q === 'unidad') { if (d.seguro) { hacer({ a: 'retirar', id: s.id }); $sel.set({ q: 'nada' }); } else { d.seguro = '1'; b.textContent = '¿Retirar?'; } }
  else if (d.h === 'cerrar') $sel.set({ q: 'nada' }); else if (d.h === 'sonido') { silenciar(); sonido.efecto('clic'); } else if (d.h === 'balance') b.setAttribute('aria-expanded', String(document.body.classList.toggle('con-balance')));
  else if (d.h === 'tabla') { const t = $('#tabla'); t.hidden = !t.hidden; b.setAttribute('aria-expanded', String(!t.hidden)); pintarBalance(p); } else if (d.h === 'giro-i') mundo?.camara.rotar(-1); else if (d.h === 'giro-d') mundo?.camara.rotar(1); else if (d.h === 'mas') mundo?.camara.paso(1); else if (d.h === 'menos') mundo?.camara.paso(-1);
  else if (d.h === 'ajustes') ($('#ajustes') as unknown as HTMLDialogElement).showModal(); else if (d.h === 'empezar') { ($('#inicio') as unknown as HTMLDialogElement).close(); anotarGuia('hecha'); $velocidad.set(1); }
  else if (d.h === 'guia') { for (const x of ['#inicio', '#ajustes']) ($(x) as unknown as HTMLDialogElement).close(); empezarGuia(); } else if (d.h === 'seguir-guia') { guia.seguir(); guiar(); pintarTodo(); } else if (d.h === 'saltar-guia') { guia.terminar(); guiar(); pintarTodo(); }
});
addEventListener('keydown', e => {
  if ((e.target as HTMLElement).closest('input,select,dialog')) return; const k = e.key.toLowerCase();
  if (k === ' ') { if ((e.target as HTMLElement).closest('button')) return; e.preventDefault(); $velocidad.set($velocidad.get() ? 0 : 1); } else if (k === '1') $velocidad.set(1); else if (k === '2') $velocidad.set(4); else if (k === '3') $velocidad.set(8); else if (k === 'm') silenciar(); else if (k === 'q') mundo?.camara.rotar(-1); else if (k === 'e') mundo?.camara.rotar(1); else if (k === 'escape') $sel.set({ q: 'nada' });
});
const tactil = matchMedia('(pointer: coarse)').matches, vigia = new Vigia(); let automatica = true;
$<HTMLSelectElement>('#calidad').addEventListener('change', e => { const x = (e.target as HTMLSelectElement).value as Calidad | 'auto', c = x === 'auto' ? inicial(tactil, Math.min(innerWidth, innerHeight)) : x; automatica = x === 'auto'; vigia.reiniciar(); $calidad.set(c); mundo?.calidad(c); try { localStorage.setItem('micromundo-energia-play:calidad', x); } catch { /* sin almacenamiento */ } });
$<HTMLInputElement>('#pausar').addEventListener('change', e => $pausarEventos.set((e.target as HTMLInputElement).checked)); $<HTMLInputElement>('#cifras').addEventListener('change', e => $cifras.set((e.target as HTMLInputElement).checked));
$('#pregunta').addEventListener('cancel', e => { if (p.preguntaAbierta) e.preventDefault(); else seguir(); });
$<HTMLInputElement>('#ciclo').addEventListener('change', e => $ciclo.set((e.target as HTMLInputElement).checked));

const FLUJO = 'micromundo-energia-play:flujo'; let mundo: Mundo | null = null;
$<HTMLInputElement>('#flujo').addEventListener('change', e => { const si = (e.target as HTMLInputElement).checked; if (mundo) mundo.flujo = si; try { localStorage.setItem(FLUJO, si ? '1' : '0'); } catch { /* sin almacenamiento */ } });
function presentar() {
  const d = p.d, metas = `<ul class="metas"><li style="--c:var(--gente)">${icono('gente')}<b>${ent(d.metaPoblacion)}</b> habitantes</li><li style="--c:var(--limpia)">${icono('rayo')}<b>${pct(d.metaLimpia)}</b> energía limpia</li><li style="--c:var(--alegria)">${icono('alegria')}<b>${d.metaIndice}</b> alegría</li><li style="--c:var(--entorno)">${icono('entorno')}<b>${d.metaIndice}</b> ${txt.interfaz.entorno.toLowerCase()}</li></ul><p class="consejo" style="--c:var(--limpia)">${icono('eficiencia')}<span>${escolar ? `Te ayudará usar <b>${d.metaEficiencia} ideas para ahorrar energía</b>, como las luces LED.` : `Sugerencia: toma <b>${d.metaEficiencia} medidas de eficiencia</b>, como la iluminación LED. No son obligatorias para ganar.`}</span></p>`;
  $('#inicio-cuerpo').innerHTML = escolar ? `<div class="saludo">${CHISPA}<h2>¡Hola! Soy Chispa</h2></div><p>Tu ciudad usa dos generadores que queman diésel. Son caros y hacen humo. ¿Me ayudas a buscar energía mejor?</p>${metas}<p>Llena los cuatro anillos y mantenlos así un año entero. Tienes ${d.metaAnio} años. ¡Yo te aviso de todo!</p>`
    : `<h2>Tu ciudad depende del diésel</h2><p>Hazla crecer con energía limpia, sin arruinar su entorno.</p>${metas}<p>Llena los cuatro anillos y mantenlos un año seguido, sin deuda, antes del año ${d.metaAnio}.</p>`;
  if (guiada === 'hecha') { $('#con-guia').className = 'secundario'; $('#sin-guia').className = 'principal'; $('#sin-guia').textContent = 'Empezar'; $('#con-guia').textContent = 'Con guía'; $('#sin-guia').autofocus = true; $('#con-guia').autofocus = false; }
  $('#partida').innerHTML = `${escolar ? 'Modo escolar' : 'Público general'} · ${p.ajuste ? 'Personalizada desde ' : ''}${DIF[dif]!.nombre}${escolar ? '' : ` · Mapa <b>${semilla}</b>${p.ajuste ? ` · Código <b>${aCodigo(dif, p.ajuste)}</b>` : ''}`}`;
  $('#fila-cifras').hidden = $('#boton-resumen').hidden = !escolar; $<HTMLInputElement>('#cifras').checked = $cifras.get();
}
async function empezar() {
  iniciarBalance(); presentar(); if (reducir) $ciclo.set(false); $<HTMLInputElement>('#ciclo').checked = $ciclo.get(); let c = inicial(tactil, Math.min(innerWidth, innerHeight)); try { const g = localStorage.getItem('micromundo-energia-play:calidad'); if (g === 'alta' || g === 'media' || g === 'baja') { c = g; automatica = false; } } catch { /* sin almacenamiento */ } $calidad.set(c); $<HTMLSelectElement>('#calidad').value = automatica ? 'auto' : c; pintarTodo();
  const lienzo = $('#lienzo');
  try { mundo = await Mundo.crear(lienzo, p, c, reducir); } catch (e) { console.error(e); $('#cargando').textContent = 'Este navegador no pudo iniciar los gráficos 3D. Prueba con una versión reciente de Chrome, Edge o Firefox.'; return; }
  try { mundo.flujo = $<HTMLInputElement>('#flujo').checked = localStorage.getItem(FLUJO) !== '0'; } catch { /* sin almacenamiento */ }
  const medir = () => { const ancha = innerWidth > 1100, abajo = $('#menu').offsetHeight + (ancha ? 0 : Math.max($('#ficha').offsetHeight, 44) + 8); mundo!.medir(innerWidth, innerHeight, ancha ? { izq: 0, der: 0, arriba: 58, abajo } : { izq: 0, der: 0, arriba: 104, abajo }); }; medir(); $sel.listen(() => { if (innerWidth <= 1100) medir(); }); addEventListener('resize', medir); const el = lienzo.querySelector('canvas')!;
  el.addEventListener('pointermove', e => { const s = $sel.get(); if (s.q !== 'construir' || e.pointerType !== 'mouse' || e.buttons) return; const c = mundo!.casilla(e.clientX, e.clientY); if (!c) return; const x = mundo!.esquina(s.tipo, c); if (x.i !== s.sitio?.i || x.j !== s.sitio?.j) $sel.set({ ...s, sitio: x }); });
  el.addEventListener('pointerup', e => {
    if (mundo!.camara.arrastrado || e.button) return; const c = mundo!.casilla(e.clientX, e.clientY), s = $sel.get(); if (!c) return;
    if (s.q === 'construir') { const x = mundo!.esquina(s.tipo, c); $sel.set({ ...s, sitio: x }); if (e.pointerType === 'mouse') { if (p.puedeConstruir(s.tipo, x).ok) construir(); else avisar((txt.motivos as Record<string, string>)[(p.puedeConstruir(s.tipo, x) as { motivo: string }).motivo]!, 'alerta'); } return; }
    const id = p.mapa!.ocupado[c.j * p.mapa!.N + c.i]!; if (id) sonido.efecto('elegir'); $sel.set(id ? { q: 'unidad', id } : { q: 'nada' });
  });
  $('#motor-grafico').textContent = mundo.motorGrafico; $('#cargando').remove(); if (!previa) ($('#inicio') as unknown as HTMLDialogElement).showModal(); else if (guiada === 'curso') empezarGuia();
  // La ventana de una central la acompaña en el mapa; se corre al otro lado si no cabe.
  const ficha = $('#ficha'), ubicar = () => {
    const s = $sel.get(), u = s.q === 'unidad' ? p.us.find(u => u.id === s.id) : null; if (!u?.sitio || innerWidth <= 1100) { if (ficha.style.left) ficha.style.left = ficha.style.top = ''; return; }
    const q = mundo!.pantalla(u.tipo, u.sitio), w = ficha.offsetWidth, h = ficha.offsetHeight, izq = q.x + 46 + w > innerWidth - 64 || mundo!.ciudadX > q.x && q.x - 46 - w > 12; /* Del lado contrario a la ciudad, para no tapar su línea de energía. */ ficha.classList.toggle('a-la-izquierda', izq);
    const x = Math.max(12, Math.min(innerWidth - w - 64, izq ? q.x - 46 - w : q.x + 46)), y = Math.max(80, Math.min(innerHeight - h - $('#menu').offsetHeight - 24, q.y - h / 2)); ficha.style.left = `${x.toFixed(0)}px`; ficha.style.top = `${y.toFixed(0)}px`; ficha.style.setProperty('--punta', `${Math.max(18, Math.min(h - 18, q.y - y)).toFixed(0)}px`);
  };
  let antes = performance.now(), ac = 0, oido = 0;
  const cuadro = (t: number) => {
    if (automatica && !document.hidden) { const c = vigia.medir(t - antes, $calidad.get()); if (c) { $calidad.set(c); mundo!.calidad(c); avisar('Bajé la calidad gráfica para que el juego vaya más fluido. Puedes cambiarla en Ajustes.'); } }
    const dt = Math.min(.1, (t - antes) / 1000); antes = t; const v = p.fin ? 0 : $velocidad.get(); ac += dt * v; let n = 0; while (ac >= 1 && $velocidad.get() && !p.preguntaAbierta) { ac--; if (!p.paso()) break; alPasarHora(); n++; revisarFin(); } if (n) { $pulso.set($pulso.get() + 1); preguntar(); }
    const s = $sel.get(); mundo!.cuadro(dt, Math.min(1, ac), v, { construir: s.q === 'construir' ? s.tipo : null, sitio: s.q === 'construir' ? s.sitio : null, unidad: s.q === 'unidad' ? s.id : null }, $ciclo.get()); ubicar(); if (t - oido > 250) { oido = t; escuchar(); } requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro); if (import.meta.env.DEV) Object.assign(window, { juego: { p, guia, mundo, sonido, $sel, $velocidad, hacer, sugerir, revisar, miniaturas: async () => (await import('../escena/miniaturas.ts')).miniaturas(), pulso: () => $pulso.set($pulso.get() + 1), avanzar(h: number) { for (let k = 0; k < h; k++) { if (!p.paso()) break; alPasarHora(); } revisarFin(); $pulso.set($pulso.get() + 1); preguntar(); } } });
}
addEventListener('pagehide', () => { if (!p.fin) guardar(p); });
void empezar();
