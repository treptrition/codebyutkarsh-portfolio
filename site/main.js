// Utkarsh XP — 3-layer Spatial Desktop Bootstrapper (WebGL meadow + CSS3D windows + Voxel sprites)
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { createWorld } from './world.js';
import { buildSprite3D, iconImg, LAYER_SHADOW } from './sprites.js';
import { createWM } from './wm.js';
import { APPS } from './apps/index.js';
import * as Sound from './lib/sound.js';
import { createLofi } from './lib/lofi.js';

const q = new URLSearchParams(location.search);
const IN_ROOM = q.has('room');
const SHOT = q.has('shot');
const IS_MOB = innerWidth < 768;
const DPR = Math.min(devicePixelRatio, IN_ROOM ? 1 : 1.25);

if (SHOT) {
  const err = (m) => {
    let p = document.getElementById('errbox');
    if (!p) { p = document.createElement('pre'); p.id = 'errbox'; p.style.cssText = 'position:fixed;inset:0;z-index:99;background:#000d;color:#f87171;padding:18px;font:12px monospace;white-space:pre-wrap;overflow:auto'; document.body.append(p); }
    p.textContent += m + '\n';
  };
  window.onerror = (m, s, l) => err(`${m} @ ${s}:${l}`);
  addEventListener('unhandledrejection', (e) => err(String(e.reason?.stack || e.reason)));
}

// Site data + obfuscated email builder
const siteP = fetch('./data/site.json').then((r) => r.json()).catch(() => ({ settings: {}, projects: [], achievements: [], skills: {}, education: [] }));
const buildEmail = () => `${['utkarsha', 'babu'].join('')}@${['gmail', 'com'].join('.')}`;

// Shared camera: on z=0 plane, 1 Three.js unit = 1 CSS pixel!
const FOV = 38;
const camDist = () => (innerHeight / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 50, 12000);
camera.position.set(0, 0, camDist());

// Layer 0: WebGL World (Sky, clouds, 260k grass blades, voxel icons, shadow proxies)
const glCanvas = document.getElementById('gl');
const glRenderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT });
glRenderer.setPixelRatio(DPR);
glRenderer.setSize(innerWidth, innerHeight);
glRenderer.toneMapping = THREE.ACESFilmicToneMapping;
glRenderer.shadowMap.enabled = true;
glRenderer.shadowMap.autoUpdate = false;
const worldScene = new THREE.Scene();

// Layer 1 & 2: CSS3D Labels + CSS3D Interactive Windows
const lblScene = new THREE.Scene();
const lblRenderer = new CSS3DRenderer({ element: document.getElementById('css3d-labels') });
lblRenderer.setSize(innerWidth, innerHeight);

const cssScene = new THREE.Scene();
const cssRenderer = new CSS3DRenderer({ element: document.getElementById('css3d') });
cssRenderer.setSize(innerWidth, innerHeight);

// Layer 3: FX WebGL Layer (3D beveled slabs + punched alpha holes)
const fxCanvas = document.getElementById('fx');
const fxRenderer = new THREE.WebGLRenderer({ canvas: fxCanvas, alpha: true, antialias: true });
fxRenderer.setPixelRatio(DPR);
fxRenderer.setSize(innerWidth, innerHeight);
const fxScene = new THREE.Scene();
fxScene.add(new THREE.DirectionalLight(0xffffff, 1.3).translateZ(500).translateY(250));
fxScene.add(new THREE.AmbientLight(0xdce8ff, 0.85));

const shScene = new THREE.Scene();
worldScene.add(shScene);

let shadowDirty = true;
const markShadow = () => { shadowDirty = true; };

// Procedural Meadow World (Day / Sunset / Night)
const TOD_ORDER = ['day', 'sunset', 'night'];
let tod = 'day';
try { const s = localStorage.getItem('ux.tod'); if (TOD_ORDER.includes(s)) tod = s; } catch (_) {}
const world = createWorld(worldScene, glRenderer, { isMobile: IS_MOB, tod });

