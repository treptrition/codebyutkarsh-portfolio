// Non-reparenting Window Manager for Dark Topographic Dev OS
import { iconEl } from './lib/icons.js';

export function createWM({ stage, taskbarEl, onEvent, getCtx }) {
  const wins = [];
  const loaded = new Map();
  let zTop = 10;
  let cascade = 0;
  let shieldN = 0;

  function setShield(on) {
    shieldN = Math.max(0, shieldN + (on ? 1 : -1));
    document.body.classList.toggle('os-shield-on', shieldN > 0);
  }

  function loadCSS(id) {
    return new Promise((resolve) => {
      if (document.querySelector(`link[data-app="${id}"]`)) return resolve();
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = `./apps/${id}.css`;
      l.dataset.app = id;
      const done = () => { clearTimeout(t); resolve(); };
      const t = setTimeout(done, 1500);
      l.onload = done;
      l.onerror = () => { l.remove(); done(); };
      document.head.appendChild(l);
    });
  }

  function loadApp(id) {
    if (!/^[a-z0-9-]+$/i.test(id)) return Promise.reject(new Error('Invalid app id: ' + id));
    if (!loaded.has(id)) {
      const p = import(`./apps/${id}.js`).then(async (mod) => {
        const def = mod && mod.default;
        if (!def || typeof def.mount !== 'function') throw new Error(`App ${id} missing mount()`);
        if (def.css !== false) await loadCSS(id);
        return def;
      });
      p.catch(() => loaded.delete(id));
      loaded.set(id, p);
    }
    return loaded.get(id);
  }

  function syncTaskbar() {
    taskbarEl.textContent = '';
    for (const w of wins) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tb-win' + (w.active && !w.minimized ? ' active' : '');
      b.append(iconEl(w.def.icon || w.id, 14));
      const s = document.createElement('span');
      s.textContent = w.title;
      b.append(s);
      b.addEventListener('click', () => {
        if (w.minimized) w.restore();
        else if (w.active) w.minimize();
        else w.focus();
      });
      taskbarEl.append(b);
    }
  }

  function focusWin(win) {
    for (const w of wins) {
      w.active = (w === win);
      w.el.classList.toggle('active', w.active);
      if (w !== win && w.inst?.onBlur) { try { w.inst.onBlur(); } catch (_) {} }
    }
    if (win) {
      win.el.style.zIndex = String(++zTop);
      if (win.inst?.onFocus) { try { win.inst.onFocus(); } catch (_) {} }
    }
    syncTaskbar();
  }

  class Win {
    constructor(def, args) {
      this.def = def;
      this.id = def.id;
      this.title = def.title || def.id;
      this.args = args;
      this.minimized = false;
      this.maximized = false;
      this.active = false;
      this.inst = {};

      const mobile = innerWidth <= 720;
      const sw = stage.clientWidth || innerWidth;
      const sh = stage.clientHeight || (innerHeight - 48);
      let [cw, ch] = def.size || [720, 480];
      cw = Math.min(cw, sw - 24);
      ch = Math.min(ch, sh - 24);
      const off = (cascade++ % 6) * 26;
      const x = Math.max(12, Math.round((sw - cw) / 2 - 40 + off));
      const y = Math.max(12, Math.round((sh - ch) / 2 - 20 + off));
      this.rect = { x, y, w: cw, h: ch };

      const el = document.createElement('section');
      el.className = `os-win win-${this.id}`;
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', this.title);
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.width = cw + 'px';
      el.style.height = ch + 'px';

      const tb = document.createElement('div');
      tb.className = 'win-tb';
      const titleEl = document.createElement('div');
      titleEl.className = 'win-title';
      titleEl.textContent = this.title;
      const caps = document.createElement('div');
      caps.className = 'win-caps';
      const mkCap = (cls, txt, label, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'win-cap ' + cls;
        b.textContent = txt;
        b.setAttribute('aria-label', label);
        b.addEventListener('pointerdown', (e) => e.stopPropagation());
        b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
        return b;
      };
      caps.append(
        mkCap('min', '–', 'Minimize', () => this.minimize()),
        mkCap('max', '□', 'Maximize', () => this.toggleMax()),
        mkCap('close', '✕', 'Close', () => this.close()),
      );
      tb.append(iconEl(def.icon || def.id, 15), titleEl, caps);

      const body = document.createElement('div');
      body.className = 'win-body';
      const root = document.createElement('div');
      root.className = `app-root app-${def.id}`;
      body.append(root);

      const status = document.createElement('div');
      status.className = 'win-status';
      status.style.display = 'none';

      const resizer = document.createElement('div');
      resizer.className = 'win-resizer';

      el.append(tb, body, status, resizer);
      stage.append(el); // Attached ONCE: never re-parented!

      this.el = el; this.titleEl = titleEl; this.root = root; this.statusEl = status;

      el.addEventListener('pointerdown', () => focusWin(this));
      tb.addEventListener('pointerdown', (e) => this.startDrag(e));
      tb.addEventListener('dblclick', () => this.toggleMax());
      resizer.addEventListener('pointerdown', (e) => this.startResize(e));

      const baseCtx = getCtx();
      const ctx = {
        ...baseCtx,
        args,
        setTitle: (t) => { this.title = String(t); this.titleEl.textContent = this.title; syncTaskbar(); },
        setStatus: (s) => { this.statusEl.style.display = s ? 'flex' : 'none'; this.statusEl.textContent = s || ''; },
        close: () => this.close(),
        shield: (on) => setShield(on),
        isMobile: mobile,
      };
      try {
        const res = def.mount(root, ctx);
        if (res && typeof res.then === 'function') res.then((x) => { this.inst = x || {}; });
        else this.inst = res || {};
      } catch (err) {
        console.error(`[os] app ${def.id} crashed`, err);
        root.innerHTML = `<div style="padding:20px;font-family:var(--font-mono);color:#fca5a5;">App error: ${String(err.message || err)}</div>`;
      }

      if (mobile) this.toggleMax(true);
      wins.push(this);
      focusWin(this);
      if (onEvent) onEvent('open', this.id);
    }

    startDrag(e) {
      if (this.maximized || innerWidth <= 720 || e.button !== 0) return;
      focusWin(this);
      setShield(true);
      const sx = e.clientX, sy = e.clientY, ox = this.rect.x, oy = this.rect.y;
      const move = (ev) => {
        const sw = stage.clientWidth, sh = stage.clientHeight;
        this.rect.x = Math.max(-this.rect.w + 80, Math.min(sw - 80, ox + (ev.clientX - sx)));
        this.rect.y = Math.max(0, Math.min(sh - 36, oy + (ev.clientY - sy)));
        this.el.style.left = this.rect.x + 'px';
        this.el.style.top = this.rect.y + 'px';
      };
      const up = () => {
        setShield(false);
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    }

    startResize(e) {
      if (this.maximized || innerWidth <= 720) return;
      e.stopPropagation();
      setShield(true);
      const [mw, mh] = this.def.minSize || [300, 200];
      const sx = e.clientX, sy = e.clientY, ow = this.rect.w, oh = this.rect.h;
      const move = (ev) => {
        this.rect.w = Math.max(mw, ow + (ev.clientX - sx));
        this.rect.h = Math.max(mh, oh + (ev.clientY - sy));
        this.el.style.width = this.rect.w + 'px';
        this.el.style.height = this.rect.h + 'px';
        if (this.inst?.onResize) this.inst.onResize(this.rect.w, this.rect.h);
      };
      const up = () => {
        setShield(false);
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    }

    toggleMax(force) {
      this.maximized = typeof force === 'boolean' ? force : !this.maximized;
      this.el.classList.toggle('max', this.maximized);
      if (this.maximized) {
        this.el.style.left = '0px';
        this.el.style.top = '0px';
        this.el.style.width = '100%';
        this.el.style.height = '100%';
      } else {
        this.el.style.left = this.rect.x + 'px';
        this.el.style.top = this.rect.y + 'px';
        this.el.style.width = this.rect.w + 'px';
        this.el.style.height = this.rect.h + 'px';
      }
      if (this.inst?.onResize) this.inst.onResize(this.el.clientWidth, this.el.clientHeight);
    }

    minimize() {
      this.minimized = true;
      this.el.classList.add('hidden');
      const next = [...wins].reverse().find((w) => !w.minimized && w !== this);
      focusWin(next || null);
    }
    restore() {
      this.minimized = false;
      this.el.classList.remove('hidden');
      focusWin(this);
    }
    focus() { focusWin(this); }
    close() {
      if (this.inst?.unmount) { try { this.inst.unmount(); } catch (_) {} }
      const i = wins.indexOf(this);
      if (i >= 0) wins.splice(i, 1);
      this.el.remove();
      const next = [...wins].reverse().find((w) => !w.minimized);
      focusWin(next || null);
      if (onEvent) onEvent('close', this.id);
    }
  }

  async function open(id, args) {
    const def = await loadApp(id);
    if (def.single !== false) {
      const existing = wins.find((w) => w.id === id);
      if (existing) {
        existing.restore();
        if (args && existing.inst?.onArgs) existing.inst.onArgs(args);
        return existing;
      }
    }
    return new Win(def, args);
  }

  return { open, wins, getActive: () => wins.find((w) => w.active) || null };
}
