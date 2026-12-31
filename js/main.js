/* Application bootstrapper */
(function () {
  'use strict';

  async function boot() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    await window.CrazyGamesBridge.init();
    window.CrazyGamesBridge.loadingStart();

    window.SaveSystem.load();

    const game = new window.Game(canvas);
    window.game = game;
    window.UI.init(game);
    game.start();

    window.CrazyGamesBridge.loadingStop();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
