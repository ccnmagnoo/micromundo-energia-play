// Tomas del reel. Cada una dice qué ciudad mostrar, cómo se mueve la cámara y qué cambia mientras dura.
const S = 101, sua = k => k * k * (3 - 2 * k), fuera = k => 1 - (1 - k) ** 3, mez = (a, b, k) => a + (b - a) * k;
const COLA = .3; // Medio respiro extra para los fundidos.
/** Cámara alrededor de un punto. `baja` corre el sujeto hacia abajo para dejar sitio al texto. */
const ver = (o, { ancho, az = 45, el = 30, baja = .08, dx = 0, dz = 0 }) => ({ x: o.x + dx, z: o.z + dz, y: (o.y ?? .6) + .8 + baja * ancho * 16 / 9 / Math.cos(el * Math.PI / 180), ancho, az, el });
const TODAS = [['hidro', 1], ['carbon', 1], ['solar', 4], ['eolica', 5], ['nuclear', 1], ['csp', 1], ['geotermia', 1], ['eolicaMarina', 1], ['undimotriz', 3], ['bateria', 3]];
const LIMPIA = [['hidro', 1], ['solar', 6], ['eolica', 8], ['eolicaMarina', 2], ['geotermia', 1], ['bateria', 4], ['undimotriz', 3]];
const central = (tipo, lista, cam, o = {}) => ({ semilla: S, dura: 2 + COLA, hora: 10.5, pob: 30000, centrales: lista, flujo: false, ...o, camara: k => null, _: 0, ...{ camara: (k, e) => ver(e.central(tipo, o.n ?? 0), { ...cam(k), dx: o.dx ?? 0 }) } });
const giro = (a0, a1, w0, w1, el = 27, baja = .1) => k => ({ ancho: mez(w0, w1, k), az: mez(a0, a1, k), el, baja });

