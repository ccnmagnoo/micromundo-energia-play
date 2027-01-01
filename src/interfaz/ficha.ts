// Ventana contextual: construcción, mejora, cuentas o una central del mapa.
import { B, C, EV, M, REGLAS, K } from '../sim/datos.ts';
import { esFijo, revisar } from '../sim/mapa.ts';
import type { Accion, Partida } from '../sim/motor.ts';
import { $cifras, type Seleccion } from '../estado/almacenes.ts';
import { esc, nombre, txt } from '../i18n/textos.ts';
import { cr, dec, ent, pct, signo } from './formato.ts';
import { icono } from './iconos.ts';
import { anillo } from './barra.ts';
import { colorDe, imagen, niveles, rasgos } from './rasgos.ts';
import { $, pintar } from './dom.ts';

type T3 = { lema: string; pro: string; contra?: string };
const T = txt.centrales as Record<string, T3>, TM = txt.mejoras as Record<string, T3>, MOT = txt.motivos as Record<string, string>;
const fila = (a: string, b: string, t = '') => `<div class="fila"><dt>${a}</dt><dd class="${t}">${b}</dd></div>`;
const cabeza = (ic: string, titulo: string, sub: string) => `<header>${ic}<div><h2>${titulo}</h2><p>${sub}</p></div></header>`;
const precio = (x: number) => `<span class="precio">${icono('dinero')}${ent(x)}</span>`;
const razones = (x: T3) => `<p class="pro">${icono('mas')}<span>${x.pro}</span></p>${x.contra ? `<p class="contra">${icono('menos')}<span>${x.contra}</span></p>` : ''}`;
// "Saber más" conserva su estado aunque la ventana se redibuje. En modo escolar parte abierto.
let mas: boolean | null = null; const saber = (dentro: string) => `<details data-mas ${mas ?? txt.interfaz.entorno === 'Naturaleza' ? 'open' : ''}><summary>${icono('info')}Saber más</summary><div>${dentro}</div></details>`;
document.addEventListener('toggle', e => { const d = e.target as HTMLDetailsElement; if (d.isConnected && d.matches?.('[data-mas]')) mas = d.open; }, true);
let cache = ['', ''] as [string, string];
function efecto(p: Partida, a: Accion) {
  const cifras = $cifras.get(), clave = JSON.stringify([a, p.dia, p.registro.length, cifras]); if (cache[0] === clave) return cache[1];
  const x = p.comparar(a), I = txt.interfaz, chip = (ic: string, n: string, v: number, mucho: number, texto: string) => { const poco = Math.abs(v) < mucho * .08, flecha = poco ? '=' : (v > 0 ? '▲' : '▼').repeat(!cifras && Math.abs(v) > mucho ? 2 : 1); return `<li class="${poco ? '' : v > 0 ? 'sube' : 'baja'}" data-k="ef-${ic}" data-tip="${n}|En un año ${poco ? 'queda casi igual' : v > 0 ? 'sube' : 'baja'}${cifras && !poco ? ` ${texto}` : ''}" aria-label="${n} ${poco ? 'casi igual' : v > 0 ? 'sube' : 'baja'}">${icono(ic)}<b>${flecha}${cifras && !poco ? ` ${texto}` : ''}</b></li>`; };
  const html = !x ? '' : `<ul class="efecto" aria-label="Efecto estimado a un año">${chip('dinero', 'Dinero al día', x.dinero, 60, ent(Math.abs(x.dinero)))}${chip('alegria', I.alegria, x.alegria, 4, dec(Math.abs(x.alegria)))}${chip('entorno', I.entorno, x.entorno, 4, dec(Math.abs(x.entorno)))}</ul>`;
  cache = [clave, html]; return html;
}
function quieta(p: Partida, u: Partida['us'][number]) {
  const cero = $cifras.get() ? 'Marca 0 MW' : 'No produce', c = C[u.tipo]!, f = p.horas.at(-1), cielo = f?.cielo ?? p.tiempo.cielo, v = (f?.vientoHora ?? 0) * (u.tipo === 'eolicaMarina' ? 1.15 : 1);
  if (u.tipo === 'solar') return K.cielo[cielo]!.solar === 0 ? `${cero} porque el cielo está cubierto.` : `${cero} porque es de noche.`;
  if (u.tipo === 'eolica' || u.tipo === 'eolicaMarina') return v > K.vientoCurva.corte ? 'Frenada por exceso de viento.' : 'Sin viento suficiente.';
  if (c.tipo === 'csp' || c.tipo === 'embalse') return u.carga < 1 ? c.tipo === 'csp' ? 'Sin calor guardado, a la espera de sol directo.' : 'El embalse está vacío, a la espera de lluvia.' : 'Guarda su reserva: la red no la necesita ahora.';
  if (c.tipo === 'almacen') return u.carga < 1 ? 'Descargada, a la espera de energía sobrante.' : 'En espera.';
  return 'En reserva: la red no la necesita ahora.';
}
const tope = (t: string) => C[t]!.mwh ?? (C[t]!.tipo === 'embalse' ? C[t]!.mw * 96 : C[t]!.tipo === 'csp' ? C[t]!.mw * 8 : 0);

