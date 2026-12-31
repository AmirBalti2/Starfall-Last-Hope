/* Object-pooled particles, shockwaves, and floating text popups */
(function (global) {
  'use strict';

  const MAX_PARTICLES = 420;
  const MAX_RINGS = 24;
  const MAX_TEXTS = 36;

  class ParticleSystem {
    constructor() {
      this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
        active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff', glow: false
      }));
      this.rings = Array.from({ length: MAX_RINGS }, () => ({
        active: false, x: 0, y: 0, r: 0, maxR: 80, life: 0, maxLife: 0.4, color: '#4cd6ff', lineWidth: 3
      }));
      this.texts = Array.from({ length: MAX_TEXTS }, () => ({
        active: false, x: 0, y: 0, vy: -40, life: 0, maxLife: 0.9, text: '', color: '#fff', size: 15
      }));
    }

    clear() {
      for (let i = 0; i < MAX_PARTICLES; i++) this.particles[i].active = false;
      for (let i = 0; i < MAX_RINGS; i++) this.rings[i].active = false;
      for (let i = 0; i < MAX_TEXTS; i++) this.texts[i].active = false;
    }

    spawn(x, y, vx, vy, size, color, life, glow = false) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = this.particles[i];
        if (!p.active) {
          p.active = true;
          p.x = x; p.y = y; p.vx = vx; p.vy = vy;
          p.size = size; p.color = color; p.life = life; p.maxLife = life; p.glow = glow;
          return;
        }
      }
    }

    spawnRing(x, y, maxR, color, life = 0.42, lineWidth = 4) {
      for (let i = 0; i < MAX_RINGS; i++) {
        const r = this.rings[i];
        if (!r.active) {
          r.active = true;
          r.x = x; r.y = y; r.r = 8; r.maxR = maxR; r.life = life; r.maxLife = life;
          r.color = color; r.lineWidth = lineWidth;
          return;
        }
      }
    }

    spawnText(x, y, text, color = '#fff', size = 15) {
      for (let i = 0; i < MAX_TEXTS; i++) {
        const t = this.texts[i];
        if (!t.active) {
          t.active = true;
          t.x = x; t.y = y; t.vy = -48; t.life = 0.95; t.maxLife = 0.95;
          t.text = text; t.color = color; t.size = size;
          return;
        }
      }
    }

    burst(x, y, count = 16, palette = ['#ff9e44', '#ff5252', '#ffe066', '#fff'], speed = 170, size = 4) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.25 + Math.random() * 0.85);
        this.spawn(
          x, y,
          Math.cos(a) * sp, Math.sin(a) * sp,
          size * (0.55 + Math.random() * 0.85),
          palette[i % palette.length],
          0.28 + Math.random() * 0.45,
          true
        );
      }
    }

    explosion(x, y, scale = 1) {
      this.burst(x, y, Math.round(18 * scale), ['#fff7d6', '#fbbf24', '#fb7185', '#f97316'], 160 * scale, 4.5 * Math.min(1.8, scale));
      this.spawnRing(x, y, 52 * scale, scale > 1.5 ? '#fbbf24' : '#fb923c', 0.34 + 0.08 * scale, 3.5);
    }

    update(dt) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) { p.active = false; continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.97;
        p.vy *= 0.97;
      }
      for (let i = 0; i < MAX_RINGS; i++) {
        const r = this.rings[i];
        if (!r.active) continue;
        r.life -= dt;
        if (r.life <= 0) { r.active = false; continue; }
        const t = 1 - r.life / r.maxLife;
        r.r = 8 + (r.maxR - 8) * t;
      }
      for (let i = 0; i < MAX_TEXTS; i++) {
        const t = this.texts[i];
        if (!t.active) continue;
        t.life -= dt;
        if (t.life <= 0) { t.active = false; continue; }
        t.y += t.vy * dt;
      }
    }

    draw(ctx) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size * (0.4 + 0.6 * alpha)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (let i = 0; i < MAX_RINGS; i++) {
        const r = this.rings[i];
        if (!r.active) continue;
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.lineWidth * alpha + 1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < MAX_TEXTS; i++) {
        const t = this.texts[i];
        if (!t.active) continue;
        ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.4);
        ctx.font = `800 ${t.size}px "Inter", system-ui, sans-serif`;
        ctx.fillStyle = '#020617';
        ctx.fillText(t.text, t.x + 1, t.y + 1);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.restore();
    }
  }

  global.ParticleSystem = ParticleSystem;
})(window);
