export default {
  id: 'mines', title: 'Mines', icon: 'mines', css: false, size: [360, 460], minSize: [320, 400], single: true,
  mount(root, ctx) {
    const N = 9, M = 10;
    const COLS = ['', '#0000ff', '#008000', '#ff0000', '#000080', '#800000', '#008080', '#000', '#808080'];
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;padding:12px;gap:8px;background:#ece9d8;align-items:center';
    root.innerHTML = `<div style="display:flex;width:100%;justify-content:space-between;align-items:center;padding:5px 10px;background:#c0c0c0;border:2px inset #fff;font:bold 13px monospace"><span>💣 <b id="m-l" style="color:#b91c1c">${M}</b></span><button class="xp-btn xp-btn-primary" id="m-r" type="button">New</button><span><b id="m-t" style="color:#003399">0</b>s</span></div><div id="m-g" style="display:grid;grid-template-columns:repeat(${N},1fr);gap:1px;padding:4px;background:#c0c0c0;border:3px inset #fff;width:100%;max-width:320px"></div><div id="m-msg" style="font-size:11px;color:#374151">Left click reveal · Right click flag</div>`;
    const gEl = root.querySelector('#m-g'), lEl = root.querySelector('#m-l'), tEl = root.querySelector('#m-t'), msg = root.querySelector('#m-msg');
    let board, first, over, timer = 0, secs = 0;
    const nbrs = (r, c) => { const o = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && r + dr >= 0 && r + dr < N && c + dc >= 0 && c + dc < N) o.push([r + dr, c + dc]); return o; };
    function seed(sr, sc) {
      let placed = 0;
      while (placed < M) { const r = Math.random() * N | 0, c = Math.random() * N | 0; if ((Math.abs(r - sr) <= 1 && Math.abs(c - sc) <= 1) || board[r][c].m) continue; board[r][c].m = true; placed++; }
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) board[r][c].n = nbrs(r, c).filter(([nr, nc]) => board[nr][nc].m).length;
    }
    function reveal(r, c) {
      const cell = board[r][c]; if (over || cell.o || cell.f) return;
      if (first) { first = false; seed(r, c); timer = setInterval(() => { tEl.textContent = String(++secs); }, 1000); }
      cell.o = true;
      if (cell.m) { over = true; clearInterval(timer); board.flat().forEach((x) => { if (x.m) x.o = true; }); ctx.sound('error'); msg.textContent = 'Boom! Try again.'; }
      else if (cell.n === 0) nbrs(r, c).forEach(([nr, nc]) => reveal(nr, nc));
      else ctx.sound('click');
      if (!over && board.flat().filter((x) => !x.o).length === M) { over = true; clearInterval(timer); ctx.sound('ding'); msg.textContent = `Cleared in ${secs}s!`; }
      draw();
    }
    function draw() {
      gEl.textContent = ''; lEl.textContent = String(M - board.flat().filter((x) => x.f).length);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const cell = board[r][c], b = document.createElement('button'); b.type = 'button';
        b.style.cssText = `height:31px;font:bold 13px Tahoma,sans-serif;cursor:pointer;border:${cell.o ? '1px solid #999' : '2px outset #fff'};background:${cell.o ? (cell.m ? '#ef4444' : '#d8d8d8') : '#c0c0c0'};color:${cell.m ? '#fff' : (cell.f ? '#dc2626' : (COLS[cell.n] || '#111'))}`;
        b.textContent = cell.o ? (cell.m ? '●' : (cell.n || '')) : (cell.f ? '⚑' : '');
        b.addEventListener('click', () => reveal(r, c));
        b.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!cell.o && !over) { cell.f = !cell.f; draw(); } });
        gEl.append(b);
      }
    }
    function reset() { clearInterval(timer); secs = 0; tEl.textContent = '0'; first = true; over = false; msg.textContent = 'Left click reveal · Right click flag'; board = Array.from({ length: N }, () => Array.from({ length: N }, () => ({ m: false, o: false, f: false, n: 0 }))); draw(); }
    root.querySelector('#m-r').addEventListener('click', reset); reset();
    ctx.setStatus('Mines 9×9 · 10 mines');
    return { unmount: () => clearInterval(timer) };
  },
};
