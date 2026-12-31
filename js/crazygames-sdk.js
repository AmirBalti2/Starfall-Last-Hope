/* CrazyGames HTML5 SDK v3 Integration Wrapper with safe local fallback */
(function (global) {
  'use strict';

  const CrazyGamesBridge = {
    initialized: false,
    environment: 'local',
    gameplayActive: false,

    async init() {
      try {
        if (global.CrazyGames && global.CrazyGames.SDK && typeof global.CrazyGames.SDK.init === 'function') {
          await Promise.race([
            global.CrazyGames.SDK.init(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('SDK init timeout')), 3500))
          ]);
          this.initialized = true;
          this.environment = global.CrazyGames.SDK.environment || 'crazygames';
        }
      } catch (err) {
        this.initialized = false;
        this.environment = 'local';
      }
      return this.initialized;
    },

    isUsable() {
      return this.initialized && this.environment !== 'disabled' && Boolean(global.CrazyGames && global.CrazyGames.SDK);
    },

    loadingStart() {
      try {
        if (this.isUsable() && global.CrazyGames.SDK.game && typeof global.CrazyGames.SDK.game.loadingStart === 'function') {
          global.CrazyGames.SDK.game.loadingStart();
        }
      } catch (_) {}
    },

    loadingStop() {
      try {
        if (this.isUsable() && global.CrazyGames.SDK.game && typeof global.CrazyGames.SDK.game.loadingStop === 'function') {
          global.CrazyGames.SDK.game.loadingStop();
        }
      } catch (_) {}
    },

    gameplayStart() {
      if (this.gameplayActive) return;
      this.gameplayActive = true;
      try {
        if (this.isUsable() && global.CrazyGames.SDK.game && typeof global.CrazyGames.SDK.game.gameplayStart === 'function') {
          global.CrazyGames.SDK.game.gameplayStart();
        }
      } catch (_) {}
    },

    gameplayStop() {
      if (!this.gameplayActive) return;
      this.gameplayActive = false;
      try {
        if (this.isUsable() && global.CrazyGames.SDK.game && typeof global.CrazyGames.SDK.game.gameplayStop === 'function') {
          global.CrazyGames.SDK.game.gameplayStop();
        }
      } catch (_) {}
    },

    happytime() {
      try {
        if (this.isUsable() && global.CrazyGames.SDK.game && typeof global.CrazyGames.SDK.game.happytime === 'function') {
          global.CrazyGames.SDK.game.happytime();
        }
      } catch (_) {}
    },

    getData(key) {
      try {
        if (this.isUsable() && global.CrazyGames.SDK.data && typeof global.CrazyGames.SDK.data.getItem === 'function') {
          return global.CrazyGames.SDK.data.getItem(key);
        }
      } catch (_) {}
      return null;
    },

    setData(key, value) {
      try {
        if (this.isUsable() && global.CrazyGames.SDK.data && typeof global.CrazyGames.SDK.data.setItem === 'function') {
          global.CrazyGames.SDK.data.setItem(key, value);
          return true;
        }
      } catch (_) {}
      return false;
    },

    removeData(key) {
      try {
        if (this.isUsable() && global.CrazyGames.SDK.data && typeof global.CrazyGames.SDK.data.removeItem === 'function') {
          global.CrazyGames.SDK.data.removeItem(key);
        }
      } catch (_) {}
    },

    canShowRewardedAd() {
      return this.isUsable() && this.environment === 'crazygames' &&
        Boolean(global.CrazyGames.SDK.ad && typeof global.CrazyGames.SDK.ad.requestAd === 'function');
    },

    requestRewardedAd({ onStart, onReward, onError, onFinish } = {}) {
      if (!this.canShowRewardedAd()) {
        if (typeof onError === 'function') onError({ code: 'unavailable', message: 'Ads unavailable outside CrazyGames.' });
        if (typeof onFinish === 'function') onFinish();
        return;
      }
      try {
        global.CrazyGames.SDK.ad.requestAd('rewarded', {
          adStarted: () => {
            this.gameplayStop();
            if (typeof onStart === 'function') onStart();
          },
          adFinished: () => {
            if (typeof onReward === 'function') onReward();
            if (typeof onFinish === 'function') onFinish();
          },
          adError: (error) => {
            if (typeof onError === 'function') onError(error);
            if (typeof onFinish === 'function') onFinish();
          }
        });
      } catch (err) {
        if (typeof onError === 'function') onError(err);
        if (typeof onFinish === 'function') onFinish();
      }
    }
  };

  global.CrazyGamesBridge = CrazyGamesBridge;
})(window);
