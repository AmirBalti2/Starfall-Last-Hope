/* Fast geometric collision helpers */
(function (global) {
  'use strict';

  function circlesHit(ax, ay, ar, bx, by, br) {
    const dx = ax - bx;
    const dy = ay - by;
    const r = ar + br;
    return dx * dx + dy * dy <= r * r;
  }

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  global.Collision = { circlesHit, clamp };
})(window);
