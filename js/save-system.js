/* Safe local + CrazyGames cloud progression save system */
(function (global) {
  'use strict';

  const SAVE_KEY = 'starfall_last_hope_save_v1';

  const DEFAULT_SAVE = {
    highestLevel: 1,
    completedLevels: [],
    coins: 0,
    highScore: 0,
    introSeen: false,
    upgrades: {
      damage: 0,
      fireRate: 0,
      maxHealth: 0,
      shield: 0
    },
    settings: {
      music: true,
      sfx: true,
      volume: 0.7,
      touch: false
    }
  };

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_SAVE));
  }

  function sanitizeSave(raw) {
    const base = cloneDefaults();
    if (!raw || typeof raw !== 'object') return base;
    base.highestLevel = Math.min(10, Math.max(1, Number(raw.highestLevel) || 1));
    base.completedLevels = Array.isArray(raw.completedLevels)
      ? Array.from(new Set(raw.completedLevels.map((n) => Number(n)).filter((n) => n >= 1 && n <= 10)))
      : [];
    base.coins = Math.max(0, Math.floor(Number(raw.coins) || 0));
    base.highScore = Math.max(0, Math.floor(Number(raw.highScore) || 0));
    base.introSeen = Boolean(raw.introSeen);
    if (raw.upgrades && typeof raw.upgrades === 'object') {
      ['damage', 'fireRate', 'maxHealth', 'shield'].forEach((k) => {
        base.upgrades[k] = Math.min(5, Math.max(0, Math.floor(Number(raw.upgrades[k]) || 0)));
      });
    }
    if (raw.settings && typeof raw.settings === 'object') {
      base.settings.music = raw.settings.music !== false;
      base.settings.sfx = raw.settings.sfx !== false;
      const vol = Number(raw.settings.volume);
      base.settings.volume = Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.7;
      base.settings.touch = Boolean(raw.settings.touch);
    }
    return base;
  }

  const SaveSystem = {
    data: cloneDefaults(),

    load() {
      let parsed = null;
      try {
        const cloud = global.CrazyGamesBridge && global.CrazyGamesBridge.getData(SAVE_KEY);
        if (cloud) parsed = JSON.parse(cloud);
      } catch (_) {}
      if (!parsed) {
        try {
          const local = global.localStorage && global.localStorage.getItem(SAVE_KEY);
          if (local) parsed = JSON.parse(local);
        } catch (_) {}
      }
      this.data = sanitizeSave(parsed);
      return this.data;
    },

    save() {
      const payload = JSON.stringify(this.data);
      try {
        if (global.localStorage) {
          global.localStorage.setItem(SAVE_KEY, payload);
        }
      } catch (_) {}
      try {
        if (global.CrazyGamesBridge) {
          global.CrazyGamesBridge.setData(SAVE_KEY, payload);
        }
      } catch (_) {}
    },

    reset() {
      this.data = cloneDefaults();
      try {
        if (global.localStorage) global.localStorage.removeItem(SAVE_KEY);
      } catch (_) {}
      try {
        if (global.CrazyGamesBridge) global.CrazyGamesBridge.removeData(SAVE_KEY);
      } catch (_) {}
      return this.data;
    }
  };

  global.SaveSystem = SaveSystem;
})(window);
