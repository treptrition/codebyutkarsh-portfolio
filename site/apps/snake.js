export default {
  id: 'snake',
  title: 'Neon Topographic Snake',
  icon: 'snake',
  size: [520, 520],
  minSize: [320, 340],
  single: true,
  mount(root, ctx) {
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;background:#08080f;align-items:center;padding:12px;gap:10px';
    root.innerHTML = `
      <div style="display:flex;width:100%;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:12px">
        <span>Score: <b id="sn-s" style="color:#22d3ee">0</b> · Best: <b id="sn-b" style="color:#f59e0b">0</b></span>
        <button class="os-btn primary" id="sn-go" type="button" style="padding:4px 12px">Start / Restart</button>
      </div>
      <canvas id="sn-cv" width="440" height="400" style="border:1px solid rgba(168,85,247,.4);border-radius:10px;background:#0a0a12;max-width:100%;height:auto"></canvas>
      <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted)">Arrow keys or WASD · click Restart after game over</div>
    `;
    const cv = root.querySelector('#sn-cv'), g = cv.getContext('2d');
    const scoreEl = root.querySelector('#sn-s'), bestEl = root.querySelector('#sn-b');
    const N = 22, CS = 20;
    let best = Number(localStorage.getItem('ut.snake.best') || 0); bestEl.textContent = String(best);
    let snake, dir, nextDir, food, score, timer = 0, alive = false;

    function spawnFood() {
      do { food = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * 20) }; }
      while (snake.some((s) => s.x === food.x && s.y === food.y));
    }
    function draw() {
      g.fillStyle = '#090912'; g.fillRect(0, 0, cv.width, cv.height);
      g.strokeStyle = 'rgba(168,85,247,.07)'; g.lineWidth = 1;
      for (let i = 0; i <= N; i++) { g.beginPath(); g.moveTo(i * CS, 0); g.lineTo(i * CS, cv.height); g.stroke(); }
      for (let j = 0; j <= 20; j++) { g.beginPath(); g.moveTo(0, j * CS); g.lineTo(cv.width, j * CS); g.stroke(); }
      if (food) {
        g.fillStyle = '#f59e0b'; g.shadowColor = '#f59e0b'; g.shadowBlur = 12;
        g.beginPath(); g.arc(food.x * CS + CS / 2, food.y * CS + CS / 2, 7, 0, Math.PI * 2); g.fill();
        g.shadowBlur = 0;
      }
      snake.forEach((s, i) => {
        g.fillStyle = i === 0 ? '#22d3ee' : `hsl(${265 - i * 2}, 85%, ${62 - Math.min(25, i)}%)`;
        g.fillRect(s.x * CS + 2, s.y * CS + 2, CS - 4, CS - 4);
      });
      if (!alive) {
        g.fillStyle = 'rgba(6,6,12,.68)'; g.fillRect(0, 0, cv.width, cv.height);
        g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center';
        g.fillText(score > 0 ? `Game Over — ${score}` : 'Press Start', cv.width / 2, cv.height / 2);
      }
    }
    function tick() {
      if (!alive) return;
      dir = nextDir;
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= 20 || snake.some((s) => s.x === head.x && s.y === head.y)) {
        alive = false; clearInterval(timer); ctx.sound('error');
        if (score > best) { best = score; bestEl.textContent = String(best); try { localStorage.setItem('ut.snake.best', String(best)); } catch (_) {} }
        return draw();
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) { score += 10; scoreEl.textContent = String(score); ctx.sound('ding'); spawnFood(); }
      else snake.pop();
      draw();
    }
    function start() {
      clearInterval(timer);
      snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
      dir = nextDir = { x: 1, y: 0 }; score = 0; scoreEl.textContent = '0'; alive = true;
      spawnFood(); draw();
      timer = setInterval(tick, 115);
    }
    const onKey = (e) => {
      const k = e.key.toLowerCase();
      if ((k === 'arrowup' || k === 'w') && dir.y === 0) nextDir = { x: 0, y: -1 };
      else if ((k === 'arrowdown' || k === 's') && dir.y === 0) nextDir = { x: 0, y: 1 };
      else if ((k === 'arrowleft' || k === 'a') && dir.x === 0) nextDir = { x: -1, y: 0 };
      else if ((k === 'arrowright' || k === 'd') && dir.x === 0) nextDir = { x: 1, y: 0 };
    };
    addEventListener('keydown', onKey);
    root.querySelector('#sn-go').addEventListener('click', start);
    snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }]; score = 0; draw();
    ctx.setStatus('Neon Topographic Snake');
    return { unmount: () => { clearInterval(timer); removeEventListener('keydown', onKey); } };
  },
};
