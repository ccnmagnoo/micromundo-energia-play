// montar.mjs desde hasta paso carpeta puerto
import { servir } from './servidor.mjs'; import { abrir } from './navegador.mjs';
const [d = 0, h = 900, s = 1, c = 'montaje', puerto = 5220] = process.argv.slice(2), v = await servir(+puerto), { b, p } = await abrir(`http://127.0.0.1:${puerto}/montaje.html`);
await p.waitForFunction(() => window.listo, null, { timeout: 15000 }); await p.evaluate(a => window.montar(...a), [+d, +h, +s, c]); await b.close(); await v.close(); process.exit(0);