function applyTod(next) {
  tod = next;
  world.setTod(tod);
  document.getElementById('sm-tod').textContent = `Sky: ${tod[0].toUpperCase() + tod.slice(1)}`;
  document.getElementById('tray-tod').textContent = tod === 'day' ? '☀' : (tod === 'sunset' ? '🌇' : '🌙');
  document.querySelectorAll('.tod-btn').forEach((b) => b.classList.toggle('on', b.dataset.tod === tod));
  markShadow();
}
applyTod(tod);

// Toast helper
let toastT = 0;
function toast(msg) {
  const el = document.getElementById('ux-toast');
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2600);
}

// Shared Lo-Fi Radio
const lofi = createLofi({ onChange: ({ playing, track }) => { if (playing) toast(`♫ ${track.title}`); } });

// Window Manager
const wm = createWM({
  cssScene, fxScene, shScene,
  taskbarEl: document.getElementById('tb-wins'),
  markShadow,
  onEvent: (ev, id) => {
    Sound.play(ev === 'open' ? 'open' : 'close');
    if (IN_ROOM && ev === 'open') try { parent.postMessage({ ux: 'app', id }, location.origin); } catch (_) {}
  },
  getCtx: () => ({
    site: siteP,
    openApp: (id, args) => wm.open(id, args),
    sound: (n) => Sound.play(n),
    toast,
    lofi,
    email: buildEmail,
    openMail: (sub = 'Hello Utkarsh — from codebyutkarsh.in', body = '') => {
      const p = new URLSearchParams(); if (sub) p.set('subject', sub); if (body) p.set('body', body);
      location.href = `mailto:${buildEmail()}?${p.toString()}`;
    },
    setTod: applyTod,
  }),
});

// Single-source 3D Voxel Desktop Icons + CSS3D crisp labels
const deskApps = APPS.filter((a) => a.desk);
const icoMeshes = [];
const icoObjs = [];
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let selId = null;

function layoutDesktopIcons() {
  const vw = innerWidth, vh = innerHeight - 34;
  const rows = Math.max(4, Math.floor((vh - 40) / 96));
  icoObjs.forEach((it, idx) => {
    const col = Math.floor(idx / rows);
    const row = idx % rows;
    const x = -vw / 2 + 64 + col * 102;
    const y = vh / 2 - 46 - row * 96;
    it.grp.position.set(x, y, 10);
    it.lbl.position.set(x, y - 38, 12);
    it.grp.visible = !IS_MOB;
    it.lbl.element.style.display = IS_MOB ? 'none' : 'block';
  });
  markShadow();
}

if (!IS_MOB) {
  deskApps.forEach((app) => {
    const grp = buildSprite3D(app.icon, 4.2);
    grp.userData.appId = app.id;
    worldScene.add(grp);
    icoMeshes.push(grp.userData.mesh);
    const el = document.createElement('div');
    el.className = 'ico-lbl';
    el.textContent = app.label;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.ico-lbl').forEach((x) => x.classList.remove('sel'));
      el.classList.add('sel'); selId = app.id;
      Sound.play('click');
    });
    el.addEventListener('dblclick', () => wm.open(app.id));
    const lbl = new CSS3DObject(el);
    lblScene.add(lbl);
    icoObjs.push({ id: app.id, grp, lbl });
  });
  layoutDesktopIcons();
}

// Mobile tap grid
const mob = document.getElementById('mob-icons');
APPS.forEach((app) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'mob-ico';
  const im = iconImg(app.icon, 40);
  const sp = document.createElement('span'); sp.textContent = app.label;
  b.append(im, sp);
  b.addEventListener('click', () => wm.open(app.id));
  mob.append(b);
});

