// Dark Topographic Dev OS — Shell & Registry
import { iconEl } from './lib/icons.js';
import * as Sound from './lib/sound.js';
import { createLofi } from './lib/lofi.js';
import { createWM } from './wm.js';

const params = new URLSearchParams(location.search);
const IN_ROOM = params.has('room');
const SKIP_BOOT = IN_ROOM || params.has('desktop') || params.has('open') || params.has('shot');

const APPS = [
  { id: 'projects', label: 'My Projects', icon: 'projects', color: '#e5a910', group: 'app' },
  { id: 'about', label: 'About Me', icon: 'about', color: '#245edb', group: 'app' },
  { id: 'resume', label: 'Resume.doc', icon: 'resume', color: '#2a6bd6', group: 'app' },
  { id: 'contact', label: 'Outlook / Mail', icon: 'contact', color: '#0f7bd8', group: 'app' },
  { id: 'terminal', label: 'Command Prompt', icon: 'terminal', color: '#1f2937', group: 'app' },
  { id: 'gallery', label: 'My Pictures', icon: 'gallery', color: '#d9534f', group: 'app' },
  { id: 'music', label: 'Media Player', icon: 'music', color: '#6b47c2', group: 'app' },
  { id: 'code', label: 'Code Pad', icon: 'code', color: '#2b6cb0', group: 'app' },
  { id: 'guestbook', label: 'Guestbook', icon: 'guestbook', color: '#d97706', group: 'app' },
  { id: 'sketch', label: 'Paint', icon: 'sketch', color: '#c026d3', group: 'app' },
  { id: 'snake', label: 'Snake XP', icon: 'snake', color: '#2f9e2b', group: 'game' },
  { id: 'typer', label: 'Code Rush', icon: 'typer', color: '#0284c7', group: 'game' },
  { id: 'mines', label: 'Mines', icon: 'mines', color: '#d97706', group: 'game' },
  { id: 'game2048', label: '2048', icon: 'game2048', color: '#ca8a04', group: 'game' },
  { id: 'breakout', label: 'Breakout', icon: 'breakout', color: '#7c3aed', group: 'game' },
];

const siteP = fetch('./data/site.json').then((r) => r.json()).catch(() => ({ settings: {}, projects: [], achievements: [], skills: {}, education: [] }));

// Obfuscated runtime email builder (same privacy rule as public_html!)
function buildEmail() {
  const u = ['utkarsha', 'babu'].join('');
  const h = ['gmail', 'com'].join('.');
  return `${u}@${h}`;
}

let toastT = 0;
function toast(msg) {
  const el = document.getElementById('os-toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('on'), 2600);
}

// Shared caffeine counter (Red Bull Turbo Mode!)
let caffCount = 0;
try { caffCount = Number(localStorage.getItem('ut.caffeine') || 0); } catch (_) {}
const caffBtn = document.getElementById('tray-caff');
const caffNum = document.getElementById('caff-num');
function updateCaff() {
  caffNum.textContent = String(caffCount);
  const turbo = caffCount >= 3;
  document.body.classList.toggle('turbo', turbo);
  caffBtn.classList.toggle('on', turbo);
}
const caffeine = {
  get count() { return caffCount; },
  drink() {
    caffCount++;
    try { localStorage.setItem('ut.caffeine', String(caffCount)); } catch (_) {}
    Sound.play('fizz');
    updateCaff();
    if (caffCount === 3) toast('TURBO MODE unlocked! Too much caffeine.');
    else toast(`Red Bull #${caffCount} consumed ⚡`);
    return caffCount;
  },
  reset() {
    caffCount = 0;
    try { localStorage.setItem('ut.caffeine', '0'); } catch (_) {}
    updateCaff();
    toast('Caffeine reset. Back to calm mode.');
  },
};
updateCaff();
caffBtn.addEventListener('click', () => caffeine.drink());

// Lo-Fi Radio controller
const lofiTray = document.getElementById('tray-lofi');
const lofi = createLofi({
  onChange: ({ playing }) => lofiTray.classList.toggle('on', playing),
});
lofiTray.addEventListener('click', () => {
  const on = lofi.toggle();
  toast(on ? `Playing: ${lofi.track.title}` : 'Lo-Fi Radio paused');
  if (on && IN_ROOM) try { parent.postMessage({ ut: 'music-on' }, location.origin); } catch (_) {}
});

// Sound mute
const muteBtn = document.getElementById('tray-mute');
const syncMute = () => { muteBtn.textContent = Sound.isMuted() ? '🔇' : '🔊'; };
syncMute();
muteBtn.addEventListener('click', () => { Sound.toggleMute(); syncMute(); });

// Clock
const clockEl = document.getElementById('tray-clock');
function tickClock() {
  clockEl.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
tickClock();
setInterval(tickClock, 15000);

// Window Manager
const stage = document.getElementById('win-stage');
const tbWins = document.getElementById('tb-wins');
const wm = createWM({
  stage,
  taskbarEl: tbWins,
  onEvent: (ev, id) => {
    if (ev === 'open') {
      Sound.play('open');
      if (IN_ROOM) try { parent.postMessage({ ut: 'app', id }, location.origin); } catch (_) {}
    } else if (ev === 'close') Sound.play('close');
  },
  getCtx: () => ({
    site: siteP,
    openApp: (id, args) => openTarget(id, args),
    sound: (n) => Sound.play(n),
    toast,
    lofi,
    caffeine,
    email: buildEmail,
    openMail: (subject = 'Hello Utkarsh — from your portfolio', body = '') => {
      const q = new URLSearchParams();
      if (subject) q.set('subject', subject);
      if (body) q.set('body', body);
      location.href = `mailto:${buildEmail()}?${q.toString()}`;
    },
  }),
});

function openTarget(id, args) {
  if (id === 'games') return wm.open('snake', args);
  return wm.open(id, args);
}

// Desktop icon grid
const desk = document.getElementById('desktop');
let selIcon = null;
for (const app of APPS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'desk-icon';
  b.style.setProperty('--di-c', app.color);
  const badge = document.createElement('span');
  badge.className = 'di-badge';
  badge.append(iconEl(app.icon, 24));
  const lbl = document.createElement('span');
  lbl.className = 'di-lbl';
  lbl.textContent = app.label;
  b.append(badge, lbl);

  let lastTap = 0;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    const now = performance.now();
    if (selIcon) selIcon.classList.remove('sel');
    b.classList.add('sel'); selIcon = b;
    Sound.play('click');
    if (innerWidth <= 720 || now - lastTap < 360) openTarget(app.id);
    lastTap = now;
  });
  b.addEventListener('dblclick', (e) => { e.stopPropagation(); openTarget(app.id); });
  desk.append(b);
}
desk.addEventListener('click', () => { if (selIcon) { selIcon.classList.remove('sel'); selIcon = null; } });

