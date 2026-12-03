// v1.3: teste de navegador do CELULAR (+ crossplay com um PC) com toques sintéticos (CDP Input.dispatchTouchEvent).
// Prova: joystick move o jogador, arrastar gira a câmera, botões funcionam, editor salva tamanho/posição/sensibilidade,
// predefinições mudam o render, PC e celular entram na mesma sala e começam a partida. Capturas em OUT.
// Uso: LD_LIBRARY_PATH=<libs> CHROME_BIN=<headless_shell> node e2e/mobile-e2e.mjs [pasta]   (ONLY=ui,game,cross,splash)
import fs from 'node:fs'; import path from 'node:path';
import { createGameServer } from '../server/index.js';
const { default: puppeteer } = await import('puppeteer-core');
const OUT = path.resolve(process.argv[2] || '/workspace/work/mobile-shots'); fs.mkdirSync(OUT, { recursive: true });
const ONLY = (process.env.ONLY || 'ui,game,cross,splash').split(',');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const srv = await createGameServer({ port: 0 });
const BASE = `http://localhost:${srv.port}`;
const results = []; const errs = [];
const ok = (name, cond, info = '') => { results.push({ name, ok: !!cond, info: String(info) }); console.log(cond ? 'OK  ' : 'FALHOU', name, info); };
const shot = async (pg, n) => { await pg.screenshot({ path: path.join(OUT, n) }); console.log('captura', n); };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_BIN, headless: 'shell', protocolTimeout: 900000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
async function mobilePage(url) {
  const pg = await browser.newPage();
  pg.on('pageerror', e => { errs.push('celular: ' + e.message); console.log('[pageerror celular]', e.message); });
  pg.on('console', m => { if (m.type() === 'error') console.log('[console celular]', m.text().slice(0, 200)); });
  await pg.setUserAgent(MOBILE_UA);
  await pg.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true });
  await pg.emulateMediaFeatures([{ name: 'pointer', value: 'coarse' }]).catch(() => { });
  await pg.goto(url);
  pg.cdp = await pg.target().createCDPSession();
  return pg;
}
async function pcPage(url) {
  const pg = await browser.newPage();
  pg.on('pageerror', e => { errs.push('pc: ' + e.message); console.log('[pageerror pc]', e.message); });
  await pg.setViewport({ width: 1280, height: 720 });
  await pg.goto(url); return pg;
}
// toques
const T = (pg, type, pts) => pg.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
async function tap(pg, x, y, id = 9) { await T(pg, 'touchStart', [{ x, y, id }]); await sleep(60); await T(pg, 'touchEnd', []); await sleep(120); }
async function center(pg, sel) { return pg.$eval(sel, (e) => { if (!e.closest('#touchUI') && !e.closest('#touchEditor')) e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }); }
const click = (pg, sel) => pg.$eval(sel, (e) => e.click());
// mede o menor botão visível (alvo de toque)
const minTarget = (pg, scope) => pg.evaluate((scope) => {
  let min = 1e9, who = '';
  for (const b of document.querySelectorAll(scope + ' button, ' + scope + ' select, ' + scope + ' .btn, ' + scope + ' input:not([type=range]):not([type=checkbox])')) {
    const r = b.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') continue;
    const m = Math.min(r.height, r.width); if (m < min) { min = m; who = (b.id || b.textContent || b.tagName).trim().slice(0, 30); }
  }
  return { min: Math.round(min), who };
}, scope);

