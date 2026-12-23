export default {
  id: 'game2048',
  title: '2048',
  icon: 'game2048',
  size: [390, 460],
  minSize: [320, 380],
  single: true,
  mount(root, ctx) {
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;padding:14px;gap:12px;background:#090912;align-items:center';
    root.innerHTML = `
      <div style="display:flex;width:100%;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:12px">
        <span>Score: <b id="g2-s" style="color:#22d3ee">0</b></span>
        <button class="os-btn primary" id="g2-rst" type="button" style="padding:4px 12px">New Game</button>
      </div>
      <div id="g2-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;width:100%;max-width:328px;padding:8px;border-radius:12px;background:#13111f;border:1px solid rgba(168,85,247,.3)"></div>
      <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted)">Arrow keys or WASD to merge tiles</div>
    `;
    const gridEl = root.querySelector('#g2-grid'), sEl = root.querySelector('#g2-s');
    let g, score;
    const PAL = { 0: '#1b182a', 2: '#2e2747', 4: '#3b3061', 8: '#7e22ce', 16: '#a855f7', 32: '#0e7490', 64: '#0891b2', 128: '#d97706', 256: '#f59e0b', 512: '#dc2626', 1024: '#10b981', 2048: '#22d3ee' };

    function addTile() {
      const empties = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!g[r][c]) empties.push([r, c]);
      if (!empties.length) return;
      const [r, c] = empties[Math.floor(Math.random() * empties.length)];
      g[r][c] = Math.random() < 0.9 ? 2 : 4;
    }
    function slide(row) {
      const nz = row.filter(Boolean);
      for (let i = 0; i < nz.length - 1; i++) {
        if (nz[i] === nz[i + 1]) { nz[i] *= 2; score += nz[i]; nz[i + 1] = 0; }
      }
      const out = nz.filter(Boolean);
      while (out.length < 4) out.push(0);
      return out;
    }
    function move(dir) {
      const prev = JSON.stringify(g);
      if (dir === 'l') g = g.map((r) => slide(r));
      if (dir === 'r') g = g.map((r) => slide([...r].reverse()).reverse());
      if (dir === 'u') for (let c = 0; c < 4; c++) { const col = slide(g.map((r) => r[c])); col.forEach((v, r) => g[r][c] = v); }
      if (dir === 'd') for (let c = 0; c < 4; c++) { const col = slide(g.map((r) => r[c]).reverse()).reverse(); col.forEach((v, r) => g[r][c] = v); }
      if (JSON.stringify(g) !== prev) { addTile(); ctx.sound('click'); draw(); }
    }
    function draw() {
      sEl.textContent = String(score);
      gridEl.textContent = '';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const v = g[r][c];
        const d = document.createElement('div');
        d.style.cssText = `height:72px;border-radius:8px;display:grid;place-items:center;font:bold ${v >= 100 ? 18 : 22}px var(--font-display);background:${PAL[v] || '#22d3ee'};color:${v ? '#fff' : 'transparent'};border:1px solid rgba(255,255,255,.06)`;
        d.textContent = v || '';
        gridEl.append(d);
      }
    }
    function reset() { g = Array.from({ length: 4 }, () => [0, 0, 0, 0]); score = 0; addTile(); addTile(); draw(); }
    const onKey = (e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') move('l');
      else if (k === 'arrowright' || k === 'd') move('r');
      else if (k === 'arrowup' || k === 'w') move('u');
      else if (k === 'arrowdown' || k === 's') move('d');
    };
    addEventListener('keydown', onKey);
    root.querySelector('#g2-rst').addEventListener('click', reset);
    reset();
    ctx.setStatus('2048 · Neon Edition');
    return { unmount: () => removeEventListener('keydown', onKey) };
  },
};
