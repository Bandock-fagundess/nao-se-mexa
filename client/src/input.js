// Teclado + mouse (pointer lock). Rotação de câmera é separada do movimento do corpo.
// v1.3: modo toque (celular/tablet) — sem pointer lock: "lock" vira um estado virtual (jogando / pausado) e os
// controles na tela (client/src/touch.js) alimentam o mesmo movimento, corrida, agachar, pulo e olhar.
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.dx = 0; this.dy = 0; this.locked = false; this.handlers = {};
    this.crouchToggle = false; this.enabled = false;
    this.touchMode = false; this.touch = null; this.tlx = 0; this.tly = 0;
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      const tg = e.target && e.target.tagName;
      if (tg === 'INPUT' || tg === 'SELECT' || tg === 'TEXTAREA') return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight') e.preventDefault(); // evita atalhos do navegador quando possível
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyC') this.crouchToggle = !this.crouchToggle;
      this.fire('key', e.code);
    }, { capture: true });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); if (this.touch) this.touch.releaseAll(); });
    document.addEventListener('mousemove', (e) => { if (this.locked && !this.touchMode) { this.dx += e.movementX; this.dy += e.movementY; } });
    document.addEventListener('pointerlockchange', () => {
      if (this.touchMode) return; // no toque o "lock" é virtual (ver lock/unlock)
      const was = this.locked;
      this.locked = document.pointerLockElement === this.el;
      if (was && !this.locked) this.fire('unlock');
      if (this.locked) { try { navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock(['KeyW', 'Escape']).catch(() => { }); } catch { } }
    });
    el.addEventListener('mousedown', (e) => { if (this.locked && !this.touchMode) this.fire('mouse', e.button); });
  }
  on(t, fn) { (this.handlers[t] = this.handlers[t] || []).push(fn); }
  fire(t, v) { for (const fn of this.handlers[t] || []) fn(v); }
  lock() {
    if (this.touchMode) { // v1.3: jogar no toque = "travado" virtual; avisa quem escuta pointerlockchange
      if (!this.locked) { this.locked = true; document.dispatchEvent(new Event('pointerlockchange')); }
      return;
    }
    try { const p = this.el.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch { }
  }
  unlock() {
    if (this.touchMode) { if (this.locked) { this.locked = false; if (this.touch) this.touch.releaseAll(); this.fire('unlock'); } return; }
    if (document.pointerLockElement) document.exitPointerLock();
  }
  down(code) { return this.keys.has(code); }
  get crouch() { return this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.crouchToggle; }
  get run() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || !!(this.touch && this.touch.runOn); }
  move() {
    let f = 0, s = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) s += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) s -= 1;
    if (!f && !s && this.touch) { const j = this.touch.stick(); f = j.f; s = j.s; } // joystick virtual
    return { f, s };
  }
  takeMouse() { const d = this._m || (this._m = { x: 0, y: 0 }); d.x = this.dx; d.y = this.dy; this.dx = 0; this.dy = 0; return d; }
  // v1.3: olhar pelo toque, já em radianos (sensibilidade X/Y própria, independente do mouse)
  takeTouchLook() { const d = this._t || (this._t = { x: 0, y: 0 }); d.x = this.tlx; d.y = this.tly; this.tlx = 0; this.tly = 0; return d; }
}
