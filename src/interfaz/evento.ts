// Eventos con sus dos respuestas, pregunta anual y resumen para la clase.
import type { Partida } from '../sim/motor.ts';
import { DIAS_ANIO } from '../sim/motor.ts';
import type { Evento, Respuesta } from '../sim/eventos.ts';
import { PREGUNTAS, REGLAS } from '../sim/datos.ts';
import { esc, nombre, txt } from '../i18n/textos.ts';
import { cr, ent, pct } from './formato.ts';
import { icono } from './iconos.ts';
import { $, pintar } from './dom.ts';

const de = (p: Partida, e: Evento) => e.central ?? p.us.find(u => u.id === e.unidad)?.tipo ?? '';
export function pintarEvento(p: Partida) {
  const caja = $('#evento'), x = p.pendiente, activos = p.eventos.filter(e => e.resp && e.hasta > p.dia && e.hasta - e.dia > 1); caja.hidden = !x && !activos.length; caja.classList.toggle('abierto', !!x);
  if (caja.hidden) return;
  if (!x) { pintar(caja, `<ul class="activos">${activos.map(e => { const q = e.hasta - p.dia; return `<li data-k="ev-${e.tipo}" data-tip="${txt.eventos[e.tipo].titulo}|${e.central ? `${nombre(e.central)}. ` : ''}${q === 1 ? 'Último día' : `Quedan ${q} días`}" aria-label="${txt.eventos[e.tipo].titulo}, ${q} días">${icono(e.tipo)}<b>${q}</b></li>`; }).join('')}</ul>`); return; }
  const { e, n } = x, T = txt.eventos[e.tipo], quien = de(p, e);
  const boton = (r: Respuesta) => { const c = p.costoResp(e.tipo, r); return `<button data-responder="${r}" data-n="${n}" data-k="resp-${r}" ${c > p.dinero && c > 0 ? 'disabled' : ''}><b>${T[r]}</b><small>${T[`${r}Sub`]}</small><em>${icono('dinero')}${c ? ent(c) : 'gratis'}</em></button>`; };
  pintar(caja, `<header><span class="sello">${icono(e.tipo)}</span><h2>${T.titulo}</h2></header><p>${T.texto.replace('{n}', quien ? nombre(quien) : 'ya retirada')}</p><div class="respuestas">${boton('a')}${boton('b')}</div>${e.unidad ? `<button class="enlace" data-ver="${e.unidad}">Ver la central</button>` : e.central ? `<button class="enlace" data-central="${e.central}">Ver la central</button>` : ''}`);
}
export function pintarPregunta(p: Partida) {
  const q = p.preguntas.at(-1); if (!q) return; const P = PREGUNTAS[q.id]!, lista = q.resp >= 0, bien = q.resp === P.correcta;
  pintar($('#pregunta-cuerpo'), `<p class="sobre">Pregunta del año ${p.preguntas.length}</p><h2>${P.texto}</h2><div class="opciones">${P.opciones.map((o, k) => `<button data-opcion="${k}" ${lista ? 'disabled' : ''} class="${lista && k === P.correcta ? 'bien' : lista && k === q.resp ? 'mala' : ''}">${o}${lista && k === P.correcta ? ' ✓' : ''}</button>`).join('')}</div>${lista ? `<p role="status"><b>${bien ? `¡Correcto! Ganaste ${cr(REGLAS.bonoPregunta)}.` : 'No era esa, y no pasa nada.'}</b> ${P.explica}</p><button class="principal" data-h="cerrar-pregunta" autofocus>Seguir</button>` : ''}`);
}
export function pintarResumen(p: Partida) {
  const anios = new Map<number, string[]>(), dueno = new Map<number, string>(); const pon = (t: number, s: string) => { const a = Math.floor(t / 24 / DIAS_ANIO) + 1; anios.set(a, [...anios.get(a) ?? [], s]); }; let id = 3;
  // Los identificadores siguen el orden de construcción; las dos primeras son los generadores iniciales.
  for (const { t, accion: a } of p.registro) {
    if (a.a === 'construir') { dueno.set(id++, a.tipo); pon(t, `Construiste: ${nombre(a.tipo)}`); } else if (a.a === 'mejorar') pon(t, `Mejoraste: ${nombre(a.tipo)}`); else if (a.a === 'retirar') pon(t, `Retiraste: ${nombre(dueno.get(a.id) ?? 'diesel')}`);
    else if (a.a === 'responder') { const e = p.eventos[a.n]!; pon(t, `${txt.eventos[e.tipo].titulo.replace(/[¡!]/g, '')}: ${txt.eventos[e.tipo][a.resp].toLowerCase()}`); }
  }
  const junta = (l: string[]) => { const n = new Map<string, number>(); for (const x of l) n.set(x, (n.get(x) ?? 0) + 1); return [...n].map(([x, k]) => k > 1 ? `${x} (${k})` : x); };
  const cortes = p.hist.filter((_, k) => k % DIAS_ANIO === DIAS_ANIO - 1 || k === p.hist.length - 1), aciertos = p.preguntas.filter(q => q.resp === PREGUNTAS[q.id]!.correcta).length;
  $('#resumen-cuerpo').innerHTML = `<h2>Resumen de tu ciudad</h2><p>Micromundo Energía Play · Mapa ${p.semilla} · ${Math.floor(p.anio)} ${Math.floor(p.anio) === 1 ? 'año jugado' : 'años jugados'}${p.preguntas.length ? ` · ${aciertos} de ${p.preguntas.length} preguntas correctas` : ''} · ${p.medidas} ${p.medidas === 1 ? 'idea' : 'ideas'} para ahorrar energía</p>
    <div class="tabla-marco"><table><thead><tr><th>Año</th><th>Población</th><th>${txt.interfaz.alegria}</th><th>${txt.interfaz.entorno}</th><th>Energía limpia</th></tr></thead><tbody>${cortes.map(h => { const u = p.hist.slice(Math.max(0, h.dia - DIAS_ANIO + 1), h.dia + 1); return `<tr><th>${Math.floor(h.dia / DIAS_ANIO) + 1}</th><td>${ent(h.pob)}</td><td>${ent(h.S)}</td><td>${ent(h.A)}</td><td>${pct(u.reduce((s, x) => s + x.limpia, 0) / u.length)}</td></tr>`; }).join('')}</tbody></table></div>
    <h3>Tus decisiones</h3>${anios.size ? `<dl class="decisiones">${[...anios].map(([a, l]) => `<div><dt>Año ${a}</dt><dd>${junta(l).join('. ')}.</dd></div>`).join('')}</dl>` : '<p>Todavía no tomas decisiones.</p>'}
    <h3>Para conversar en clase</h3><ol>${esc.cierre.map(x => `<li>${x}</li>`).join('')}</ol>`;
}
