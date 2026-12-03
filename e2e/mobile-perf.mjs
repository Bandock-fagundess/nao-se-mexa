// v1.3: medição de desempenho emulando um CELULAR (844×390 paisagem, densidade 3×, toque).
// WebGL por software (SwiftShader): os milissegundos NÃO representam um celular real — servem para comparar
// antes/depois na MESMA máquina (pixels desenhados, draw calls, triângulos, luzes, tempo por quadro).
// Uso: DIST=<pasta dist> Q=<low|medium|high|auto> LABEL=antes node e2e/mobile-perf.mjs
import path from 'node:path';
import { createGameServer } from '../server/index.js';
import { generateMansion } from '../shared/mapgen.js';
const { default: puppeteer } = await import('puppeteer-core');
const SEED = process.env.SEED || 'jam-v3-7', CELL = 0.5;
const dist = path.resolve(process.env.DIST || 'dist');
const srv = await createGameServer({ port: 0, dist });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_BIN, headless: 'shell', protocolTimeout: 600000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const out = { label: process.env.LABEL || 'run', dist, q: process.env.Q || 'low', points: [] };
try {
  const map = generateMansion(SEED, { size: 1 });
  const pg = await browser.newPage();
  pg.on('pageerror', e => console.log('[pageerror]', e.message));
  await pg.setViewport({ width: 844, height: 390, deviceScaleFactor: 3, isMobile: true, hasTouch: true, isLandscape: true });
  await pg.setUserAgent('Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36');
  await pg.goto(`http://localhost:${srv.port}/testar?e2e=1&quality=${out.q}`);
  await pg.waitForSelector('#testar.on', { timeout: 120000 });
  await pg.$eval('#tSeed', (e, s) => { e.value = s; }, SEED);
  await pg.evaluate(() => { document.querySelector('#tDiag').checked = false; });
  await pg.evaluate(() => document.querySelector('#tSolo').click());
  await pg.waitForFunction('window.__game && window.__game.lastSnap', { timeout: 300000, polling: 500 });
  await pg.evaluate((d) => { window.__app.noRender = true; window.__dumpTris = d; }, !!process.env.DUMP);
  const att = map.rooms.find(r => r.level === 3 && r.type === 'attic');
  await pg.evaluate((m) => window.__app.net.send(m), { t: 'debug', cmd: 'creature', x: (att.x0 + 2) * CELL, z: (att.z0 + 2) * CELL, level: 3, state: 'freeze' });
  const s = map.spawns[0];
  const pts = [['hall', s.x, s.z + 0.5, 1, s.x, 1.9, s.z + 12]];
  for (const type of ['library', 'dining']) {
    const r = map.rooms.find(q => q.type === type); if (!r) continue;
    pts.push([type, (r.x0 + 1.5) * CELL, (r.z0 + 1.5) * CELL, r.level, (r.x1 + 0.5) * CELL, 1.3, (r.z1 + 0.5) * CELL]);
  }
  for (const [name, x, z, level, tx, ty, tz] of pts) {
    await pg.evaluate((m) => window.__app.net.send(m), { t: 'debug', cmd: 'tp', x, z, level }); await new Promise(r => setTimeout(r, 300));
    const res = await pg.evaluate(({ x, z, level, tx, ty, tz }) => {
      const g = window.__game, R = window.__app.renderer; g.teleport(x, z, level);
      const off = [-3.6, 0, 3.8, 7.6][level], eyeY = 1.62 + off;
      g.setLook(Math.atan2(-(tx - x), -(tz - z)), Math.atan2(ty + off - eyeY, Math.hypot(tx - x, tz - z)));
      for (let i = 0; i < 3; i++) { g.update(0.016); R.render(); }
      const info = R.renderer.info; info.autoReset = false;
      for (let i = 0; i < 4; i++) { g.update(0.016); R.render(); } R.renderer.getContext().finish();
      const N = 10; let calls = 0, tris = 0; const ts = [];
      for (let i = 0; i < N; i++) { const t0 = performance.now(); g.update(0.016); info.reset(); R.render(); R.renderer.getContext().finish(); ts.push(performance.now() - t0); calls += info.render.calls; tris += info.render.triangles; }
      ts.sort((a, b) => a - b); const ms = ts[N >> 1];
      let top = null;
      if (window.__dumpTris) { const by = {}; R.scene.traverseVisible(o => { if (!o.isMesh || !o.geometry) return; const n = o.geometry.index ? o.geometry.index.count / 3 : (o.geometry.attributes.position ? o.geometry.attributes.position.count / 3 : 0); let k = o.name || o.geometry.type; for (let a = o.parent; a && !o.name; a = a.parent) if (a.name) { k = a.name + '/' + k; break; } by[k] = (by[k] || 0) + Math.round(n * (o.isInstancedMesh ? o.count : 1)); }); top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 12); }
      let lights = 0; R.scene.traverse(o => { if (o.isLight) lights++; });
      const st = R.stats ? R.stats() : {};
      return { ms: +ms.toFixed(1), calls: calls / N, tris: Math.round(tris / N), lights, shadows: R.renderer.shadowMap.enabled, render: `${st.rw}x${st.rh}`, out: `${st.ow}x${st.oh}`, quality: window.__app.settings.quality, eff: R.effective ? R.effective : null, progs: info.programs.length, top };
    }, { x, z, level, tx, ty, tz });
    out.points.push({ name, ...res }); console.log(name, JSON.stringify(res));
  }
  const avg = out.points.reduce((a, p) => a + p.ms, 0) / out.points.length;
  out.avgMs = +avg.toFixed(1);
} catch (e) { console.error(e); process.exitCode = 1; }
console.log('RESULT', JSON.stringify(out));
await browser.close(); await srv.close();
