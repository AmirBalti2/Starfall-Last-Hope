/* Ship upgrade catalog and cost calculation */
(function (global) {
  'use strict';

  const UPGRADE_CATALOG = [
    {
      id: 'damage',
      title: 'Weapon Damage',
      desc: '+18% damage across Laser, Plasma & Missiles per level.',
      maxLevel: 5,
      baseCost: 80,
      stepCost: 70
    },
    {
      id: 'fireRate',
      title: 'Fire Rate',
      desc: '+8% faster weapon cycling per level.',
      maxLevel: 5,
      baseCost: 75,
      stepCost: 65
    },
    {
      id: 'maxHealth',
      title: 'Hull Armor',
      desc: '+25 maximum hull integrity per level.',
      maxLevel: 5,
      baseCost: 70,
      stepCost: 60
    },
    {
      id: 'shield',
      title: 'Nova Shield',
      desc: '+20 maximum shield capacity & faster regen per level.',
      maxLevel: 5,
      baseCost: 75,
      stepCost: 65
    }
  ];

  function getUpgradeCost(def, currentLevel) {
    return def.baseCost + currentLevel * def.stepCost;
  }

  function buyUpgrade(id) {
    const def = UPGRADE_CATALOG.find((u) => u.id === id);
    if (!def) return false;
    const save = global.SaveSystem.data;
    const cur = save.upgrades[id] || 0;
    if (cur >= def.maxLevel) return false;
    const cost = getUpgradeCost(def, cur);
    if (save.coins < cost) return false;
    save.coins -= cost;
    save.upgrades[id] = cur + 1;
    global.SaveSystem.save();
    return true;
  }

  global.UPGRADE_CATALOG = UPGRADE_CATALOG;
  global.getUpgradeCost = getUpgradeCost;
  global.buyUpgrade = buyUpgrade;
})(window);
