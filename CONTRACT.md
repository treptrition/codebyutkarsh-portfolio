# Utkarsh Tiwari — Interactive 3D Desk & Dark Topographic Dev OS (`CONTRACT.md`)

Static site with **zero bundler** and **plain ES modules**. Three.js r187 loads via the `<script type="importmap">`.
Works directly on **Hostinger (`public_html`)**, **GitHub Pages**, or **Vercel**. Local preview: `node dev/server.mjs` (port `7500`).

## Architecture
- `room/` — Procedural Blender Cycles room builder (`build_room.py`), texture generator (`make_textures.py`), and FFmpeg push-in encoder (`encode_path.sh`).
- `site/` — Deployable website (upload contents of `site/` to Hostinger `public_html` or connect to GitHub/Vercel):
  - `index.html` + `room.js` — **3D Interactive Desk Room** (Cycles dual-viewpoint projection + 48-frame push-in video + glowing LED/moon/Edison lighting + clickable props + recruiter fast lane + live monitor iframe).
  - `desktop.html` + `os.js` + `wm.js` + `os.css` + `desktop.css` — **Dark Topographic Dev OS** running inside the monitor (also accessible directly at `/desktop.html`).
  - `apps/<id>.js` (+ optional `apps/<id>.css`) — Lazy-loaded apps & games.
  - `lib/` — Shared utilities (`sound.js`, `icons.js`, `site.js`, `resume-data.js`, `github.js`, `guestbook-store.js`, `lofi.js`).
  - `data/site.json` — Portfolio content (Utkarsh Tiwari, strictly tech/engineering/photography/art — **no sports or high school details**).
  - `room/` — Exported `room.glb`, `projA.jpg`, `projA_off.jpg`, `projB.jpg`, `poster.jpg`, `desktop.jpg`, `push-in.mp4`, `push-out.mp4`, `room.json`, `art/*.jpg`.

## Design Tokens ("Dark Topographic Dev OS")
- `--bg-void: #07070c`
- `--bg-surface: rgba(14, 14, 22, 0.84)`
- `--bg-elevated: rgba(24, 22, 36, 0.92)`
- `--border-subtle: rgba(168, 85, 247, 0.24)`
- `--border-focus: rgba(34, 211, 238, 0.55)`
- `--accent-purple: #a855f7` (desk LED bias glow)
- `--accent-amber: #f59e0b` (shelf strip & Edison lamp warmth)
- `--accent-cyan: #22d3ee` (keyboard backlight & terminal highlights)
- `--text-main: #f4f3f8`
- `--text-muted: #9e9cb2`
- `--font-ui: 'Inter', system-ui, -apple-system, sans-serif`
- `--font-mono: 'JetBrains Mono', ui-monospace, 'Cascadia Code', monospace`
- `--font-display: 'Space Grotesk', 'Inter', sans-serif`

## App Plugin Contract
Each app lives at `site/apps/<id>.js` (optional `site/apps/<id>.css` auto-loaded by `wm.js`):
```js
export default {
  id: 'projects',
  title: 'Projects Explorer',
  icon: 'projects',     // SVG key from lib/icons.js
  size: [820, 560],
  minSize: [360, 280],
  single: true,
  resizable: true,
  mount(root, ctx) {
    // Prefix all CSS selectors with .app-<id>
    return { unmount() {}, onResize(w, h) {}, onFocus() {}, onBlur() {} };
  },
};
```
`ctx` API:
- `args`, `openApp(id, args)`, `setTitle(str)`, `close()`, `setStatus(str)`
- `site` (Promise for `./data/site.json`)
- `icon(key, size)`, `sound(name)`, `isMobile`, `shield(on)`
- `lofi` (shared room/OS lo-fi synth controller)
- `email()` (runtime-assembled obfuscated mailto link)
- `caffeine` (shared Red Bull counter / turbo mode state)

## Registered Apps (10) & Games (5)
Apps: `about`, `projects`, `terminal`, `resume`, `contact`, `gallery`, `music`, `code`, `guestbook`, `sketch`.
Games: `snake`, `typer`, `mines`, `game2048`, `breakout`.

## Verification
Run `node dev/server.mjs` (port `7500`). Append `?shot` to surface any runtime errors directly on-screen and disable idle randomness for headless Chrome screenshots.
