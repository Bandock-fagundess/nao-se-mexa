// v1.3: celular/tablet e app Android — liga os controles de toque, tela cheia/paisagem, primeira configuração,
// abertura do app e o service worker (PWA). No PC com mouse quase nada daqui roda (só o service worker no site).
import { TouchControls, TouchEditor, isTouchDevice, buzz, loadTouch } from './touch.js';
import { detectDevice, PRESET_NAMES } from './render/quality.js';

export const IS_TOUCH = isTouchDevice();
export const IS_NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
// tipo de aparelho enviado ao servidor (campo opcional 'dev': só aparece como ícone no lobby)
export const DEVICE_KIND = IS_TOUCH || detectDevice().mobile ? 'mobile' : 'pc';

// tela cheia + paisagem (precisa de um toque do jogador; em navegadores sem suporte simplesmente não faz nada)
export function goFullscreenLandscape() {
  if (!IS_TOUCH) return;
  try {
    const d = document.documentElement, fs = d.requestFullscreen || d.webkitRequestFullscreen;
    const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => { }); } catch { } };
    if (!IS_NATIVE && fs && !document.fullscreenElement && !document.webkitFullscreenElement) {
      const p = fs.call(d, { navigationUI: 'hide' }); if (p && p.then) p.then(lock, lock); else lock();
    } else lock();
  } catch { }
}

export function initMobile(app, { toggleHelp, applySettings, fillSettings, show }) {
  app.isTouch = IS_TOUCH; app.isNative = IS_NATIVE; app.deviceKind = DEVICE_KIND;
  if (IS_NATIVE) document.body.classList.add('native-app');
  if (IS_TOUCH) {
    document.body.classList.add('touch');
    app.touch = new TouchControls(app, document.getElementById('touchUI'));
    app.touch.onHelp = toggleHelp;
    // toque duplo / pinça não dão zoom (iOS ignora user-scalable=no)
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }
  app.touchEditor = new TouchEditor(app);
  const btn = document.getElementById('btnEditTouch');
  if (btn) btn.addEventListener('click', () => app.touchEditor.open(() => fillSettings()));
  initFirstRun(app, { applySettings, fillSettings, show });
  registerSW();
}

// texto dos avisos: "pressione E" vira "toque em USAR" no celular
export function touchText(t) {
  if (!IS_TOUCH || !t) return t;
  return String(t).replace(/\[E\]/g, '[USAR]').replace(/\[F\]/g, '[LUZ]').replace(/pressione E\b/gi, 'toque em USAR').replace(/\bpressione F\b/gi, 'toque em LUZ').replace(/\btecla E\b/g, 'botão USAR').replace(/\btecla F\b/g, 'botão LUZ').replace(/\bClique\b/g, 'Toque');
}

// ---------- primeira configuração (app Android e celular no navegador, uma vez) ----------
function initFirstRun(app, { applySettings, fillSettings }) {
  const el = document.getElementById('firstRun'); if (!el) return;
  const q = new URLSearchParams(location.search);
  const force = q.get('setup') === '1';
  const done = localStorage.getItem('nsm_setup_done');
  const dev = detectDevice();
  let pick = app.settings.quality === 'auto' || !app.settings.quality ? 'auto' : app.settings.quality;
  const mark = () => el.querySelectorAll('#frPresets button').forEach(b => b.classList.toggle('on', b.dataset.q === pick));
  el.querySelectorAll('#frPresets button').forEach(b => b.addEventListener('click', () => { pick = b.dataset.q; mark(); }));
  document.getElementById('frDetected').textContent = `Detectado: ${dev.mobile ? 'celular/tablet' : 'computador'}${dev.gpu ? ' · ' + gpuName(dev.gpu) : ''} · Automático usaria: ${PRESET_NAMES[dev.tier]}.`;
  document.getElementById('frFps30').checked = (app.settings.fpsTarget ?? 60) === 30 || (!done && dev.mobile && dev.weak);
  const finish = () => {
    app.settings.quality = pick;
    app.settings.fpsTarget = document.getElementById('frFps30').checked ? 30 : 60;
    app.saveSettings(); localStorage.setItem('nsm_setup_done', '1');
    try { fillSettings(); applySettings(); } catch { }
    el.classList.add('hidden');
  };
  document.getElementById('frDone').addEventListener('click', () => { buzz(loadTouch(), 20); finish(); });
  document.getElementById('frTest').addEventListener('click', () => {
    el.classList.add('hidden');
    app.touchEditor.open(() => el.classList.remove('hidden'));
    if (!app.touchEditor.testing) app.touchEditor.toggleTest();
  });
  const want = force || (!done && (IS_NATIVE || IS_TOUCH) && !q.has('e2e'));
  app.showFirstRun = () => { mark(); el.classList.remove('hidden'); };
  if (want) {
    // no app, depois da abertura
    if (IS_NATIVE || q.get('splash') === '1') app.afterSplash = () => app.showFirstRun(); else app.showFirstRun();
  }
}

// nome legível da GPU ('ANGLE (Qualcomm, Adreno (TM) 650, OpenGL ES 3.2)' → 'Adreno (TM) 650')
function gpuName(g) { const m = /ANGLE \(([^,]+),\s*(.+?)(?:,\s*[^,]*)?\)$/.exec(g); return (m ? m[2] : g).replace(/\s*\(0x[0-9a-f]+\)/ig, '').slice(0, 48); }

// ---------- abertura animada do app (olho abrindo) ----------
export function playAppSplash(app) {
  const q = new URLSearchParams(location.search);
  if (!(IS_NATIVE || q.get('splash') === '1')) return Promise.resolve(false);
  const el = document.getElementById('appSplash'); if (!el) return Promise.resolve(false);
  el.classList.remove('hidden');
  try { const S = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SplashScreen; if (S && S.hide) S.hide({ fadeOutDuration: 250 }); } catch { }
  return new Promise((res) => {
    const end = () => { el.classList.add('out'); setTimeout(() => { el.classList.add('hidden'); el.classList.remove('out'); if (app.afterSplash) app.afterSplash(); res(true); }, 700); };
    const t = setTimeout(end, q.get('splashhold') ? 600000 : 4200);
    el.addEventListener('pointerdown', () => { clearTimeout(t); end(); }, { once: true });
  });
}

// ---------- PWA: service worker (só no site https/localhost; nunca no app de PC, no app Android nem no itch) ----------
function registerSW() {
  try {
    if (!('serviceWorker' in navigator)) return;
    if (window.desktop || IS_NATIVE) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
    if (/(^|\.)itch\.(zone|io)$/i.test(location.hostname)) return;
    const q = new URLSearchParams(location.search);
    if ((navigator.webdriver || q.has('e2e')) && !q.has('sw')) return;
    const reg = () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((e) => console.warn('service worker', e));
    if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
  } catch { }
}
