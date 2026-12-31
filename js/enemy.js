/* 6+ distinct enemy archetypes + defense turrets + asteroids */
(function (global) {
  'use strict';

  const ENEMY_SPECS = {
    fighter: { hp: 28, speed: 120, radius: 19, score: 100, coins: 8, fireRate: 2.1 },
    kamikaze: { hp: 20, speed: 210, radius: 17, score: 120, coins: 10, fireRate: 99 },
    heavy: { hp: 92, speed: 68, radius: 29, score: 240, coins: 18, fireRate: 1.9 },
    sniper: { hp: 46, speed: 88, radius: 21, score: 190, coins: 15, fireRate: 2.6 },
    bomber: { hp: 78, speed: 74, radius: 27, score: 230, coins: 18, fireRate: 2.8 },
    elite: { hp: 58, speed: 165, radius: 22, score: 260, coins: 20, fireRate: 1.5 },
    turret: { hp: 80, speed: 46, radius: 24, score: 210, coins: 16, fireRate: 1.7 }
  };

  class Enemy {
    constructor(type, x, y, levelScale = 1) {
      const spec = ENEMY_SPECS[type] || ENEMY_SPECS.fighter;
      this.type = type;
      this.x = x;
      this.y = y;
      this.startX = x;
      this.maxHp = Math.round(spec.hp * levelScale);
      this.hp = this.maxHp;
      this.speed = spec.speed * (0.94 + Math.min(0.45, (levelScale - 1) * 0.35));
      this.radius = spec.radius;
      this.score = spec.score;
      this.coins = spec.coins;
      this.fireCooldown = 0.6 + Math.random() * spec.fireRate * 0.7;
      this.baseFireRate = spec.fireRate;
      this.phase = Math.random() * Math.PI * 2;
      this.hitFlash = 0;
      this.dead = false;
      this.age = 0;
      this.chargeTimer = 0;
      this.vx = 0;
      this.vy = this.speed;
      this.targetY = 95 + Math.random() * 145;
    }

    damage(amount, game) {
      if (this.dead) return false;
      this.hp -= amount;
      this.hitFlash = 0.1;
      if (this.hp <= 0) {
        this.dead = true;
        game.onEnemyKilled(this);
        return true;
      }
      return false;
    }

    update(dt, width, height, game) {
      if (this.dead) return;
      this.age += dt;
      if (this.hitFlash > 0) this.hitFlash -= dt;

      const player = game.player;

      if (this.type === 'fighter') {
        this.x += Math.sin(this.age * 2.4 + this.phase) * 90 * dt;
        this.y += this.speed * dt;
      } else if (this.type === 'kamikaze') {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const d = Math.hypot(dx, dy) || 1;
        this.vx = (dx / d) * this.speed;
        this.vy = (dy / d) * this.speed;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
      } else if (this.type === 'heavy') {
        if (this.y < this.targetY) this.y += this.speed * dt;
        else {
          this.y += this.speed * 0.25 * dt;
          this.x += Math.sin(this.age * 1.1 + this.phase) * 55 * dt;
        }
      } else if (this.type === 'sniper') {
        if (this.y < this.targetY) this.y += this.speed * dt;
        else {
          this.x += Math.sin(this.age * 0.9 + this.phase) * 40 * dt;
        }
      } else if (this.type === 'bomber') {
        if (this.y < this.targetY + 20) this.y += this.speed * dt;
        else this.y += this.speed * 0.12 * dt;
        this.x = global.Collision.clamp(this.x + Math.cos(this.age * 1.5 + this.phase) * 115 * dt, 50, width - 50);
      } else if (this.type === 'elite') {
        if (this.y < this.targetY + 40) this.y += this.speed * dt;
        else {
          this.x += Math.sin(this.age * 3.1 + this.phase) * 175 * dt;
          this.y += Math.cos(this.age * 1.8 + this.phase) * 42 * dt;
        }
      } else if (this.type === 'turret') {
        this.y += this.speed * dt;
      }

      this.x = global.Collision.clamp(this.x, 28, width - 28);

      // Firing logic
      if (this.y > 20 && this.y < height - 110 && !player.dead) {
        this.fireCooldown -= dt;
        if (this.type === 'sniper' && this.fireCooldown < 0.7 && this.fireCooldown > 0) {
          this.chargeTimer = 1 - this.fireCooldown / 0.7;
        } else {
          this.chargeTimer = 0;
        }

        if (this.fireCooldown <= 0) {
          this.fire(game);
          this.fireCooldown = this.baseFireRate * (0.85 + Math.random() * 0.35);
        }
      }

      if (this.y > height + 65) {
        this.dead = true;
        if (game.station && game.station.alive && this.type !== 'turret') {
          game.damageStation(14);
        }
      }
    }

    fire(game) {
      const p = game.player;
      const proj = game.projectiles;
      const ang = Math.atan2(p.y - this.y, p.x - this.x);

      if (this.type === 'fighter') {
        proj.spawn({ fromPlayer: false, kind: 'ebolt', x: this.x, y: this.y + 18, vx: 0, vy: 280, radius: 5, damage: 10, color: '#fb7185' });
      } else if (this.type === 'heavy') {
        [-0.24, 0, 0.24].forEach((off) => {
          const a = Math.PI * 0.5 + off;
          proj.spawn({ fromPlayer: false, kind: 'ebolt', x: this.x, y: this.y + 22, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, radius: 6, damage: 14, color: '#f97316' });
        });
      } else if (this.type === 'sniper') {
        proj.spawn({
          fromPlayer: false, kind: 'esniper',
          x: this.x, y: this.y + 16,
          vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440,
          radius: 5, damage: 16, color: '#f43f5e'
        });
      } else if (this.type === 'bomber') {
        proj.spawn({
          fromPlayer: false, kind: 'ebomb',
          x: this.x, y: this.y + 20,
          vx: (p.x - this.x) * 0.22, vy: 120,
          radius: 9, damage: 18, color: '#fb923c', fuse: 1.5, maxLife: 2.2
        });
      } else if (this.type === 'elite') {
        [-0.22, 0.22].forEach((off) => {
          proj.spawn({
            fromPlayer: false, kind: 'ebolt',
            x: this.x, y: this.y + 16,
            vx: Math.cos(ang + off) * 320, vy: Math.sin(ang + off) * 320,
            radius: 5, damage: 12, color: '#c084fc'
          });
        });
      } else if (this.type === 'turret') {
        for (let k = -1; k <= 1; k += 2) {
          proj.spawn({
            fromPlayer: false, kind: 'ebolt',
            x: this.x, y: this.y + 12,
            vx: Math.cos(ang + k * 0.14) * 260, vy: Math.sin(ang + k * 0.14) * 260,
            radius: 5, damage: 12, color: '#facc15'
          });
        }
      }
    }

    draw(ctx, game) {
      if (this.dead) return;

      // Sniper telegraph laser
      if (this.type === 'sniper' && this.chargeTimer > 0 && !game.player.dead) {
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.22 + this.chargeTimer * 0.55})`;
        ctx.lineWidth = 1 + this.chargeTimer * 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(this.x, this.y + 12);
        ctx.lineTo(game.player.x, game.player.y);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(this.x, this.y);
      const flash = this.hitFlash > 0;

      if (this.type === 'fighter') {
        ctx.fillStyle = flash ? '#fff' : '#881337';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 22);
        ctx.lineTo(18, -6);
        ctx.lineTo(11, -18);
        ctx.lineTo(0, -10);
        ctx.lineTo(-11, -18);
        ctx.lineTo(-18, -6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fda4af';
        ctx.beginPath(); ctx.arc(0, 2, 4, 0, Math.PI * 2); ctx.fill();
      } else if (this.type === 'kamikaze') {
        ctx.rotate(this.age * 7);
        ctx.fillStyle = flash ? '#fff' : '#7c2d12';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6;
          const r = i % 2 === 0 ? 19 : 8;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      } else if (this.type === 'heavy') {
        ctx.fillStyle = flash ? '#fff' : '#3b0764';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-28, -14); ctx.lineTo(28, -14);
        ctx.lineTo(32, 8); ctx.lineTo(16, 22);
        ctx.lineTo(-16, 22); ctx.lineTo(-32, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(-20, -6, 12, 22);
        ctx.fillRect(8, -6, 12, 22);
        ctx.fillStyle = '#fb923c';
        ctx.beginPath(); ctx.arc(0, 4, 7, 0, Math.PI * 2); ctx.fill();
      } else if (this.type === 'sniper') {
        ctx.fillStyle = flash ? '#fff' : '#1e1b4b';
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 30);
        ctx.lineTo(7, -2);
        ctx.lineTo(21, -18);
        ctx.lineTo(4, -12);
        ctx.lineTo(0, -24);
        ctx.lineTo(-4, -12);
        ctx.lineTo(-21, -18);
        ctx.lineTo(-7, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath(); ctx.arc(0, 4, 4.5, 0, Math.PI * 2); ctx.fill();
      } else if (this.type === 'bomber') {
        ctx.fillStyle = flash ? '#fff' : '#451a03';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -2, 24, Math.PI, 0, false);
        ctx.lineTo(26, 14);
        ctx.lineTo(0, 22);
        ctx.lineTo(-26, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.arc(0, 6, 8, 0, Math.PI * 2); ctx.fill();
      } else if (this.type === 'elite') {
        ctx.fillStyle = flash ? '#fff' : '#312e81';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 26);
        ctx.lineTo(24, -4);
        ctx.lineTo(14, -22);
        ctx.lineTo(0, -12);
        ctx.lineTo(-14, -22);
        ctx.lineTo(-24, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#67e8f9';
        ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(5, -4); ctx.lineTo(-5, -4); ctx.closePath(); ctx.fill();
      } else if (this.type === 'turret') {
        ctx.fillStyle = flash ? '#fff' : '#334155';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-5, 0, 10, 22);
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      }

      // Mini HP bar when damaged
      if (this.hp < this.maxHp) {
        const w = this.radius * 1.9;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(-w / 2, -this.radius - 12, w, 4);
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(-w / 2, -this.radius - 12, w * Math.max(0, this.hp / this.maxHp), 4);
      }

      ctx.restore();
    }
  }

  class Asteroid {
    constructor(x, y, radius, vy) {
      this.x = x;
      this.y = y;
      this.radius = radius;
      this.vx = (Math.random() - 0.5) * 35;
      this.vy = vy;
      this.rot = Math.random() * Math.PI * 2;
      this.rotSpeed = (Math.random() - 0.5) * 1.8;
      this.hp = Math.round(radius * 2.2);
      this.dead = false;
      this.points = [];
      const sides = 8;
      for (let i = 0; i < sides; i++) {
        const a = (Math.PI * 2 * i) / sides;
        const r = radius * (0.76 + Math.random() * 0.34);
        this.points.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
      }
    }

    update(dt, height) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.rot += this.rotSpeed * dt;
      if (this.y > height + 80) this.dead = true;
    }

    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rot);
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      this.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.arc(-this.radius * 0.25, -this.radius * 0.15, this.radius * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  global.Enemy = Enemy;
  global.Asteroid = Asteroid;
})(window);
