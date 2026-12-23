export default {
  id: 'recycle',
  title: 'Recycle Bin',
  icon: 'recycle',
  size: [540, 380],
  minSize: [320, 240],
  single: true,
  mount(root, ctx) {
    let items = [
      { name: 'todo_sleep_more.txt', size: '1 KB', date: '2026-11-18', note: 'Never actually happens during hackathon weeks.' },
      { name: 'draft_v1_layout.bak', size: '42 KB', date: '2026-12-04', note: 'Replaced by the cozy dusk bedroom + 3D grass XP!' },
      { name: 'final_final_REAL.pdf', size: '312 KB', date: '2026-12-10', note: 'Everyone has this file somewhere.' },
      { name: 'unused_css_rules.css', size: '18 KB', date: '2026-12-23', note: 'Cleaned up in the fresh rebuild.' },
    ];
    root.innerHTML = `
      <div class="xp-toolbar"><button class="xp-btn" id="rc-empty" type="button">Empty Recycle Bin</button></div>
      <div class="rc-body" id="rc-body"></div>
    `;
    const body = root.querySelector('#rc-body');
    const render = () => {
      if (!items.length) {
        body.innerHTML = '<div style="padding:28px;text-align:center;color:#6b7280">The Recycle Bin is empty. Squeaky clean!</div>';
        return ctx.setStatus('0 objects');
      }
      body.innerHTML = `<table class="xp-listview"><thead><tr><th>Name</th><th>Size</th><th>Deleted</th><th>Note</th></tr></thead><tbody>${items.map((i) => `<tr><td><strong>${i.name}</strong></td><td>${i.size}</td><td>${i.date}</td><td>${i.note}</td></tr>`).join('')}</tbody></table>`;
      ctx.setStatus(`${items.length} objects`);
    };
    root.querySelector('#rc-empty').addEventListener('click', () => { items = []; ctx.sound('ding'); render(); ctx.toast('Recycle Bin emptied.'); });
    render();
  },
};