try {
  // ======================= UI do celular: menu, configurações, editor de controles =======================
  if (ONLY.includes('ui')) {
    const pg = await mobilePage(`${BASE}/?intro=0&e2e=1`);
    await pg.waitForSelector('#menu.on', { timeout: 120000 }); await sleep(1200);
    ok('celular: modo toque detectado (body.touch)', await pg.evaluate(() => document.body.classList.contains('touch')));
    ok('celular: tipo de aparelho = mobile', await pg.evaluate(() => window.__app.deviceKind === 'mobile'));
    await shot(pg, '01-menu-celular.png');
    const mt = await minTarget(pg, '#menu'); ok('menu: alvos de toque >= 44 px', mt.min >= 44, JSON.stringify(mt));
    await click(pg, '[data-go="settings"]'); await sleep(800);
    await shot(pg, '02-configuracoes-graficos.png');
    const st = await minTarget(pg, '#settings'); ok('configurações: alvos de toque >= 44 px', st.min >= 44, JSON.stringify(st));
    ok('configurações: predefinição padrão = Automático', await pg.$eval('#setQuality', e => e.value) === 'auto');
    ok('configurações: botão Editar controles visível no celular', await pg.$eval('#btnEditTouch', e => e.offsetParent !== null));
    await pg.$eval('#settings .panel', e => { e.scrollTop = e.scrollHeight; }); await sleep(300);
    await shot(pg, '03-configuracoes-controles.png');
    // ---- editor ----
    await click(pg, '#btnEditTouch'); await sleep(600);
    await shot(pg, '04-editor-controles.png');
    const before = await center(pg, '#touchEditor .te-stage .tc-act');
    // arrasta o botão USAR 140 px para a esquerda e 60 px para cima (dedo)
    await T(pg, 'touchStart', [{ x: before.x, y: before.y, id: 1 }]);
    for (let i = 1; i <= 8; i++) { await T(pg, 'touchMove', [{ x: before.x - 140 * i / 8, y: before.y - 60 * i / 8, id: 1 }]); await sleep(30); }
    await T(pg, 'touchEnd', []); await sleep(200);
    const after = await center(pg, '#touchEditor .te-stage .tc-act');
    ok('editor: arrastar move o botão', Math.abs(after.x - (before.x - 140)) < 12 && Math.abs(after.y - (before.y - 60)) < 12, `${before.x.toFixed(0)},${before.y.toFixed(0)} → ${after.x.toFixed(0)},${after.y.toFixed(0)}`);
    // tamanho do botão selecionado (USAR) = 140%
    await pg.$eval('#teSize', e => { e.value = '1.4'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(150);
    const big = await center(pg, '#touchEditor .te-stage .tc-act');
    ok('editor: tamanho muda o botão', Math.abs(big.w - 84 * 1.4) < 3, `largura ${big.w.toFixed(0)} px`);
    // ajustes: sensibilidade, opacidade, zona morta
    await click(pg, '#teSheetBtn'); await sleep(300);
    await pg.$eval('#teSensX', e => { e.value = '1.8'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await pg.$eval('#teSensY', e => { e.value = '0.7'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await pg.$eval('#teOpacity', e => { e.value = '0.8'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await pg.$eval('#teDead', e => { e.value = '0.2'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await sleep(200); await shot(pg, '05-editor-ajustes.png');
    await click(pg, '#teSheetClose');
    const tb = await center(pg, '#teSave'); await tap(pg, tb.x, tb.y); await sleep(300);
    const saved = await pg.evaluate(() => JSON.parse(localStorage.getItem('nsm_touch')));
    ok('editor: salvou no localStorage (tamanho, posição, sensibilidade X/Y, opacidade, zona morta)', saved && saved.pos.act.s === 1.4 && saved.sensX === 1.8 && saved.sensY === 0.7 && saved.opacity === 0.8 && saved.deadzone === 0.2 && Math.abs(saved.pos.act.x - 0.87) > 0.1, JSON.stringify({ act: saved && saved.pos.act, sx: saved && saved.sensX, sy: saved && saved.sensY }));
    // recarrega: o layout salvo é aplicado nos controles do jogo
    await pg.reload(); await pg.waitForSelector('#menu.on', { timeout: 120000 }); await sleep(500);
    const applied = await pg.evaluate(() => { const el = document.querySelector('#touchUI .tc-act'); return { w: parseFloat(el.style.width), op: getComputedStyle(document.querySelector('#touchUI')).getPropertyValue('--tc-op').trim() }; });
    ok('editor: layout salvo volta depois de recarregar', Math.abs(applied.w - 84 * 1.4) < 2 && applied.op === '0.8', JSON.stringify(applied));
    // restaurar padrão
    await click(pg, '[data-go="settings"]'); await sleep(400); await click(pg, '#btnEditTouch'); await sleep(300);
    await click(pg, '#teReset'); await sleep(100); await click(pg, '#teSave'); await sleep(200);
    const rs = await pg.evaluate(() => JSON.parse(localStorage.getItem('nsm_touch')));
    ok('editor: Restaurar padrão', rs.pos.act.s === 1 && rs.sensX === 1 && rs.opacity === 0.6, JSON.stringify(rs.pos.act));
    // modo/lobby no celular
    await click(pg, '#settingsBack'); await sleep(300);
    await click(pg, '[data-go="mode"][data-mode="multi"]'); await sleep(800);
    await shot(pg, '06-modo-celular.png');
    const mm = await minTarget(pg, '#mode'); ok('seleção de modo: alvos >= 44 px', mm.min >= 44, JSON.stringify(mm));
    // primeira configuração
    await pg.goto(`${BASE}/?intro=0&setup=1&menu3d=0`); await sleep(1500);
    ok('primeira configuração aparece', await pg.$eval('#firstRun', e => !e.classList.contains('hidden')));
    await shot(pg, '07-primeira-configuracao.png');
    await click(pg, '#frPresets [data-q="low"]'); await click(pg, '#frDone'); await sleep(300);
    ok('primeira configuração grava a escolha', await pg.evaluate(() => JSON.parse(localStorage.getItem('nsm_settings')).quality === 'low' && localStorage.getItem('nsm_setup_done') === '1'));
    await pg.evaluate(() => { localStorage.removeItem('nsm_settings'); localStorage.removeItem('nsm_setup_done'); });
    await pg.close();
  }
  // ======================= abertura do app =======================
  if (ONLY.includes('splash')) {
    const pg = await mobilePage(`${BASE}/?intro=0&splash=1&splashhold=1&menu3d=0`);
    await sleep(1600); await shot(pg, '08-abertura-app-olho.png');
    await sleep(1800); await shot(pg, '09-abertura-app-titulo.png');
    ok('abertura do app visível', await pg.$eval('#appSplash', e => !e.classList.contains('hidden')));
    await pg.close();
  }
  // ======================= partida no celular: joystick, olhar, botões, presets =======================
  if (ONLY.includes('game')) {
    const pg = await mobilePage(`${BASE}/testar?e2e=1&quality=auto`);
    await pg.waitForSelector('#testar.on', { timeout: 120000 });
    await pg.$eval('#tSeed', (e) => { e.value = 'mobile-v13-1'; });
    await pg.evaluate(() => { document.querySelector('#tDiag').checked = false; });
    await click(pg, '#tSolo');
    await pg.waitForFunction('window.__game && window.__game.lastSnap', { timeout: 300000, polling: 500 });
    await pg.waitForFunction('!window.__game.frozen', { timeout: 90000, polling: 500 });
    await pg.evaluate(() => window.__app.net.send({ t: 'debug', cmd: 'creature', x: 2, z: 2, level: 0, state: 'freeze' }));
    await sleep(1500);
    const eff = await pg.evaluate(() => window.__app.renderer.effective);
    const st0 = await pg.evaluate(() => window.__app.renderer.stats());
    ok('Automático no celular emulado escolheu Baixo (1×, sem sombras, sem pós)', eff.auto && eff.tier === 'low' && eff.dpr === 1 && !eff.shadows && !eff.bloom, JSON.stringify(eff) + ` tela ${st0.ow}x${st0.oh}`);
    ok('controles de toque visíveis na partida', await pg.$eval('#touchUI', e => !e.classList.contains('hidden') && e.classList.contains('tc-mode-play')));
    // espaço livre: teleporta para o centro do hall, olhando para o corredor
    const free = await pg.evaluate(() => { const g = window.__game, s = g.map.spawns[0]; return { x: s.x, z: s.z, level: 1 }; });
    await pg.evaluate((f) => window.__app.net.send({ t: 'debug', cmd: 'tp', x: f.x, z: f.z, level: f.level }), free); await sleep(800);
    await shot(pg, '10-hud-celular.png');
    // ---- joystick ----
    const p0 = await pg.evaluate(() => ({ x: window.__game.p.x, z: window.__game.p.z, yaw: window.__game.p.yaw }));
    const j = await center(pg, '#touchUI .tc-joy');
    await T(pg, 'touchStart', [{ x: j.x, y: j.y, id: 1 }]);
    for (let i = 1; i <= 4; i++) { await T(pg, 'touchMove', [{ x: j.x, y: j.y - 15 * i, id: 1 }]); await sleep(40); }
    const vec = await pg.evaluate(() => window.__app.touch.stick());
    await shot(pg, '11-joystick-em-uso.png');
    for (let i = 0; i < 30; i++) { await T(pg, 'touchMove', [{ x: j.x + (i % 2), y: j.y - 60, id: 1 }]); await sleep(120); }
    const p1 = await pg.evaluate(() => ({ x: window.__game.p.x, z: window.__game.p.z }));
    await T(pg, 'touchEnd', []); await sleep(200);
    const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    ok('joystick: vetor para frente', vec.f > 0.5 && Math.abs(vec.s) < 0.2, JSON.stringify(vec));
    ok('joystick move o jogador', moved > 0.3, `${moved.toFixed(2)} m`);
    ok('joystick solto: para', await pg.evaluate(() => { const v = window.__app.touch.stick(); return v.f === 0 && v.s === 0; }));
    // ---- olhar (arrastar na metade direita) + multitoque (andar e olhar juntos) ----
    const y0 = await pg.evaluate(() => window.__game.p.yaw);
    await T(pg, 'touchStart', [{ x: 560, y: 200, id: 2 }]);
    for (let i = 1; i <= 10; i++) { await T(pg, 'touchMove', [{ x: 560 - 20 * i, y: 200, id: 2 }]); await sleep(50); }
    await T(pg, 'touchEnd', []); await sleep(600);
    const y1 = await pg.evaluate(() => window.__game.p.yaw);
    const exp = 200 * Math.PI / 844;
    ok('arrastar gira a câmera (~200 px = ' + (exp * 57.3).toFixed(0) + '°)', Math.abs((y1 - y0) - exp) < 0.12, `${((y1 - y0) * 57.3).toFixed(1)}°`);
    const pm0 = await pg.evaluate(() => ({ x: window.__game.p.x, z: window.__game.p.z, yaw: window.__game.p.yaw }));
    await T(pg, 'touchStart', [{ x: j.x, y: j.y, id: 1 }, { x: 600, y: 180, id: 2 }]);
    for (let i = 1; i <= 16; i++) { await T(pg, 'touchMove', [{ x: j.x, y: j.y - 60, id: 1 }, { x: 600 + 8 * i, y: 180, id: 2 }]); await sleep(120); }
    await T(pg, 'touchEnd', []); await sleep(300);
    const pm1 = await pg.evaluate(() => ({ x: window.__game.p.x, z: window.__game.p.z, yaw: window.__game.p.yaw }));
    ok('multitoque: anda e olha ao mesmo tempo', Math.hypot(pm1.x - pm0.x, pm1.z - pm0.z) > 0.2 && Math.abs(pm1.yaw - pm0.yaw) > 0.3, `andou ${Math.hypot(pm1.x - pm0.x, pm1.z - pm0.z).toFixed(2)} m, girou ${((pm1.yaw - pm0.yaw) * 57.3).toFixed(0)}°`);
    // ---- botões ----
    await pg.evaluate(() => { const g = window.__game; window.__interacts = 0; const o = g.interact.bind(g); g.interact = (...a) => { window.__interacts++; return o(...a); }; });
    const b = async (k) => { const c = await center(pg, '#touchUI .tc-' + k); await tap(pg, c.x, c.y); await sleep(250); };
    const fl0 = await pg.evaluate(() => window.__game.p.fl); await b('light');
    ok('botão LUZ liga/desliga a lanterna', await pg.evaluate((f) => window.__game.p.fl === !f, fl0));
    await b('light');
    await b('act'); ok('botão USAR chama a interação (E)', await pg.evaluate(() => window.__interacts === 1));
    await b('crouch'); await sleep(400);
    ok('botão AGACHAR agacha', await pg.evaluate(() => window.__app.input.crouchToggle && window.__game.p.crouch));
    await shot(pg, '12-agachado-botoes-ligados.png');
    await b('crouch');
    await b('run'); ok('botão CORRER liga a corrida', await pg.evaluate(() => window.__app.input.run === true));
    await b('run'); ok('botão CORRER desliga', await pg.evaluate(() => window.__app.input.run === false));
    const jumps0 = await pg.evaluate(() => window.__game.p.jumps);
    { const c = await center(pg, '#touchUI .tc-jump'); await T(pg, 'touchStart', [{ x: c.x, y: c.y, id: 5 }]); await sleep(700); await T(pg, 'touchEnd', []); await sleep(300); }
    ok('botão PULAR pula', await pg.evaluate((n) => window.__game.p.jumps > n, jumps0));
    await b('help'); ok('botão AJUDA mostra o cartão de controles (versão toque)', await pg.evaluate(() => !document.getElementById('controlsCard').classList.contains('hidden') && document.querySelector('#controlsCard .touch-only').offsetParent !== null));
    await shot(pg, '13-ajuda-controles-toque.png');
    await b('help');
    await b('pause'); await sleep(300);
    ok('botão PAUSA abre a pausa', await pg.evaluate(() => !document.getElementById('pause').classList.contains('hidden') && window.__game.paused));
    await shot(pg, '14-pausa-celular.png');
    const pz = await minTarget(pg, '#pause'); ok('pausa: alvos >= 44 px', pz.min >= 44, JSON.stringify(pz));
    { const c = await center(pg, '#btnResume'); await tap(pg, c.x, c.y); await sleep(400); }
    ok('Continuar volta ao jogo', await pg.evaluate(() => document.getElementById('pause').classList.contains('hidden') && !window.__game.paused));
    // ---- presets mudam o render ----
    const r0 = await pg.evaluate(() => ({ eff: window.__app.renderer.effective, st: window.__app.renderer.stats(), calls: window.__app.renderer.frameStats.calls }));
    await pg.evaluate(() => { const s = document.querySelector('#setQuality'); s.value = 'high'; s.dispatchEvent(new Event('input', { bubbles: true })); });
    await sleep(1500);
    const r1 = await pg.evaluate(() => ({ eff: window.__app.renderer.effective, st: window.__app.renderer.stats(), lights: window.__game.pool.lights.length, ssao: !!window.__app.renderer.gtao, bloom: !!window.__app.renderer.bloom }));
    await shot(pg, '15-preset-alto.png');
    ok('preset Alto: sombras + SSAO + bloom + 8 luzes + mais pixels', r1.eff.tier === 'high' && r1.eff.shadows && r1.ssao && r1.bloom && r1.lights === 8 && r1.st.ow > r0.st.ow, `tela ${r0.st.ow}x${r0.st.oh} → ${r1.st.ow}x${r1.st.oh}, luzes ${r1.lights}`);
    await pg.evaluate(() => { const s = document.querySelector('#setQuality'); s.value = 'low'; s.dispatchEvent(new Event('input', { bubbles: true })); const v = document.querySelector('#setViewDist'); v.value = 'near'; v.dispatchEvent(new Event('input', { bubbles: true })); });
    await sleep(1500);
    const r2 = await pg.evaluate(() => ({ eff: window.__app.renderer.effective, lights: window.__game.pool.lights.length, far: window.__app.renderer.camera.far, bloom: !!window.__app.renderer.bloom }));
    await shot(pg, '16-preset-baixo.png');
    ok('preset Baixo + distância curta: sem sombras/pós, 3 luzes, corte a 28 m', !r2.eff.shadows && !r2.bloom && r2.lights === 3 && r2.far === 28, JSON.stringify(r2));
    await pg.evaluate(() => { const s = document.querySelector('#setShadows'); s.value = 'on'; s.dispatchEvent(new Event('input', { bubbles: true })); });
    await sleep(800);
    ok('ajuste individual: sombras ligadas no Baixo', await pg.evaluate(() => window.__app.renderer.effective.shadows === true && window.__game.spot.castShadow === true));
    await pg.evaluate(() => { for (const [id, v] of [['#setShadows', 'auto'], ['#setViewDist', 'auto'], ['#setQuality', 'auto']]) { const s = document.querySelector(id); s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); } });
    // ---- morte → espectador: só "próximo" e ajuda ----
    await pg.evaluate(() => { window.__app.settings.showFps = true; document.getElementById('fpsBox').classList.remove('hidden'); });
    await sleep(800); await shot(pg, '17-hud-com-fps.png');
    await pg.close();
  }
  // ======================= crossplay: PC + celular na mesma sala =======================
  if (ONLY.includes('cross')) {
    const pc = await pcPage(`${BASE}/?intro=0&e2e=1&quality=low`);
    const cel = await mobilePage(`${BASE}/?intro=0&e2e=1`);
    await pc.waitForSelector('#menu.on', { timeout: 120000 }); await cel.waitForSelector('#menu.on', { timeout: 120000 });
    ok('PC: sem modo toque', await pc.evaluate(() => !document.body.classList.contains('touch') && window.__app.deviceKind === 'pc'));
    await click(pc, '[data-go="mode"][data-mode="multi"]'); await sleep(400);
    await pc.$eval('#name', e => { e.value = 'Gabriel-PC'; }); await click(pc, '#btnCreate');
    await pc.waitForSelector('#lobby.on', { timeout: 60000 });
    const code = await pc.$eval('#lobbyCode', e => e.textContent.trim());
    await click(cel, '[data-go="mode"][data-mode="multi"]'); await sleep(400);
    await cel.$eval('#name', e => { e.value = 'Amigo-Cel'; }); await cel.$eval('#joinCode', (e, c) => { e.value = c; }, code);
    { const c = await center(cel, '#btnJoin'); await tap(cel, c.x, c.y); }
    await cel.waitForSelector('#lobby.on', { timeout: 60000 }); await sleep(800);
    const icons = await pc.evaluate(() => [...document.querySelectorAll('#lobbyPlayers li')].map(li => ({ t: li.textContent.trim().slice(0, 30), dev: (li.querySelector('.dev-ico') || {}).className || '' })));
    ok('lobby (PC): ícone de PC e de celular ao lado dos nomes', icons.length === 2 && icons.some(i => /dev-pc/.test(i.dev) && /Gabriel-PC/.test(i.t)) && icons.some(i => /dev-mobile/.test(i.dev) && /Amigo-Cel/.test(i.t)), JSON.stringify(icons));
    await shot(pc, '18-lobby-pc-com-celular.png'); await shot(cel, '19-lobby-celular.png');
    const lb = await minTarget(cel, '#lobby'); ok('lobby no celular: alvos >= 44 px', lb.min >= 44, JSON.stringify(lb));
    { const c = await center(cel, '#btnReady'); await tap(cel, c.x, c.y); } await sleep(800);
    await pc.waitForFunction(() => !document.querySelector('#btnStart').disabled, { timeout: 30000 });
    await click(pc, '#btnStart');
    await Promise.all([pc, cel].map(p => p.waitForFunction('window.__game && window.__game.lastSnap', { timeout: 300000, polling: 500 })));
    const s1 = await pc.evaluate(() => ({ seed: window.__game.seed, hash: window.__game.map.hash, ok: window.__game.hashOk, n: Object.keys(window.__game.names).length }));
    const s2 = await cel.evaluate(() => ({ seed: window.__game.seed, hash: window.__game.map.hash, ok: window.__game.hashOk, n: Object.keys(window.__game.names).length }));
    ok('crossplay: PC e celular começaram a mesma partida (mesma semente e mapa)', s1.seed === s2.seed && s1.hash === s2.hash && s1.ok && s2.ok && s1.n === 2, JSON.stringify({ s1, s2 }));
    await sleep(6000);
    await shot(pc, '20-partida-pc.png'); await shot(cel, '21-partida-celular.png');
    await pc.close(); await cel.close();
  }
} catch (e) { console.error(e); ok('sem exceção no teste', false, e.message); }
ok('nenhum erro de página (exceção JS)', errs.length === 0, errs.join(' | '));
fs.writeFileSync(path.join(OUT, 'resultado-mobile-e2e.json'), JSON.stringify({ when: new Date().toISOString(), results }, null, 2));
const bad = results.filter(r => !r.ok);
console.log(`\nRESUMO: ${results.length - bad.length}/${results.length} aprovados`);
await browser.close(); await srv.close();
process.exit(bad.length ? 1 : 0);
