const LINES = [
  'fun estimate1RM(w: Float, r: Int) = w * (1f + r / 30f)',
  'Offline-first Android apps built in Kotlin & Jetpack Compose.',
  'Smart India Hackathon 2026: 1st Place internal mid-evaluation.',
  'const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);',
  'I build with logic and frame with light — @pixel_boon.',
];

export default {
  id: 'typer', title: 'Headline Rush', icon: 'typer', css: false, size: [580, 340], minSize: [340, 260], single: true,
  mount(root, ctx) {
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;padding:16px;gap:12px;background:#ece9d8;font-family:var(--font-mono)';
    root.innerHTML = `<div style="display:flex;justify-content:space-between;font-size:12px"><span>WPM: <b id="ty-w" style="color:#003399">0</b> · Acc: <b id="ty-a" style="color:#15803d">100%</b></span><button class="xp-btn xp-btn-primary" id="ty-n" type="button">Next</button></div><div id="ty-t" style="padding:14px;background:#fff;border:2px inset #aca899;font-size:14.5px;line-height:1.6"></div><input class="xp-input" id="ty-i" autocomplete="off" spellcheck="false" placeholder="Type the line above…"><div id="ty-m" style="font-size:11.5px;font-weight:700;color:#b45309"></div>`;
    const tEl = root.querySelector('#ty-t'), iEl = root.querySelector('#ty-i'), wEl = root.querySelector('#ty-w'), aEl = root.querySelector('#ty-a'), mEl = root.querySelector('#ty-m');
    let text = '', t0 = 0, idx = 0;
    const render = (v) => { tEl.innerHTML = text.split('').map((c, i) => i >= v.length ? `<span style="color:#6b7280">${c}</span>` : `<span style="color:${v[i] === c ? '#003399' : '#dc2626'};font-weight:700">${c}</span>`).join(''); };
    const load = () => { text = LINES[idx++ % LINES.length]; iEl.value = ''; t0 = 0; mEl.textContent = ''; wEl.textContent = '0'; aEl.textContent = '100%'; render(''); iEl.focus(); };
    iEl.addEventListener('input', () => {
      if (!t0) t0 = performance.now();
      const v = iEl.value; render(v);
      const ok = v.split('').filter((c, i) => c === text[i]).length;
      aEl.textContent = `${Math.round((ok / Math.max(1, v.length)) * 100)}%`;
      wEl.textContent = String(Math.round((v.length / 5) / Math.max(0.01, (performance.now() - t0) / 60000)));
      if (v === text) { ctx.sound('ding'); mEl.textContent = `Done! ${wEl.textContent} WPM`; }
    });
    root.querySelector('#ty-n').addEventListener('click', load); load();
    ctx.setStatus('Headline Rush · Speed Typing');
  },
};
