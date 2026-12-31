/* Complete 10-level campaign definitions, environments, waves, and story transitions */
(function (global) {
  'use strict';

  const LEVELS = [
    {
      id: 1,
      name: "EARTH'S LAST DEFENSE",
      location: "Earth's Orbit",
      difficulty: 'Easy',
      theme: 'earth',
      objective: 'Destroy 20 enemy ships & protect the station',
      killsRequired: 20,
      enemyTypes: ['fighter', 'fighter', 'kamikaze'],
      spawnInterval: 1.35,
      maxOnScreen: 6,
      defendStation: true,
      stationMaxHp: 220,
      rewardCoins: 90,
      storyAfter: 'The outer defense station holds. Earth Command reports Void Empire forces regrouping above the Moon.'
    },
    {
      id: 2,
      name: 'THE FALLEN MOON',
      location: 'Moon Orbit',
      difficulty: 'Easy',
      theme: 'moon',
      objective: 'Destroy 24 raiders & guard the lunar relay',
      killsRequired: 24,
      enemyTypes: ['fighter', 'kamikaze', 'kamikaze', 'fighter'],
      spawnInterval: 1.2,
      maxOnScreen: 7,
      defendStation: true,
      stationMaxHp: 240,
      rewardCoins: 110,
      storyAfter: 'The lunar energy relay is secure, but enemy interceptors are funneling a convoy through the asteroid belt.'
    },
    {
      id: 3,
      name: 'THE ASTEROID TRAP',
      location: 'Asteroid Belt',
      difficulty: 'Medium',
      theme: 'asteroid',
      objective: 'Survive the asteroids & destroy 26 convoy ships',
      killsRequired: 26,
      enemyTypes: ['fighter', 'elite', 'heavy', 'fighter'],
      spawnInterval: 1.15,
      maxOnScreen: 7,
      asteroids: true,
      rewardCoins: 135,
      storyAfter: 'You smashed the convoy! Long-range sensors detect stealth signatures pulsing inside the Red Nebula.'
    },
    {
      id: 4,
      name: 'THE DARK NEBULA',
      location: 'Red Nebula',
      difficulty: 'Medium',
      theme: 'nebula',
      objective: 'Clear 28 stealth & sniper ships in the nebula',
      killsRequired: 28,
      enemyTypes: ['sniper', 'fighter', 'sniper', 'elite'],
      spawnInterval: 1.1,
      maxOnScreen: 8,
      rewardCoins: 155,
      storyAfter: 'The nebula ambush is broken. Ahead lies an alien-controlled planet bristling with orbital defense guns.'
    },
    {
      id: 5,
      name: 'ENEMY TERRITORY',
      location: 'Alien Planet Orbit',
      difficulty: 'Medium-Hard',
      theme: 'alienPlanet',
      objective: 'Break 20 defenders & destroy the Aegis Core',
      killsRequired: 20,
      enemyTypes: ['heavy', 'fighter', 'sniper', 'turret'],
      spawnInterval: 1.15,
      maxOnScreen: 7,
      boss: {
        id: 'aegis_core',
        name: 'PLANETARY AEGIS CORE',
        hp: 650,
        phases: 2,
        style: 'core'
      },
      rewardCoins: 200,
      storyAfter: 'The planetary shield falls! A massive Void Destroyer warps in from deep space to intercept you.'
    },
    {
      id: 6,
      name: 'THE DESTROYER',
      location: 'Deep Space',
      difficulty: 'Hard',
      theme: 'deepSpace',
      objective: 'Clear escort & sink the Void Destroyer',
      killsRequired: 22,
      enemyTypes: ['heavy', 'bomber', 'sniper', 'elite'],
      spawnInterval: 1.1,
      maxOnScreen: 8,
      boss: {
        id: 'void_destroyer',
        name: 'VOID DESTROYER',
        hp: 950,
        phases: 3,
        style: 'destroyer'
      },
      rewardCoins: 240,
      storyAfter: 'The dreadnought crumbles into debris. Only the jump-gate vanguard stands between you and Zarok’s galaxy.'
    },
    {
      id: 7,
      name: 'BEYOND THE GALAXY',
      location: 'Unknown Galaxy',
      difficulty: 'Hard',
      theme: 'portal',
      objective: 'Destroy 34 fast portal defense ships',
      killsRequired: 34,
      enemyTypes: ['elite', 'kamikaze', 'sniper', 'bomber', 'elite'],
      spawnInterval: 0.92,
      maxOnScreen: 9,
      rewardCoins: 260,
      storyAfter: 'You breached the Void Gate! Emperor Zarok’s obsidian fortress looms directly ahead.'
    },
    {
      id: 8,
      name: 'THE ALIEN FORTRESS',
      location: "Zarok's Fortress",
      difficulty: 'Very Hard',
      theme: 'fortress',
      objective: 'Clear turrets & destroy the Fortress Citadel',
      killsRequired: 24,
      enemyTypes: ['turret', 'heavy', 'elite', 'bomber'],
      spawnInterval: 1.0,
      maxOnScreen: 8,
      boss: {
        id: 'fortress_citadel',
        name: 'FORTRESS CITADEL',
        hp: 1250,
        phases: 3,
        style: 'citadel'
      },
      rewardCoins: 300,
      storyAfter: 'The fortress generators explode in a chain reaction. Now only the Final Armada orbits Zarok’s throne world.'
    },
    {
      id: 9,
      name: 'THE FINAL ARMADA',
      location: "Zarok's Home Planet",
      difficulty: 'Very Hard',
      theme: 'armada',
      objective: 'Destroy 40 ships of the remaining alien fleet',
      killsRequired: 40,
      enemyTypes: ['elite', 'bomber', 'heavy', 'sniper', 'kamikaze'],
      spawnInterval: 0.85,
      maxOnScreen: 10,
      rewardCoins: 340,
      storyAfter: 'The armada shatters! Emperor Zarok’s colossal command ship powers its cannons for the final showdown.'
    },
    {
      id: 10,
      name: 'THE LAST BATTLE',
      location: "Zarok's Command Ship",
      difficulty: 'Final Boss',
      theme: 'zarok',
      objective: 'Defeat Emperor Zarok & destroy his Energy Core',
      killsRequired: 10,
      enemyTypes: ['elite', 'fighter', 'kamikaze'],
      spawnInterval: 1.5,
      maxOnScreen: 6,
      boss: {
        id: 'emperor_zarok',
        name: 'EMPEROR ZAROK',
        hp: 2100,
        phases: 4,
        style: 'zarok'
      },
      rewardCoins: 600,
      storyAfter: 'HUMANITY IS SAVED.'
    }
  ];

  const INTRO_SCENES = [
    {
      id: 1,
      speaker: 'NARRATOR',
      text: 'Humanity thought the stars were our future. But we were not alone.'
    },
    {
      id: 2,
      speaker: 'NARRATOR',
      text: 'From the darkness beyond our galaxy, an enemy arrived. They called themselves the Void Empire.'
    },
    {
      id: 3,
      speaker: 'COMMANDER',
      text: 'Captain Alex! Our defense shield is collapsing. The enemy is heading towards Earth. You are our last hope!'
    },
    {
      id: 4,
      speaker: 'CAPTAIN ALEX',
      text: "I'm not going to let them destroy our home."
    }
  ];

  const OUTRO_SCENES = [
    {
      id: 1,
      speaker: 'COMMANDER',
      text: 'Alex... you did it. Earth is safe!'
    },
    {
      id: 2,
      speaker: 'CAPTAIN ALEX',
      text: 'This is our home. And we will always protect it.'
    }
  ];

  global.LEVELS = LEVELS;
  global.INTRO_SCENES = INTRO_SCENES;
  global.OUTRO_SCENES = OUTRO_SCENES;
})(window);
