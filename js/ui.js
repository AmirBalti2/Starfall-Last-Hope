/* UI controller managing menus, HUD, level select, upgrades, settings, and cutscenes */
(function (global) {
  'use strict';

  const UI = {
    els: {},
    toastTimer: null,

    init(game) {
      this.game = game;
      const ids = [
        'hud', 'hud-hp-text', 'hud-hp-fill', 'hud-shield-text', 'hud-shield-fill',
        'hud-level-badge', 'hud-objective', 'hud-coins', 'hud-score',
        'hud-missiles', 'hud-special', 'btn-hud-mute', 'btn-hud-pause', 'btn-hud-special',
        'boss-hud', 'boss-name', 'boss-phase', 'boss-hp-fill',
        'station-hud', 'station-hp-fill', 'buff-strip',
        'touch-actions', 'btn-touch-fire', 'btn-touch-special',
        'cutscene-overlay', 'cutscene-speaker', 'cutscene-text', 'cutscene-dots',
        'btn-cutscene-skip', 'btn-cutscene-next',
        'menu-main', 'menu-levels', 'menu-upgrades', 'menu-settings',
        'menu-pause', 'menu-level-complete', 'menu-gameover', 'menu-victory',
        'btn-start-game', 'btn-continue-game', 'continue-level-num',
        'btn-open-levels', 'btn-open-upgrades', 'btn-open-settings', 'btn-menu-mute',
        'levels-grid', 'upgrades-grid', 'upgrade-coins', 'btn-upgrade-back', 'btn-upgrade-deploy', 'btn-reward-coins',
        'toggle-music', 'toggle-sfx', 'slider-volume', 'volume-val', 'toggle-touch', 'btn-settings-back', 'btn-reset-save',
        'btn-pause-resume', 'btn-pause-restart', 'btn-pause-settings', 'btn-pause-menu',
        'lc-title', 'lc-story', 'lc-score', 'lc-reward', 'lc-coins',
        'btn-lc-next', 'btn-lc-upgrades', 'btn-lc-menu',
        'go-reason', 'go-level', 'go-score', 'go-coins', 'btn-go-revive', 'btn-go-retry', 'btn-go-upgrades', 'btn-go-menu',
        'vic-score', 'vic-coins', 'btn-vic-replay', 'btn-vic-menu', 'toast'
      ];
      ids.forEach((id) => { this.els[id] = document.getElementById(id); });
      this.bindEvents();
      this.syncSettingsUI();
      this.refreshMenu();
    },

    bindEvents() {
      const click = (id, fn) => {
        if (this.els[id]) {
          this.els[id].addEventListener('click', () => {
            this.game.audio.unlock();
            this.game.audio.playClick();
            fn();
          });
        }
      };

      click('btn-start-game', () => this.game.startNewCampaign());
      click('btn-continue-game', () => this.game.startLevel(this.game.save.highestLevel));
      click('btn-open-levels', () => this.showLevels());
      click('btn-open-upgrades', () => this.showUpgrades('menu-main'));
      click('btn-open-settings', () => this.showSettings('menu-main'));
      click('btn-menu-mute', () => this.game.toggleMute());
      click('btn-hud-mute', () => this.game.toggleMute());
      click('btn-hud-pause', () => this.game.togglePause());
      click('btn-hud-special', () => this.game.triggerSpecial());
      click('btn-cutscene-skip', () => this.game.skipCutscene());
      click('btn-cutscene-next', () => this.game.advanceCutscene());

      document.querySelectorAll('[data-close]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.game.audio.unlock();
          this.game.audio.playClick();
          this.showScreen('menu-main');
        });
      });

      document.querySelectorAll('.weapon-slot[data-weapon]').forEach((slot) => {
        slot.addEventListener('click', () => {
          this.game.audio.unlock();
          this.game.selectWeapon(slot.dataset.weapon);
        });
      });

      click('btn-upgrade-back', () => this.showScreen(this.game.returnScreen || 'menu-main'));
      click('btn-upgrade-deploy', () => this.game.startLevel(this.game.pendingLevel || this.game.currentLevelIndex + 1));
      click('btn-reward-coins', () => this.game.watchRewardedCoins());

      click('btn-settings-back', () => {
        const dest = this.game.returnScreen || 'menu-main';
        if (dest === 'menu-pause') this.showScreen('menu-pause');
        else this.showScreen(dest);
      });

      click('btn-reset-save', () => {
        this.game.resetSave();
        this.toast('Progress reset.');
      });

      if (this.els['toggle-music']) {
        this.els['toggle-music'].addEventListener('change', (e) => {
          this.game.save.settings.music = e.target.checked;
          this.game.audio.applySettings(this.game.save.settings);
          global.SaveSystem.save();
        });
      }
      if (this.els['toggle-sfx']) {
        this.els['toggle-sfx'].addEventListener('change', (e) => {
          this.game.save.settings.sfx = e.target.checked;
          this.game.audio.applySettings(this.game.save.settings);
          global.SaveSystem.save();
        });
      }
      if (this.els['slider-volume']) {
        this.els['slider-volume'].addEventListener('input', (e) => {
          const v = Number(e.target.value) / 100;
          this.game.save.settings.volume = v;
          this.els['volume-val'].textContent = `${e.target.value}%`;
          this.game.audio.applySettings(this.game.save.settings);
          global.SaveSystem.save();
        });
      }
      if (this.els['toggle-touch']) {
        this.els['toggle-touch'].addEventListener('change', (e) => {
          this.game.save.settings.touch = e.target.checked;
          this.els['touch-actions'].classList.toggle('visible', e.target.checked);
          global.SaveSystem.save();
        });
      }

      // Touch buttons
      const fireBtn = this.els['btn-touch-fire'];
      if (fireBtn) {
        const setFire = (on) => (e) => {
          e.preventDefault();
          this.game.audio.unlock();
          this.game.input.touchFire = on;
        };
        fireBtn.addEventListener('pointerdown', setFire(true));
        fireBtn.addEventListener('pointerup', setFire(false));
        fireBtn.addEventListener('pointercancel', setFire(false));
        fireBtn.addEventListener('pointerleave', setFire(false));
      }
      if (this.els['btn-touch-special']) {
        this.els['btn-touch-special'].addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.game.audio.unlock();
          this.game.triggerSpecial();
        });
      }

      click('btn-pause-resume', () => this.game.resumeGame());
      click('btn-pause-restart', () => this.game.startLevel(this.game.currentLevelIndex + 1));
      click('btn-pause-settings', () => this.showSettings('menu-pause'));
      click('btn-pause-menu', () => this.game.returnToMainMenu());

      click('btn-lc-next', () => {
        const next = this.game.currentLevelIndex + 2;
        if (next <= global.LEVELS.length) this.game.startLevel(next);
        else this.game.showVictory();
      });
      click('btn-lc-upgrades', () => this.showUpgrades('menu-level-complete'));
      click('btn-lc-menu', () => this.game.returnToMainMenu());

      click('btn-go-revive', () => this.game.watchRewardedRevive());
      click('btn-go-retry', () => this.game.startLevel(this.game.currentLevelIndex + 1));
      click('btn-go-upgrades', () => this.showUpgrades('menu-gameover'));
      click('btn-go-menu', () => this.game.returnToMainMenu());

      click('btn-vic-replay', () => this.game.startNewCampaign(true));
      click('btn-vic-menu', () => this.game.returnToMainMenu());
    },

    hideAllScreens() {
      ['menu-main', 'menu-levels', 'menu-upgrades', 'menu-settings', 'menu-pause', 'menu-level-complete', 'menu-gameover', 'menu-victory', 'cutscene-overlay'].forEach((id) => {
        if (this.els[id]) this.els[id].classList.add('hidden');
      });
    },

    showScreen(id) {
      this.hideAllScreens();
      if (this.els[id]) this.els[id].classList.remove('hidden');
      if (id === 'menu-main') this.refreshMenu();
    },

    showHUD(visible) {
      this.els['hud'].classList.toggle('hidden', !visible);
      if (visible) {
        const autoTouch = this.game.save.settings.touch || ('ontouchstart' in window && window.innerWidth <= 900);
        this.els['touch-actions'].classList.toggle('visible', autoTouch);
      }
    },

    refreshMenu() {
      const save = this.game.save;
      const showCont = save.highestLevel > 1 || save.completedLevels.length > 0;
      this.els['btn-continue-game'].classList.toggle('hidden', !showCont);
      this.els['continue-level-num'].textContent = save.highestLevel;
      this.syncMuteIcons();
    },

    syncMuteIcons() {
      const icon = this.game.audio.muted ? '🔇' : '🔊';
      if (this.els['btn-hud-mute']) this.els['btn-hud-mute'].textContent = icon;
      if (this.els['btn-menu-mute']) this.els['btn-menu-mute'].textContent = icon;
    },

    syncSettingsUI() {
      const s = this.game.save.settings;
      if (this.els['toggle-music']) this.els['toggle-music'].checked = s.music;
      if (this.els['toggle-sfx']) this.els['toggle-sfx'].checked = s.sfx;
      const pct = Math.round(s.volume * 100);
      if (this.els['slider-volume']) this.els['slider-volume'].value = pct;
      if (this.els['volume-val']) this.els['volume-val'].textContent = `${pct}%`;
      if (this.els['toggle-touch']) this.els['toggle-touch'].checked = s.touch;
    },

    showLevels() {
      const grid = this.els['levels-grid'];
      grid.innerHTML = '';
      const save = this.game.save;
      global.LEVELS.forEach((lvl) => {
        const unlocked = lvl.id <= save.highestLevel;
        const done = save.completedLevels.includes(lvl.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `level-tile${unlocked ? '' : ' locked'}${done ? ' completed' : ''}`;
        btn.disabled = !unlocked;
        btn.innerHTML = `
          <div class="lt-num"><span>SECTOR ${String(lvl.id).padStart(2, '0')}</span><span>${done ? '✓' : unlocked ? lvl.difficulty : '🔒'}</span></div>
          <div class="lt-name">${lvl.name}</div>
          <div class="lt-loc">${lvl.location}</div>
        `;
        btn.addEventListener('click', () => {
          this.game.audio.unlock();
          this.game.audio.playClick();
          this.game.startLevel(lvl.id);
        });
        grid.appendChild(btn);
      });
      this.showScreen('menu-levels');
    },

    showUpgrades(returnTo) {
      this.game.returnScreen = returnTo || 'menu-main';
      this.game.pendingLevel = returnTo === 'menu-level-complete'
        ? Math.min(10, this.game.currentLevelIndex + 2)
        : (this.game.currentLevelIndex + 1 || this.game.save.highestLevel);
      this.renderUpgrades();
      this.els['btn-reward-coins'].classList.toggle('hidden', !global.CrazyGamesBridge.canShowRewardedAd());
      this.showScreen('menu-upgrades');
    },

    renderUpgrades() {
      const save = this.game.save;
      this.els['upgrade-coins'].textContent = save.coins;
      const grid = this.els['upgrades-grid'];
      grid.innerHTML = '';
      global.UPGRADE_CATALOG.forEach((def) => {
        const lvl = save.upgrades[def.id] || 0;
        const maxed = lvl >= def.maxLevel;
        const cost = global.getUpgradeCost(def, lvl);
        const card = document.createElement('div');
        card.className = 'upgrade-card';
        let pips = '';
        for (let i = 0; i < def.maxLevel; i++) {
          pips += `<span class="pip${i < lvl ? ' filled' : ''}"></span>`;
        }
        card.innerHTML = `
          <div>
            <div class="up-title">${def.title}</div>
            <div class="up-desc">${def.desc}</div>
            <div class="up-pips">${pips}</div>
          </div>
          <button type="button" class="btn ${maxed ? 'btn-ghost' : 'btn-primary'} btn-sm" ${maxed || save.coins < cost ? 'disabled' : ''}>
            ${maxed ? 'MAXED' : `UPGRADE (${cost} ◈)`}
          </button>
        `;
        card.querySelector('button').addEventListener('click', () => {
          this.game.audio.unlock();
          if (global.buyUpgrade(def.id)) {
            this.game.audio.playPowerup();
            this.game.player.applyUpgrades(this.game.save.upgrades, false);
            this.renderUpgrades();
          }
        });
        grid.appendChild(card);
      });
    },

    showSettings(returnTo) {
      this.game.returnScreen = returnTo || 'menu-main';
      this.syncSettingsUI();
      this.showScreen('menu-settings');
    },

    updateCutscene(scene, idx, total) {
      this.els['cutscene-speaker'].textContent = scene.speaker;
      this.els['cutscene-text'].textContent = scene.text;
      let dots = '';
      for (let i = 0; i < total; i++) {
        dots += `<span class="c-dot${i === idx ? ' active' : ''}"></span>`;
      }
      this.els['cutscene-dots'].innerHTML = dots;
      this.els['btn-cutscene-next'].textContent = idx === total - 1 ? 'LAUNCH' : 'CONTINUE';
    },

    updateHUD(game) {
      const p = game.player;
      const lvl = game.level;
      if (!lvl) return;

      this.els['hud-hp-text'].textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
      this.els['hud-hp-fill'].style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
      this.els['hud-shield-text'].textContent = `${Math.ceil(p.shield)}/${p.maxShield}`;
      this.els['hud-shield-fill'].style.width = `${Math.max(0, (p.shield / p.maxShield) * 100)}%`;

      this.els['hud-level-badge'].textContent = `SECTOR ${String(lvl.id).padStart(2, '0')} • ${lvl.difficulty.toUpperCase()}`;
      const remaining = Math.max(0, lvl.killsRequired - game.kills);
      if (game.boss && !game.boss.dead) {
        this.els['hud-objective'].textContent = `Defeat ${game.boss.name}`;
      } else {
        this.els['hud-objective'].textContent = lvl.boss
          ? `Enemies left: ${remaining} before Boss`
          : `Destroy ${remaining} enemy ships`;
      }

      this.els['hud-coins'].textContent = game.save.coins;
      this.els['hud-score'].textContent = game.score;
      this.els['hud-missiles'].textContent = p.missiles;
      this.els['hud-special'].textContent = p.specials;

      document.querySelectorAll('.weapon-slot[data-weapon]').forEach((el) => {
        el.classList.toggle('active', el.dataset.weapon === p.weapon);
      });

      // Boss bar
      const showBoss = Boolean(game.boss && !game.boss.dead);
      this.els['boss-hud'].classList.toggle('hidden', !showBoss);
      if (showBoss) {
        this.els['boss-name'].textContent = game.boss.name;
        this.els['boss-phase'].textContent = game.boss.coreExposed ? 'CORE EXPOSED' : `PHASE ${game.boss.phase}`;
        this.els['boss-hp-fill'].style.width = `${Math.max(0, (game.boss.hp / game.boss.maxHp) * 100)}%`;
      }

      // Station bar
      const showStation = Boolean(game.station && game.station.alive);
      this.els['station-hud'].classList.toggle('hidden', !showStation);
      if (showStation) {
        this.els['station-hp-fill'].style.width = `${Math.max(0, (game.station.hp / game.station.maxHp) * 100)}%`;
      }

      // Buffs
      const chips = [];
      if (p.buffs.rapidFire > 0) chips.push(`RAPID ${p.buffs.rapidFire.toFixed(1)}s`);
      if (p.buffs.doubleLaser > 0) chips.push(`DOUBLE ${p.buffs.doubleLaser.toFixed(1)}s`);
      if (p.buffs.tempShield > 0) chips.push(`AEGIS ${p.buffs.tempShield.toFixed(1)}s`);
      this.els['buff-strip'].innerHTML = chips.map((c) => `<div class="buff-chip">${c}</div>`).join('');
    },

    toast(msg) {
      const el = this.els['toast'];
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
    }
  };

  global.UI = UI;
})(window);
