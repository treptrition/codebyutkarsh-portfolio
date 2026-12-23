export default {
  id: 'paint',
  title: 'Paint — untitled',
  icon: 'paint',
  size: [720, 490],
  minSize: [340, 260],
  single: true,
  mount(root, ctx) {
    const pal = ['#000000', '#7f7f7f', '#880015', '#ed1c24', '#ff7f27', '#fff200', '#22b14c', '#00a2e8', '#3f48cc', '#a349a4', '#ffffff', '#c3c3c3'];
    root.innerHTML = `
      <div class="xp-menubar"><span>File</span><span>Edit</span><span>View</span><span>Image</span><span>Colors</span></div>
      <div class="xp-toolbar">
        <button class="xp-tool on" data-m="brush" type="button">Brush</button>
        <button class="xp-tool" data-m="eraser" type="button">Eraser</button>
        <label style="font-size:11px;display:flex;align-items:center;gap:4px">Size <input id="pt-sz" type="range" min="2" max="26" value="4" style="width:72px"></label>
        <button class="xp-btn" id="pt-clr" type="button" style="margin-left:auto">Clear</button>
        <button class="xp-btn xp-btn-primary" id="pt-save" type="button">Save PNG</button>
      </div>
      <div class="pt-wrap"><canvas id="pt-cv"></canvas></div>
      <div class="pt-pal">${pal.map((c, i) => `<button type="button" class="pt-sw${i === 0 ? ' on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}</div>
    `;
    const cv = root.querySelector('#pt-cv'), g = cv.getContext('2d');
    let color = '#000000', size = 4, mode = 'brush', down = false;
    function fit() {
      const wrap = root.querySelector('.pt-wrap');
      const w = wrap.clientWidth - 16 || 660, h = wrap.clientHeight - 16 || 360;
      const snap = cv.width && cv.height ? cv.toDataURL() : null;
      cv.width = w; cv.height = h;
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      if (snap) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0); im.src = snap; }
    }
    setTimeout(fit, 30);
    const pt = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', (e) => {
      down = true; cv.setPointerCapture(e.pointerId);
      const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y);
      g.strokeStyle = mode === 'eraser' ? '#fff' : color;
      g.lineWidth = mode === 'eraser' ? size * 3 : size; g.lineCap = 'round'; g.lineJoin = 'round';
    });
    cv.addEventListener('pointermove', (e) => { if (!down) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); });
    const up = () => { down = false; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    root.querySelectorAll('.pt-tool').forEach((b) => b.addEventListener('click', () => {
      root.querySelectorAll('.pt-tool').forEach((x) => x.classList.remove('on')); b.classList.add('on'); mode = b.dataset.m;
    }));
    root.querySelectorAll('.pt-sw').forEach((s) => s.addEventListener('click', () => {
      root.querySelectorAll('.pt-sw').forEach((x) => x.classList.remove('on')); s.classList.add('on'); color = s.dataset.c; mode = 'brush';
    }));
    root.querySelector('#pt-sz').addEventListener('input', (e) => { size = Number(e.target.value); });
    root.querySelector('#pt-clr').addEventListener('click', () => { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); });
    root.querySelector('#pt-save').addEventListener('click', () => {
      const a = document.createElement('a'); a.download = 'utkarsh-paint.png'; a.href = cv.toDataURL(); a.click();
      ctx.toast('Saved drawing as PNG!');
    });
    ctx.setStatus('Classic Paint · Canvas 2D');
    return { onResize: fit };
  },
};
