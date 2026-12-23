export default {
  id: 'pinball', title: 'Space Pinball', icon: 'pinball', css: false, size: [400, 588], minSize: [340, 460], single: true,
  mount(root, ctx) {
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;background:#0b1024;color:#fff;align-items:center;padding:8px;gap:6px';
    root.innerHTML = `<div style="display:flex;width:100%;justify-content:space-between;align-items:center;font:bold 13px monospace"><span>SCORE: <b id="pb-s" style="color:#facc15">0</b></span><button class="xp-btn xp-btn-primary" id="pb-go" type="button">Launch</button><span>BALLS: <b id="pb-b" style="color:#38bdf8">3</b></span></div><canvas id="pb-cv" width="340" height="460" style="border:2px solid #3b82f6;border-radius:8px;background:#090d20;max-width:100%;height:auto"></canvas><div style="font-size:10.5px;color:#cbd5e1">A / ← Left Flipper · D / → Right Flipper · Space Launch</div>`;
    const cv = root.querySelector('#pb-cv'), g = cv.getContext('2d'), sEl = root.querySelector('#pb-s'), bEl = root.querySelector('#pb-b');
    const bumpers = [{ x: 110, y: 120, r: 22, c: '#ef4444' }, { x: 230, y: 120, r: 22, c: '#3b82f6' }, { x: 170, y: 195, r: 24, c: '#facc15' }, { x: 95, y: 245, r: 16, c: '#a855f7' }, { x: 245, y: 245, r: 16, c: '#22c55e' }];
    let ball = { x: 315, y: 400, vx: 0, vy: 0 }, score = 0, balls = 3, flL = false, flR = false, raf = 0, alive = true;
    function launch() {
      if (ball.y > 445 || (Math.abs(ball.vx) < 0.2 && ball.y > 380)) {
        ball = { x: 170 + (Math.random() - 0.5) * 40, y: 340, vx: (Math.random() - 0.5) * 5, vy: -10.5 };
        ctx.sound('open');
      }
    }
    function step() {
      if (!alive) return;
      raf = requestAnimationFrame(step);
      ball.vy += 0.22; ball.x += ball.vx; ball.y += ball.vy;
      if (ball.x < 14) { ball.x = 14; ball.vx = Math.abs(ball.vx) * 0.9; }
      if (ball.x > 326) { ball.x = 326; ball.vx = -Math.abs(ball.vx) * 0.9; }
      if (ball.y < 14) { ball.y = 14; ball.vy = Math.abs(ball.vy) * 0.9; }
      for (const b of bumpers) {
        const dx = ball.x - b.x, dy = ball.y - b.y, d = Math.hypot(dx, dy);
        if (d < b.r + 9) {
          const nx = dx / (d || 1), ny = dy / (d || 1);
          ball.x = b.x + nx * (b.r + 10); ball.y = b.y + ny * (b.r + 10);
          ball.vx = nx * 7.2; ball.vy = ny * 7.2;
          score += 100; sEl.textContent = String(score); ctx.sound('ding');
        }
      }
      // Flippers zone
      if (ball.y > 400 && ball.y < 424) {
        if (ball.x > 65 && ball.x < 155 && flL && ball.vy > 0) { ball.vy = -10.5; ball.vx = 2.4 + (ball.x - 110) * 0.08; ctx.sound('click'); }
        if (ball.x > 185 && ball.x < 275 && flR && ball.vy > 0) { ball.vy = -10.5; ball.vx = -2.4 + (ball.x - 230) * 0.08; ctx.sound('click'); }
      }
      if (ball.y > 470) {
        balls--; bEl.textContent = String(Math.max(0, balls));
        if (balls <= 0) { balls = 3; score = 0; sEl.textContent = '0'; bEl.textContent = '3'; ctx.toast('Game over — reset!'); }
        ball = { x: 170, y: 40, vx: (Math.random() - 0.5) * 4, vy: 2 };
      }
      // Draw
      g.fillStyle = '#090d20'; g.fillRect(0, 0, cv.width, cv.height);
      g.strokeStyle = 'rgba(96,165,250,0.12)'; for (let y = 0; y < 460; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(340, y); g.stroke(); }
      bumpers.forEach((b) => { g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); });
      // Flippers
      g.strokeStyle = '#f8fafc'; g.lineWidth = 10; g.lineCap = 'round';
      g.beginPath(); g.moveTo(72, 412); g.lineTo(148, flL ? 386 : 422); g.stroke();
      g.beginPath(); g.moveTo(268, 412); g.lineTo(192, flR ? 386 : 422); g.stroke();
      // Ball
      g.fillStyle = '#e2e8f0'; g.beginPath(); g.arc(ball.x, ball.y, 9, 0, Math.PI * 2); g.fill();
    }
    const kd = (e) => { if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') flL = true; if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') flR = true; if (e.code === 'Space') launch(); };
    const ku = (e) => { if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') flL = false; if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') flR = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    root.querySelector('#pb-go').addEventListener('click', launch);
    ball = { x: 170, y: 280, vx: 3.5, vy: -8.5 }; step();
    ctx.setStatus('Space Pinball · Retro Physics');
    return { unmount: () => { alive = false; cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); } };
  },
};
