import { servir } from './servidor.mjs'; import { abrir } from './navegador.mjs';
const v = await servir(5230), { b, p } = await abrir('http://127.0.0.1:5230/sonido.html'); await p.waitForFunction(() => window.listo, null, { timeout: 15000 }); await b.close(); await v.close(); process.exit(0);
