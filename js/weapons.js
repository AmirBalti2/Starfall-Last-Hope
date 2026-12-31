/* Weapon definitions & firing mechanics */
(function (global) {
  'use strict';

  const WEAPONS = {
    laser: {
      id: 'laser',
      name: 'Laser Cannon',
      cooldown: 0.16,
      damage: 14,
      speed: 780,
      color: '#4cd6ff',
      radius: 5
    },
    plasma: {
      id: 'plasma',
      name: 'Plasma Cannon',
      cooldown: 0.28,
      damage: 30,
      speed: 620,
      color: '#a78bfa',
      radius: 10
    },
    missile: {
      id: 'missile',
      name: 'Missile Launcher',
      cooldown: 0.36,
      damage: 48,
      speed: 520,
      color: '#fde047',
      radius: 9,
      usesAmmo: true
    }
  };

  function firePlayerWeapon(player, projectiles, upgrades, audio) {
    const def = WEAPONS[player.weapon] || WEAPONS.laser;
    const dmgMult = 1 + (upgrades.damage || 0) * 0.18;
    const baseDmg = Math.round(def.damage * dmgMult);
    const doubleActive = player.buffs.doubleLaser > 0;

    if (def.id === 'missile') {
      if (player.missiles <= 0) {
        player.weapon = 'laser';
        return firePlayerWeapon(player, projectiles, upgrades, audio);
      }
      player.missiles -= 1;
      const shots = doubleActive ? [-18, 18] : [0];
      shots.forEach((ox) => {
        projectiles.spawn({
          fromPlayer: true,
          kind: 'missile',
          x: player.x + ox,
          y: player.y - 24,
          vx: ox * 1.4,
          vy: -def.speed,
          radius: def.radius,
          damage: baseDmg,
          color: def.color,
          homing: true,
          maxLife: 2.8
        });
      });
      if (audio) audio.playMissile();
    } else if (def.id === 'plasma') {
      const offsets = doubleActive ? [-16, 16] : [0];
      offsets.forEach((ox) => {
        projectiles.spawn({
          fromPlayer: true,
          kind: 'plasma',
          x: player.x + ox,
          y: player.y - 26,
          vx: 0,
          vy: -def.speed,
          radius: def.radius,
          damage: baseDmg,
          color: def.color,
          maxLife: 2.2
        });
      });
      if (audio) audio.playPlasma();
    } else {
      const offsets = doubleActive ? [-16, 16] : [-7, 7];
      offsets.forEach((ox) => {
        projectiles.spawn({
          fromPlayer: true,
          kind: 'laser',
          x: player.x + ox,
          y: player.y - 22,
          vx: 0,
          vy: -def.speed,
          radius: def.radius,
          damage: doubleActive ? Math.round(baseDmg * 1.05) : Math.round(baseDmg * 0.72),
          color: doubleActive ? '#34d399' : def.color,
          maxLife: 1.8
        });
      });
      if (doubleActive) {
        projectiles.spawn({
          fromPlayer: true,
          kind: 'laser',
          x: player.x,
          y: player.y - 28,
          vx: 0,
          vy: -def.speed * 1.05,
          radius: 5,
          damage: Math.round(baseDmg * 0.75),
          color: '#7dd3fc',
          maxLife: 1.8
        });
      }
      if (audio) audio.playLaser();
    }

    const rateMult = 1 - Math.min(0.45, (upgrades.fireRate || 0) * 0.08);
    const rapidMult = player.buffs.rapidFire > 0 ? 0.58 : 1;
    player.fireCooldown = Math.max(0.06, def.cooldown * rateMult * rapidMult);
  }

  global.WEAPONS = WEAPONS;
  global.firePlayerWeapon = firePlayerWeapon;
})(window);
