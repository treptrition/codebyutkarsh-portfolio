export default {
  id: 'sketch',
  title: 'Paint',
  icon: 'sketch',
  size: [720, 480],
  minSize: [340, 260],
  single: true,
  mount(root, ctx) {
    const colors = ['#000000', '#0054e3', '#dc2626', '#16a34a', '#f59e0b', '#7c3aed', '#ffffff'];
    root.innerHTML = `
      <div class="sk-bar">
        ${colors.map((c, i) => `<button type="button" class="sk-sw${i === 1 ? ' on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}
        <label style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);display:flex;align-items:center;gap:6px">
          Size <input id="sk-sz" type="range" min="2" max="24" value="4" style="width:80px">
        </label>
        <button class="os-btn" id="sk-clr" type="button" style="margin-left:auto;padding:4px 10px">Clear</button>
        <button class="os-btn primary" id="sk-save" type="button" style="padding:4px 10px">Save PNG</button>
      </div>
      <div class="sk-wrap"><canvas id="sk-cv"></canvas></div>
    `;
    const cv = root.querySelector('#sk-cv');
    const g = cv.getContext('2d');
    let color = colors[0], size = 4, drawing = false;

    function fit() {
      const w = root.querySelector('.sk-wrap').clientWidth || 700;
      const h = root.querySelector('.sk-wrap').clientHeight || 400;
      const snap = cv.width && cv.height ? cv.toDataURL() : null;
      cv.width = w; cv.height = h;
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      if (snap) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0); im.src = snap; }
    }
    setTimeout(fit, 30);

    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', (e) => {
      drawing = true; cv.setPointerCapture(e.pointerId);
      const [x, y] = pos(e); g.beginPath(); g.moveTo(x, y);
      g.strokeStyle = color; g.lineWidth = size; g.lineCap = 'round'; g.lineJoin = 'round';
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const [x, y] = pos(e); g.lineTo(x, y); g.stroke();
    });
    const end = () => { drawing = false; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

    root.querySelectorAll('.sk-sw').forEach((s) => s.addEventListener('click', () => {
      root.querySelectorAll('.sk-sw').forEach((x) => x.classList.remove('on'));
      s.classList.add('on'); color = s.dataset.c;
    }));
    root.querySelector('#sk-sz').addEventListener('input', (e) => { size = Number(e.target.value); });
    root.querySelector('#sk-clr').addEventListener('click', () => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); });
    root.querySelector('#sk-save').addEventListener('click', () => {
      const a = document.createElement('a'); a.download = 'utkarsh-sketch.png'; a.href = cv.toDataURL(); a.click();
      ctx.toast('Sketch saved as PNG!');
    });
    ctx.setStatus('Drawing mode · Canvas 2D');
    return { onResize: fit };
  },
};
