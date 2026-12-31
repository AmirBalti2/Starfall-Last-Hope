/* Object-pooled projectile manager for player and enemy weapons */
(function (global) {
  'use strict';

  const MAX_PROJECTILES = 360;

  class ProjectilePool {
    constructor() {
      this.items = Array.from({ length: MAX_PROJECTILES }, () => ({
        active: false,
        fromPlayer: true,
        kind: 'laser', // 'laser' | 'plasma' | 'missile' | 'ebolt' | 'esniper' | 'ebomb' | 'emissile'
        x: 0, y: 0, vx: 0, vy: 0,
        radius: 4, damage: 10, color: '#4cd6ff',
        life: 0, maxLife: 3, homing: false, fuse: 0, angle: 0
      }));
    }

    clear() {
      for (let i = 0; i < MAX_PROJECTILES; i++) this.items[i].active = false;
    }

    clearEnemyBullets() {
      let cleared = 0;
      for (let i = 0; i < MAX_PROJECTILES; i++) {
        const p = this.items[i];
        if (p.active && !p.fromPlayer) {
          p.active = false;
          cleared++;
        }
      }
      return cleared;
    }

    spawn(opts) {
      for (let i = 0; i < MAX_PROJECTILES; i++) {
        const p = this.items[i];
        if (!p.active) {
          p.active = true;
          p.fromPlayer = Boolean(opts.fromPlayer);
          p.kind = opts.kind || (p.fromPlayer ? 'laser' : 'ebolt');
          p.x = opts.x;
          p.y = opts.y;
          p.vx = opts.vx;
          p.vy = opts.vy;
          p.radius = opts.radius || 5;
          p.damage = opts.damage || 10;
          p.color = opts.color || (p.fromPlayer ? '#4cd6ff' : '#fb7185');
          p.life = opts.maxLife || 3.2;
          p.maxLife = p.life;
          p.homing = Boolean(opts.homing);
          p.fuse = opts.fuse || 0;
          p.angle = Math.atan2(p.vy, p.vx);
          return p;
        }
      }
      return null;
    }

    update(dt, width, height, game) {
      for (let i = 0; i < MAX_PROJECTILES; i++) {
        const p = this.items[i];
        if (!p.active) continue;

        p.life -= dt;
        if (p.life <= 0) {
          if (p.kind === 'ebomb') {
            this.detonateBomb(p, game);
          }
          p.active = false;
          continue;
        }

        if (p.homing) {
          const target = p.fromPlayer ? game.findNearestTarget(p.x, p.y) : game.player;
          if (target && !target.dead) {
            const desired = Math.atan2(target.y - p.y, target.x - p.x);
            const speed = Math.hypot(p.vx, p.vy) || (p.fromPlayer ? 520 : 210);
            let cur = Math.atan2(p.vy, p.vx);
            let diff = desired - cur;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const turnRate = p.fromPlayer ? 5.5 : 2.1;
            cur += Math.max(-turnRate * dt, Math.min(turnRate * dt, diff));
            p.vx = Math.cos(cur) * speed;
            p.vy = Math.sin(cur) * speed;
          }
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle = Math.atan2(p.vy, p.vx);

        if (p.kind === 'ebomb' && p.fuse > 0) {
          p.fuse -= dt;
          if (p.fuse <= 0) {
            this.detonateBomb(p, game);
            p.active = false;
            continue;
          }
        }

        if (p.x < -70 || p.x > width + 70 || p.y < -70 || p.y > height + 70) {
          p.active = false;
        }
      }
    }

    detonateBomb(p, game) {
      if (!game) return;
      game.particles.explosion(p.x, p.y, 0.9);
      const count = 8;
      for (let k = 0; k < count; k++) {
        const a = (Math.PI * 2 * k) / count;
        this.spawn({
          fromPlayer: false,
          kind: 'ebolt',
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * 190,
          vy: Math.sin(a) * 190,
          radius: 5,
          damage: 11,
          color: '#fb923c',
          maxLife: 2.6
        });
      }
    }

    draw(ctx) {
      for (let i = 0; i < MAX_PROJECTILES; i++) {
        const p = this.items[i];
        if (!p.active) continue;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        if (p.kind === 'laser') {
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
          ctx.fillRect(-13, -2.6, 24, 5.2);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(-8, -1.2, 16, 2.4);
        } else if (p.kind === 'plasma') {
          ctx.fillStyle = p.color;
          ctx.shadowColor = '#a78bfa';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 7.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f5f3ff';
          ctx.beginPath();
          ctx.ellipse(2, 0, 6, 3.6, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'missile' || p.kind === 'emissile') {
          ctx.fillStyle = p.fromPlayer ? '#fde047' : '#fb7185';
          ctx.shadowColor = ctx.fillStyle;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.moveTo(11, 0);
          ctx.lineTo(-7, -5);
          ctx.lineTo(-4, 0);
          ctx.lineTo(-7, 5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillRect(-11, -1.8, 5, 3.6);
        } else if (p.kind === 'esniper') {
          ctx.fillStyle = '#f43f5e';
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 12;
          ctx.fillRect(-16, -2.4, 30, 4.8);
          ctx.fillStyle = '#fff1f2';
          ctx.fillRect(-10, -1, 18, 2);
        } else if (p.kind === 'ebomb') {
          const pulse = 1 + 0.16 * Math.sin(p.life * 20);
          ctx.fillStyle = '#fb923c';
          ctx.shadowColor = '#f97316';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(0, 0, 9 * pulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff7ed';
          ctx.beginPath();
          ctx.arc(0, 0, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(0, 0, p.radius * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  global.ProjectilePool = ProjectilePool;
})(window);
