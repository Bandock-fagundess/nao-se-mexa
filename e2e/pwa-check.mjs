// v1.3: confere o PWA no servidor local: manifest válido, ícones, service worker registrado e cache dos estáticos,
// e que o WebSocket do jogo continua conectando com o service worker ativo.
import { createGameServer } from '../server/index.js';
const { default: puppeteer } = await import('puppeteer-core');
const srv = await createGameServer({ port: 0 });
const B = `http://localhost:${srv.port}`;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_BIN, headless: 'shell', args: ['--no-sandbox'] });
const res = []; const ok = (n, c, i = '') => { res.push(!!c); console.log(c ? 'OK  ' : 'FALHOU', n, i); };
try {
  const man = await (await fetch(B + '/manifest.webmanifest')).json();
  ok('manifest: nome, tela cheia, paisagem, ícones 192/512/maskable', man.name === 'NÃO SE MEXA!' && man.display === 'fullscreen' && man.orientation === 'landscape' && man.icons.length === 3, JSON.stringify({ n: man.name, d: man.display, o: man.orientation }));
  for (const ic of man.icons) { const r = await fetch(B + '/' + ic.src); ok('ícone ' + ic.src, r.ok && r.headers.get('content-type') === 'image/png'); }
  const mt = (await fetch(B + '/manifest.webmanifest')).headers.get('content-type'); ok('manifest com MIME certo', /manifest\+json/.test(mt), mt);
  const pg = await browser.newPage();
  pg.on('pageerror', e => ok('sem erro de página', false, e.message));
  await pg.goto(B + '/?intro=0&sw=1&menu3d=0');
  await pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== undefined, { timeout: 20000 });
  const reg = await pg.evaluate(async () => { const r = await navigator.serviceWorker.ready; return { scope: r.scope, active: !!r.active }; });
  ok('service worker ativo', reg.active, reg.scope);
  await pg.reload(); await new Promise(r => setTimeout(r, 1500));
  const cache = await pg.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks.find(k => k.startsWith('nsm-'))); const r = await c.keys(); return { ks, n: r.length, assets: r.filter(q => q.url.includes('/assets/')).length, ctrl: !!navigator.serviceWorker.controller }; });
  ok('cache com os estáticos (index, ícones, /assets/)', cache.n >= 5 && cache.assets >= 1 && cache.ctrl, JSON.stringify(cache));
  const ws = await pg.evaluate(() => new Promise((res) => { const w = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); w.onmessage = (e) => { res(JSON.parse(e.data).t); w.close(); }; w.onerror = () => res('erro'); setTimeout(() => res('tempo'), 8000); }));
  ok('WebSocket do jogo funciona com o service worker ativo', ws === 'hello', ws);
  const h = await pg.evaluate(async () => (await fetch('/health', { cache: 'no-store' })).json());
  ok('/health passa direto (sem cache)', h && h.ok === true);
} catch (e) { ok('sem exceção', false, e.message); }
console.log(`RESUMO: ${res.filter(Boolean).length}/${res.length}`);
await browser.close(); await srv.close();
process.exit(res.every(Boolean) ? 0 : 1);
