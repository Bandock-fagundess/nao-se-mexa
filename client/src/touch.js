// v1.3: CONTROLES DE TOQUE (celular/tablet) + tela "Editar controles".
// - Joystick virtual à esquerda (flutuante: onde o dedo encostar na metade esquerda), olhar arrastando no resto da tela.
// - Botões para todas as ações que existem no teclado/mouse: USAR (E), CORRER (Shift), AGACHAR (C), PULAR (Espaço),
//   LANTERNA (F), PAUSA (Esc), AJUDA (H) e, morto/fugido, PRÓXIMO (troca o colega observado: Q / clique).
// - Multitoque real (cada dedo tem seu papel pelo identificador), sem pointer lock, sem zoom/rolagem/seleção.
// - Layout, tamanhos, opacidade, sensibilidade X/Y, inverter Y, zona morta e vibração ficam no localStorage ('nsm_touch').
// No PC (mouse) nada disto é criado.
const STORE = 'nsm_touch';
const ICON = {
  act: '<svg viewBox="0 0 24 24"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-1V4a1.5 1.5 0 0 1 3 0v7m0-5.5a1.5 1.5 0 0 1 3 0V12m0-3.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.6-2.8L3.6 15.4a1.6 1.6 0 0 1 2.4-2.1L8 15"/></svg>',
  run: '<svg viewBox="0 0 24 24"><path d="M5 6l6 6-6 6M12 6l6 6-6 6"/></svg>',
  crouch: '<svg viewBox="0 0 24 24"><path d="M6 8l6 6 6-6M6 15h12"/></svg>',
  jump: '<svg viewBox="0 0 24 24"><path d="M6 14l6-6 6 6M6 19h12"/></svg>',
  light: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
  help: '<svg viewBox="0 0 24 24"><path d="M9 9a3 3 0 1 1 4.2 2.7c-.8.4-1.2 1-1.2 1.8V15M12 18.5v.5"/></svg>',
  spec: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>',
};
// base = diâmetro em px com tamanho 100%. Posição (x, y) = centro, em fração da área segura da tela.
export const TOUCH_BTNS = {
  joy: { name: 'Joystick (andar)', base: 150 },
  act: { name: 'Usar / abrir / pegar / ler', label: 'USAR', base: 84 },
  run: { name: 'Correr (liga/desliga)', label: 'CORRER', base: 64 },
  crouch: { name: 'Agachar (liga/desliga)', label: 'AGACHAR', base: 66 },
  jump: { name: 'Pular', label: 'PULAR', base: 62 },
  light: { name: 'Lanterna', label: 'LUZ', base: 58 },
  pause: { name: 'Pausa', label: '', base: 48 },
  help: { name: 'Ajuda (controles)', label: '', base: 48 },
  spec: { name: 'Próximo colega (espectador)', label: 'PRÓXIMO', base: 72 },
};
export const TOUCH_DEFAULTS = {
  v: 1, opacity: 0.6, sensX: 1, sensY: 1, deadzone: 0.15, vibrate: true,
  pos: {
    joy: { x: 0.15, y: 0.68, s: 1 }, run: { x: 0.31, y: 0.88, s: 1 },
    act: { x: 0.87, y: 0.64, s: 1 }, jump: { x: 0.74, y: 0.83, s: 1 }, crouch: { x: 0.94, y: 0.87, s: 1 },
    light: { x: 0.93, y: 0.40, s: 1 }, pause: { x: 0.965, y: 0.09, s: 1 }, help: { x: 0.885, y: 0.09, s: 1 },
    spec: { x: 0.5, y: 0.84, s: 1 },
  },
};
const SIZE_MIN = 0.6, SIZE_MAX = 1.8, MIN_PX = 44;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clone = (o) => JSON.parse(JSON.stringify(o));
export function loadTouch() {
  let c = null; try { c = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { }
  const d = clone(TOUCH_DEFAULTS);
  if (!c || typeof c !== 'object') return d;
  const out = { ...d, ...c, pos: { ...d.pos } };
  for (const k in d.pos) if (c.pos && c.pos[k]) out.pos[k] = { x: clamp(+c.pos[k].x || d.pos[k].x, 0, 1), y: clamp(+c.pos[k].y || d.pos[k].y, 0, 1), s: clamp(+c.pos[k].s || 1, SIZE_MIN, SIZE_MAX) };
  out.opacity = clamp(+out.opacity || d.opacity, 0.15, 1); out.sensX = clamp(+out.sensX || 1, 0.2, 3); out.sensY = clamp(+out.sensY || 1, 0.2, 3);
  out.deadzone = clamp(+out.deadzone, 0, 0.6); if (!isFinite(out.deadzone)) out.deadzone = d.deadzone; out.vibrate = out.vibrate !== false;
  return out;
}
export function saveTouch(cfg) { localStorage.setItem(STORE, JSON.stringify(cfg)); }
// tamanho real em px (nunca menor que 44 px: alvo de toque mínimo)
export const btnPx = (k, s) => Math.max(MIN_PX, Math.round(TOUCH_BTNS[k].base * (s || 1)));

// desenha os controles num contêiner (jogo ou editor). Devolve { el por chave }.
export function buildLayout(root, cfg, { editing = false } = {}) {
  root.innerHTML = '';
  const els = {};
  for (const k of Object.keys(TOUCH_BTNS)) {
    const b = TOUCH_BTNS[k], el = document.createElement('div');
    el.className = 'tc ' + (k === 'joy' ? 'tc-joy' : 'tc-btn') + ' tc-' + k;
    el.dataset.b = k;
    if (k === 'joy') el.innerHTML = '<div class="tc-base"></div><div class="tc-knob"></div>' + (editing ? '<span class="tc-lab">MOVER</span>' : '');
    else el.innerHTML = (ICON[k] || '') + (b.label ? `<span class="tc-lab">${b.label}</span>` : '');
    el.setAttribute('aria-label', b.name);
    root.appendChild(el); els[k] = el;
  }
  placeLayout(root, els, cfg);
  return els;
}
export function placeLayout(root, els, cfg) {
  const W = root.clientWidth || window.innerWidth, H = root.clientHeight || window.innerHeight;
  root.style.setProperty('--tc-op', cfg.opacity);
  for (const k in els) {
    const p = cfg.pos[k] || TOUCH_DEFAULTS.pos[k], px = btnPx(k, p.s), el = els[k];
    // mantém o controle inteiro dentro da área
    const x = clamp(p.x * W, px / 2, Math.max(px / 2, W - px / 2)), y = clamp(p.y * H, px / 2, Math.max(px / 2, H - px / 2));
    el.style.width = el.style.height = px + 'px';
    el.style.left = (x - px / 2) + 'px'; el.style.top = (y - px / 2) + 'px';
    el.style.fontSize = Math.max(9, Math.round(px * 0.135)) + 'px';
  }
}

// vibração curta (app Android: Haptics do Capacitor; navegador: navigator.vibrate)
export function buzz(cfg, ms = 12) {
  if (!cfg || !cfg.vibrate) return;
  try {
    const H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
    if (H && H.impact) { H.impact({ style: ms > 30 ? 'HEAVY' : 'LIGHT' }).catch(() => { try { navigator.vibrate && navigator.vibrate(ms); } catch { } }); return; }
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch { }
}

// é um aparelho de toque? (ponteiro principal "grosso" ou app nativo; ?touch=1 força, ?touch=0 desliga)
export function isTouchDevice() {
  const q = new URLSearchParams(location.search);
  if (q.get('touch') === '1') return true;
  if (q.get('touch') === '0') return false;
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return true;
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return !!((coarse || mobileUA) && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window));
}

export class TouchControls {
  constructor(app, root) {
    this.app = app; this.root = root; this.cfg = loadTouch();
    this.inp = app.input; this.inp.touch = this; this.inp.touchMode = true;
    this.els = buildLayout(root, this.cfg);
    this.joy = null; // { id, cx, cy, x, y }
    this.look = null; // { id, x, y }
    this.btnTouch = new Map(); // id → chave do botão
    this.runOn = false; this.mode = ''; this.vec = { f: 0, s: 0 }; this.testSink = null;
    this.lastLook = { x: 0, y: 0 };
    const opt = { passive: false };
    root.addEventListener('touchstart', (e) => this.onStart(e), opt);
    root.addEventListener('touchmove', (e) => this.onMove(e), opt);
    root.addEventListener('touchend', (e) => this.onEnd(e), opt);
    root.addEventListener('touchcancel', (e) => this.onEnd(e), opt);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', () => this.relayout());
    window.addEventListener('orientationchange', () => setTimeout(() => this.relayout(), 250));
  }
  relayout() { placeLayout(this.root, this.els, this.cfg); this.resetKnob(); }
  setConfig(cfg) { this.cfg = cfg; this.relayout(); }
  releaseAll() {
    this.joy = null; this.look = null; this.vec.f = 0; this.vec.s = 0; this.runOn = false;
    for (const k of this.btnTouch.values()) this.btnUp(k);
    this.btnTouch.clear(); this.inp.keys.delete('Space'); this.resetKnob();
    for (const el of Object.values(this.els)) el.classList.remove('down');
  }
  // vetor do joystick (com zona morta) → { f, s } no formato do teclado
  stick() { return this.vec; }
  resetKnob() {
    const j = this.els.joy; if (!j) return;
    j.classList.remove('active'); j.style.transform = '';
    const k = j.querySelector('.tc-knob'); if (k) k.style.transform = '';
  }
  onStart(e) {
    e.preventDefault();
    const W = this.root.clientWidth, rect = this.root.getBoundingClientRect();
    for (const t of e.changedTouches) {
      const bEl = t.target && t.target.closest ? t.target.closest('.tc-btn') : null;
      const x = t.clientX - rect.left, y = t.clientY - rect.top;
      if (bEl && bEl.offsetParent !== null) { const k = bEl.dataset.b; this.btnTouch.set(t.identifier, k); this.btnDown(k); continue; }
      if (!this.joy && x < W * 0.45 && (this.mode === 'play' || this.mode === 'test')) {
        // joystick flutuante: se o dedo cair longe da base, a base vai até o dedo
        const j = this.els.joy, jr = j.getBoundingClientRect();
        let cx = jr.left + jr.width / 2 - rect.left, cy = jr.top + jr.height / 2 - rect.top;
        const off = { x: 0, y: 0 };
        if (Math.hypot(x - cx, y - cy) > jr.width * 0.55) { off.x = x - cx; off.y = y - cy; cx = x; cy = y; }
        this.joy = { id: t.identifier, cx, cy, r: jr.width * 0.5, off };
        j.classList.add('active'); j.style.transform = `translate(${off.x}px, ${off.y}px)`;
        this.updateJoy(x, y);
        continue;
      }
      if (!this.look) this.look = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
  }
  onMove(e) {
    e.preventDefault();
    const rect = this.root.getBoundingClientRect();
    for (const t of e.changedTouches) {
      if (this.joy && t.identifier === this.joy.id) { this.updateJoy(t.clientX - rect.left, t.clientY - rect.top); continue; }
      if (this.look && t.identifier === this.look.id) {
        const dx = t.clientX - this.look.x, dy = t.clientY - this.look.y; this.look.x = t.clientX; this.look.y = t.clientY;
        // 180° por largura da tela com sensibilidade 1×
        const k = Math.PI / Math.max(320, window.innerWidth);
        const lx = dx * k * this.cfg.sensX, ly = dy * k * this.cfg.sensY;
        if (this.mode === 'play' && this.inp.enabled) { this.inp.tlx += lx; this.inp.tly += ly; }
        this.lastLook.x += lx; this.lastLook.y += ly;
      }
    }
  }
  onEnd(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (this.joy && t.identifier === this.joy.id) { this.joy = null; this.vec.f = 0; this.vec.s = 0; this.runOn = false; this.resetKnob(); this.syncState(); }
      if (this.look && t.identifier === this.look.id) this.look = null;
      const k = this.btnTouch.get(t.identifier);
      if (k) { this.btnTouch.delete(t.identifier); this.btnUp(k); }
    }
  }
  updateJoy(x, y) {
    const J = this.joy; if (!J) return;
    let dx = x - J.cx, dy = y - J.cy; const d = Math.hypot(dx, dy), r = J.r * 0.8;
    if (d > r) { dx *= r / d; dy *= r / d; }
    const knob = this.els.joy.querySelector('.tc-knob'); if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
    let mx = dx / r, my = dy / r; const m = Math.hypot(mx, my), dz = this.cfg.deadzone;
    if (m <= dz) { mx = 0; my = 0; } else { const k = (m - dz) / (1 - dz) / m; mx *= k; my *= k; }
    // movimento em 8 direções suaves: o jogo normaliza a direção; o tamanho só decide se anda ou não
    this.vec.f = Math.abs(my) < 0.2 ? 0 : -my; this.vec.s = Math.abs(mx) < 0.2 ? 0 : mx;
    if (!this.vec.f && !this.vec.s && m > dz) { if (Math.abs(my) >= Math.abs(mx)) this.vec.f = -Math.sign(my); else this.vec.s = Math.sign(mx); }
  }
  act(code) { if (this.testSink) return this.testSink(code); if (this.inp.enabled) this.inp.fire('key', code); }
  btnDown(k) {
    const el = this.els[k]; if (el) el.classList.add('down');
    buzz(this.cfg, 10);
    switch (k) {
      case 'act': this.act('KeyE'); break;
      case 'light': this.act('KeyF'); break;
      case 'pause': if (this.testSink) this.testSink('Escape'); else if (this.inp.locked) this.inp.unlock(); else this.act('Escape'); break;
      case 'spec': this.act('KeyQ'); break;
      case 'help': if (this.testSink) this.testSink('KeyH'); else if (this.onHelp) this.onHelp(); break;
      case 'run': this.runOn = !this.runOn; if (this.testSink) this.testSink(this.runOn ? 'Correr: ligado' : 'Correr: desligado'); break;
      case 'crouch': this.inp.crouchToggle = !this.inp.crouchToggle; if (this.testSink) this.testSink(this.inp.crouchToggle ? 'Agachar: ligado' : 'Agachar: desligado'); break;
      case 'jump': this.inp.keys.add('Space'); this.act('Space'); break;
    }
    this.syncState();
  }
  btnUp(k) {
    const el = this.els[k]; if (el) el.classList.remove('down');
    if (k === 'jump') this.inp.keys.delete('Space');
  }
  // estado visual dos botões de liga/desliga
  syncState() {
    const g = this.app.game, E = this.els;
    E.run.classList.toggle('on', !!this.runOn);
    E.crouch.classList.toggle('on', !!this.inp.crouchToggle);
    E.light.classList.toggle('on', !!(g && g.p && g.p.fl));
  }
  // chamado a cada quadro pelo laço principal: o que mostrar (jogando / espectador / escondido)
  update() {
    const app = this.app, g = app.game;
    let mode = 'off';
    if (this.testSink) mode = 'test';
    else if (g && app.playing && !g.ended && !app.screen && !g.paused && app.input.enabled && !app.wakeRunning) mode = (!g.p.alive || g.p.escaped) ? 'spec' : 'play';
    if (mode !== this.mode) {
      this.mode = mode; this.root.className = 'tc-mode-' + mode; this.root.classList.toggle('hidden', mode === 'off');
      if (mode !== 'play' && mode !== 'test') this.releaseAll();
    }
    if (mode === 'play') {
      if (this._fl !== (g.p && g.p.fl)) { this._fl = g.p && g.p.fl; this.syncState(); }
      if (this._cr !== this.inp.crouchToggle) { this._cr = this.inp.crouchToggle; this.syncState(); }
    }
  }
}

// ---------------- tela "Editar controles" ----------------
export class TouchEditor {
  constructor(app) {
    this.app = app; this.el = document.getElementById('touchEditor');
    this.stage = this.el.querySelector('.te-stage'); this.sel = 'act'; this.cfg = null; this.els = null; this.drag = null;
    const $ = (s) => this.el.querySelector(s);
    this.$ = $;
    $('#teSize').addEventListener('input', () => { if (!this.sel) return; this.cfg.pos[this.sel].s = +$('#teSize').value; this.place(); this.labels(); });
    $('#teOpacity').addEventListener('input', () => { this.cfg.opacity = +$('#teOpacity').value; this.place(); this.labels(); });
    $('#teSensX').addEventListener('input', () => { this.cfg.sensX = +$('#teSensX').value; this.labels(); });
    $('#teSensY').addEventListener('input', () => { this.cfg.sensY = +$('#teSensY').value; this.labels(); });
    $('#teDead').addEventListener('input', () => { this.cfg.deadzone = +$('#teDead').value; this.labels(); });
    $('#teInvert').addEventListener('change', () => { this.invertY = $('#teInvert').checked; });
    $('#teVibrate').addEventListener('change', () => { this.cfg.vibrate = $('#teVibrate').checked; if (this.cfg.vibrate) buzz(this.cfg, 40); });
    $('#teSheetBtn').addEventListener('click', () => $('.te-sheet').classList.toggle('hidden'));
    $('#teSheetClose').addEventListener('click', () => $('.te-sheet').classList.add('hidden'));
    $('#teReset').addEventListener('click', () => { const v = this.cfg.vibrate; this.cfg = clone(TOUCH_DEFAULTS); this.cfg.vibrate = v; this.invertY = false; this.fill(); this.render(); });
    $('#teCancel').addEventListener('click', () => this.close(false));
    $('#teSave').addEventListener('click', () => this.close(true));
    $('#teTest').addEventListener('click', () => this.toggleTest());
    // arrastar para reposicionar (ponteiro: dedo ou mouse)
    this.stage.addEventListener('pointerdown', (e) => {
      if (this.testing) return;
      const t = e.target.closest('.tc'); if (!t) return;
      e.preventDefault();
      this.select(t.dataset.b);
      const r = t.getBoundingClientRect();
      this.drag = { id: e.pointerId, k: t.dataset.b, ox: e.clientX - (r.left + r.width / 2), oy: e.clientY - (r.top + r.height / 2) };
      try { t.setPointerCapture(e.pointerId); } catch { }
    });
    this.stage.addEventListener('pointermove', (e) => {
      const D = this.drag; if (!D || D.id !== e.pointerId) return;
      e.preventDefault();
      const sr = this.stage.getBoundingClientRect();
      const p = this.cfg.pos[D.k];
      p.x = clamp((e.clientX - D.ox - sr.left) / sr.width, 0, 1); p.y = clamp((e.clientY - D.oy - sr.top) / sr.height, 0, 1);
      this.place();
    });
    const end = (e) => { if (this.drag && this.drag.id === e.pointerId) { this.drag = null; this.normalize(); } };
    this.stage.addEventListener('pointerup', end); this.stage.addEventListener('pointercancel', end);
    window.addEventListener('resize', () => { if (this.isOpen) this.place(); });
  }
  get isOpen() { return !this.el.classList.contains('hidden'); }
  open(onClose) {
    this.onClose = onClose; this.cfg = loadTouch(); this.invertY = !!this.app.settings.invertY;
    this.el.classList.remove('hidden'); this.$('.te-sheet').classList.add('hidden');
    this.fill(); this.render();
  }
  fill() {
    const $ = this.$, c = this.cfg;
    $('#teOpacity').value = c.opacity; $('#teSensX').value = c.sensX; $('#teSensY').value = c.sensY; $('#teDead').value = c.deadzone;
    $('#teInvert').checked = !!this.invertY; $('#teVibrate').checked = !!c.vibrate;
    this.labels();
  }
  labels() {
    const $ = this.$, c = this.cfg;
    $('#vTeOpacity').textContent = Math.round(c.opacity * 100) + '%';
    $('#vTeSensX').textContent = (+c.sensX).toFixed(2) + '×'; $('#vTeSensY').textContent = (+c.sensY).toFixed(2) + '×';
    $('#vTeDead').textContent = Math.round(c.deadzone * 100) + '%';
    if (this.sel) { const p = c.pos[this.sel]; $('#teSize').value = p.s; $('#vTeSize').textContent = Math.round(p.s * 100) + '% · ' + btnPx(this.sel, p.s) + ' px'; $('#teSelName').textContent = TOUCH_BTNS[this.sel].name; }
  }
  render() { this.els = buildLayout(this.stage, this.cfg, { editing: true }); this.select(this.sel); }
  place() { placeLayout(this.stage, this.els, this.cfg); }
  normalize() { // grava a posição já "presa" dentro da tela
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    for (const k in this.els) { const el = this.els[k], px = el.offsetWidth; this.cfg.pos[k].x = (el.offsetLeft + px / 2) / W; this.cfg.pos[k].y = (el.offsetTop + px / 2) / H; }
  }
  select(k) {
    this.sel = k; for (const [kk, el] of Object.entries(this.els || {})) el.classList.toggle('sel', kk === k);
    this.labels();
  }
  // "Testar controles": os controles funcionam de verdade na tela do editor e o resultado aparece no quadro
  toggleTest() {
    const app = this.app, tc = app.touch, out = this.$('#teReadout');
    this.testing = !this.testing;
    this.el.classList.toggle('testing', this.testing);
    this.$('#teTest').textContent = this.testing ? 'Voltar a editar' : 'Testar controles';
    if (this.testing && tc) {
      this.normalize(); tc.setConfig(this.cfg); this.prevInvert = app.settings.invertY;
      const log = []; tc.lastLook.x = 0; tc.lastLook.y = 0;
      tc.testSink = (code) => { const n = { KeyE: 'USAR', KeyF: 'LANTERNA', Escape: 'PAUSA', KeyQ: 'PRÓXIMO', KeyH: 'AJUDA', Space: 'PULAR' }[code] || code; log.unshift(n); log.length = Math.min(log.length, 4); };
      tc.update(); tc.root.classList.add('tc-over-editor');
      const tick = () => {
        if (!this.testing) return;
        const v = tc.stick(), ll = tc.lastLook;
        out.textContent = `Joystick: frente ${v.f.toFixed(2)} · lado ${v.s.toFixed(2)}\nOlhar: ${(ll.x * 57.3).toFixed(0)}° · ${(-ll.y * 57.3 * (this.invertY ? -1 : 1)).toFixed(0)}°\nBotões: ${log.join(' · ') || '—'}`;
        requestAnimationFrame(tick);
      };
      tick();
    } else if (tc) { tc.testSink = null; tc.root.classList.remove('tc-over-editor'); tc.setConfig(loadTouch()); tc.update(); }
  }
  close(save) {
    if (this.testing) this.toggleTest();
    if (save) {
      this.normalize(); saveTouch(this.cfg);
      if (this.app.settings.invertY !== this.invertY) { this.app.settings.invertY = this.invertY; this.app.saveSettings(); }
      if (this.app.touch) this.app.touch.setConfig(loadTouch());
    }
    this.el.classList.add('hidden');
    const cb = this.onClose; this.onClose = null; if (cb) cb(save);
  }
}