// Click / double-click 3D voxel icons
let lastClick = { id: null, t: 0 };
glCanvas.addEventListener('click', (e) => {
  if (IS_MOB || !document.documentElement.classList.contains('ux-mode-desktop')) return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hits = ray.intersectObjects(icoMeshes, false);
  if (!hits.length) { document.querySelectorAll('.ico-lbl').forEach((x) => x.classList.remove('sel')); selId = null; return; }
  const id = hits[0].object.parent.userData.appId;
  const now = performance.now();
  if (lastClick.id === id && now - lastClick.t < 420) { wm.open(id); lastClick.id = null; }
  else {
    lastClick = { id, t: now }; selId = id; Sound.play('click');
    icoObjs.forEach((o) => o.lbl.element.classList.toggle('sel', o.id === id));
  }
});

// Start Menu & Run Dialog
const sm = document.getElementById('start-menu');
const smApps = document.getElementById('sm-apps'), smRight = document.getElementById('sm-right');
const mkSmItem = (icon, label, fn) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'sm-item';
  b.append(iconImg(icon, 18)); const s = document.createElement('span'); s.textContent = label; b.append(s);
  b.addEventListener('click', () => { sm.classList.add('hidden'); fn(); });
  return b;
};
const mkSec = (t) => { const d = document.createElement('div'); d.className = 'sm-sec'; d.textContent = t; return d; };
smApps.append(mkSec('Programs'));
APPS.filter((a) => a.group === 'app').forEach((a) => smApps.append(mkSmItem(a.icon, a.label, () => wm.open(a.id))));
smRight.append(mkSec('Games'));
APPS.filter((a) => a.group === 'game').forEach((a) => smRight.append(mkSmItem(a.icon, a.label, () => wm.open(a.id))));
smRight.append(mkSec('Links'));
[['GitHub ↗', 'https://github.com/treptrition'], ['LinkedIn ↗', 'https://linkedin.com/in/utkarsht2026'], ['Instagram ↗', 'https://instagram.com/pixel_boon']].forEach(([l, u]) => {
  const a = document.createElement('a'); a.className = 'sm-item'; a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = l; smRight.append(a);
});

document.getElementById('start-btn').addEventListener('click', (e) => { e.stopPropagation(); Sound.play('click'); sm.classList.toggle('hidden'); });
addEventListener('click', (e) => { if (!e.target.closest('#start-menu, #start-btn')) sm.classList.add('hidden'); });
document.getElementById('sm-tod').addEventListener('click', () => applyTod(TOD_ORDER[(TOD_ORDER.indexOf(tod) + 1) % TOD_ORDER.length]));
document.getElementById('tray-tod').addEventListener('click', () => applyTod(TOD_ORDER[(TOD_ORDER.indexOf(tod) + 1) % TOD_ORDER.length]));
document.getElementById('tray-sound').addEventListener('click', (e) => { e.currentTarget.textContent = Sound.toggleMute() ? '🔇' : '🔊'; });
document.getElementById('sm-off').addEventListener('click', () => {
  sm.classList.add('hidden');
  if (IN_ROOM) try { parent.postMessage({ ux: 'leave' }, location.origin); } catch (_) {}
  else location.href = './index.html';
});
document.getElementById('lg-room').addEventListener('click', () => {
  if (IN_ROOM) try { parent.postMessage({ ux: 'leave' }, location.origin); } catch (_) {}
  else location.href = './index.html';
});

