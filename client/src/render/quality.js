// v1.3: predefinições gráficas (Automático / Baixo / Médio / Alto / Ultra) + ajustes individuais, e detecção do aparelho.
// Nada aqui muda a jogabilidade: só o custo de desenhar (pixels, sombras, luzes, pós-processamento, distância de desenho).
import { QUALITY } from './renderer.js';

let _dev = null;
// Detecta celular/tablet e GPU fraca (uma vez). Usa só APIs padrão do navegador.
export function detectDevice() {
  if (_dev) return _dev;
  const ua = navigator.userAgent || '';
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle|Opera Mini/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const mobile = native || mobileUA || (coarse && navigator.maxTouchPoints > 0);
  let gpu = '', webgl2 = false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    webgl2 = !!(gl && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext);
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    }
  } catch { }
  const mem = navigator.deviceMemory || 0, cores = navigator.hardwareConcurrency || 0;
  const software = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(gpu);
  const weakGpu = /Mali-(4|T[0-8])|Mali-G(31|51|52|57|68)|Adreno \(TM\) [2-5]\d\d|Adreno [2-5]\d\d|Adreno \(TM\) 6[01]\d|PowerVR|SGX|Vivante|VideoCore|Intel\(R\) HD Graphics [2-5]\d\d\d?\b/i.test(gpu);
  const strongMobile = /Apple GPU|Adreno \(TM\) (6[4-9]\d|[7-9]\d\d)|Adreno (6[4-9]\d|[7-9]\d\d)|Mali-G(7[1-9]|71\d|72\d)|Immortalis|Xclipse/i.test(gpu);
  const weak = software || weakGpu || (mem && mem <= 3) || (cores && cores <= 4 && mobile);
  let tier;
  if (mobile) tier = weak || !strongMobile ? 'low' : 'medium';
  else tier = software ? 'low' : weak || /Intel/i.test(gpu) ? 'medium' : 'high';
  _dev = { mobile, native, coarse, gpu, webgl2, mem, cores, software, weak: !!weak, tier };
  return _dev;
}

export const PRESET_NAMES = { auto: 'Automático', low: 'Baixo', medium: 'Médio', high: 'Alto', ultra: 'Ultra' };
const TIERS = ['low', 'medium', 'high', 'ultra'];
export const LIGHTS_BY = { low: 3, medium: 6, high: 8 };
// Distância de visão: plano de corte da câmera (m) + multiplicador da névoa (visual; a criatura não muda)
export const VIEW_DIST = { near: { far: 28, fog: 1.12 }, normal: { far: 50, fog: 1 }, far: { far: 70, fog: 0.88 } };

// settings → configuração efetiva usada pelo renderizador. autoTier: degrau que o modo Automático decidiu (pode descer
// sozinho se o FPS não segurar mesmo na menor resolução).
export function resolveQuality(settings, autoTier) {
  const dev = detectDevice();
  const auto = settings.quality === 'auto' || !QUALITY[settings.quality];
  const tier = auto ? (autoTier || dev.tier) : settings.quality;
  const q = { ...QUALITY[tier] };
  // celular: o Baixo é ainda mais leve (menos luzes, sem AA, upscale simples)
  if (tier === 'low') { q.lights = dev.mobile ? 3 : 4; q.cheapUpscale = dev.mobile; }
  // sombras
  if (settings.shadows === 'on') { q.shadows = true; q.shadowSize = Math.max(q.shadowSize, dev.mobile ? 512 : 1024); }
  else if (settings.shadows === 'off') q.shadows = false;
  // pós-processamento (brilho, oclusão ambiente, antisserrilhado)
  if (settings.post === 'off') { q.bloom = false; q.ssao = false; q.aa = 'none'; }
  else if (settings.post === 'on') { q.bloom = true; if (q.aa === 'none') q.aa = 'fxaa'; }
  // qualidade das luzes da casa (quantas luminárias acesas ao mesmo tempo perto de você)
  if (LIGHTS_BY[settings.lightQ]) q.lights = LIGHTS_BY[settings.lightQ];
  // distância de visão
  const vd = VIEW_DIST[settings.viewDist] || (tier === 'low' && dev.mobile ? VIEW_DIST.near : VIEW_DIST.normal);
  q.far = vd.far; q.fogMul = vd.fog;
  // densidade de pixels (escala de resolução da tela). 'auto': celular 1× (Baixo) / 1,25× / 1,5×; PC: nativa
  const pr = settings.pxRatio || 'auto';
  if (pr === 'native') q.dpr = 0;
  else if (pr !== 'auto' && +pr > 0) q.dpr = +pr;
  else q.dpr = dev.mobile ? ({ low: 1, medium: 1.25, high: 1.5, ultra: 2 }[tier]) : 0;
  if (auto && dev.mobile) q.minScale = Math.min(q.minScale, 0.45);
  q.tier = tier; q.auto = auto;
  return q;
}
export function lowerTier(t) { const i = TIERS.indexOf(t); return i > 0 ? TIERS[i - 1] : null; }
