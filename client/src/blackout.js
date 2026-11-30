// v1.2: APAGÃO entre fases. O servidor manda {type:'phase', phase, card:[l1,l2], blackout: s} quando a chave da fase
// é colocada na porta. Para TODOS os jogadores, onde estiverem: a visão escurece aos poucos, como um olho fechando
// (pálpebras descendo, com uma piscada fraca no meio), fica tudo preto, aparece o cartão "FASE N — ELA …" com a
// regra da fase por ~8 s, e o olho abre de novo devagar. Sem cutscene: a câmera fica onde o jogador estava.
// Só visual/sonoro: quem congela a partida (jogadores e criatura) é o servidor.
import { BLACKOUT } from '../../shared/config.js';

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export class Blackout {
  constructor(app) {
    this.app = app;
    let el = document.getElementById('blackout');
    if (!el) {
      el = document.createElement('div'); el.id = 'blackout'; el.className = 'hidden';
      document.getElementById('stage')?.parentElement?.appendChild(el) || document.body.appendChild(el);
    }
    el.innerHTML = '<div class="bo-lid top"></div><div class="bo-lid bottom"></div><div class="bo-black"></div><div class="bo-text"><div class="bo-l1"></div><div class="bo-rule"></div><div class="bo-l2"></div></div>';
    this.el = el; this.raf = 0; this.active = false;
  }
  q(s) { return this.el.querySelector(s); }
  lids(closed) { // 0 = olho aberto, 1 = fechado
    const k = (1 - closed) * 105;
    this.q('.bo-lid.top').style.transform = `translateY(${-k}%)`;
    this.q('.bo-lid.bottom').style.transform = `translateY(${k}%)`;
  }
  play(card, secs = BLACKOUT.seconds) {
    cancelAnimationFrame(this.raf);
    const [l1, l2] = card || ['', ''];
    this.q('.bo-l1').textContent = l1; this.q('.bo-l2').textContent = l2;
    for (const s of ['.bo-l1', '.bo-rule', '.bo-l2']) this.q(s).classList.remove('on');
    this.el.classList.remove('hidden'); this.active = true;
    const a = this.app.audio; try { a.play('power_down', null, { volume: 0.7 }); } catch { }
    const black = this.q('.bo-black'), stage = document.getElementById('stage'), start = performance.now();
    const total = secs * 1000, close = (BLACKOUT.close || 1.6) * 1000, open = (BLACKOUT.open || 1.4) * 1000;
    let hit = false, beat = 0;
    const step = () => {
      const t = performance.now() - start;
      let c; // quão fechado está o olho
      if (t < close) { const u = t / close; c = smooth(u) * (u > 0.45 && u < 0.6 ? 0.82 : 1); } // fecha devagar, com uma tremida
      else if (t < total - open) c = 1;
      else { const u = (t - (total - open)) / open; c = 1 - smooth(u) * (u > 0.35 && u < 0.5 ? 0.6 : 1); } // abre devagar, com uma piscada
      this.lids(c);
      black.style.opacity = (c >= 0.999 ? 1 : Math.max(0, (c - 0.55) / 0.45) * 0.85).toFixed(3);
      if (stage) stage.style.filter = c > 0.02 ? `blur(${(c * 6).toFixed(1)}px) brightness(${(1 - c * 0.7).toFixed(2)})` : '';
      if (t > close + 300) this.q('.bo-l1').classList.add('on');
      if (t > close + 900) this.q('.bo-rule').classList.add('on');
      if (t > close + 1500) this.q('.bo-l2').classList.add('on');
      if (!hit && t > close) { hit = true; try { a.play('phase_hit', null, { volume: 0.9 }); } catch { } }
      if (t > close + 400 && beat < 6 && t > close + 400 + beat * 1100) { beat++; try { a.play('heartbeat', null, { volume: 0.5 }); } catch { } }
      if (t > total - open - 700) for (const s of ['.bo-l1', '.bo-rule', '.bo-l2']) this.q(s).classList.remove('on');
      if (t < total) this.raf = requestAnimationFrame(step); else this.finish();
    };
    this.raf = requestAnimationFrame(step);
  }
  finish() {
    cancelAnimationFrame(this.raf); this.el.classList.add('hidden'); this.active = false;
    const stage = document.getElementById('stage'); if (stage) stage.style.filter = '';
  }
}
