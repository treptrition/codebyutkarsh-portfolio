# Utkarsh XP — codebyutkarsh.in

Interactive 3D bedroom & spatial Windows-XP-style desktop portfolio for **Utkarsh Tiwari** (`codebyutkarsh.in`), built with the `kayzee-xp` UI engine (plain ES modules + Three.js r187, zero bundler, 100% static for Hostinger).

## Routes
- `/` or `/room` — 3D dusk bedroom (`site/room/index.html`). Click the CRT monitor to push into the live desktop.
- `/hi/<company>` — Personalized room view with a greeting sticky note.
- `/desktop` (or `/?desktop=1`, `/?open=<app>`) — Spatial XP desktop (`site/index.html`).

## Structure
- `site/` — Deployable website
  - `index.html`, `main.js`, `world.js`, `shell.js`, `wm.js`, `sprites.js`, `style.css`, `xp.css` — 3D XP desktop shell
  - `room/` — Live 3D bedroom (`room.glb`, projected renders, push-in/out videos, `room.js`, `radio.js`, wall art)
  - `apps/` — Résumé viewer, My Projects, Utkarsh Explorer, My Music, Contact Me, Guestbook, Notepad, Paint, Media Player, Recycle Bin, and 7 games
  - `data/` — `site.json`, `playlist-snapshot.json` (Tiwarish — 100 tracks, 98 MP3 previews), and custom project covers (`covers/`)
  - `lib/` — Shared utilities (`site.js`, `resume-data.js`, `sound.js`, `boot.js`, `cursors.js`, `icons.js`)
  - `dev/server.mjs` — Local static preview server (`node site/dev/server.mjs` on `http://127.0.0.1:7500`)
- `.htaccess` — Root Hostinger/Apache/LiteSpeed routing into `site/`
