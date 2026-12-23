export default {
  id: 'breakout',
  title: 'Retro Breakout',
  icon: 'breakout',
  size: [540, 470],
  minSize: [340, 320],
  single: true,
  mount(root, ctx) {
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;padding:12px;gap:10px;background:#08080f;align-items:center';
    root.innerHTML = `
      <div style="display:flex;width:100%;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:12px">
        <span>Score: <b id="bk-s" style="color:#22d3ee">0</b> · Lives: <b id="bk-l" style="color:#f59e0b">3</b></span>
        <button class="os-btn primary" id="bk-go" type="button" style="padding:4px 12px">Start / Reset</button>
      </div>
      <canvas id="bk-cv" width="480" height="360" style="border:1px solid rgba(168,85,247,.4);border-radius:10px;background:#0a0a12;max-width:100%;height:auto;cursor:none"></canvas>
      <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted)">Move mouse or touch over the arena to control the paddle</div>
    `;
    const cv = root.querySelector('#bk-cv'), g = cv.getContext('2d');
    const sEl = root.querySelector('#bk-s'), lEl = root.querySelector('#bk-l');
    const ROWS = 5, COLS = 8, BW = 52, BH = 18, GAP = 6, OX = 14, OY = 38;
    const COLORS = ['#ef4444', '#f59e0b', '#a855f7', '#22d3ee', '#4ade80'];
    let bricks, padX, ball, score, lives, raf = 0, running = false;

    function reset() {
      cancelAnimationFrame(raf);
      bricks = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        bricks.push({ x: OX + c * (BW + GAP), y: OY + r * (BH + GAP), on: true, c: COLORS[r] });
      }
      padX = cv.width / 2 - 42;
      ball = { x: cv.width / 2, y: 260, vx: 3.1, vy: -3.2 };
      score = 0; lives = 3; sEl.textContent = '0'; lEl.textContent = '3';
      running = true; loop();
    }
    function loop() {
      if (!running) return;
      g.fillStyle = '#090912'; g.fillRect(0, 0, cv.width, cv.height);
      ball.x += ball.vx; ball.y += ball.vy;
      if (ball.x < 7 || ball.x > cv.width - 7) ball.vx *= -1;
      if (ball.y < 7) ball.vy *= -1;
      if (ball.y > cv.height - 28 && ball.y < cv.height - 14 && ball.x > padX - 6 && ball.x < padX + 90) {
        ball.vy = -Math.abs(ball.vy);
        ball.vx += (ball.x - (padX + 42)) * 0.06;
        ctx.sound('click');
      }
      if (ball.y > cv.height) {
        lives--; lEl.textContent = String(lives);
        if (lives <= 0) { running = false; ctx.sound('error'); }
        else { ball.x = cv.width / 2; ball.y = 260; ball.vy = -3.2; ball.vx = 3.0; }
      }
      for (const b of bricks) {
        if (!b.on) continue;
        if (ball.x > b.x && ball.x < b.x + BW && ball.y > b.y && ball.y < b.y + BH) {
          b.on = false; ball.vy *= -1; score += 10; sEl.textContent = String(score); ctx.sound('ding');
        }
        if (b.on) { g.fillStyle = b.c; g.fillRect(b.x, b.y, BW, BH); }
      }
      if (!bricks.some((b) => b.on)) { running = false; ctx.sound('ding'); }
      g.fillStyle = '#e2e0f4'; g.fillRect(padX, cv.height - 24, 84, 10);
      g.fillStyle = '#22d3ee'; g.beginPath(); g.arc(ball.x, ball.y, 7, 0, Math.PI * 2); g.fill();
      if (!running) {
        g.fillStyle = 'rgba(6,6,12,.72)'; g.fillRect(0, 0, cv.width, cv.height);
        g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center';
        g.fillText(lives > 0 ? `You Win! Score ${score}` : `Game Over — ${score}`, cv.width / 2, cv.height / 2);
        return;
      }
      raf = requestAnimationFrame(loop);
    }
    const move = (clientX) => {
      const r = cv.getBoundingClientRect();
      const x = ((clientX - r.left) / r.width) * cv.width;
      padX = Math.max(0, Math.min(cv.width - 84, x - 42));
    };
    cv.addEventListener('pointermove', (e) => move(e.clientX));
    root.querySelector('#bk-go').addEventListener('click', reset);
    // Initial preview frame
    g.fillStyle = '#090912'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center';
    g.fillText('Press Start to Play', cv.width / 2, cv.height / 2);
    ctx.setStatus('Retro Breakout');
    return { unmount: () => cancelAnimationFrame(raf) };
  },
};
