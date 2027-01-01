// Servidor local del reel: lee las escenas del juego sin modificarlo y guarda los cuadros.
import { createServer } from 'file:///D:/Dev/micromundo-energia-play/node_modules/vite/dist/node/index.js';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const AQUI = path.dirname(fileURLToPath(import.meta.url)), JUEGO = 'D:/Dev/micromundo-energia-play';
export async function servir(port = 5199) {
  const s = await createServer({ configFile: false, root: AQUI, cacheDir: path.join(AQUI, '.vite-' + port), logLevel: 'silent', appType: 'mpa',
    resolve: { alias: { '@juego': JUEGO + '/src', '@publico': JUEGO + '/public', '@fuentes': JUEGO + '/node_modules/@fontsource-variable' } }, optimizeDeps: { noDiscovery: true, include: [] },
    server: { port, host: '127.0.0.1', hmr: false, watch: null, fs: { strict: true, allow: [AQUI, JUEGO] } },
    plugins: [{ name: 'guardar', configureServer(v) { v.middlewares.use('/guardar', (q, r) => { const f = path.join(AQUI, 'tomas', path.normalize(decodeURIComponent(q.url.slice(1))).replace(/^(\.\.[\\/])+/, '')); fs.mkdirSync(path.dirname(f), { recursive: true }); const w = fs.createWriteStream(f); q.pipe(w); w.on('finish', () => r.end('ok')); }); } }] });
  await s.listen(); return s;
}
