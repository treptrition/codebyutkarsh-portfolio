// Three-layer synchronized 3D Window Manager (CSS3DRenderer DOM + WebGL beveled slab + punched alpha hole + shadow proxy)
import * as THREE from 'three';
import { CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { iconImg } from './sprites.js';

const ZSTEP = 14;

export function createWM({ cssScene, fxScene, shScene, taskbarEl, onEvent, getCtx, markShadow }) {
  const wins = [];
  const loaded = new Map();
  let zIdx = 0;
  let cascade = 0;
  let shieldN = 0;

  const holeMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, blending: THREE.NoBlending });
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x0054e3, roughness: 0.35, metalness: 0.08 });
  const shMat = new THREE.MeshBasicMaterial();

  function setShield(on) {
    shieldN = Math.max(0, shieldN + (on ? 1 : -1));
    document.documentElement.classList.toggle('ux-shield', shieldN > 0);
  }

  function loadCSS(id) {
    return new Promise((resolve) => {
      if (document.querySelector(`link[data-app="${id}"]`)) return resolve();
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = `./apps/${id}.css`; l.dataset.app = id;
      const done = () => { clearTimeout(t); resolve(); };
      const t = setTimeout(done, 1500);
      l.onload = done; l.onerror = () => { l.remove(); done(); };
      document.head.appendChild(l);
    });
  }

  function loadApp(id) {
    if (!/^[a-z0-9-]+$/i.test(id)) return Promise.reject(new Error('Invalid app id'));
    if (!loaded.has(id)) {
      const p = import(`./apps/${id}.js`).then(async (m) => {
        const def = m && m.default;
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
      b.className = 'tb-tab' + (w.active && !w.minimized ? ' active' : '');
      b.append(iconImg(w.def.icon || w.id, 14));
      const s = document.createElement('span'); s.textContent = w.title; b.append(s);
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
      win.z = ++zIdx * ZSTEP;
      win.el.style.zIndex = String(10 + zIdx);
      win.syncPos();
      if (win.inst?.onFocus) { try { win.inst.onFocus(); } catch (_) {} }
    }
    if (markShadow) markShadow();
    syncTaskbar();
  }

  class Win {
    constructor(def, args) {
      this.def = def; this.id = def.id; this.title = def.title || def.id;
      this.args = args; this.minimized = false; this.maximized = false; this.active = false;
      this.inst = {}; this.z = ++zIdx * ZSTEP;

      const mobile = innerWidth < 768;
      const vw = innerWidth, vh = innerHeight - 34;
      let [cw, ch] = def.size || [700, 480];
      cw = Math.min(cw, vw - 24); ch = Math.min(ch, vh - 24);
      const off = (cascade++ % 6) * 26;
      this.rect = {
        x: Math.round((vw - cw) / 2 - 20 + off),
        y: Math.round((vh - ch) / 2 - 14 + off),
        w: cw, h: ch,
      };
      if (mobile) { this.rect = { x: 0, y: 0, w: vw, h: vh }; this.maximized = true; }

      const el = document.createElement('section');
      el.className = `xp-win win-${def.id}` + (mobile ? ' max' : '');
      el.style.width = this.rect.w + 'px';
      el.style.height = this.rect.h + 'px';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', this.title);

      const tb = document.createElement('div'); tb.className = 'xp-win-tb';
      const titleEl = document.createElement('div'); titleEl.className = 'xp-win-title'; titleEl.textContent = this.title;
      const caps = document.createElement('div'); caps.className = 'xp-win-caps';
      const mkCap = (cls, txt, lbl, fn) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'xp-cap ' + cls; b.textContent = txt; b.setAttribute('aria-label', lbl);
        b.addEventListener('pointerdown', (e) => e.stopPropagation());
        b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
        return b;
      };
      caps.append(mkCap('min', '_', 'Minimize', () => this.minimize()), mkCap('max', '□', 'Maximize', () => this.toggleMax()), mkCap('close', '✕', 'Close', () => this.close()));
      tb.append(iconImg(def.icon || def.id, 16), titleEl, caps);

      const body = document.createElement('div'); body.className = 'xp-win-body';
      const root = document.createElement('div'); root.className = `app-root app-${def.id}`;
      body.append(root);
      const sb = document.createElement('div'); sb.className = 'xp-win-sb'; sb.style.display = 'none';
      const rz = document.createElement('div'); rz.className = 'xp-win-rz';
      if (mobile) rz.style.display = 'none';
      el.append(tb, body, sb, rz);

      // CSS3DRenderer object (attached ONCE — never reparented!)
      this.cssObj = new CSS3DObject(el);
      cssScene.add(this.cssObj);

      // WebGL FX beveled slab proxy + hole + shadow caster proxy
      this.slabGeo = new THREE.BoxGeometry(1, 1, 14);
      this.slab = new THREE.Mesh(this.slabGeo, slabMat);
      this.hole = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), holeMat);
      this.hole.position.z = 7.5;
      this.fxGrp = new THREE.Group();
      this.fxGrp.add(this.slab, this.hole);
      fxScene.add(this.fxGrp);

      this.shBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 14), shMat);
      this.shBox.castShadow = true;
      shScene.add(this.shBox);

      this.el = el; this.titleEl = titleEl; this.sbEl = sb; this.root = root;
      this.syncPos();

      el.addEventListener('pointerdown', () => focusWin(this));
      tb.addEventListener('pointerdown', (e) => this.startDrag(e));
      tb.addEventListener('dblclick', () => this.toggleMax());
      rz.addEventListener('pointerdown', (e) => this.startResize(e));

      const ctx = {
        ...getCtx(),
        args,
        setTitle: (t) => { this.title = String(t); this.titleEl.textContent = this.title; syncTaskbar(); },
        setStatus: (s) => { this.sbEl.style.display = s ? 'flex' : 'none'; this.sbEl.textContent = s || ''; },
        close: () => this.close(),
        toggleMaximize: () => this.toggleMax(),
        isMaximized: () => this.maximized,
        resize: (w, h) => { this.rect.w = w; this.rect.h = h; this.syncPos(); },
        shield: (on) => setShield(on),
        isMobile: mobile,
        icon: (k, px = 16) => iconImg(k, px),
      };

      try {
        const r = def.mount(root, ctx);
        if (r && typeof r.then === 'function') r.then((x) => { this.inst = x || {}; });
        else this.inst = r || {};
      } catch (err) {
        console.error(`[xp] app ${def.id} error`, err);
        root.innerHTML = `<div style="padding:18px;font-family:var(--font-mono);color:#991b1b">App error: ${String(err.message || err)}</div>`;
      }

      wins.push(this);
      focusWin(this);
      if (onEvent) onEvent('open', this.id);
    }

    syncPos() {
      const vw = innerWidth, vh = innerHeight - 34;
      const r = this.maximized ? { x: 0, y: 0, w: vw, h: vh } : this.rect;
      this.el.style.width = r.w + 'px';
      this.el.style.height = r.h + 'px';
      // CSS3D origin is center of screen (Y up)
      const cx = r.x + r.w / 2 - vw / 2;
      const cy = (innerHeight / 2) - (r.y + r.h / 2);
      const vis = !this.minimized;
      this.cssObj.position.set(cx, cy, 0);
      this.fxGrp.visible = vis && !this.maximized;
      this.fxGrp.position.set(cx, cy, -9);
      this.slab.scale.set(r.w + 6, r.h + 6, 1);
      this.hole.visible = false;
      this.shBox.visible = vis && !this.maximized;
      this.shBox.position.set(cx, cy, -40 + this.z * 0.2);
      this.shBox.scale.set(r.w, r.h, 1);
      if (markShadow) markShadow();
    }

    startDrag(e) {
      if (this.maximized || innerWidth < 768 || e.button !== 0) return;
      focusWin(this); setShield(true);
      const sx = e.clientX, sy = e.clientY, ox = this.rect.x, oy = this.rect.y;
      const move = (ev) => {
        this.rect.x = Math.max(-this.rect.w + 80, Math.min(innerWidth - 80, ox + (ev.clientX - sx)));
        this.rect.y = Math.max(0, Math.min(innerHeight - 64, oy + (ev.clientY - sy)));
        this.syncPos();
      };
      const up = () => { setShield(false); removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    }

    startResize(e) {
      if (this.maximized || innerWidth < 768) return;
      e.stopPropagation(); setShield(true);
      const [mw, mh] = this.def.minSize || [300, 220];
      const sx = e.clientX, sy = e.clientY, ow = this.rect.w, oh = this.rect.h;
      const move = (ev) => {
        this.rect.w = Math.max(mw, ow + (ev.clientX - sx));
        this.rect.h = Math.max(mh, oh + (ev.clientY - sy));
        this.syncPos();
        if (this.inst?.onResize) this.inst.onResize(this.rect.w, this.rect.h);
      };
      const up = () => { setShield(false); removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    }

    toggleMax(force) {
      this.maximized = typeof force === 'boolean' ? force : !this.maximized;
      this.el.classList.toggle('max', this.maximized);
      this.syncPos();
      if (this.inst?.onResize) this.inst.onResize(this.el.clientWidth, this.el.clientHeight);
    }
    minimize() { this.minimized = true; this.el.classList.add('minimized'); this.syncPos(); focusWin([...wins].reverse().find((w) => !w.minimized && w !== this) || null); }
    restore() { this.minimized = false; this.el.classList.remove('minimized'); this.syncPos(); focusWin(this); }
    focus() { focusWin(this); }
    close() {
      if (this.inst?.unmount) { try { this.inst.unmount(); } catch (_) {} }
      const i = wins.indexOf(this); if (i >= 0) wins.splice(i, 1);
      cssScene.remove(this.cssObj); fxScene.remove(this.fxGrp); shScene.remove(this.shBox);
      this.el.remove();
      focusWin([...wins].reverse().find((w) => !w.minimized) || null);
      if (onEvent) onEvent('close', this.id);
    }
  }

  async function open(id, args) {
    const def = await loadApp(id);
    if (def.single !== false) {
      const ex = wins.find((w) => w.id === id);
      if (ex) { ex.restore(); if (args && ex.inst?.onArgs) ex.inst.onArgs(args); return ex; }
    }
    return new Win(def, args);
  }

  addEventListener('resize', () => wins.forEach((w) => w.syncPos()));
  return { open, wins };
}
