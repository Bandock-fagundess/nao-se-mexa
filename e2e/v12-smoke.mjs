// v1.2: fumaça + capturas — Arquivos › EVA ENGINE, Oficina da Mamãe (boneco, partes, bilhete), apagão "olho fechando"
// com o cartão da FASE 2, e a cena da fuga. Uso:
//   LD_LIBRARY_PATH=<libs> CHROME=<headless_shell> node e2e/v12-smoke.mjs [pasta]   (precisa de puppeteer-core)
import fs from 'node:fs'; import path from 'node:path';
import { createGameServer } from '../server/index.js';
const { default: puppeteer } = await import('puppeteer-core');
const OUT = path.resolve(process.argv[2] || 'shots/v12'); fs.mkdirSync(OUT, { recursive: true });
const ONLY = (process.env.ONLY || 'files,game').split(',');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const srv = await createGameServer({ port: 0 });
const errs = [];
const log = (...a) => { console.log('[v12]', ...a); if (String(a.join(' ')).includes('pageerror')) errs.push(a.join(' ')); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n) }).then(() => log('captura', n));
const launch = () => puppeteer.launch({ executablePath: process.env.CHROME, headless: 'shell', protocolTimeout: 600000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist'] });
async function newPage(browser, url, w = 1280, h = 720) {
  const pg = await browser.newPage();
  pg.on('pageerror', e => log('[pageerror]', e.message));
  pg.on('console', m => { if (m.type() === 'error') log('[console]', m.text().slice(0, 300)); });
  await pg.setViewport({ width: w, height: h }); await pg.goto(url); return pg;
}
let browser = await launch();
const send = (pg, m) => pg.evaluate((m) => window.__app.net.send(m), m);
try {
  if (ONLY.includes('files')) {
    const pg = await newPage(browser, `http://localhost:${srv.port}/?intro=0&e2e=1&quality=low`);
    await pg.waitForSelector('#menu.on', { timeout: 120000 }); await sleep(1500);
    await pg.click('[data-go="credits"]').catch(async () => { await pg.evaluate(() => document.querySelector('[data-go="credits"]').click()); });
    await sleep(800); await shot(pg, '1-creditos.png');
    await pg.click('#btnOfficialFiles'); await sleep(1500);
    await shot(pg, '2-arquivos-autoria.png');
    await pg.evaluate(() => document.querySelector('#filesOverlay [data-cat="eva"]').click()); await sleep(1500);
    await shot(pg, '3-arquivos-eva-engine.png');
    await pg.close();
  }
  if (ONLY.includes('game')) {
    const pg = await newPage(browser, `http://localhost:${srv.port}/testar?e2e=1&quality=medium`);
    await pg.waitForSelector('#testar.on');
    await pg.$eval('#tSeed', (e) => { e.value = 'jam-v12-1'; });
    await pg.evaluate(() => { const d = document.querySelector('#tDiag'); if (d) d.checked = false; });
    await pg.click('#tSolo');
    await pg.waitForFunction('window.__game && window.__game.lastSnap', { timeout: 300000, polling: 500 });
    await sleep(2500); await shot(pg, '4-inicio-fase1.png');
    await pg.waitForFunction('!window.__game.frozen', { timeout: 60000, polling: 500 });
    log('partida no ar');
    await pg.evaluate(() => { window.__dres = []; window.__app.net.on('dres', (m) => window.__dres.push(m)); });
    await send(pg, { t: 'debug', cmd: 'creature', x: 2, z: 2, level: 0, state: 'freeze' });
    if (!process.env.ESC_ONLY) {
    // oficina: entra pela porta e olha para a mesa/cadeira
    const ws = await pg.evaluate(() => {
      const g = window.__game, m = g.map, r = m.rooms.find(q => q.type === 'workshop'); const C = 0.5;
      const props = m.props.filter(p => p.room === r.id).map(p => ({ kind: p.kind, x: p.x, z: p.z }));
      const chair = props.find(p => p.kind === 'rocking_chair'), table = props.find(p => p.kind === 'ktable'), desk = props.find(p => p.kind === 'desk');
      // ponto livre no cômodo, longe da cadeira
      let best = null;
      for (let z = r.z0 + 1; z < r.z1; z++) for (let x = r.x0 + 1; x < r.x1; x++) { if (m.levels[r.level].grid[z * 84 + x] !== 1) continue; const px = (x + 0.5) * C, pz = (z + 0.5) * C; const d = Math.hypot(px - chair.x, pz - chair.z); if (!best || d > best.d) best = { x: px, z: pz, d }; }
      return { L: r.level, name: r.name, best, chair, table, desk, props };
    });
    log('oficina', JSON.stringify({ name: ws.name, L: ws.L, n: ws.props.length }));
    const look = async (tx, tz, pitch = -0.25) => { await pg.evaluate((a) => { const g = window.__game; const yaw = Math.atan2(-(a.tx - g.p.x), -(a.tz - g.p.z)); g.setLook(yaw, a.pitch); g.p.fl = true; }, { tx, tz, pitch }); };
    await send(pg, { t: 'debug', cmd: 'tp', x: ws.best.x, z: ws.best.z, level: ws.L, yaw: 0 }); await sleep(1200);
    await look((ws.chair.x + ws.table.x) / 2, (ws.chair.z + ws.table.z) / 2, -0.3); await sleep(2500);
    await shot(pg, '5-oficina.png');
    await look(ws.chair.x, ws.chair.z, -0.35); await sleep(2000);
    await shot(pg, '6-oficina-boneco-cadeira.png');
    // bilhete: chega perto da escrivaninha e abre o leitor
    const note = await pg.evaluate(() => { const n = window.__game.view.notes.find(q => q.note.type === 'checklist'); const p = new (n.g.position.constructor)(); n.g.getWorldPosition(p); return { x: p.x, z: p.z }; });
    const ap = await pg.evaluate((n) => { const g = window.__game, w = g.world; for (let r = 0.6; r < 1.6; r += 0.1) for (let a = 0; a < 6.28; a += 0.3) { const x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r; if (w.circleFree(g.p.level, x, z, 0.25)) return { x, z }; } return null; }, note);
    if (ap) {
      await send(pg, { t: 'debug', cmd: 'tp', x: ap.x, z: ap.z, level: ws.L, yaw: 0 }); await sleep(1000);
      await look(note.x, note.z, -0.9); await sleep(1500);
      await shot(pg, '7-bilhete-na-mesa.png');
      await pg.evaluate(() => { const g = window.__game; const id = g.view.notes.findIndex(q => q.note.type === 'checklist'); g.openReader({ kind: 'read', id }); }); await sleep(800);
      await shot(pg, '8-bilhete-leitor.png');
      await pg.evaluate(() => window.__game.closeReader());
    }
    // apagão: pega a chave, coloca na porta
    await send(pg, { t: 'debug', cmd: 'keys' }); await sleep(700);
    const keys = await pg.evaluate(() => (window.__dres.find(d => d.keys) || {}).keys);
    log('chaves', JSON.stringify(keys.map(k => k.state)));
    const k = keys.find(q => q.state === 'placed');
    await send(pg, { t: 'debug', cmd: 'tp', x: k.ax ?? k.x, z: k.az ?? k.z, level: k.level }); await sleep(700);
    if (k.id !== null && k.id !== undefined) { await send(pg, { t: 'act', kind: 'container', id: k.id, part: k.part ?? 0, open: true }); await sleep(400); }
    await send(pg, { t: 'act', kind: 'key', key: k.key, id: k.id }); await sleep(700);
    const ex0 = await pg.evaluate(() => window.__game.map.exit);
    await send(pg, { t: 'debug', cmd: 'tp', x: ex0.x, z: ex0.z + 1.4, level: 1, yaw: 0 }); await sleep(900);
    await send(pg, { t: 'act', kind: 'exit', id: 0 });
    await pg.waitForFunction(() => window.__app.blackout.active, { timeout: 20000, polling: 30 });
    await sleep(700); await pg.evaluate(() => cancelAnimationFrame(window.__app.blackout.raf)); await shot(pg, '9-apagao-olho-fechando.png');
    await pg.evaluate(() => { const b = window.__app.blackout; b.lids(1); b.el.querySelector('.bo-black').style.opacity = 1; for (const s of ['.bo-l1', '.bo-rule', '.bo-l2']) b.el.querySelector(s).classList.add('on'); });
    await sleep(1600); await shot(pg, '10-apagao-cartao-fase2.png');
    const st = await pg.evaluate(() => ({ phase: window.__game.phase, cam: window.__game.R.camera.position.y.toFixed(2), py: window.__game.p.y }));
    log('no apagão', JSON.stringify(st));
    await pg.evaluate(() => window.__app.blackout.finish());
    await pg.waitForFunction(() => !window.__game.frozen, { timeout: 30000, polling: 200 }); await sleep(800);
    const after = await pg.evaluate(() => ({ phase: window.__game.phase, keysPlaced: window.__game.keyViews.filter(k => k && k.state === 'placed').length, hud: document.getElementById('hObj').textContent }));
    log('depois do apagão', JSON.stringify(after));
    await shot(pg, '11-fase2-hud.png');
    } // fim !ESC_ONLY
    const ex = await pg.evaluate(() => window.__game.map.exit);
    // fuga: libera as outras chaves (comando de teste), deposita e sai
    await send(pg, { t: 'debug', cmd: 'allkeys' }); await sleep(400);
    await send(pg, { t: 'debug', cmd: 'keys' }); await sleep(700);
    const ks = await pg.evaluate(() => (window.__dres.filter(d => d.keys).pop() || {}).keys);
    for (const q of ks.filter(q => q.state === 'placed')) {
      await send(pg, { t: 'debug', cmd: 'tp', x: q.ax ?? q.x, z: q.az ?? q.z, level: q.level }); await sleep(600);
      if (q.id !== null && q.id !== undefined) { await send(pg, { t: 'act', kind: 'container', id: q.id, part: q.part ?? 0, open: true }); await sleep(300); }
      await send(pg, { t: 'act', kind: 'key', key: q.key, id: q.id }); await sleep(500);
    }
    await send(pg, { t: 'debug', cmd: 'tp', x: ex.x, z: ex.z + 1.4, level: 1, yaw: 0 }); await sleep(800);
    await send(pg, { t: 'act', kind: 'exit', id: 0 }); await sleep(800);
    log('saída', JSON.stringify(await pg.evaluate(() => ({ open: window.__game.exitOpen, dep: window.__game.deposited, phase: window.__game.phase }))));
    // anda para fora (o cliente envia a posição)
    let zz = await pg.evaluate(() => window.__game.p.z);
    log('antes de sair', JSON.stringify(await pg.evaluate(() => ({ z: window.__game.p.z, x: window.__game.p.x, ex: window.__game.map.exit }))));
    for (let i = 0; i < 24 && zz > 0.15; i++) { zz -= 0.1; await pg.evaluate((a) => { const g = window.__game; g.p.z = a.z; g.p.x = a.x; window.__app.net.send({ t: 'in', x: a.x, z: a.z, level: 1, yaw: 0, pitch: 0, fl: true }); }, { x: ex.x, z: zz }); await sleep(90); }
    log('depois', JSON.stringify(await pg.evaluate(() => ({ z: window.__game.p.z, esc: window.__game.p.escaped }))));
    await pg.evaluate(() => { window.__cineHold = 1.2; });
    await pg.waitForFunction(() => !!window.__game.escapeCine, { timeout: 15000, polling: 100 }).catch(() => log('cena da fuga não começou'));
    await sleep(1800); log('cine', JSON.stringify(await pg.evaluate(() => { const g = window.__game, c = g.escapeCine; return c ? { cam: g.R.camera.position.toArray().map(v => +v.toFixed(2)), doll: c.doll.root.position.toArray().map(v => +v.toFixed(2)), fade: c.fade.style.opacity, top: (() => { const el = document.elementFromPoint(640, 360); return el ? el.tagName + '#' + el.id + '.' + el.className : null; })(), fog: g.R.scene.fog.density, canvas: getComputedStyle(g.R.renderer.domElement).display, vis: g.R.renderer.domElement.style.visibility } : null; })));
    await shot(pg, '12-fuga-cena.png');
    await pg.evaluate(() => { window.__cineHold = 3.0; }); await sleep(1500); await shot(pg, '12b-fuga-cena.png');
    await pg.evaluate(() => { window.__cineHold = 4.8; }); await sleep(1500); await shot(pg, '13-fuga-escurecendo.png');
    await pg.evaluate(() => { window.__cineHold = undefined; }); await sleep(9000); await shot(pg, '14-fim.png');
  }
} catch (e) { log('ERRO', e.stack || e.message); }
log('erros de página:', errs.length, errs.slice(0, 5).join(' | '));
await browser.close(); await srv.close();
process.exit(0);
