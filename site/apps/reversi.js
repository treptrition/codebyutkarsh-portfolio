export default {
  id: 'reversi', title: 'Reversi', icon: 'reversi', css: false, size: [420, 480], minSize: [340, 400], single: true,
  mount(root, ctx) {
    const N = 8, DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;padding:12px;gap:8px;background:#ece9d8;align-items:center';
    root.innerHTML = `<div style="display:flex;width:100%;justify-content:space-between;align-items:center;font:bold 12px monospace"><span>● <b id="rv-b">2</b> · ○ <b id="rv-w">2</b></span><button class="xp-btn xp-btn-primary" id="rv-r" type="button">New</button><span id="rv-t">Your turn</span></div><div id="rv-g" style="display:grid;grid-template-columns:repeat(8,1fr);gap:2px;background:#0f3e1d;padding:4px;border:3px inset #fff;width:100%;max-width:340px"></div>`;
    const gEl = root.querySelector('#rv-g'), bEl = root.querySelector('#rv-b'), wEl = root.querySelector('#rv-w'), tEl = root.querySelector('#rv-t');
    let B;
    const flips = (r, c, p) => {
      if (B[r][c]) return [];
      const all = [];
      for (const [dr, dc] of DIRS) {
        let nr = r + dr, nc = c + dc, run = [];
        while (nr >= 0 && nr < N && nc >= 0 && nc < N && B[nr][nc] === -p) { run.push([nr, nc]); nr += dr; nc += dc; }
        if (run.length && nr >= 0 && nr < N && nc >= 0 && nc < N && B[nr][nc] === p) all.push(...run);
      }
      return all;
    };
    function ai() {
      let best = null, bv = -1;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const f = flips(r, c, -1);
        const corner = (r === 0 || r === 7) && (c === 0 || c === 7) ? 10 : 0;
        if (f.length && f.length + corner > bv) { bv = f.length + corner; best = [r, c, f]; }
      }
      if (best) { B[best[0]][best[1]] = -1; best[2].forEach(([r, c]) => B[r][c] = -1); ctx.sound('click'); }
      tEl.textContent = 'Your turn'; draw();
    }
    function play(r, c) {
      const f = flips(r, c, 1); if (!f.length) return;
      B[r][c] = 1; f.forEach(([fr, fc]) => B[fr][fc] = 1); ctx.sound('ding'); tEl.textContent = 'Thinking…'; draw();
      setTimeout(ai, 320);
    }
    function draw() {
      gEl.textContent = ''; let bc = 0, wc = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (B[r][c] === 1) bc++; if (B[r][c] === -1) wc++;
        const cell = document.createElement('button'); cell.type = 'button';
        cell.style.cssText = 'height:38px;background:#1d7a3c;border:1px solid #13572a;display:grid;place-items:center;cursor:pointer;padding:0';
        if (B[r][c]) { const d = document.createElement('span'); d.style.cssText = `width:28px;height:28px;border-radius:50%;background:${B[r][c] === 1 ? '#111' : '#fff'};box-shadow:0 2px 4px rgba(0,0,0,0.4)`; cell.append(d); }
        cell.addEventListener('click', () => play(r, c));
        gEl.append(cell);
      }
      bEl.textContent = String(bc); wEl.textContent = String(wc);
    }
    function reset() { B = Array.from({ length: N }, () => Array(N).fill(0)); B[3][3] = -1; B[4][4] = -1; B[3][4] = 1; B[4][3] = 1; tEl.textContent = 'Your turn'; draw(); }
    root.querySelector('#rv-r').addEventListener('click', reset); reset();
    ctx.setStatus('Reversi · Play as Black');
  },
};