// Launcher / Two-Column XP Start menu
const launcher = document.getElementById('launcher');
const lnSearch = document.getElementById('ln-search');
const lnApps = document.getElementById('ln-apps');
const lnGames = document.getElementById('ln-games');
function renderLauncher(q = '') {
  lnApps.textContent = '';
  lnGames.textContent = '';
  const needle = q.trim().toLowerCase();
  const mkSec = (txt) => { const d = document.createElement('div'); d.className = 'ln-sec-lbl'; d.textContent = txt; return d; };
  lnApps.append(mkSec('Programs'));
  lnGames.append(mkSec('Games'));
  for (const app of APPS) {
    if (needle && !app.label.toLowerCase().includes(needle) && !app.id.includes(needle)) continue;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'ln-item';
    item.append(iconEl(app.icon, 18));
    const sp = document.createElement('span');
    sp.textContent = app.label;
    item.append(sp);
    item.addEventListener('click', () => { toggleLauncher(false); openTarget(app.id); });
    (app.group === 'game' ? lnGames : lnApps).append(item);
  }
  if (!needle) {
    lnGames.append(mkSec('Quick Links'));
    for (const [label, url] of [['GitHub ↗', 'https://github.com/treptrition'], ['LinkedIn ↗', 'https://linkedin.com/in/utkarsht2026'], ['Instagram ↗', 'https://instagram.com/pixel_boon']]) {
      const a = document.createElement('a');
      a.className = 'ln-item';
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = label;
      lnGames.append(a);
    }
  }
}
function toggleLauncher(force) {
  const show = typeof force === 'boolean' ? force : launcher.classList.contains('hidden');
  launcher.classList.toggle('hidden', !show);
  if (show) { renderLauncher(lnSearch.value); setTimeout(() => lnSearch.focus(), 40); }
}
renderLauncher();
document.getElementById('btn-start').addEventListener('click', (e) => { e.stopPropagation(); toggleLauncher(); });
lnSearch.addEventListener('input', () => renderLauncher(lnSearch.value));
document.getElementById('ln-room').addEventListener('click', () => {
  if (IN_ROOM) try { parent.postMessage({ ut: 'leave' }, location.origin); } catch (_) {}
  else location.href = './index.html';
});
addEventListener('click', (e) => { if (!e.target.closest('#launcher, #btn-start')) toggleLauncher(false); });
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); toggleLauncher(); }
  if (e.key === 'Escape') toggleLauncher(false);
});

// Listen for commands from the parent 3D Room page
addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data || typeof e.data !== 'object') return;
  if (e.data.ut === 'open' && e.data.id) openTarget(e.data.id, e.data.args);
});

// Boot & deep link launch
const boot = document.getElementById('os-boot');
async function finishBoot() {
  boot.classList.add('gone');
  const openParam = params.get('open');
  if (openParam) {
    if (openParam.startsWith('project:')) await wm.open('projects', { projectId: openParam.slice(8) });
    else await openTarget(openParam);
  } else if (!IN_ROOM && !params.has('clean')) {
    await wm.open('terminal', { welcome: true });
  }
  if (IN_ROOM) {
    try { parent.postMessage({ ut: 'ready' }, location.origin); } catch (_) {}
  }
}

if (SKIP_BOOT) {
  boot.style.display = 'none';
  finishBoot();
} else {
  const bar = boot.querySelector('.boot-bar i');
  const log = document.getElementById('boot-log');
  const steps = ['Loading Luna shell…', 'Syncing GitHub @treptrition…', 'Initializing desktop icons…', 'Welcome!'];
  steps.forEach((s, i) => {
    setTimeout(() => {
      bar.style.width = `${(i + 1) * 25}%`;
      log.textContent = s;
      if (i === steps.length - 1) setTimeout(() => { Sound.play('boot'); finishBoot(); }, 250);
    }, i * 320);
  });
}
