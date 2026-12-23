const KEY = 'ut.guestbook.v1';
const SEED = [
  { name: 'Utkarsh', role: 'Owner', msg: 'Welcome to my 3D desk! Drop a note if you explored the room.', at: 'Pinned' },
  { name: 'Recruiter tip', role: 'Hint', msg: 'Try clicking the Red Bull cans 3 times or running "sudo hire" in Terminal.', at: 'Note' },
];

export default {
  id: 'guestbook',
  title: 'Guestbook',
  icon: 'guestbook',
  size: [560, 500],
  minSize: [340, 280],
  single: true,
  mount(root, ctx) {
    root.innerHTML = `
      <form class="gb-form" id="gb-form">
        <div class="gb-row">
          <input class="os-input" id="gb-name" placeholder="Your name" maxlength="40" required>
          <input class="os-input" id="gb-role" placeholder="Role / Company (optional)" maxlength="40">
        </div>
        <textarea class="os-textarea" id="gb-msg" rows="2" placeholder="Leave a quick note…" maxlength="260" required></textarea>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted)">Saved locally (static-host safe).</span>
          <button class="os-btn primary" type="submit">Sign Guestbook</button>
        </div>
      </form>
      <div class="gb-list" id="gb-list"></div>
    `;
    const listEl = root.querySelector('#gb-list');

    function load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) { const arr = JSON.parse(raw); if (Array.isArray(arr) && arr.length) return arr; }
      } catch (_) {}
      return [...SEED];
    }
    let notes = load();

    function render() {
      listEl.textContent = '';
      for (const n of notes) {
        const d = document.createElement('div');
        d.className = 'gb-entry';
        const st = document.createElement('strong'); st.textContent = n.name;
        const sm = document.createElement('small'); sm.textContent = [n.role, n.at].filter(Boolean).join(' · ');
        const p = document.createElement('p'); p.textContent = n.msg;
        d.append(st, sm, p);
        listEl.append(d);
      }
      ctx.setStatus(`${notes.length} notes`);
    }

    root.querySelector('#gb-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = root.querySelector('#gb-name').value.trim();
      const role = root.querySelector('#gb-role').value.trim();
      const msg = root.querySelector('#gb-msg').value.trim();
      if (!name || !msg) return;
      notes.unshift({ name, role, msg, at: new Date().toLocaleDateString() });
      notes = notes.slice(0, 50);
      try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch (_) {}
      root.querySelector('#gb-msg').value = '';
      ctx.sound('ding');
      render();
    });
    render();
  },
};
