const KEY = 'ux.guestbook.v1';
const SEED = [
  { name: 'Utkarsh', role: 'Owner', msg: 'Welcome to my dusk bedroom & Utkarsh XP! Leave a note below.', at: 'Pinned' },
  { name: 'Tip', role: 'Secret', msg: 'Try clicking the desk lamp, boombox, teddy bear, or fairy lights back in the bedroom!', at: 'Hint' },
];

export default {
  id: 'guestbook',
  title: 'Guestbook',
  icon: 'guestbook',
  size: [540, 460],
  minSize: [340, 260],
  single: true,
  mount(root, ctx) {
    root.innerHTML = `
      <form class="gb-form" id="gb-form">
        <div class="gb-row">
          <input class="xp-input" id="gb-name" placeholder="Your name" maxlength="40" required>
          <input class="xp-input" id="gb-role" placeholder="Role / Company" maxlength="40">
        </div>
        <textarea class="xp-textarea" id="gb-msg" rows="2" placeholder="Leave a quick note…" maxlength="240" required></textarea>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <span style="font-size:10.5px;color:#4b5563">Saved locally in your browser (Hostinger static-safe).</span>
          <button class="xp-btn xp-btn-primary" type="submit">Sign Guestbook</button>
        </div>
      </form>
      <div class="gb-list" id="gb-list"></div>
    `;
    const list = root.querySelector('#gb-list');
    let notes = [...SEED];
    try { const r = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Array.isArray(r) && r.length) notes = r; } catch (_) {}
    const render = () => {
      list.textContent = '';
      for (const n of notes) {
        const d = document.createElement('div'); d.className = 'gb-card';
        const st = document.createElement('strong'); st.textContent = n.name;
        const sm = document.createElement('small'); sm.textContent = [n.role, n.at].filter(Boolean).join(' · ');
        const p = document.createElement('p'); p.textContent = n.msg;
        d.append(st, sm, p); list.append(d);
      }
      ctx.setStatus(`${notes.length} notes`);
    };
    root.querySelector('#gb-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = root.querySelector('#gb-name').value.trim(), role = root.querySelector('#gb-role').value.trim(), msg = root.querySelector('#gb-msg').value.trim();
      if (!name || !msg) return;
      notes.unshift({ name, role, msg, at: new Date().toLocaleDateString() });
      notes = notes.slice(0, 50);
      try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch (_) {}
      root.querySelector('#gb-msg').value = ''; ctx.sound('ding'); render();
    });
    render();
  },
};
