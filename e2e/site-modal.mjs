// v1.3: confere o modal "Onde você vai jogar?" do site (PC, Android, iPhone) e tira capturas.
// Uso: SITE=/workspace/work/site-pub CHROME_BIN=… node e2e/site-modal.mjs [pasta]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { default: puppeteer } = await import('puppeteer-core');
const SITE = path.resolve(process.env.SITE || '/workspace/work/site-pub');
const OUT = path.resolve(process.argv[2] || '/workspace/work/mobile-shots'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => { let f = path.join(SITE, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise(r => srv.listen(0, r));
const URL0 = `http://localhost:${srv.address().port}/`;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_BIN, headless: 'shell', args: ['--no-sandbox'] });
const results = []; const ok = (n, c, i = '') => { results.push({ n, ok: !!c }); console.log(c ? 'OK  ' : 'FALHOU', n, i); };
const cases = [
  { name: 'pc', vp: { width: 1366, height: 768 }, ua: null, rec: 'pc', pane: 'x-dl-pc' },
  { name: 'android', vp: { width: 412, height: 860, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, ua: 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', rec: 'cel', pane: 'x-dl-cel', os: 'android' },
  { name: 'iphone', vp: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', rec: 'cel', pane: 'x-dl-cel', os: 'ios' },
];
const errs = [];
for (const c of cases) {
  const pg = await browser.newPage();
  pg.on('pageerror', e => errs.push(c.name + ': ' + e.message));
  if (c.ua) await pg.setUserAgent(c.ua);
  await pg.setViewport(c.vp);
  await pg.goto(URL0, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 800));
  await pg.evaluate(() => { const a = [...document.querySelectorAll('a[href$="NaoSeMexa-Setup.exe"]')].find(x => !x.closest('#x-dl') && x.offsetParent); a.click(); });
  await new Promise(r => setTimeout(r, 500));
  const st = await pg.evaluate(() => {
    const d = document.getElementById('x-dl');
    const rec = d.querySelector('.x-dl__opt.is-rec'); const on = d.querySelector('.x-dl__pane.is-on');
    const os = [...d.querySelectorAll('.x-dl__os')].find(p => !p.hidden);
    const apk = d.querySelector('a[href$="NaoSeMexa-Android.apk"]').href;
    let min = 1e9; for (const b of d.querySelectorAll('button, a.x-btn')) { const r = b.getBoundingClientRect(); if (r.width && r.height && b.offsetParent) min = Math.min(min, r.height); }
    return { open: d.open, rec: rec && rec.dataset.dl, pane: on && on.id, os: os && os.dataset.os, apk, min: Math.round(min) };
  });
  ok(`${c.name}: modal abre ao clicar em baixar`, st.open);
  ok(`${c.name}: destaca a opção certa (${c.rec})`, st.rec === c.rec && st.pane === c.pane, JSON.stringify(st));
  if (c.os) ok(`${c.name}: mostra as instruções de ${c.os}`, st.os === c.os);
  ok(`${c.name}: alvos de toque >= 44 px`, st.min >= 44, st.min + ' px');
  if (c.name === 'android') ok('link do APK correto', st.apk === 'https://github.com/Bandock-fagundess/nao-se-mexa/releases/latest/download/NaoSeMexa-Android.apk');
  await pg.screenshot({ path: path.join(OUT, `site-modal-${c.name}.png`) });
  if (c.name === 'pc') { // troca para celular no PC
    await pg.evaluate(() => document.querySelector('.x-dl__opt[data-dl="cel"]').click()); await new Promise(r => setTimeout(r, 200));
    await pg.screenshot({ path: path.join(OUT, 'site-modal-pc-escolheu-celular.png') });
  }
  await pg.close();
}
ok('sem erros de página no site', errs.length === 0, errs.join(' | '));
console.log(`RESUMO: ${results.filter(r => r.ok).length}/${results.length}`);
await browser.close(); srv.close();