export function pintarFicha(p: Partida, s: Seleccion) {
  const caja = $('#ficha'), cuerpo = $('#ficha-cuerpo'), pie = $('#ficha-pie'), cifras = $cifras.get(), I = txt.interfaz; caja.hidden = s.q === 'nada'; caja.dataset.q = s.q; pie.hidden = s.q === 'finanzas'; if (s.q === 'nada') return;
  caja.style.setProperty('--c', s.q === 'construir' ? colorDe(s.tipo) : s.q === 'mejora' ? 'var(--mejora)' : 'var(--oro)');
  if (s.q === 'construir') {
    const t = s.tipo, c = C[t]!, r = s.sitio && revisar(p.mapa!, t, s.sitio), puede = p.puedeConstruir(t, s.sitio), corta = p.pob < p.desbloqueo(t) ? 'poblacion' : c.maxUnidades !== null && p.cuenta(t) >= c.maxUnidades ? 'maximo' : '', of = p.descuento(t);
    const bono = s.sitio && r?.ok ? Math.round((p.factorSitio(t, s.sitio) - 1) * 100) : 0, motivo = corta ? MOT[corta] : !s.sitio ? esFijo(t) ? 'Elige un sitio marcado en el mapa' : 'Elige un lugar en el mapa' : puede.ok ? 'Buen lugar' : MOT[puede.motivo], F = p.modo.fichas ? (esc.fichas as Record<string, { que: string; como: string }>)[t] : undefined;
    pintar(cuerpo, `${cabeza(imagen(t), nombre(t), `${precio(p.capex(t))}${of ? ` <span class="sube">−${ent(of * 100)} %</span>` : ''}`)}${rasgos(t)}
      <p class="estado ${puede.ok ? 'bien' : s.sitio || corta ? 'mal' : ''}" role="status">${icono(puede.ok ? 'ok' : s.sitio || corta ? 'alerta' : 'pin')}<span>${motivo}${bono ? ` · rinde ${signo(bono, ent)} %` : ''}</span></p>${s.sitio && puede.ok ? efecto(p, { a: 'construir', tipo: t, sitio: s.sitio }) : ''}${saber(`${F ? `<p>${F.que} ${F.como}</p>` : `<p>${T[t]!.lema}.</p>`}${razones(T[t]!)}`)}`);
    pintar(pie, `${corta ? '' : `<button data-h="sugerir" data-k="sugerir" data-tip="Sugerir un lugar" aria-label="Sugerir un lugar" class="cuadrado">${icono('buscar')}</button>`}<button class="principal" data-h="construir" data-k="construir" ${puede.ok ? '' : 'disabled'}>Construir</button>`);
  } else if (s.q === 'mejora') {
    const k = s.tipo, m = M[k]!, puede = p.puedeMejorar(k), lleno = p.n(k) >= m.niveles;
    pintar(cuerpo, `${cabeza(`<span class="sello">${icono(k)}</span>`, nombre(k), lleno ? 'Completa' : precio(p.costoMej(k)))}<div class="nivel" role="img" aria-label="Nivel ${p.n(k)} de ${m.niveles}">${niveles(p, k)}</div>${m.eficiencia ? `<p class="chapas"><span class="ahorro">${icono('eficiencia')}${I.esEficiencia}</span></p>` : ''}${razones(TM[k]!)}${puede.ok ? efecto(p, { a: 'mejorar', tipo: k }) : `<p class="estado mal" role="status">${icono('alerta')}<span>${MOT[puede.motivo]}</span></p>`}`);
    pintar(pie, `<button class="principal" data-h="mejorar" data-k="mejorar" ${puede.ok ? '' : 'disabled'}>Subir de nivel</button>`);
  } else if (s.q === 'finanzas') {
    const u = p.hist.at(-1), paso = REGLAS.prestamoPaso, general = p.modo.textos === 'general', pide = Math.min(paso, p.puedePedir), menos = Math.min(paso, p.deuda), neto = u ? u.ingreso - u.costo : 0;
    const lineas: [string, string, number][] = u ? [['rayo', 'Energía', u.cuentas.energia], ['gente', 'Vecinos', u.cuentas.vecinos], ['combustible', 'Combustible', -u.combustible], ['llave', 'Centrales', -u.cuentas.fijo], ['ciudad', 'Servicios', -u.cuentas.servicios], ['nube', I.impuesto, -u.impuesto], ['dinero', 'Intereses', -u.cuentas.interes]] : [], tope = Math.max(1, ...lineas.map(l => Math.abs(l[2])));
    pintar(cuerpo, `${cabeza(`<span class="sello">${icono('dinero')}</span>`, 'Cuentas', u ? `<b class="${neto >= 0 ? 'sube' : 'baja'}">${neto >= 0 ? '▲' : '▼'} ${signo(neto, ent)} cr al día</b>` : 'Listas al terminar el primer día')}<ul class="cuentas">${lineas.filter(l => Math.abs(l[2]) > .5).map(([ic, n, v]) => `<li class="${v > 0 ? 'sube' : 'baja'}">${icono(ic)}<span>${n}</span><i><i style="width:${(Math.abs(v) / tope * 100).toFixed(0)}%"></i></i><b>${signo(v, ent)}</b></li>`).join('')}</ul>
      ${general ? `<div class="bloque"><h3>${icono('dinero')}Préstamo <small>${pct(p.d.interesAnual)} al año</small></h3><div class="medidor ${p.deuda > p.d.deudaMax * .8 ? 'mal' : ''}"><i style="width:${Math.min(100, p.deuda / p.d.deudaMax * 100).toFixed(0)}%"></i></div><p class="extremos"><span>Debes ${ent(p.deuda)}</span><span>Máximo ${ent(p.d.deudaMax)}</span></p><div class="par"><button data-prestar="${pide}" data-k="prestar" ${pide < 1 ? 'disabled' : ''}>+ ${ent(pide || paso)}</button><button data-pagar="${menos}" data-k="pagar" ${menos <= 0 || p.dinero < menos ? 'disabled' : ''}>Pagar ${ent(menos || paso)}</button></div></div>
      <div class="bloque"><h3>${icono('rayo')}Usar primero</h3><div class="par" role="group" aria-label="Orden de despacho">${([['limpio', 'entorno', 'Lo limpio', 'Las reservas se usan antes que los combustibles'], ['barato', 'dinero', 'Lo barato', 'El combustible barato entra antes que las reservas']] as const).map(([o, ic, n, d]) => `<button data-orden="${o}" data-k="orden-${o}" data-tip="${n}|${d}" aria-pressed="${p.orden === o}">${icono(ic)}${n}</button>`).join('')}</div></div>${saber(`<p>Para ganar no puedes tener deuda. Sobre ${cr(p.d.deudaMax)} durante ${B.derrota.dias} días, la ciudad quiebra. ${I.impuesto}: ${p.impuesto().toLocaleString('es-CL', { maximumFractionDigits: 3 })} cr/t.</p>`)}` : ''}`);
  } else if (s.q === 'poblar') {
    const puede = p.puedePoblar(s.hab), g = p.gananciaPoblar(s.hab), dato = (ic: string, n: string, v: string, t: string) => `<li class="${t}"><span>${icono(ic)}<b>${v}</b></span><small>${n}</small></li>`, menos = (k: string, n: string, v: number, mucho: number) => `<span class="baja" aria-label="${n} baja ${dec(v)}">${icono(k)}${cifras ? `−${dec(v)}` : '▼'.repeat(v > mucho ? 3 : v > mucho / 2.5 ? 2 : 1)}</span>`; caja.style.setProperty('--c', 'var(--gente)');
    pintar(cuerpo, `${cabeza(`<span class="sello">${icono('gente')}</span>`, 'Traer vecinos', `Hoy viven ${ent(p.pob)}`)}<div class="grupos" role="group" aria-label="Cuántos vecinos">${REGLAS.poblar.opciones.map(({ hab }) => { const c = p.costoPoblar(hab)!; return `<button data-hab="${hab}" data-k="hab-${hab}" aria-pressed="${hab === s.hab}" class="${p.dinero < c.precio ? 'cara' : ''}"><b>+${ent(hab)}</b>${precio(c.precio)}${menos('alegria', I.alegria, c.alegria, 6)}${menos('entorno', I.entorno, c.entorno, 3.5)}</button>`; }).join('')}</div>
      <ul class="efecto diario" aria-label="Cambio al día con ${ent(s.hab)} vecinos más">${dato('dinero', 'Ingreso/día', signo(g.ingreso, ent), 'sube')}${dato('ciudad', 'Servicios/día', signo(-g.servicios, ent), 'baja')}${dato('rayo', 'Consumo', cifras ? `+${dec(g.mw)} MW` : '▲', '')}</ul>
      <p class="estado mal" role="status" ${puede.ok ? 'hidden' : ''}>${icono('alerta')}<span>${puede.ok ? '' : MOT[puede.motivo]!.replace('{n}', ent(REGLAS.poblar.alegriaMinima))}</span></p>${saber(`<p>${txt.poblar}</p>`)}`);
    pintar(pie, `<button class="principal" data-h="poblar" data-k="poblar" ${puede.ok ? '' : 'disabled'}>Traer ${ent(s.hab)}</button>`);
  } else {
    const u = p.us.find(u => u.id === s.id); if (!u) { caja.hidden = true; return; } const c = C[u.tipo]!, lista = p.lista(u), falta = Math.ceil(u.listaDia - p.dia - p.hora / 24), cabe = tope(u.tipo), causa = lista && Math.abs(u.prod) < 1e-6 ? quieta(p, u) : '', uso = Math.abs(u.prod) / c.mw, avance = lista ? 1 : Math.max(0, Math.min(1, (p.dia + p.hora / 24 - u.inicioDia) / Math.max(.01, u.listaDia - u.inicioDia))), re = p.rechazoDe(u); caja.style.setProperty('--c', colorDe(u.tipo));
    pintar(cuerpo, `${cabeza(imagen(u.tipo), nombre(u.tipo), lista ? u.prod < 0 ? 'Cargando' : uso > 0 ? 'Produciendo' : 'Detenida' : `${icono('obra')} Faltan ${falta} ${falta === 1 ? 'día' : 'días'}`)}<div class="lecturas">${lista ? anillo(uso, `<b>${ent(uso * 100)}<small>%</small></b>`, 'grande') : anillo(avance, icono('obra'), 'grande')}<ul>${cifras ? `<li>${icono('rayo')}${dec(Math.abs(u.prod))} de ${c.mw} MW</li>` : ''}${cabe ? `<li>${icono(c.tipo === 'embalse' ? 'lluvia' : 'bateria')}<span class="medidor"><i style="width:${(u.carga / cabe * 100).toFixed(0)}%"></i></span>${pct(u.carga / cabe)}</li>` : ''}${c.co2KgMWh > 100 ? `<li>${icono('nube')}${cifras ? `${dec(Math.max(0, u.prod) * c.co2KgMWh / 1000)} t CO₂/h` : 'Hace humo'}</li>` : ''}<li class="${re < 2 ? 'sube' : re < 6 ? '' : 'baja'}">${icono(re < 2 ? 'cara2' : re < 6 ? 'cara1' : 'cara0')}${re < 2 ? 'No molesta' : re < 6 ? 'Molesta algo' : 'Molesta mucho'}</li></ul></div>${causa ? `<p class="estado">${icono('info')}<span>${causa}</span></p>` : ''}
      ${saber(`<dl>${fila('Costo fijo', `${ent(c.opexDia)} cr al día`)}${cifras && c.combustibleMWh ? fila('Combustible', `${dec(Math.max(0, u.prod) * c.combustibleMWh * (p.activo('combustible') ? EV.combustible.factor : 1))} cr/h`) : ''}${cifras ? fila(I.rechazo, dec(re)) : ''}${u.factor !== 1 ? fila('Rinde aquí', `${signo((u.factor - 1) * 100, ent)} %`) : ''}</dl>`)}`);
    pintar(pie, `<button class="peligro" data-h="retirar" data-k="retirar">${icono('basura')}Retirar, +${ent(c.capex * p.d.capex * REGLAS.reventa)} cr</button>`);
  }
}
