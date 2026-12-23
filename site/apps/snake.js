export default {
  id: 'snake', title: 'Grass Snake', icon: 'snake', css: false, size: [480, 480], minSize: [320, 340], single: true,
  mount(root, ctx) {
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;background:#ece9d8;align-items:center;padding:10px;gap:8px';
    root.innerHTML = `<div style="display:flex;width:100%;justify-content:space-between;align-items:center;font:bold 12px monospace"><span>Score: <b id="sn-s" style="color:#003399">0</b></span><button class="xp-btn xp-btn-primary" id="sn-go" type="button">Start</button></div><canvas id="sn-cv" width="420" height="380" style="border:2px inset #aca899;background:#2f7d22;max-width:100%;height:auto"></canvas><div style="font-size:11px;color:#374151">Arrow keys or WASD</div>`;
    const cv = root.querySelector('#sn-cv'), g = cv.getContext('2d'), sEl = root.querySelector('#sn-s');
    const W = 21, H = 19, CS = 20;
    let snake, dir, food, score, t = 0, alive = false;
    const spawn = () => { do { food = { x: Math.random() * W | 0, y: Math.random() * H | 0 }; } while (snake.some((s) => s.x === food.x && s.y === food.y)); };
    function draw() {
      g.fillStyle = '#2d7d20'; g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = '#369026'; for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if ((x + y) % 2 === 0) g.fillRect(x * CS, y * CS, CS, CS);
      g.fillStyle = '#ef4444'; g.beginPath(); g.arc(food.x * CS + 10, food.y * CS + 10, 7, 0, Math.PI * 2); g.fill();
      snake.forEach((s, i) => { g.fillStyle = i ? '#bef264' : '#facc15'; g.fillRect(s.x * CS + 2, s.y * CS + 2, CS - 4, CS - 4); });
    }
    function start() {
      clearInterval(t); snake = [{ x: 10, y: 9 }, { x: 9, y: 9 }]; dir = { x: 1, y: 0 }; score = 0; sEl.textContent = '0'; alive = true; spawn(); draw();
      t = setInterval(() => {
        if (!alive) return;
        const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        if (h.x < 0 || h.y < 0 || h.x >= W || h.y >= H || snake.some((s) => s.x === h.x && s.y === h.y)) { alive = false; clearInterval(t); ctx.sound('error'); return ctx.toast(`Game over! Score: ${score}`); }
        snake.unshift(h);
        if (h.x === food.x && h.y === food.y) { score += 10; sEl.textContent = String(score); ctx.sound('ding'); spawn(); } else snake.pop();
        draw();
      }, 115);
    }
    const kd = (e) => { const k = e.key.toLowerCase(); if ((k === 'arrowup' || k === 'w') && dir.y !== 1) dir = { x: 0, y: -1 }; else if ((k === 'arrowdown' || k === 's') && dir.y !== -1) dir = { x: 0, y: 1 }; else if ((k === 'arrowleft' || k === 'a') && dir.x !== 1) dir = { x: -1, y: 0 }; else if ((k === 'arrowright' || k === 'd') && dir.x !== -1) dir = { x: 1, y: 0 }; };
    addEventListener('keydown', kd); root.querySelector('#sn-go').addEventListener('click', start); start();
    ctx.setStatus('Grass Snake · Classic');
    return { unmount: () => { clearInterval(t); removeEventListener('keydown', kd); } };
  },
};
