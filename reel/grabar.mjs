import { servir } from './servidor.mjs'; import { abrir } from './navegador.mjs';
const [que = '', solo, puerto = '5199'] = process.argv.slice(2), s = await servir(+puerto), { b, p } = await abrir(`http://127.0.0.1:${puerto}/tomas.html`);
await p.waitForFunction(() => window.listo, null, { timeout: 15000 }); const n = await p.evaluate(() => window.nombres), l = que && que !== 'todas' ? que.split(',') : n;
for (const x of l) { const t = Date.now(); await p.goto(`http://127.0.0.1:${puerto}/tomas.html`); await p.waitForFunction(() => window.listo, null, { timeout: 15000 }); console.log(await p.evaluate(([x, o]) => window.grabar(x, o), [x, { solo: solo ? solo.split(',').map(Number) : null }]), ((Date.now() - t) / 1000).toFixed(1) + ' s'); }
await b.close(); await s.close(); process.exit(0);