export const TOMAS = {
  // 0–4 s. Ciudad a oscuras; con el clic vuelve la luz barrio por barrio.
  luz: { corte: true, semilla: S, dura: 4 + COLA, hora: 21.9, pob: 42000, sinDiesel: true, centrales: LIMPIA, viento: 11, mej: { led: 1 },
    camara: (k, e, t) => { const q = sua(Math.max(0, Math.min(1, (t - 2) / 2.1))); return ver(e.ciudad, { ancho: mez(mez(11.5, 10.5, Math.min(1, Math.max(0, t) / 2)), 34, q), az: mez(38, 52, k), el: mez(22, 31, q), baja: .1 }); },
    cada: (t, e) => { const f = e.p.horas.at(-1), q = t < 2 ? 1 : Math.max(0, 1 - (t - 2) / .55); f.falta = f.demanda * q; e.p.enCorte = false; e.w.flujo = t > 2.25; } },
  // 4–6 s. El mundo completo, de día.
  mundo: { semilla: S, dura: 2 + COLA, hora: 9.5, pob: 42000, sinDiesel: true, centrales: LIMPIA, viento: 11, camara: k => ({ x: 0, z: 0, y: 24 - 4 * k, ancho: mez(104, 82, fuera(k)), az: mez(18, 45, fuera(k)), el: 30 }) },
  carbon: central('carbon', [['carbon', 2]], giro(30, 50, 11, 9, 24, .15), { viento: 5, pob: 60000, entorno: 46, sinDiesel: true }),
  hidro: central('hidro', [['hidro', 1]], giro(28, 44, 11.5, 9, 27, .05), { pob: 60000, viento: 4, sinDiesel: true }),
  eolica: central('eolica', [['eolica', 7]], giro(24, 44, 12, 10, 16, .13), { viento: 13, pob: 60000, n: 1 }),
  solar: central('solar', [['solar', 6]], giro(52, 30, 11, 8.5, 34, .13), { hora: 12, pob: 60000, n: 1, dx: 1.5 }),
  nuclear: central('nuclear', [['nuclear', 1]], giro(38, 46, 13, 12, 24), { dura: .8, pob: 90000 }),
  geotermia: central('geotermia', [['geotermia', 2]], giro(50, 42, 8.5, 7.5, 34), { dura: .8, pob: 90000 }),
  undimotriz: central('undimotriz', [['undimotriz', 4]], giro(30, 38, 9.5, 8.5), { dura: .8, viento: 13, pob: 90000 }),
  csp: central('csp', [['csp', 1]], giro(50, 42, 12, 11, 26), { dura: .8, hora: 12, pob: 90000 }),
  // 16–18 s. Llegan vecinos con maletas.
  vecinos: { semilla: 23, dura: 2 + COLA, hora: 10, pob: 16000, centrales: [['solar', 2], ['eolica', 2]], flujo: false, adelanto: 2.2, llegan: 1000,
    camara: k => null },
  // 18–20 s. Se nubla y llega el temporal: los paneles se detienen.
  tormenta: { semilla: S, dura: 2 + COLA, hora: 14, pob: 42000, centrales: [['solar', 5], ['eolica', 2], ['hidro', 1]], viento: 9,
    camara: (k, e) => ver(e.central('solar', 1), { ancho: mez(19, 16, k), az: mez(52, 40, k), el: 28, baja: .05 }),
    empieza: e => { e.cielo = 'tormenta'; e.viento = 20; e.producir(14, { cielo: 'tormenta', viento: 20 }); } },
  // 20–22 s. Corte de noche y protesta.
  apagon: { corte: true, semilla: S, dura: 2 + COLA, hora: 20, pob: 42000, entorno: 45, centrales: [['carbon', 2], ['solar', 3]], viento: 6, flujo: false,
    camara: (k, e) => ver(e.ciudad, { ancho: mez(10.5, 8.5, k), az: mez(40, 50, k), el: 27, baja: .13, dx: 4.6, dz: 4.6 }),
    cada: (t, e) => { const f = e.p.horas.at(-1); f.falta = f.demanda * .6; e.p.enCorte = true; if (!e.p.eventos.length) e.p.eventos.push({ tipo: 'protesta', dia: e.p.dia, hasta: e.p.dia + 1, unidad: e.p.us.find(u => u.tipo === 'carbon').id, resp: 'b' }); } },
  // 22–24 s. Mezclar fuentes y guardar energía.
  mezcla: { semilla: S, dura: 2 + COLA, hora: 16.5, pob: 46000, sinDiesel: true, centrales: LIMPIA, viento: 12, mej: { parques: 2, techosSolares: 2 }, camara: (k, e) => ver(e.ciudad, { ancho: mez(44, 36, k), az: mez(60, 46, k), el: 31, baja: .02 }) },
  // 24–26 s. La ciudad crece.
  crece: { semilla: S, dura: 2 + COLA, hora: 8, pob: 6000, sinDiesel: true, centrales: LIMPIA, viento: 11, flujo: false, mej: { led: 3, parques: 3, techosSolares: 2, autosElec: 3, transporte: 2 },
    camara: (k, e) => ver(e.ciudad, { ancho: mez(19, 25, k), az: mez(28, 50, k), el: 27, baja: .02 }), cada: (t, e) => { const k = Math.max(0, Math.min(1, t / 1.8)); e.p.pob = 6000 * (90000 / 6000) ** sua(k); e.p.registro = []; e.hora = 8 + 7 * sua(k); } },
  // 26–30 s. Fuegos artificiales y marca.
  final: { semilla: S, dura: 4, hora: 21.9, pob: 90000, sinDiesel: true, centrales: LIMPIA, viento: 10, mej: { led: 1, parques: 3, autosElec: 3, transporte: 2 }, flujo: false, fuegos: true,
    camara: (k, e) => ver(e.ciudad, { ancho: mez(25, 31, sua(k)), az: mez(40, 50, k), el: 28, baja: .2 }) },
};
TOMAS.vecinos.camara = (k, e, t) => { const g = e.w.llegadas.grupos[0], c = e.ciudad; if (g) { const q = g.e, m = q.desde * (10.9 - .75 * Math.max(0, t)); e.foco = q.eje ? { x: c.x + q.linea, z: c.z + m } : { x: c.x + m, z: c.z + q.linea }; } return ver(e.foco ?? c, { ancho: mez(7, 5.8, k), az: mez(36, 50, k), el: 25, baja: .05 }); };
TOMAS.vecinos.empieza = e => { const r = e.p.aplicar({ a: 'poblar', hab: 1000 }); if (!r.ok) console.log('poblar', r.motivo); };
TOMAS.final.empieza = e => { e.w.fuegos.lanzar(); };
