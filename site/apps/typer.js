const SNIPPETS = [
  'fun estimate1RM(weight: Double, reps: Int) = weight * (1.0 + reps / 30.0)',
  'const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);',
  'def mobile_net_infer(tensor): return model.predict(tensor)',
  'SELECT name, role FROM builders WHERE shipped = TRUE ORDER BY craft DESC;',
  'git commit -m "feat: ship Cycles dual-viewpoint desk room"',
];

export default {
  id: 'typer',
  title: 'Code Typing Rush',
  icon: 'typer',
  size: [620, 360],
  minSize: [340, 260],
  single: true,
  mount(root, ctx) {
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;padding:16px;gap:12px;background:#ece9d8;color:#111827;font-family:var(--font-mono)';
    root.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#374151">
        <span>WPM: <b id="ty-wpm" style="color:#003399">0</b> · Acc: <b id="ty-acc" style="color:#15803d">100%</b></span>
        <button class="os-btn primary" id="ty-next" type="button" style="padding:3px 10px">New Snippet</button>
      </div>
      <div id="ty-target" style="padding:14px;border-radius:3px;background:#ffffff;border:2px inset #aca899;font-size:14.5px;line-height:1.65;letter-spacing:.01em"></div>
      <input class="os-input" id="ty-in" autocomplete="off" spellcheck="false" placeholder="Start typing the line above…">
      <div id="ty-msg" style="font-size:12px;color:#b45309;font-weight:700"></div>
    `;
    const targetEl = root.querySelector('#ty-target'), inp = root.querySelector('#ty-in');
    const wpmEl = root.querySelector('#ty-wpm'), accEl = root.querySelector('#ty-acc'), msgEl = root.querySelector('#ty-msg');
    let text = '', t0 = 0, idx = 0;

    function load() {
      text = SNIPPETS[idx++ % SNIPPETS.length];
      inp.value = ''; t0 = 0; msgEl.textContent = ''; wpmEl.textContent = '0'; accEl.textContent = '100%';
      render(''); inp.focus();
    }
    function render(val) {
      targetEl.innerHTML = text.split('').map((ch, i) => {
        if (i >= val.length) return `<span style="color:#6b7280">${ch === '<' ? '&lt;' : ch}</span>`;
        const ok = val[i] === ch;
        return `<span style="color:${ok ? '#003399' : '#dc2626'};font-weight:700;${ok ? '' : 'text-decoration:underline'}">${ch === '<' ? '&lt;' : ch}</span>`;
      }).join('');
    }
    inp.addEventListener('input', () => {
      if (!t0) t0 = performance.now();
      const val = inp.value;
      render(val);
      let ok = 0;
      for (let i = 0; i < val.length; i++) if (val[i] === text[i]) ok++;
      const acc = val.length ? Math.round((ok / val.length) * 100) : 100;
      const mins = Math.max(0.01, (performance.now() - t0) / 60000);
      const wpm = Math.round((ok / 5) / mins);
      wpmEl.textContent = String(wpm); accEl.textContent = acc + '%';
      if (val === text) {
        msgEl.textContent = `Completed at ${wpm} WPM · ${acc}% accuracy!`;
        ctx.sound('ding');
      }
    });
    root.querySelector('#ty-next').addEventListener('click', load);
    load();
    ctx.setStatus('Code Typing Rush');
  },
};
