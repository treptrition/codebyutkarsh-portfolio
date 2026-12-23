# Utkarsh Tiwari — Interactive 3D Desk & Dark Topographic Dev OS

Built with the **`websitecreating`** skill (distilled from `lefotugrapher/kayzee-xp`), tailored to Utkarsh Tiwari's (`codebyutkarsh.in`) dark purple & amber dual-screen setup.

## What's Inside

### 1. 3D Interactive Desk Room (`site/index.html` + `site/room.js`)
- Procedural **Blender Cycles (AgX)** dual-viewpoint camera-projected room matching the reference setup:
  - Moody purple LED bias glow behind/under the desk + warm amber under-shelf strip
  - External 16:9 widescreen monitor + angled gaming laptop (topographic wallpaper)
  - TKL cyan-backlit mechanical keyboard, glowing mouse, smartphone, pencil cup, speaker, Red Bull pyramid
  - Edison filament lamp + desk bust + plants on wooden tray
  - Floating shelf with trailing vine, books, astronaut, glowing moon lamp, wireless game controller
  - 4 yellow sticky notes (dynamic handwritten canvas text; supports `/hi/<company>` or `?for=<company>`)
  - 4 framed wall posters (Che Guevara, Bhagat Singh, *Discipline Creates Freedom*, *Revolution in Thought*) with lightbox viewer
- **48-frame pre-rendered push-in / push-out video** seamlessly transitioning straight into the live OS on the monitor.
- **Interactive props & secrets counter**: lamps toggle Focus Mode (warm lamps off, neon on), speaker plays built-in WebAudio lo-fi radio, Red Bull cans trigger Turbo Mode at 3×, controller launches games, phone opens Contact, etc.
- **"In a hurry? Résumé + top work"** fast-lane modal for recruiters (zero booting required).

### 2. Dark Topographic Dev OS (`site/desktop.html` + `site/os.js` + `site/wm.js`)
Zero-bundler plain ES modules with non-reparenting draggable/resizable frosted-glass windows.

**10 Interactive Apps:**
- `Projects Explorer` (FitForge, ArogyaLens AI, TaskNexus-JUIT, 3D Desk OS + **live GitHub `@treptrition` sync**)
- `Terminal` (`whoami`, `neofetch`, `projects`, `skills`, `wins`, `open <app>`, `redbull`, `lofi`, `matrix`, `sudo hire`)
- `About & Achievements` (profile portrait, JUIT Solan B.Tech CSE, SIH 2026, IIT Delhi '25, photography & art — strictly tech & creative)
- `Resume` (HTML CV + Print + PDF download slot)
- `Contact` (validated form, runtime-obfuscated email draft, embedded JUIT Solan Google Map)
- `Photography` (`@pixel_boon` gallery & lightbox)
- `Lo-Fi Radio` (built-in WebAudio synth radio + official Spotify embed)
- `Code Viewer` (FitForge Kotlin, ArogyaLens pipeline, TaskNexus SQL, room GLSL shader)
- `Guestbook` (localStorage-backed static-safe guestbook)
- `Sketchpad` (Canvas drawing & PNG export)

**5 Playable Games:**
- `Neon Topographic Snake`, `Code Typing Rush`, `Mines`, `2048`, `Retro Breakout`

## Local Preview

```bash
cd site
node dev/server.mjs
# Room:    http://127.0.0.1:7500/
# Desktop: http://127.0.0.1:7500/desktop.html
# Greeting: http://127.0.0.1:7500/hi/google
```

## Rebuilding the 3D Room (Blender 5.x + FFmpeg)

```bash
python room/make_textures.py
blender --background --factory-startup --python room/build_room.py -- preview
blender --background --factory-startup --python room/build_room.py -- final
blender --background --factory-startup --python room/build_room.py -- path
```

## Hosting
Upload everything inside **`site/`** to Hostinger `public_html/` (includes `.htaccess` with `/hi/<company>` and `/desktop` rewrites + GLB/MP4 MIME types), or push to GitHub / Vercel.
