/* Core Game Loop, Rendering, Cutscenes, Environments, and State Machine */
(function (global) {
  'use strict';

  const LOGICAL_W = 1280;
  const LOGICAL_H = 720;

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = LOGICAL_W;
      this.height = LOGICAL_H;

      this.save = global.SaveSystem.data;
      this.audio = global.AudioSystem;
      this.particles = new global.ParticleSystem();
      this.projectiles = new global.ProjectilePool();
      this.player = new global.Player(this.width, this.height, this.save.upgrades);

      this.state = 'menu'; // 'menu' | 'intro' | 'playing' | 'paused' | 'levelComplete' | 'gameover' | 'outro' | 'victory'
      this.currentLevelIndex = 0;
      this.level = null;
      this.kills = 0;
      this.score = 0;
      this.spawnTimer = 0;
      this.asteroidTimer = 1.6;
      this.time = 0;
      this.screenShake = 0;
      this.returnScreen = 'menu-main';
      this.pendingLevel = 1;
      this.revivedThisLevel = false;

      this.enemies = [];
      this.asteroids = [];
      this.powerups = [];
      this.boss = null;
      this.station = null;

      this.cutsceneIndex = 0;
      this.cutsceneTimer = 0;

      this.stars = this.createStars(150);
      this.input = {
        left: false, right: false, up: false, down: false,
        fire: false, touchFire: false,
        pointerActive: false, pointerX: LOGICAL_W * 0.5, pointerY: LOGICAL_H * 0.8
      };

      this.rafId = null;
      this.lastTs = 0;
      this.bindInput();
    }

    createStars(count) {
      const out = [];
      for (let i = 0; i < count; i++) {
        out.push({
          x: Math.random() * LOGICAL_W,
          y: Math.random() * LOGICAL_H,
          size: 0.9 + Math.random() * 2.1,
          speed: 22 + Math.random() * 145,
          alpha: 0.35 + Math.random() * 0.65
        });
      }
      return out;
    }

    bindInput() {
      const blockKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
      window.addEventListener('keydown', (e) => {
        if (blockKeys.has(e.code)) e.preventDefault();
        this.audio.unlock();

        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.left = true;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.right = true;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') this.input.up = true;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') this.input.down = true;
        if (e.code === 'Space') {
          if (this.state === 'intro' || this.state === 'outro') this.advanceCutscene();
          else this.input.fire = true;
        }
        if (e.code === 'Enter' && (this.state === 'intro' || this.state === 'outro')) {
          this.advanceCutscene();
        }
        if (e.code === 'KeyX' && this.state === 'playing') this.triggerSpecial();
        if (e.code === 'Digit1') this.selectWeapon('laser');
        if (e.code === 'Digit2') this.selectWeapon('plasma');
        if (e.code === 'Digit3') this.selectWeapon('missile');
        if (e.code === 'Escape' || e.code === 'KeyP') {
          if (this.state === 'playing' || this.state === 'paused') this.togglePause();
        }
        if (e.code === 'KeyM') this.toggleMute();
      });

      window.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.left = false;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.right = false;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') this.input.up = false;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') this.input.down = false;
        if (e.code === 'Space') this.input.fire = false;
      });

      const toLogical = (clientX, clientY) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          x: ((clientX - rect.left) / (rect.width || 1)) * LOGICAL_W,
          y: ((clientY - rect.top) / (rect.height || 1)) * LOGICAL_H
        };
      };

      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.state !== 'playing') return;
        this.audio.unlock();
        const pt = toLogical(e.clientX, e.clientY);
        this.input.pointerActive = true;
        this.input.pointerX = pt.x;
        this.input.pointerY = pt.y;
        this.input.fire = true;
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.input.pointerActive) return;
        const pt = toLogical(e.clientX, e.clientY);
        this.input.pointerX = pt.x;
        this.input.pointerY = pt.y;
      });

      const releasePointer = () => {
        this.input.pointerActive = false;
        this.input.fire = false;
      };
      window.addEventListener('pointerup', releasePointer);
      window.addEventListener('pointercancel', releasePointer);

      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.state === 'playing') {
          this.pauseGame();
        }
      });
    }

    start() {
      this.audio.applySettings(this.save.settings);
      this.lastTs = performance.now();
      const loop = (ts) => {
        const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
        this.lastTs = ts;
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(loop);
      };
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = requestAnimationFrame(loop);
    }

    startNewCampaign(forceIntro = false) {
      this.score = 0;
      if (forceIntro || !this.save.introSeen) {
        this.save.introSeen = true;
        global.SaveSystem.save();
        this.beginCutscene('intro');
      } else {
        this.startLevel(1);
      }
    }

    beginCutscene(kind) {
      this.state = kind; // 'intro' or 'outro'
      this.cutsceneIndex = 0;
      this.cutsceneTimer = 0;
      global.CrazyGamesBridge.gameplayStop();
      global.UI.showHUD(false);
      global.UI.showScreen('cutscene-overlay');
      const scenes = kind === 'intro' ? global.INTRO_SCENES : global.OUTRO_SCENES;
      global.UI.updateCutscene(scenes[0], 0, scenes.length);
      this.audio.setMusicMode(kind === 'outro' ? 'victory' : 'menu');
    }

    advanceCutscene() {
      const scenes = this.state === 'intro' ? global.INTRO_SCENES : global.OUTRO_SCENES;
      if (this.cutsceneIndex < scenes.length - 1) {
        this.cutsceneIndex++;
        this.cutsceneTimer = 0;
        global.UI.updateCutscene(scenes[this.cutsceneIndex], this.cutsceneIndex, scenes.length);
      } else {
        this.skipCutscene();
      }
    }

    skipCutscene() {
      if (this.state === 'intro') {
        this.startLevel(1);
      } else if (this.state === 'outro') {
        this.showVictory();
      }
    }

    startLevel(levelNum) {
      const idx = Math.max(0, Math.min(global.LEVELS.length - 1, levelNum - 1));
      this.currentLevelIndex = idx;
      this.level = global.LEVELS[idx];
      this.kills = 0;
      this.spawnTimer = 0.7;
      this.asteroidTimer = 1.4;
      this.revivedThisLevel = false;
      this.enemies = [];
      this.asteroids = [];
      this.powerups = [];
      this.boss = null;
      this.projectiles.clear();
      this.particles.clear();
      this.player.resetForLevel(this.width, this.height, this.save.upgrades);

      this.station = this.level.defendStation
        ? { hp: this.level.stationMaxHp, maxHp: this.level.stationMaxHp, alive: true, x: this.width * 0.5, y: this.height - 26 }
        : null;

      this.state = 'playing';
      global.UI.hideAllScreens();
      global.UI.showHUD(true);
      global.UI.updateHUD(this);
      this.audio.setMusicMode(this.level.id === 10 ? 'boss' : 'battle');
      global.CrazyGamesBridge.gameplayStart();
      global.UI.toast(`SECTOR ${this.level.id}: ${this.level.name}`);
    }

    togglePause() {
      if (this.state === 'playing') this.pauseGame();
      else if (this.state === 'paused') this.resumeGame();
    }

    pauseGame() {
      if (this.state !== 'playing') return;
      this.state = 'paused';
      this.input.fire = false;
      this.input.touchFire = false;
      global.CrazyGamesBridge.gameplayStop();
      global.UI.showScreen('menu-pause');
    }

    resumeGame() {
      if (this.state !== 'paused') return;
      this.state = 'playing';
      global.UI.hideAllScreens();
      global.CrazyGamesBridge.gameplayStart();
    }

    returnToMainMenu() {
      this.state = 'menu';
      this.input.fire = false;
      this.input.touchFire = false;
      this.boss = null;
      this.enemies = [];
      this.projectiles.clear();
      this.particles.clear();
      global.CrazyGamesBridge.gameplayStop();
      this.audio.setMusicMode('menu');
      global.UI.showHUD(false);
      global.UI.showScreen('menu-main');
    }

    toggleMute() {
      this.audio.setMuted(!this.audio.muted);
      global.UI.syncMuteIcons();
    }

    selectWeapon(weaponId) {
      if (global.WEAPONS[weaponId]) {
        if (weaponId === 'missile' && this.player.missiles <= 0) {
          global.UI.toast('No missiles remaining!');
          return;
        }
        this.player.weapon = weaponId;
        global.UI.updateHUD(this);
      }
    }

    triggerSpecial() {
      if (this.state !== 'playing' || this.player.dead) return;
      if (this.player.specials <= 0) {
        global.UI.toast('Nova EMP empty!');
        return;
      }
      this.player.specials -= 1;
      this.audio.playSpecial();
      this.screenShake = 18;
      this.particles.spawnRing(this.player.x, this.player.y, 950, '#fbbf24', 0.65, 8);
      this.particles.spawnRing(this.player.x, this.player.y, 680, '#38bdf8', 0.5, 5);
      const cleared = this.projectiles.clearEnemyBullets();
      this.score += cleared * 10;

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        this.enemies[i].damage(115, this);
      }
      if (this.boss && !this.boss.dead) {
        this.boss.damage(160, this);
      }
      this.particles.spawnText(this.player.x, this.player.y - 45, 'NOVA EMP BLAST!', '#fde047', 20);
      global.UI.updateHUD(this);
    }

    damageStation(amount) {
      if (!this.station || !this.station.alive) return;
      this.station.hp = Math.max(0, this.station.hp - amount);
      this.screenShake = Math.max(this.screenShake, 7);
      this.particles.spawnText(this.station.x, this.station.y - 26, `STATION -${amount}`, '#fb7185', 14);
      if (this.station.hp <= 0) {
        this.station.alive = false;
        this.particles.explosion(this.station.x, this.station.y, 2.4);
        this.audio.playExplosion(1.8);
        this.triggerGameOver('The orbital defense station was destroyed.');
      }
    }

    spawnEnemy(forceType = null, x = null, y = null) {
      if (!this.level) return;
      const types = this.level.enemyTypes;
      const type = forceType || types[Math.floor(Math.random() * types.length)];
      const spawnX = x !== null ? x : 64 + Math.random() * (this.width - 128);
      const spawnY = y !== null ? y : -40;
      const scale = 1 + (this.level.id - 1) * 0.14;
      this.enemies.push(new global.Enemy(type, spawnX, spawnY, scale));
    }

    spawnPowerup(x, y) {
      const types = ['health', 'shield', 'rapid', 'double', 'special', 'missile'];
      const type = types[Math.floor(Math.random() * types.length)];
      this.powerups.push({ x, y, vy: 90, radius: 14, type, age: 0 });
    }

    onEnemyKilled(enemy) {
      this.kills++;
      this.score += enemy.score;
      this.save.coins += enemy.coins;
      this.particles.explosion(enemy.x, enemy.y, enemy.type === 'heavy' || enemy.type === 'bomber' ? 1.45 : 0.95);
      this.particles.spawnText(enemy.x, enemy.y - 10, `+${enemy.coins}◈`, '#fde047', 14);
      this.audio.playExplosion(enemy.type === 'heavy' ? 1.25 : 0.85);
      this.screenShake = Math.max(this.screenShake, enemy.type === 'heavy' ? 7 : 3);

      if (Math.random() < 0.24) {
        this.spawnPowerup(enemy.x, enemy.y);
      }

      if (this.kills >= this.level.killsRequired) {
        if (this.level.boss && !this.boss) {
          this.boss = new global.Boss(this.level.boss, this.width);
          this.audio.setMusicMode('boss');
          global.UI.toast(`WARNING: ${this.boss.name} INCOMING!`);
        } else if (!this.level.boss) {
          this.completeLevel();
        }
      }
    }

    onBossKilled(boss) {
      this.score += boss.style === 'zarok' ? 5000 : 1800;
      this.save.coins += boss.style === 'zarok' ? 300 : 100;
      this.projectiles.clearEnemyBullets();
      for (let i = 0; i < 6; i++) {
        this.particles.explosion(
          boss.x + (Math.random() - 0.5) * 140,
          boss.y + (Math.random() - 0.5) * 90,
          1.9
        );
      }
      this.audio.playExplosion(2.0);
      this.screenShake = 22;
      global.CrazyGamesBridge.happytime();

      if (this.level.id === 10) {
        this.markLevelCompleted(this.level);
        this.beginCutscene('outro');
      } else {
        this.completeLevel();
      }
    }

    markLevelCompleted(level) {
      this.save.coins += level.rewardCoins;
      if (!this.save.completedLevels.includes(level.id)) {
        this.save.completedLevels.push(level.id);
      }
      if (level.id < global.LEVELS.length && this.save.highestLevel <= level.id) {
        this.save.highestLevel = level.id + 1;
      }
      if (this.score > this.save.highScore) this.save.highScore = this.score;
      global.SaveSystem.save();
    }

    completeLevel() {
      if (this.state !== 'playing') return;
      this.state = 'levelComplete';
      this.input.fire = false;
      this.input.touchFire = false;
      this.markLevelCompleted(this.level);
      global.CrazyGamesBridge.gameplayStop();
      this.audio.playVictory();
      global.UI.showHUD(false);
      global.UI.els['lc-title'].textContent = `${this.level.name} CLEARED`;
      global.UI.els['lc-story'].textContent = this.level.storyAfter;
      global.UI.els['lc-score'].textContent = this.score;
      global.UI.els['lc-reward'].textContent = `+${this.level.rewardCoins}`;
      global.UI.els['lc-coins'].textContent = this.save.coins;
      global.UI.showScreen('menu-level-complete');
    }

    triggerGameOver(reason) {
      if (this.state !== 'playing') return;
      this.state = 'gameover';
      this.input.fire = false;
      this.input.touchFire = false;
      if (this.score > this.save.highScore) this.save.highScore = this.score;
      global.SaveSystem.save();
      global.CrazyGamesBridge.gameplayStop();
      this.audio.playDefeat();
      global.UI.showHUD(false);
      global.UI.els['go-reason'].textContent = reason || "Captain Alex's fighter went down over the sector.";
      global.UI.els['go-level'].textContent = this.level.id;
      global.UI.els['go-score'].textContent = this.score;
      global.UI.els['go-coins'].textContent = this.save.coins;
      global.UI.els['btn-go-revive'].classList.toggle(
        'hidden',
        this.revivedThisLevel || !global.CrazyGamesBridge.canShowRewardedAd()
      );
      global.UI.showScreen('menu-gameover');
    }

    showVictory() {
      this.state = 'victory';
      global.CrazyGamesBridge.gameplayStop();
      this.audio.playVictory();
      global.UI.showHUD(false);
      global.UI.els['vic-score'].textContent = this.score;
      global.UI.els['vic-coins'].textContent = this.save.coins;
      global.UI.showScreen('menu-victory');
    }

    watchRewardedCoins() {
      global.CrazyGamesBridge.requestRewardedAd({
        onStart: () => this.audio.setAdMuted(true),
        onReward: () => {
          this.save.coins += 120;
          global.SaveSystem.save();
          global.UI.renderUpgrades();
          global.UI.toast('+120 coins awarded!');
        },
        onError: () => global.UI.toast('Rewarded ad unavailable.'),
        onFinish: () => this.audio.setAdMuted(false)
      });
    }

    watchRewardedRevive() {
      global.CrazyGamesBridge.requestRewardedAd({
        onStart: () => this.audio.setAdMuted(true),
        onReward: () => {
          this.revivedThisLevel = true;
          this.player.dead = false;
          this.player.hp = this.player.maxHp;
          this.player.shield = this.player.maxShield;
          this.player.invuln = 2.5;
          if (this.station) this.station.hp = Math.max(this.station.hp, this.station.maxHp * 0.6);
          this.projectiles.clearEnemyBullets();
          this.state = 'playing';
          global.UI.hideAllScreens();
          global.UI.showHUD(true);
          global.CrazyGamesBridge.gameplayStart();
        },
        onError: () => global.UI.toast('Revive ad unavailable.'),
        onFinish: () => this.audio.setAdMuted(false)
      });
    }

    resetSave() {
      this.save = global.SaveSystem.reset();
      this.player.applyUpgrades(this.save.upgrades, true);
      this.audio.applySettings(this.save.settings);
      global.UI.syncSettingsUI();
      global.UI.refreshMenu();
    }

    findNearestTarget(x, y) {
      let best = null;
      let bestD = Infinity;
      if (this.boss && !this.boss.dead) {
        best = this.boss;
        bestD = Math.hypot(this.boss.x - x, this.boss.y - y);
      }
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.dead) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bestD) { bestD = d; best = e; }
      }
      return best;
    }

    update(dt) {
      this.time += dt;
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 36);

      // Always scroll stars subtly
      const starMult = this.state === 'playing' ? 1.3 : 0.45;
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        s.y += s.speed * starMult * dt;
        if (s.y > this.height + 6) {
          s.y = -6;
          s.x = Math.random() * this.width;
        }
      }

      if (this.state === 'intro' || this.state === 'outro') {
        this.cutsceneTimer += dt;
        return;
      }

      if (this.state !== 'playing') return;

      this.player.update(dt, this.input, this.width, this.height, this);
      if (this.player.dead) {
        this.triggerGameOver();
        return;
      }

      // Enemy spawning
      if (!this.boss && this.kills + this.enemies.length < this.level.killsRequired + (this.level.boss ? 2 : 0)) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.enemies.length < this.level.maxOnScreen) {
          this.spawnEnemy();
          this.spawnTimer = this.level.spawnInterval * (0.85 + Math.random() * 0.3);
        }
      }

      // Asteroids (Level 3)
      if (this.level.asteroids) {
        this.asteroidTimer -= dt;
        if (this.asteroidTimer <= 0) {
          this.asteroids.push(new global.Asteroid(50 + Math.random() * (this.width - 100), -55, 22 + Math.random() * 24, 110 + Math.random() * 90));
          this.asteroidTimer = 1.45;
        }
      }

      // Update entities
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        e.update(dt, this.width, this.height, this);
        if (!e.dead && global.Collision.circlesHit(e.x, e.y, e.radius * 0.85, this.player.x, this.player.y, this.player.radius * 0.85)) {
          e.dead = true;
          this.particles.explosion(e.x, e.y, 1.1);
          this.player.takeDamage(e.type === 'kamikaze' ? 24 : 18, this);
        }
        if (e.dead) this.enemies.splice(i, 1);
      }

      for (let i = this.asteroids.length - 1; i >= 0; i--) {
        const a = this.asteroids[i];
        a.update(dt, this.height);
        if (!a.dead && global.Collision.circlesHit(a.x, a.y, a.radius * 0.82, this.player.x, this.player.y, this.player.radius * 0.8)) {
          a.dead = true;
          this.particles.explosion(a.x, a.y, 1.15);
          this.player.takeDamage(20, this);
        }
        if (a.dead) this.asteroids.splice(i, 1);
      }

      if (this.boss && !this.boss.dead) {
        this.boss.update(dt, this.width, this);
        if (global.Collision.circlesHit(this.boss.x, this.boss.y, this.boss.radius * 0.72, this.player.x, this.player.y, this.player.radius * 0.8)) {
          this.player.takeDamage(22, this);
        }
      }

      // Powerups
      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const pw = this.powerups[i];
        pw.age += dt;
        pw.y += pw.vy * dt;
        if (global.Collision.circlesHit(pw.x, pw.y, pw.radius + 8, this.player.x, this.player.y, this.player.radius + 6)) {
          this.collectPowerup(pw);
          this.powerups.splice(i, 1);
          continue;
        }
        if (pw.y > this.height + 30) this.powerups.splice(i, 1);
      }

      // Projectiles & collisions
      this.projectiles.update(dt, this.width, this.height, this);
      this.resolveProjectileCollisions();
      this.particles.update(dt);
      global.UI.updateHUD(this);
    }

    collectPowerup(pw) {
      const p = this.player;
      this.audio.playPowerup();
      if (pw.type === 'health') {
        p.hp = Math.min(p.maxHp, p.hp + 35);
        this.particles.spawnText(pw.x, pw.y, '+HULL', '#34d399', 15);
      } else if (pw.type === 'shield') {
        p.shield = p.maxShield;
        p.buffs.tempShield = 6;
        this.particles.spawnText(pw.x, pw.y, 'AEGIS SHIELD', '#38bdf8', 15);
      } else if (pw.type === 'rapid') {
        p.buffs.rapidFire = 8;
        this.particles.spawnText(pw.x, pw.y, 'RAPID FIRE', '#fde047', 15);
      } else if (pw.type === 'double') {
        p.buffs.doubleLaser = 9;
        this.particles.spawnText(pw.x, pw.y, 'TRIPLE LASER', '#a78bfa', 15);
      } else if (pw.type === 'special') {
        p.specials = Math.min(5, p.specials + 1);
        this.particles.spawnText(pw.x, pw.y, '+1 NOVA EMP', '#fbbf24', 15);
      } else if (pw.type === 'missile') {
        p.missiles = Math.min(40, p.missiles + 8);
        this.particles.spawnText(pw.x, pw.y, '+8 MISSILES', '#fde047', 15);
      }
    }

    resolveProjectileCollisions() {
      const items = this.projectiles.items;
      for (let i = 0; i < items.length; i++) {
        const pr = items[i];
        if (!pr.active) continue;

        if (pr.fromPlayer) {
          let hit = false;
          if (this.boss && !this.boss.dead && global.Collision.circlesHit(pr.x, pr.y, pr.radius, this.boss.x, this.boss.y, this.boss.radius * 0.85)) {
            this.boss.damage(pr.damage, this);
            this.particles.burst(pr.x, pr.y, 4, ['#fde047', '#fff'], 90, 2.5);
            hit = true;
          }
          if (!hit) {
            for (let j = this.enemies.length - 1; j >= 0; j--) {
              const e = this.enemies[j];
              if (!e.dead && global.Collision.circlesHit(pr.x, pr.y, pr.radius, e.x, e.y, e.radius)) {
                e.damage(pr.damage, this);
                this.particles.burst(pr.x, pr.y, 3, [pr.color, '#fff'], 80, 2.2);
                hit = true;
                break;
              }
            }
          }
          if (!hit) {
            for (let k = this.asteroids.length - 1; k >= 0; k--) {
              const a = this.asteroids[k];
              if (!a.dead && global.Collision.circlesHit(pr.x, pr.y, pr.radius, a.x, a.y, a.radius)) {
                a.hp -= pr.damage;
                if (a.hp <= 0) {
                  a.dead = true;
                  this.score += 60;
                  this.particles.explosion(a.x, a.y, 0.8);
                }
                hit = true;
                break;
              }
            }
          }
          if (hit) pr.active = false;
        } else {
          if (!this.player.dead && global.Collision.circlesHit(pr.x, pr.y, pr.radius, this.player.x, this.player.y, this.player.radius * 0.78)) {
            this.player.takeDamage(pr.damage, this);
            pr.active = false;
          }
        }
      }
    }

    drawBackground(ctx) {
      const theme = this.level ? this.level.theme : 'earth';
      const palettes = {
        earth: ['#04091a', '#0c2348'],
        moon: ['#070a14', '#1e293b'],
        asteroid: ['#0b0908', '#291f1b'],
        nebula: ['#120518', '#4c102f'],
        alienPlanet: ['#070f16', '#163d3b'],
        deepSpace: ['#03040c', '#121836'],
        portal: ['#0a051d', '#311b6e'],
        fortress: ['#0d060a', '#351020'],
        armada: ['#090416', '#2e1042'],
        zarok: ['#07020c', '#3a0a24']
      };
      const [c1, c2] = palettes[theme] || palettes.earth;
      const bg = ctx.createLinearGradient(0, 0, 0, this.height);
      bg.addColorStop(0, c1);
      bg.addColorStop(1, c2);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.width, this.height);

      // Nebula ambient glow
      ctx.save();
      ctx.globalAlpha = 0.22;
      const ng = ctx.createRadialGradient(this.width * 0.28, this.height * 0.35, 30, this.width * 0.28, this.height * 0.35, 360);
      ng.addColorStop(0, theme === 'nebula' ? '#e11d48' : theme === 'portal' ? '#8b5cf6' : '#0284c7');
      ng.addColorStop(1, 'transparent');
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();

      // Parallax stars
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        ctx.fillStyle = `rgba(226,232,240,${s.alpha})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }

      // Thematic planet / structure horizon
      ctx.save();
      if (theme === 'earth') {
        const px = this.width * 0.5, py = this.height + 260, r = 380;
        const pg = ctx.createRadialGradient(px - 60, py - 120, 40, px, py, r);
        pg.addColorStop(0, '#38bdf8');
        pg.addColorStop(0.55, '#1d4ed8');
        pg.addColorStop(1, '#0c1e4a');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(125,211,252,0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(px, py, r + 14, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      } else if (theme === 'moon') {
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.arc(this.width * 0.82, 165, 110, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.arc(this.width * 0.79, 140, 22, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(this.width * 0.86, 195, 16, 0, Math.PI * 2); ctx.fill();
      } else if (theme === 'portal') {
        ctx.translate(this.width * 0.5, 150);
        ctx.rotate(this.time * 0.35);
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
        ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(0, 0, 120, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 88, 0, Math.PI * 2); ctx.stroke();
      } else if (theme === 'alienPlanet' || theme === 'zarok' || theme === 'armada') {
        const px = this.width * 0.18, py = 180, r = 95;
        const pg = ctx.createRadialGradient(px - 20, py - 20, 12, px, py, r);
        pg.addColorStop(0, theme === 'alienPlanet' ? '#2dd4bf' : '#fb7185');
        pg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    drawCutscene(ctx) {
      this.drawBackground(ctx);
      const t = this.cutsceneTimer;
      const cx = this.width * 0.5;
      const cy = this.height * 0.44;

      if (this.state === 'intro') {
        if (this.cutsceneIndex === 0) {
          // Scene 1: Zooming Earth
          const r = 135 + Math.min(70, t * 14);
          const pg = ctx.createRadialGradient(cx - 45, cy - 45, 25, cx, cy, r);
          pg.addColorStop(0, '#7dd3fc');
          pg.addColorStop(0.5, '#0284c7');
          pg.addColorStop(1, '#0f172a');
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(125,211,252,0.55)';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx, cy, r + 16, 0, Math.PI * 2); ctx.stroke();
        } else if (this.cutsceneIndex === 1) {
          // Scene 2: Portal & Void fleet attacking
          ctx.save();
          ctx.translate(cx, cy - 30);
          ctx.strokeStyle = '#a855f7';
          ctx.lineWidth = 10;
          ctx.beginPath(); ctx.arc(0, 0, 95 + Math.sin(t * 4) * 8, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
          for (let i = 0; i < 6; i++) {
            const x = cx - 220 + i * 88 + Math.sin(t * 2 + i) * 16;
            const y = cy + 20 + Math.cos(t * 2.5 + i) * 14;
            ctx.fillStyle = '#fb7185';
            ctx.beginPath(); ctx.moveTo(x, y + 18); ctx.lineTo(x + 14, y - 10); ctx.lineTo(x - 14, y - 10); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(244,63,94,0.65)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(x, y + 18); ctx.lineTo(x + (i % 2 === 0 ? 40 : -40), y + 90); ctx.stroke();
          }
        } else if (this.cutsceneIndex === 2) {
          // Scene 3: Command center radar
          ctx.strokeStyle = 'rgba(56,189,248,0.55)';
          ctx.lineWidth = 2;
          [70, 120, 170].forEach((rr) => { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke(); });
          const sweep = t * 2.4;
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * 170, cy + Math.sin(sweep) * 170); ctx.stroke();
          ctx.fillStyle = '#f43f5e';
          ctx.font = '800 18px "Inter", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('EMERGENCY TRANSMISSION', cx, cy - 195);
        } else {
          // Scene 4: Captain Alex's ship launches
          ctx.save();
          ctx.translate(cx, cy + 40 - Math.min(180, t * 42));
          this.player.x = 0; this.player.y = 0; this.player.bank = 0; this.player.invuln = 0; this.player.hitFlash = 0;
          this.player.draw(ctx, this.time);
          ctx.restore();
          this.player.x = this.width * 0.5;
          this.player.y = this.height * 0.82;
        }
      } else {
        // Outro: Earth restored with glowing green/cyan Nova Shield
        const r = 155;
        const pg = ctx.createRadialGradient(cx - 45, cy - 45, 20, cx, cy, r);
        pg.addColorStop(0, '#6ee7b7');
        pg.addColorStop(0.35, '#0ea5e9');
        pg.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(52,211,153,0.85)';
        ctx.lineWidth = 6;
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 24;
        ctx.beginPath(); ctx.arc(cx, cy, r + 24 + Math.sin(this.time * 4) * 5, 0, Math.PI * 2); ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }

    render() {
      const ctx = this.ctx;
      ctx.save();

      if (this.screenShake > 0) {
        const sx = (Math.random() - 0.5) * this.screenShake;
        const sy = (Math.random() - 0.5) * this.screenShake;
        ctx.translate(sx, sy);
      }

      if (this.state === 'intro' || this.state === 'outro') {
        this.drawCutscene(ctx);
        ctx.restore();
        return;
      }

      this.drawBackground(ctx);

      // Defend station graphic
      if (this.station && this.station.alive) {
        ctx.save();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(this.width * 0.5 - 110, this.height - 22, 220, 18, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Powerups
      for (let i = 0; i < this.powerups.length; i++) {
        const pw = this.powerups[i];
        const colorMap = {
          health: '#34d399', shield: '#38bdf8', rapid: '#fde047',
          double: '#a78bfa', special: '#fbbf24', missile: '#fb923c'
        };
        const labelMap = {
          health: '+', shield: 'S', rapid: 'R',
          double: 'T', special: 'E', missile: 'M'
        };
        ctx.save();
        ctx.translate(pw.x, pw.y);
        ctx.fillStyle = colorMap[pw.type] || '#fff';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(0, 0, 13 + Math.sin(pw.age * 8) * 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#020617';
        ctx.font = '900 13px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelMap[pw.type] || '?', 0, 1);
        ctx.restore();
      }

      for (let i = 0; i < this.asteroids.length; i++) this.asteroids[i].draw(ctx);
      for (let i = 0; i < this.enemies.length; i++) this.enemies[i].draw(ctx, this);
      if (this.boss && !this.boss.dead) this.boss.draw(ctx, this.time, this.height);
      this.player.draw(ctx, this.time);
      this.projectiles.draw(ctx);
      this.particles.draw(ctx);

      ctx.restore();
    }
  }

  global.Game = Game;
})(window);
