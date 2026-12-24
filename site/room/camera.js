// Interactive digital camera rear-LCD gallery for Utkarsh's @pixel_boon photography.
// Supports smooth zoom (wheel, pinch, double-click, +/- buttons), drag-to-pan, swipe/arrow/filmstrip navigation, and grid contact sheet.

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

export function createCameraViewer({ onOpen, onClose } = {}) {
  const root = document.getElementById('cam');
  const body = document.getElementById('cam-body');
  const stage = document.getElementById('cam-stage');
  const img = document.getElementById('cam-img');
  const strip = document.getElementById('cam-strip');
  const grid = document.getElementById('cam-grid');
  const countEl = document.getElementById('cam-count');
  const fileEl = document.getElementById('cam-file');
  const resEl = document.getElementById('cam-res');
  const zoomEl = document.getElementById('cam-zoom');
  const btnGrid = document.getElementById('cam-btn-grid');
  const btnHud = document.getElementById('cam-btn-hud');
  const btnReset = document.getElementById('cam-btn-reset');

  let photos = [];
  let loaded = false;
  let loadingP = null;
  let idx = 0;
  let open = false;
  let gridMode = false;
  let hudOn = true;

  // View transform state
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let wheelTimer = 0;
  let drag = null;
  let swipe = null;
  const pointers = new Map();
  let pinch = null;
  let lastTap = 0;
  let audioCtx = null;

  function tick(freq = 1200, dur = 0.022, gain = 0.028) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(gain, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + dur + 0.01);
    } catch (_) {}
  }

  function loadManifest() {
    if (loaded) return Promise.resolve(photos);
    if (!loadingP) {
      loadingP = fetch('/room/photos/manifest.json')
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
        .then((d) => {
          photos = Array.isArray(d?.photos) ? d.photos : [];
          loaded = true;
          buildThumbs();
          return photos;
        })
        .catch(() => {
          loadingP = null;
          return [];
        });
    }
    return loadingP;
  }

  let thumbBtns = [];
  let gridBtns = [];
  function buildThumbs() {
    strip.textContent = '';
    grid.textContent = '';
    thumbBtns = [];
    gridBtns = [];
    photos.forEach((p, i) => {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.className = 'cam-th';
      tb.setAttribute('aria-label', `Photo ${i + 1} of ${photos.length}`);
      const ti = document.createElement('img');
      ti.src = p.thumb;
      ti.alt = p.id;
      ti.loading = 'lazy';
      ti.decoding = 'async';
      tb.append(ti);
      tb.addEventListener('click', (e) => { e.stopPropagation(); show(i, true); });
      strip.append(tb);
      thumbBtns.push(tb);

      const gb = document.createElement('button');
      gb.type = 'button';
      gb.className = 'cam-gtile';
      gb.setAttribute('aria-label', `Open ${p.id}`);
      const gi = document.createElement('img');
      gi.src = p.thumb;
      gi.alt = p.id;
      gi.loading = 'lazy';
      gi.decoding = 'async';
      const num = document.createElement('span');
      num.textContent = String(i + 1).padStart(2, '0');
      gb.append(gi, num);
      gb.addEventListener('click', (e) => {
        e.stopPropagation();
        setGrid(false);
        show(i, true);
      });
      grid.append(gb);
      gridBtns.push(gb);
    });
  }

  function clampPan() {
    if (scale <= 1.001) { tx = 0; ty = 0; return; }
    const sr = stage.getBoundingClientRect();
    const bw = img.offsetWidth || sr.width;
    const bh = img.offsetHeight || sr.height;
    const maxX = Math.max(0, (bw * scale - sr.width) / 2 + 24);
    const maxY = Math.max(0, (bh * scale - sr.height) / 2 + 24);
    tx = Math.max(-maxX, Math.min(maxX, tx));
    ty = Math.max(-maxY, Math.min(maxY, ty));
  }

  function applyTransform() {
    clampPan();
    img.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    const isZoomed = scale > 1.02;
    stage.classList.toggle('zoomed', isZoomed);
    const label = `${scale.toFixed(1)}×`;
    zoomEl.textContent = label;
    btnReset.textContent = isZoomed ? label : '1.0×';
  }

  function setZoom(next, clientX, clientY, smooth = true) {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next));
    if (Math.abs(clamped - scale) < 0.001 && clamped === scale) return;
    if (!smooth) {
      stage.classList.add('wheeling');
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => stage.classList.remove('wheeling'), 140);
    }
    if (clamped <= 1.01) {
      scale = 1;
      tx = 0;
      ty = 0;
    } else if (clientX != null && clientY != null) {
      const r = stage.getBoundingClientRect();
      const ox = clientX - (r.left + r.width / 2);
      const oy = clientY - (r.top + r.height / 2);
      const k = clamped / scale;
      tx = ox - (ox - tx) * k;
      ty = oy - (oy - ty) * k;
      scale = clamped;
    } else {
      const k = clamped / scale;
      tx *= k;
      ty *= k;
      scale = clamped;
    }
    applyTransform();
  }

  function resetZoom() {
    scale = 1;
    tx = 0;
    ty = 0;
    applyTransform();
  }

  function preloadAround(i) {
    if (!photos.length) return;
    [-1, 1, 2].forEach((d) => {
      const p = photos[(i + d + photos.length) % photos.length];
      if (p) { const im = new Image(); im.src = p.src; }
    });
  }

  function show(i, withSound = false) {
    if (!photos.length) return;
    idx = (i + photos.length) % photos.length;
    const p = photos[idx];
    if (withSound) tick(1100, 0.02, 0.025);
    resetZoom();
    img.classList.add('loading');
    const nextSrc = p.src;
    img.onload = () => { if (img.getAttribute('src') === nextSrc) img.classList.remove('loading'); applyTransform(); };
    img.onerror = () => img.classList.remove('loading');
    img.src = nextSrc;
    img.alt = `@pixel_boon photograph ${idx + 1}`;
    if (img.complete && img.naturalWidth) img.classList.remove('loading');
    countEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`;
    fileEl.textContent = p.id;
    resEl.textContent = `${p.w}×${p.h}`;
    thumbBtns.forEach((b, k) => b.classList.toggle('active', k === idx));
    gridBtns.forEach((b, k) => b.classList.toggle('active', k === idx));
    const activeThumb = thumbBtns[idx];
    if (activeThumb) activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    preloadAround(idx);
  }

  function setGrid(on) {
    gridMode = on;
    body.classList.toggle('grid-mode', on);
    btnGrid.classList.toggle('on', on);
    tick(on ? 880 : 1320, 0.02, 0.02);
  }

  function toggleHud() {
    hudOn = !hudOn;
    body.classList.toggle('hud-off', !hudOn);
    btnHud.classList.toggle('on', hudOn);
    tick(1000, 0.018, 0.02);
  }

  function openViewer(startIdx = 0) {
    open = true;
    root.classList.add('on');
    tick(620, 0.035, 0.035);
    if (onOpen) onOpen();
    loadManifest().then((list) => {
      if (!open) return;
      if (!list.length) {
        fileEl.textContent = 'NO CARD';
        countEl.textContent = '00 / 00';
        return;
      }
      show(startIdx, false);
    });
  }

  function closeViewer() {
    if (!open) return;
    open = false;
    setGrid(false);
    resetZoom();
    root.classList.remove('on');
    tick(420, 0.03, 0.025);
    if (onClose) onClose();
  }

  // ---- buttons
  const stopAnd = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  };
  stopAnd('cam-close', closeViewer);
  stopAnd('cam-prev', () => { setGrid(false); show(idx - 1, true); });
  stopAnd('cam-next', () => { setGrid(false); show(idx + 1, true); });
  stopAnd('cam-edge-prev', () => show(idx - 1, true));
  stopAnd('cam-edge-next', () => show(idx + 1, true));
  stopAnd('cam-zin', () => { if (gridMode) setGrid(false); setZoom(scale + 0.55); tick(1400, 0.016, 0.018); });
  stopAnd('cam-zout', () => { setZoom(scale - 0.55); tick(900, 0.016, 0.018); });
  stopAnd('cam-btn-reset', () => { resetZoom(); tick(1050, 0.016, 0.018); });
  stopAnd('cam-btn-grid', () => setGrid(!gridMode));
  stopAnd('cam-btn-hud', toggleHud);

  root.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target === root) closeViewer();
  });

  // ---- wheel zoom at pointer
  stage.addEventListener('wheel', (e) => {
    if (!open || gridMode) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoom(scale * factor, e.clientX, e.clientY, false);
  }, { passive: false });

  // ---- pointer drag (pan when zoomed, swipe when 1×), double-tap zoom, pinch zoom
  stage.addEventListener('pointerdown', (e) => {
    if (!open || gridMode || e.target.closest('button')) return;
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = {
        dist: Math.hypot(b.x - a.x, b.y - a.y),
        scale,
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
      };
      drag = null;
      swipe = null;
      return;
    }

    const now = performance.now();
    if (now - lastTap < 280) {
      lastTap = 0;
      if (scale > 1.05) resetZoom();
      else setZoom(2.4, e.clientX, e.clientY, true);
      tick(scale > 1.05 ? 1450 : 950, 0.018, 0.02);
      return;
    }
    lastTap = now;

    if (scale > 1.02) {
      drag = { sx: e.clientX, sy: e.clientY, tx, ty };
      stage.classList.add('dragging');
    } else {
      swipe = { sx: e.clientX, sy: e.clientY };
    }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (pinch.dist > 10) setZoom(pinch.scale * (d / pinch.dist), (a.x + b.x) / 2, (a.y + b.y) / 2, false);
      return;
    }
    if (drag) {
      tx = drag.tx + (e.clientX - drag.sx);
      ty = drag.ty + (e.clientY - drag.sy);
      applyTransform();
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag) {
      drag = null;
      stage.classList.remove('dragging');
    }
    if (swipe) {
      const dx = e.clientX - swipe.sx;
      const dy = e.clientY - swipe.sy;
      swipe = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) show(idx + 1, true);
        else show(idx - 1, true);
      }
    }
  }
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  window.addEventListener('resize', () => { if (open) applyTransform(); });

  return {
    get isOpen() { return open; },
    open: openViewer,
    close: closeViewer,
    warm() { loadManifest().catch(() => {}); },
    handleKey(e) {
      if (!open) return false;
      if (e.key === 'Escape') {
        if (gridMode) setGrid(false);
        else closeViewer();
        return true;
      }
      if (e.key === 'ArrowLeft') { if (gridMode) setGrid(false); show(idx - 1, true); return true; }
      if (e.key === 'ArrowRight') { if (gridMode) setGrid(false); show(idx + 1, true); return true; }
      if (e.key === '+' || e.key === '=') { setZoom(scale + 0.5); return true; }
      if (e.key === '-' || e.key === '_') { setZoom(scale - 0.5); return true; }
      if (e.key === '0') { resetZoom(); return true; }
      if (e.key.toLowerCase() === 'g') { setGrid(!gridMode); return true; }
      if (e.key.toLowerCase() === 'h') { toggleHud(); return true; }
      return false;
    },
  };
}
