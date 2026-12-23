export default {
  id: 'mines',
  title: 'Mines',
  icon: 'mines',
  size: [390, 460],
  minSize: [320, 380],
  single: true,
  mount(root, ctx) {
    const N = 9, MINES = 10;
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;padding:14px;gap:10px;background:#090912;align-items:center';
    root.innerHTML = `
      <div style="display:flex;width:100%;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:12px">
        <span>Mines: <b id="mn-left" style="color:#f59e0b">${MINES}</b></span>
        <button class="os-btn primary" id="mn-rst" type="button" style="padding:4px 12px">New Game</button>
        <span><b id="mn-t" style="color:#22d3ee">0</b>s</span>
      </div>
      <div id="mn-grid" style="display:grid;grid-template-columns:repeat(${N},1fr);gap:4px;width:100%;max-width:342px"></div>
      <div id="mn-msg" style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted)">Left click reveal · Right click flag</div>
    `;
    const gridEl = root.querySelector('#mn-grid'), leftEl = root.querySelector('#mn-left'), tEl = root.querySelector('#mn-t'), msgEl = root.querySelector('#mn-msg');
    let board, first, over, timer = 0, secs = 0;

    function neighbors(r, c) {
      const out = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nc >= 0 && nr < N && nc < N) out.push([nr, nc]);
      }
      return out;
    }
    function plant(sr, sc) {
      let placed = 0;
      while (placed < MINES) {
        const r = Math.floor(Math.random() * N), c = Math.floor(Math.random() * N);
        if ((r === sr && c === sc) || board[r][c].m) continue;
        board[r][c].m = true; placed++;
      }
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        board[r][c].n = neighbors(r, c).filter(([nr, nc]) => board[nr][nc].m).length;
      }
    }
    function reveal(r, c) {
      const cell = board[r][c];
      if (cell.o || cell.f || over) return;
      if (first) { first = false; plant(r, c); timer = setInterval(() => { secs++; tEl.textContent = String(secs); }, 1000); }
      cell.o = true;
      if (cell.m) {
        over = true; clearInterval(timer); ctx.sound('error');
        board.flat().forEach((x) => { if (x.m) x.o = true; });
        msgEl.textContent = 'Boom! Try again.';
      } else if (cell.n === 0) {
        neighbors(r, c).forEach(([nr, nc]) => reveal(nr, nc));
      }
      if (!over && board.flat().filter((x) => !x.o).length === MINES) {
        over = true; clearInterval(timer); ctx.sound('ding'); msgEl.textContent = `Cleared in ${secs}s!`;
      }
      draw();
    }
    const COLS = ['', '#22d3ee', '#4ade80', '#f59e0b', '#c084fc', '#ef4444', '#38bdf8', '#f472b6', '#fff'];
    function draw() {
      gridEl.textContent = '';
      leftEl.textContent = String(MINES - board.flat().filter((x) => x.f).length);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const cell = board[r][c];
        const b = document.createElement('button');
        b.type = 'button';
        b.style.cssText = `height:34px;border-radius:6px;font:bold 13px monospace;cursor:pointer;border:1px solid ${cell.o ? 'rgba(255,255,255,.06)' : 'rgba(168,85,247,.35)'};background:${cell.o ? (cell.m ? 'rgba(239,68,68,.5)' : '#12121e') : '#1c192c'};color:${cell.m ? '#fff' : (COLS[cell.n] || '#fff')}`;
        b.textContent = cell.o ? (cell.m ? '●' : (cell.n || '')) : (cell.f ? '⚑' : '');
        b.addEventListener('click', () => reveal(r, c));
        b.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!cell.o && !over) { cell.f = !cell.f; draw(); } });
        gridEl.append(b);
      }
    }
    function reset() {
      clearInterval(timer); secs = 0; tEl.textContent = '0'; first = true; over = false;
      msgEl.textContent = 'Left click reveal · Right click flag';
      board = Array.from({ length: N }, () => Array.from({ length: N }, () => ({ m: false, o: false, f: false, n: 0 })));
      draw();
    }
    root.querySelector('#mn-rst').addEventListener('click', reset);
    reset();
    ctx.setStatus('Mines 9×9 · 10 mines');
    return { unmount: () => clearInterval(timer) };
  },
};
