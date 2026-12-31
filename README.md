# STARFALL: LAST HOPE

A complete 2D top-down HTML5 Canvas space shooter built with Vanilla JavaScript (ES6+), CSS3, Web Audio API, and CrazyGames HTML5 SDK v3 integration.

## Running Locally
1. Serve the `starfall-last-hope/` folder over any local static HTTP server (or open `index.html` directly in a modern browser).
   ```bash
   python3 -m http.server 8080
   ```
2. Navigate to `http://localhost:8080/`.
3. Outside CrazyGames, the SDK bridge automatically falls back to local mode with safe `localStorage` persistence.

## Controls
- **Move (Desktop):** `WASD` or `Arrow Keys`
- **Move (Mouse / Touch):** Click/Touch and drag on the canvas
- **Fire:** Hold `Space` (or hold mouse/touch, or on-screen `FIRE` button)
- **Switch Weapons:** `1` Laser Cannon, `2` Plasma Cannon, `3` Missile Launcher (or click HUD slots)
- **Nova EMP Special:** `X` (or click `NOVA EMP` / `EMP`)
- **Pause / Resume:** `ESC` or `P`
- **Quick Mute:** `M` (or speaker icon in menu/HUD)

## Features
- **4-Scene Skippable Opening Cinematic** + **2-Scene Ending Cinematic**
- **10 Playable Sectors** with distinct environments, enemy formations, station defense missions, asteroid belt hazard, and mini-bosses/bosses
- **6 Distinct Enemy Archetypes** (Basic Fighter, Kamikaze Drone, Heavy Fighter, Sniper Ship, Bomber, Elite Interceptor) + Defense Turrets & Asteroids
- **Multi-Phase Boss System** culminating in the 4-phase **Emperor Zarok** battle with exposed energy core
- **3 Weapons & 6 Power-Ups** + persistent **4-Stat Ship Upgrade Hangar**
- **Object-Pooled Projectiles & Particles** targeting stable 60 FPS
- **Procedural Web Audio API** soundtrack and SFX (unlocked on first user interaction)
- **CrazyGames HTML5 SDK v3** (`init`, `loadingStart`/`Stop`, `gameplayStart`/`Stop`, `happytime`, `data` cloud save mirror, optional rewarded ads for coins/revive when running on CrazyGames)

## CrazyGames Upload Checklist
- Root `index.html` included directly at ZIP root.
- Total size well under 50 MB (zero external bloated media).
- No in-game fullscreen button (handled by CrazyGames frame).
- No third-party ads or external logins.
- No forced ads between levels.
- Upload `starfall-last-hope.zip` to the CrazyGames Developer Portal / QA Preview Tool (`https://www.crazygames.com/preview`) to validate live SDK calls before submission.
