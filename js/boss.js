/* Reusable multi-phase Boss architecture (including 4-phase Emperor Zarok) */
(function (global) {
  'use strict';

  class Boss {
    constructor(cfg, width) {
      this.id = cfg.id;
      this.name = cfg.name;
      this.style = cfg.style || 'destroyer';
      this.maxHp = cfg.hp;
      this.hp = cfg.hp;
      this.totalPhases = cfg.phases || 3;
      this.phase = 1;
      this.x = width * 0.5;
      this.y = -130;
      this.targetY = 135;
      this.radius = this.style === 'zarok' ? 88 : 66;
      this.entering = true;
      this.dead = false;
      this.hitFlash = 0;
      this.age = 0;
      this.attackTimer = 1.2;
      this.summonTimer = 7.5;
      this.beamTimer = 0; // >0 while charging/firing
      this.beamState = 'idle'; // 'idle' | 'charge' | 'fire'
      this.beamX = width * 0.5;
      this.coreExposed = false;
    }

    getPhase() {
      const ratio = this.hp / this.maxHp;
      if (this.totalPhases === 4) {
        if (ratio > 0.72) return 1;
        if (ratio > 0.45) return 2;
        if (ratio > 0.22) return 3;
        return 4;
      }
      if (this.totalPhases === 3) {
        if (ratio > 0.66) return 1;
        if (ratio > 0.33) return 2;
        return 3;
      }
      return ratio > 0.5 ? 1 : 2;
    }

    damage(amount, game) {
      if (this.dead || this.entering) return false;
      const mult = (this.style === 'zarok' && this.coreExposed) ? 1.55 : 1;
      this.hp -= amount * mult;
      this.hitFlash = 0.08;
      if (this.hp <= 0) {
        this.hp = 0;
        this.dead = true;
        game.onBossKilled(this);
        return true;
      }
      return false;
    }

    update(dt, width, game) {
      if (this.dead) return;
      this.age += dt;
      if (this.hitFlash > 0) this.hitFlash -= dt;

      if (this.entering) {
        this.y += 110 * dt;
        if (this.y >= this.targetY) {
          this.y = this.targetY;
          this.entering = false;
        }
        return;
      }

      const newPhase = this.getPhase();
      if (newPhase !== this.phase) {
        this.phase = newPhase;
        game.particles.spawnRing(this.x, this.y, 170, '#fbbf24', 0.65, 5);
        game.particles.spawnText(this.x, this.y - 40, `PHASE ${this.phase}!`, '#fde047', 22);
        game.audio.playExplosion(1.1);
        game.screenShake = Math.max(game.screenShake, 12);
        if (this.style === 'zarok' && this.phase === 4) {
          this.coreExposed = true;
          game.particles.spawnText(this.x, this.y + 40, 'ENERGY CORE EXPOSED!', '#34d399', 18);
        }
      }

      // Movement
      const moveAmp = this.style === 'zarok' ? 300 : 230;
      const moveSpd = 0.45 + this.phase * 0.14;
      this.x = width * 0.5 + Math.sin(this.age * moveSpd) * Math.min(moveAmp, width * 0.3);
      this.y = this.targetY + Math.sin(this.age * 1.4) * 18;

      // Energy beam state machine (Zarok Phase 3+ & Citadel Phase 2+)
      if (this.beamState === 'charge') {
        this.beamTimer -= dt;
        if (this.beamTimer <= 0) {
          this.beamState = 'fire';
          this.beamTimer = 1.4;
          game.audio.playBossBeam();
        }
        return;
      } else if (this.beamState === 'fire') {
        this.beamTimer -= dt;
        // Beam damage check
        if (!game.player.dead && Math.abs(game.player.x - this.x) < 28 && game.player.y > this.y) {
          game.player.takeDamage(22 * dt * 2.4, game);
        }
        if (this.beamTimer <= 0) {
          this.beamState = 'idle';
          this.attackTimer = 0.9;
        }
        return;
      }

      // Summon fighters in later phases
      if (this.style === 'zarok' && this.phase >= 3) {
        this.summonTimer -= dt;
        if (this.summonTimer <= 0) {
          this.summonTimer = this.phase === 4 ? 7.2 : 8.5;
          game.spawnEnemy('fighter', Math.max(90, this.x - 140), this.y + 40);
          game.spawnEnemy('elite', Math.min(width - 90, this.x + 140), this.y + 40);
        }
      }

      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        this.executePattern(game);
      }
    }

    executePattern(game) {
      const proj = game.projectiles;
      const p = game.player;
      const ang = Math.atan2(p.y - this.y, p.x - this.x);

      if (this.phase === 1) {
        // Fan lasers
        const count = this.style === 'zarok' ? 5 : 4;
        for (let i = 0; i < count; i++) {
          const off = (i - (count - 1) / 2) * 0.2;
          proj.spawn({
            fromPlayer: false, kind: 'ebolt',
            x: this.x + off * 140, y: this.y + 42,
            vx: Math.cos(Math.PI / 2 + off) * 260,
            vy: Math.sin(Math.PI / 2 + off) * 260,
            radius: 7, damage: 13, color: '#fb7185'
          });
        }
        this.attackTimer = 1.25;
      } else if (this.phase === 2) {
        // Rotating ring + tracking missiles
        const ring = this.style === 'zarok' ? 12 : 8;
        for (let i = 0; i < ring; i++) {
          const a = this.age * 1.3 + (Math.PI * 2 * i) / ring;
          proj.spawn({
            fromPlayer: false, kind: 'ebolt',
            x: this.x, y: this.y + 20,
            vx: Math.cos(a) * 210, vy: Math.sin(a) * 210,
            radius: 6, damage: 12, color: '#c084fc'
          });
        }
        if (this.style === 'destroyer' || this.style === 'zarok') {
          [-64, 64].forEach((ox) => {
            proj.spawn({
              fromPlayer: false, kind: 'emissile', homing: true,
              x: this.x + ox, y: this.y + 38,
              vx: ox * 0.8, vy: 185,
              radius: 7, damage: 16, color: '#fb7185', maxLife: 3.1
            });
          });
        }
        this.attackTimer = 1.45;
      } else {
        // Phase 3 / 4 intense barrages & occasional beam
        if ((this.style === 'zarok' || this.style === 'citadel') && Math.random() < 0.34) {
          this.beamState = 'charge';
          this.beamTimer = 1.05;
          game.particles.spawnText(this.x, this.y + 62, 'BEAM CHARGING!', '#fb7185', 16);
          return;
        }
        const burst = this.phase === 4 ? 7 : 5;
        for (let i = 0; i < burst; i++) {
          const off = (i - (burst - 1) / 2) * 0.16;
          proj.spawn({
            fromPlayer: false, kind: 'esniper',
            x: this.x, y: this.y + 44,
            vx: Math.cos(ang + off) * 320, vy: Math.sin(ang + off) * 320,
            radius: 6, damage: 14, color: '#f43f5e'
          });
        }
        this.attackTimer = this.phase === 4 ? 0.92 : 1.08;
      }
    }

    draw(ctx, time, height) {
      if (this.dead) return;

      // Energy beam telegraph & fire
      if (this.beamState === 'charge') {
        ctx.save();
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.7)';
        ctx.lineWidth = 4 + Math.sin(time * 40) * 2;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(this.x, this.y + 52);
        ctx.lineTo(this.x, height);
        ctx.stroke();
        ctx.restore();
      } else if (this.beamState === 'fire') {
        ctx.save();
        const grad = ctx.createLinearGradient(this.x - 36, 0, this.x + 36, 0);
        grad.addColorStop(0, 'rgba(244, 63, 94, 0)');
        grad.addColorStop(0.28, 'rgba(244, 63, 94, 0.85)');
        grad.addColorStop(0.5, '#fff1f2');
        grad.addColorStop(0.72, 'rgba(244, 63, 94, 0.85)');
        grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(this.x - 38, this.y + 46, 76, height - this.y);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(this.x, this.y);
      const flash = this.hitFlash > 0;

      if (this.style === 'core') {
        ctx.rotate(this.age * 0.6);
        ctx.fillStyle = flash ? '#fff' : '#312e81';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((Math.PI * 2 * i) / 6);
          ctx.fillRect(-10, -68, 20, 32);
          ctx.strokeRect(-10, -68, 20, 32);
          ctx.restore();
        }
        ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(time * 8) * 3, 0, Math.PI * 2); ctx.fill();
      } else if (this.style === 'zarok') {
        // Massive mechanical alien dreadnought
        ctx.fillStyle = flash ? '#fff' : '#1f1235';
        ctx.strokeStyle = this.coreExposed ? '#34d399' : '#f43f5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 74);
        ctx.lineTo(44, 48);
        ctx.lineTo(106, 20);
        ctx.lineTo(118, -28);
        ctx.lineTo(74, -56);
        ctx.lineTo(36, -42);
        ctx.lineTo(0, -64);
        ctx.lineTo(-36, -42);
        ctx.lineTo(-74, -56);
        ctx.lineTo(-118, -28);
        ctx.lineTo(-106, 20);
        ctx.lineTo(-44, 48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Twin shoulder cannons
        ctx.fillStyle = '#334155';
        ctx.fillRect(-94, -14, 24, 54);
        ctx.fillRect(70, -14, 24, 54);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-88, 34, 12, 10);
        ctx.fillRect(76, 34, 12, 10);

        // Energy core
        const coreR = this.coreExposed ? 28 + Math.sin(time * 16) * 5 : 22;
        const cg = ctx.createRadialGradient(0, 6, 2, 0, 6, coreR);
        cg.addColorStop(0, '#fff');
        cg.addColorStop(0.5, this.coreExposed ? '#34d399' : '#fb7185');
        cg.addColorStop(1, this.coreExposed ? '#059669' : '#881337');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(0, 6, coreR, 0, Math.PI * 2); ctx.fill();
      } else {
        // Destroyer / Citadel heavy hull
        ctx.fillStyle = flash ? '#fff' : '#2e1065';
        ctx.strokeStyle = this.style === 'citadel' ? '#fbbf24' : '#f43f5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 56);
        ctx.lineTo(66, 24);
        ctx.lineTo(78, -22);
        ctx.lineTo(36, -48);
        ctx.lineTo(-36, -48);
        ctx.lineTo(-78, -22);
        ctx.lineTo(-66, 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath(); ctx.arc(0, 4, 18 + Math.sin(time * 10) * 2, 0, Math.PI * 2); ctx.fill();
      }

      ctx.restore();
    }
  }

  global.Boss = Boss;
})(window);
