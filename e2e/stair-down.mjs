// capturas descendo cada escada (bug 02/12: área preta na descida)
import fs from 'node:fs';
import path from 'node:path';
import { createGameServer } from '../server/index.js';
import { generateMansion } from '../shared/mapgen.js';
import { LEVELS } from '../shared/config.js';
import { launch, newPage, sleep } from './launch.mjs';
const OUT = path.resolve(process.argv[2] || '/workspace/work/stairshots'); fs.mkdirSync(OUT, { recursive: true });
const SEED = process.env.SEED || 'jam-v3-7';
const srv = await createGameServer({ port: 0, dist: path.resolve('dist') });
const browser = await launch();
const log = (...a) => console.log('[sd]', ...a);
const CELL = 0.5;
const send = (pg, m) => pg.evaluate((m) => window.__app.net.send(m), m);
try {
  const map = generateMansion(SEED, { size: 1 });
  const pg = await newPage(browser, `http://localhost:${srv.port}/testar?e2e=1&quality=medium`, (...a) => log('page', ...a), 640, 360);
  await pg.waitForSelector('#testar.on');
  await pg.$eval('#tSeed', (e, s) => { e.value = s; }, SEED);
  await pg.evaluate(() => { document.querySelector('#tDiag').checked = false; });
  await pg.click('#tSolo');
  await pg.waitForFunction('window.__game && window.__game.lastSnap', { timeout: 240000, polling: 500 });
  await pg.evaluate(() => { for (const id of ['hudTL', 'hudTR', 'wave', 'hudB', 'toasts', 'prompt']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } });
  if (process.env.BRIGHT) await pg.evaluate(async () => { const THREE = window.__THREE; const g = window.__game; const sc = g.R.scene; window.__bright = true; });
  if (process.env.HIDE) await pg.evaluate((h) => { const lv = window.__game.view.levels[+h]; Object.defineProperty(lv, 'visible', { get: () => false, set() {} }); }, process.env.HIDE);
  if (process.env.LIST) log('meshes', JSON.stringify(await pg.evaluate(() => { const out = []; const lv = window.__game.view.levels[0]; lv.traverse(o => { if (!o.isMesh) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); if (c.x > 24 && c.x < 26.5 && c.z > 16 && c.z < 23) { const m = o.material; out.push({ name: o.name, type: m.type, color: m.color && m.color.getHexString(), metal: m.metalness, rough: m.roughness, vc: m.vertexColors, map: !!m.map, side: m.side, tr: m.transparent, emis: m.emissive && m.emissive.getHexString(), c: [c.x, c.y, c.z].map(v => +v.toFixed(2)), r: +g.boundingSphere.radius.toFixed(2), attrs: Object.keys(g.attributes) }); } }); return out; }), null, 0));
  if (process.env.OVR) await pg.evaluate((k) => { const lv = window.__game.view.levels[0]; lv.traverse(o => { if (!o.isMesh) return; const g = o.geometry; const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); if (c.x > 24 && c.x < 26.5 && c.z > 16 && c.z < 23 && c.y > -2 && c.y < -1) { const m = o.material.clone(); m.map = null; m.vertexColors = false; m.color.setRGB(1, 0, 0); if (k === 'basic') { m.emissive.setRGB(1, 0, 0); } o.material = m; } }); }, process.env.OVR);
  const far = map.rooms.find(r => r.level === 3 && r.type !== 'stairs');
  await send(pg, { t: 'debug', cmd: 'creature', x: (far.x0 + 2) * CELL, z: (far.z0 + 2) * CELL, level: 3, state: 'freeze' });
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  for (const s of map.stairs) {
    if (only && !only.includes(s.key)) continue;
    const zlo = Math.min(s.zTop, s.zBot) * CELL, zhi = (Math.max(s.zTop, s.zBot) + 1) * CELL;
    // dir=1: sobe para +z (topo em zhi); dir=-1: topo em zlo
    const topZ = s.dir === 1 ? zhi : zlo, botZ = s.dir === 1 ? zlo : zhi;
    const cx = (s.x0 + s.w / 2) * CELL;
    for (const f of (process.env.FR ? process.env.FR.split(',').map(Number) : [1.0, 0.6, 0.45, 0.2])) {
      const z = botZ + (topZ - botZ) * f + (f === 1 ? s.dir * 0.4 : 0);
      const lvl = f >= 0.5 ? s.upper : s.lower;
      await send(pg, { t: 'debug', cmd: 'tp', x: cx, z, level: lvl }); await sleep(300);
      const info = await pg.evaluate(({ cx, z, lvl, botZ, pitch }) => { const g = window.__game; g.teleport(cx, z, lvl); g.setLook(Math.atan2(0, -(botZ - z)), pitch); return { level: g.p.level, y: g.p.y }; }, { cx, z, lvl, botZ, pitch: f > 0.5 ? -0.35 : -0.1 });
      if (process.env.BRIGHT) await pg.evaluate(() => { const g = window.__game; const sc = g.R.scene; if (!window.__amb) { window.__amb = 1; Object.defineProperty(sc.fog, 'density', { get: () => 0, set() {} }); Object.defineProperty(g.R.amb, 'intensity', { get: () => 1.5, set() {} }); g.R.amb.color.setRGB(1, 1, 1); } if (window.__hide != null) {}  });
      await sleep(1500);
      const f2 = `${s.key}-L${s.lower}-${s.upper}-f${f}.png`;
      await pg.screenshot({ path: path.join(OUT, f2) }); log(f2, JSON.stringify(info));
    }
  }
} catch (e) { log('ERRO', e.stack); }
await browser.close(); await srv.close?.(); process.exit(0);
