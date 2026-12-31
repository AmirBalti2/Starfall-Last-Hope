/* Player ship entity (Captain Alex's Starforce Interceptor) */
(function (global) {
  'use strict';

  class Player {
    constructor(width, height, upgrades) {
      this.x = width * 0.5;
      this.y = height * 0.8;
      this.vx = 0;
      this.vy = 0;
      this.radius = 20;
      this.speed = 420;
      this.dead = false;
      this.weapon = 'laser';
      this.fireCooldown = 0;
      this.invuln = 0;
      this.shieldRegenDelay = 0;
      this.missiles = 14;
      this.specials = 2;
      this.hitFlash = 0;
      this.bank = 0;
      this.buffs = {
        rapidFire: 0,
        doubleLaser: 0,
        tempShield: 0
      };
      this.applyUpgrades(upgrades, true);
    }

    applyUpgrades(upgrades, fullHeal = false) {
      const u = upgrades || {};
      this.maxHp = 100 + (u.maxHealth || 0) * 25;
      this.maxShield = 50 + (u.shield || 0) * 20;
      if (fullHeal) {
        this.hp = this.maxHp;
        this.shield = this.maxShield;
      } else {
        this.hp = Math.min(this.hp, this.maxHp);
        this.shield = Math.min(this.shield, this.maxShield);
      }
      this.shieldRegenRate = 5.5 + (u.shield || 0) * 2.1;
    }

    resetForLevel(width, height, upgrades) {
      this.x = width * 0.5;
      this.y = height * 0.82;
      this.dead = false;
      this.invuln = 1.2;
      this.fireCooldown = 0;
      this.hitFlash = 0;
      this.bank = 0;
      this.missiles = Math.max(this.missiles, 14);
      this.specials = Math.max(this.specials, 2);
      this.buffs.rapidFire = 0;
      this.buffs.doubleLaser = 0;
      this.buffs.tempShield = 0;
      this.applyUpgrades(upgrades, true);
    }

    takeDamage(amount, game) {
      if (this.dead || this.invuln > 0 || this.buffs.tempShield > 0) return false;
      let remaining = amount;
      if (this.shield > 0) {
        const absorbed = Math.min(this.shield, remaining);
        this.shield -= absorbed;
        remaining -= absorbed;
      }
      if (remaining > 0) {
        this.hp -= remaining;
      }
      this.shieldRegenDelay = 2.6;
      this.hitFlash = 0.22;
      this.invuln = 0.35;
      game.screenShake = Math.max(game.screenShake, remaining > 0 ? 11 : 5);
      game.audio.playPlayerHit();
      game.particles.burst(this.x, this.y, 10, ['#7dd3fc', '#fb7185', '#fff'], 140, 3);

      if (this.hp <= 0) {
        this.hp = 0;
        this.dead = true;
        game.particles.explosion(this.x, this.y, 2.2);
        game.audio.playExplosion(1.8);
      }
      return true;
    }

    update(dt, input, width, height, game) {
      if (this.dead) return;

      if (this.invuln > 0) this.invuln -= dt;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.fireCooldown > 0) this.fireCooldown -= dt;
      if (this.buffs.rapidFire > 0) this.buffs.rapidFire = Math.max(0, this.buffs.rapidFire - dt);
      if (this.buffs.doubleLaser > 0) this.buffs.doubleLaser = Math.max(0, this.buffs.doubleLaser - dt);
      if (this.buffs.tempShield > 0) this.buffs.tempShield = Math.max(0, this.buffs.tempShield - dt);

      if (this.shieldRegenDelay > 0) {
        this.shieldRegenDelay -= dt;
      } else if (this.shield < this.maxShield) {
        this.shield = Math.min(this.maxShield, this.shield + this.shieldRegenRate * dt);
      }

      let mx = 0;
      let my = 0;
      if (input.left) mx -= 1;
      if (input.right) mx += 1;
      if (input.up) my -= 1;
      if (input.down) my += 1;

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len; my /= len;
        this.x += mx * this.speed * dt;
        this.y += my * this.speed * dt;
      } else if (input.pointerActive) {
        const dx = input.pointerX - this.x;
        const dy = input.pointerY - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const step = Math.min(dist, this.speed * 1.45 * dt);
          mx = dx / dist;
          this.x += (dx / dist) * step;
          this.y += (dy / dist) * step;
        }
      }

      this.x = global.Collision.clamp(this.x, 34, width - 34);
      this.y = global.Collision.clamp(this.y, 46, height - 54);
      this.bank += (mx - this.bank) * Math.min(1, dt * 12);

      if ((input.fire || input.touchFire) && this.fireCooldown <= 0) {
        global.firePlayerWeapon(this, game.projectiles, game.save.upgrades, game.audio);
      }
    }

    draw(ctx, time) {
      if (this.dead) return;
      if (this.invuln > 0 && Math.floor(time * 20) % 2 === 0 && this.buffs.tempShield <= 0) {
        ctx.save();
        ctx.globalAlpha = 0.55;
      } else {
        ctx.save();
      }

      ctx.translate(this.x, this.y);
      ctx.scale(1 - Math.abs(this.bank) * 0.14, 1);

      // Thruster flames
      const flame = 12 + Math.sin(time * 42) * 5;
      const g = ctx.createLinearGradient(0, 14, 0, 14 + flame + 14);
      g.addColorStop(0, '#e0f2fe');
      g.addColorStop(0.4, '#38bdf8');
      g.addColorStop(1, 'rgba(37, 99, 235, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-10, 18); ctx.lineTo(-6, 18 + flame + 10); ctx.lineTo(-2, 18);
      ctx.moveTo(2, 18); ctx.lineTo(6, 18 + flame + 10); ctx.lineTo(10, 18);
      ctx.fill();

      // Main swept wings
      ctx.fillStyle = this.hitFlash > 0 ? '#fecdd3' : '#1e3a5f';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(10, -8);
      ctx.lineTo(29, 10);
      ctx.lineTo(25, 19);
      ctx.lineTo(11, 14);
      ctx.lineTo(8, 22);
      ctx.lineTo(-8, 22);
      ctx.lineTo(-11, 14);
      ctx.lineTo(-25, 19);
      ctx.lineTo(-29, 10);
      ctx.lineTo(-10, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armor highlight hull
      ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(7, -4);
      ctx.lineTo(9, 18);
      ctx.lineTo(-9, 18);
      ctx.lineTo(-7, -4);
      ctx.closePath();
      ctx.fill();

      // Wing stripes
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.moveTo(-14, 1); ctx.lineTo(-22, 13); ctx.lineTo(-17, 15); ctx.lineTo(-10, 4);
      ctx.moveTo(14, 1); ctx.lineTo(22, 13); ctx.lineTo(17, 15); ctx.lineTo(10, 4);
      ctx.fill();

      // Cockpit canopy
      const cg = ctx.createLinearGradient(0, -14, 0, 5);
      cg.addColorStop(0, '#bae6fd');
      cg.addColorStop(1, '#0284c7');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(0, -5, 4.6, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Energy shield bubble
      if (this.buffs.tempShield > 0 || (this.shield > 0 && this.hitFlash > 0)) {
        ctx.save();
        ctx.translate(this.x, this.y);
        const r = 34 + Math.sin(time * 12) * 2;
        ctx.strokeStyle = this.buffs.tempShield > 0 ? '#34d399' : '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.globalAlpha = 0.72;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  global.Player = Player;
})(window);
