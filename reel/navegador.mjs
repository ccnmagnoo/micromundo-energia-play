import { createRequire } from 'node:module';
const { chromium } = createRequire('file:///D:/Dev/ee-mentor/package.json')('playwright-core');
export async function abrir(url) {
  const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 }); p.setDefaultTimeout(0);
  const ya = new Set(); p.on('console', m => { const q = m.text().slice(0, 60); if (m.type() !== 'debug' && !ya.has(q) && ya.add(q)) console.log('[pág]', m.text().slice(0, 400)); }); p.on('pageerror', e => console.log('[error]', String(e.stack).slice(0, 800)));
  p.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) console.log(r.status(), r.url()); }); p.on('requestfailed', r => console.log('falló', r.url().slice(0, 200)));
  await p.goto(url); return { b, p };
}
