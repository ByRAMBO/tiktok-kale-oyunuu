import { GAME_CONFIG } from './game-config.js';

const MULTIPLIER_POOL = [
  { mult: 1, color: '#4b5563', stroke: '#cbd5e1' },
  { mult: 2, color: '#6b7280', stroke: '#d1d5db' },
  { mult: 3, color: '#2563eb', stroke: '#93c5fd' },
  { mult: 5, color: '#ca8a04', stroke: '#fde047' },
  { mult: 10, color: '#dc2626', stroke: '#fca5a5' }
];

function shieldSvg(color, stroke) {
  return `<svg viewBox="0 0 120 140"><path d="M12 14 L108 14 L102 74 C98 104 74 122 60 132 C46 122 22 104 18 74 Z" fill="${color}" stroke="#d4af37" stroke-width="6"/><path d="M22 22 L98 22 L93 72 C89 96 70 112 60 120 C50 112 31 96 27 72 Z" fill="none" stroke="${stroke}" stroke-width="3" opacity="0.7"/></svg>`;
}

class CrateFXAudio {
  constructor() { this.ctx = null; }
  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    return this.ctx;
  }
  axeHit(heavy = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(heavy ? 190 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.24 : 0.14));
    g.gain.setValueAtTime(heavy ? 0.24 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.26 : 0.16));
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + (heavy ? 0.27 : 0.17));
  }
  tick(pitch = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(210 * pitch, now + 0.045);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.055);
  }
  burst() {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.42);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.13));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1500, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 0.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(lp); lp.connect(g); g.connect(ctx.destination);
    src.start(now);
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createMultiplierCrate({ onMultiplierActivated, onExplosion }) {
  const overlay = document.getElementById('crate-overlay');
  const rail = document.getElementById('crate-rail');
  const strip = document.getElementById('crate-strip');
  const caption = document.getElementById('crate-caption');
  const fx = new CrateFXAudio();

  let busy = false, rafId = 0, hideTimer = 0, token = 0;
  const pending = [];

  let stage = overlay?.querySelector('.chest-stage');
  if (overlay && !stage) {
    stage = document.createElement('div');
    stage.className = 'chest-stage';
    stage.style.cssText = 'position:relative;display:flex;flex-direction:column;align-items:center;gap:14px;margin-bottom:12px;';
    stage.innerHTML = `
      <div class="chest-box" style="position:relative;width:156px;height:112px;border:3px solid #d4af37;border-radius:14px;background:linear-gradient(180deg,#7c4a21,#3f2310);box-shadow:0 12px 30px rgba(0,0,0,.6);transform-origin:bottom center;transition:transform .35s ease,opacity .35s ease;">
        <div class="chest-lid" style="position:absolute;inset:0 0 auto 0;height:44px;border-bottom:3px solid #f59e0b;border-radius:11px 11px 4px 4px;background:linear-gradient(180deg,#9a5b28,#583116);transform-origin:top center;transition:transform .45s cubic-bezier(.2,1.2,.3,1);"></div>
        <div class="chest-lock" style="position:absolute;left:50%;top:34px;transform:translateX(-50%);width:34px;height:38px;border-radius:8px;background:#facc15;border:2px solid #78350f;display:grid;place-items:center;font-weight:900;color:#451a03;transition:transform .2s ease,opacity .2s ease;">🔒</div>
        <div class="chest-axe" style="position:absolute;right:-42px;top:-34px;font-size:56px;opacity:0;transform:rotate(55deg) scale(1.1);transform-origin:80% 80%;transition:transform .16s ease-in,opacity .12s ease;pointer-events:none;">🪓</div>
      </div>
    `;
    overlay.insertBefore(stage, rail || overlay.firstChild);
  }

  function pickWeighted() {
    const r = Math.random();
    if (GAME_CONFIG.crateLuck === 'high') {
      if (r < 0.12) return MULTIPLIER_POOL[0];
      if (r < 0.28) return MULTIPLIER_POOL[1];
      if (r < 0.52) return MULTIPLIER_POOL[2];
      if (r < 0.80) return MULTIPLIER_POOL[3];
      return MULTIPLIER_POOL[4];
    }
    if (r < 0.30) return MULTIPLIER_POOL[0];
    if (r < 0.56) return MULTIPLIER_POOL[1];
    if (r < 0.76) return MULTIPLIER_POOL[2];
    if (r < 0.92) return MULTIPLIER_POOL[3];
    return MULTIPLIER_POOL[4];
  }

  async function runSequence(team, durationMs, myToken) {
    const chest = stage?.querySelector('.chest-box');
    const lid = stage?.querySelector('.chest-lid');
    const lock = stage?.querySelector('.chest-lock');
    const axe = stage?.querySelector('.chest-axe');
    const teamLabel = team === 'green' ? 'Sol (Yeşil)' : 'Sağ (Kırmızı)';

    if (rail) { rail.style.opacity = '0'; rail.style.transform = 'scale(0.85)'; }
    if (chest) { chest.style.opacity = '1'; chest.style.transform = 'scale(1)'; }
    if (lid) lid.style.transform = 'rotateX(0deg)';
    if (lock) { lock.style.opacity = '1'; lock.style.transform = 'translateX(-50%) scale(1)'; }

    if (caption) caption.textContent = `${teamLabel} — Kasa geldi, balta kilidi kırıyor...`;
    overlay?.classList.add('open');

    for (let hit = 0; hit < 2; hit += 1) {
      if (myToken !== token) return;
      if (axe) {
        axe.style.opacity = '1';
        axe.style.transform = 'rotate(-38deg) translate(-28px, 24px) scale(1.15)';
      }
      await wait(140);
      fx.axeHit(hit === 1);
      if (chest) chest.style.transform = `translateX(${hit === 0 ? -8 : 8}) rotate(${hit === 0 ? -3 : 3}deg)`;
      if (hit === 1 && lock) {
        lock.style.opacity = '0';
        lock.style.transform = 'translateX(-50%) scale(1.8) rotate(25deg)';
      }
      await wait(150);
      if (axe) {
        axe.style.transform = 'rotate(55deg) scale(1.1)';
        axe.style.opacity = '0';
      }
      if (chest) chest.style.transform = 'scale(1)';
      await wait(140);
    }

    if (myToken !== token) return;
    if (lid) lid.style.transform = 'rotateX(-115deg)';
    fx.burst();
    await wait(320);
    if (chest) { chest.style.opacity = '0'; chest.style.transform = 'scale(0.7)'; }

    const cardStep = 150;
    const count = 24;
    const winnerIdx = 18;
    const cards = Array.from({ length: count }, () => pickWeighted());
    const chosen = cards[winnerIdx];

    if (strip) {
      strip.innerHTML = cards
        .map((c, idx) => `<div class="shield-card" data-idx="${idx}">${shieldSvg(c.color, c.stroke)}<span class="mult-txt">${c.mult}x</span></div>`)
        .join('');
    }

    if (rail) { rail.style.opacity = '1'; rail.style.transform = 'scale(1)'; }
    if (caption) caption.textContent = `${teamLabel} — Çark dönüyor...`;

    const railCenter = (rail?.clientWidth || 640) / 2;
    const targetOffset = Math.max(0, winnerIdx * cardStep + 75 - railCenter);
    const startTime = performance.now();
    const spinDuration = 2500;
    let lastSlot = -1;

    await new Promise((resolve) => {
      function tick(now) {
        if (myToken !== token) return resolve();
        const t = Math.min(1, (now - startTime) / spinDuration);
        const eased = 1 - (1 - t) ** 3.2;
        const offset = targetOffset * eased;
        if (strip) strip.style.transform = `translateX(${-offset}px)`;

        const slot = Math.floor((offset + railCenter) / cardStep);
        if (slot !== lastSlot) {
          lastSlot = slot;
          fx.tick(0.85 + (1 - t) * 0.45);
        }
        if (t < 1) rafId = requestAnimationFrame(tick);
        else resolve();
      }
      rafId = requestAnimationFrame(tick);
    });

    if (myToken !== token) return;
    if (strip) strip.style.transform = `translateX(${-targetOffset}px)`;
    const winCard = strip?.querySelector(`.shield-card[data-idx="${winnerIdx}"]`);
    if (winCard) winCard.classList.add('winner');

    const secs = Math.round(durationMs / 1000);
    if (caption) caption.textContent = `${teamLabel} — ${secs}sn ${chosen.mult}x ÇARPAN AKTİF!`;
    fx.burst();
    const clampedMult = Math.max(1, Math.min(10, Number(chosen.mult) || 1));
    onMultiplierActivated?.(team, clampedMult, durationMs);
    onExplosion?.(team, clampedMult);

    await wait(1550);
    if (myToken !== token) return;
    overlay?.classList.remove('open');
  }

  async function drain() {
    if (busy) return;
    busy = true;
    while (pending.length > 0) {
      const next = pending.shift();
      const myToken = ++token;
      try {
        await runSequence(next.team, next.durationMs, myToken);
      } catch (_) {}
    }
    busy = false;
  }

  function openCrate(team, durationMs = GAME_CONFIG.multiplierDurationMs || 30000) {
    pending.push({ team, durationMs });
    drain();
  }

  function resetCrate() {
    token += 1;
    pending.length = 0;
    clearTimeout(hideTimer);
    cancelAnimationFrame(rafId);
    overlay?.classList.remove('open');
    busy = false;
  }

  return { openCrate, resetCrate };
}