// Clock
const clk = document.getElementById('tray-clock');
const tickClk = () => { clk.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
tickClk(); setInterval(tickClk, 15000);

// Run Dialog
const runDlg = document.getElementById('run-dlg'), rdIn = document.getElementById('rd-in');
document.getElementById('sm-run').addEventListener('click', () => { sm.classList.add('hidden'); runDlg.classList.remove('hidden'); rdIn.focus(); });
const closeRun = () => runDlg.classList.add('hidden');
document.getElementById('rd-x').addEventListener('click', closeRun);
document.getElementById('rd-cancel').addEventListener('click', closeRun);
const execRun = () => {
  const v = rdIn.value.trim().toLowerCase(); closeRun(); rdIn.value = '';
  if (!v) return;
  if (TOD_ORDER.includes(v)) return applyTod(v);
  if (v === 'hire') { wm.open('resume'); toast('Great choice! Let’s build something awesome.'); return; }
  if (v === 'room') { location.href = './index.html'; return; }
  if (APPS.some((a) => a.id === v)) return wm.open(v);
  toast(`Cannot find '${v}'. Try: resume, projects, sunset, mines, pinball`);
};
document.getElementById('rd-ok').addEventListener('click', execRun);
rdIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') execRun(); if (e.key === 'Escape') closeRun(); });

// Login sky chooser & enter
document.querySelectorAll('.tod-btn').forEach((b) => b.addEventListener('click', () => applyTod(b.dataset.tod)));
document.getElementById('lg-enter').addEventListener('click', () => {
  Sound.play('boot');
  document.documentElement.className = 'ux-mode-desktop';
  markShadow();
  wm.open('about');
});

// Listen for commands from parent 3D bedroom CRT iframe
addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data) return;
  if (e.data.ux === 'open' && e.data.id) wm.open(e.data.id, e.data.args);
});

// Resize
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.position.z = camDist();
  camera.updateProjectionMatrix();
  glRenderer.setSize(innerWidth, innerHeight);
  lblRenderer.setSize(innerWidth, innerHeight);
  cssRenderer.setSize(innerWidth, innerHeight);
  fxRenderer.setSize(innerWidth, innerHeight);
  layoutDesktopIcons();
});

// Subtle mouse parallax around crisp rest pose
let pmx = 0, pmy = 0;
addEventListener('pointermove', (e) => {
  pmx = (e.clientX / innerWidth - 0.5) * 2;
  pmy = (e.clientY / innerHeight - 0.5) * 2;
}, { passive: true });

// Boot -> Login sequence (skipped with ?desktop, ?open, ?room, ?shot)
const bootBar = document.querySelector('.boot-track i'), bootMsg = document.getElementById('boot-msg');
async function startDesktop() {
  const op = q.get('open');
  if (op) {
    if (op.startsWith('project:')) await wm.open('projects', { projectId: op.slice(8) });
    else await wm.open(op);
  }
  if (IN_ROOM) try { parent.postMessage({ ux: 'ready' }, location.origin); } catch (_) {}
}

if (document.documentElement.classList.contains('ux-mode-desktop')) {
  startDesktop();
} else {
  const steps = ['Loading 260,000 grass blades…', 'Starting Luna Blue shell…', 'Mounting voxel sprites…', 'Welcome!'];
  steps.forEach((s, i) => setTimeout(() => {
    bootBar.style.width = `${(i + 1) * 25}%`; bootMsg.textContent = s;
    if (i === steps.length - 1) setTimeout(() => { document.documentElement.className = 'ux-mode-login'; }, 320);
  }, i * 320));
}

// Render Loop
const t0 = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const t = (now - t0) / 1000;
  world.update(t);
  // Gentle floating bob on voxel desktop icons
  icoObjs.forEach((o, i) => {
    o.grp.rotation.y = Math.sin(t * 0.8 + i * 0.7) * 0.14;
    o.grp.rotation.x = Math.cos(t * 0.6 + i * 0.5) * 0.06;
  });
  // Slight subtle camera parallax when hovering bare desktop
  const tx = SHOT ? 0 : pmx * 16;
  const ty = SHOT ? 0 : -pmy * 10;
  camera.position.x += (tx - camera.position.x) * 0.06;
  camera.position.y += (ty - camera.position.y) * 0.06;
  camera.lookAt(0, 0, 0);

  if (shadowDirty) {
    world.sun.shadow.camera.layers.set(LAYER_SHADOW);
    glRenderer.shadowMap.needsUpdate = true;
    shadowDirty = false;
  }
  glRenderer.render(worldScene, camera);
  lblRenderer.render(lblScene, camera);
  cssRenderer.render(cssScene, camera);
  fxRenderer.render(fxScene, camera);
}
requestAnimationFrame(loop);
