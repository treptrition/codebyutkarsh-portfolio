// Guestbook: static-safe localStorage visitors' book (Hostinger compatible, zero /api/guestbook 404).
import { h, setupRoot, statusbar } from './projects.kit.js';

const MAX = { name: 40, from: 60, msg: 240 };
const MINE_KEY = 'ux.gb.entries.v1';
const SEED = [
  { id: 'seed-1', name: 'Utkarsh', from: 'JUIT Solan', msg: 'Welcome to Utkarsh XP! Leave a quick note below.', ts: Date.now() - 86400000 },
  { id: 'seed-2', name: 'Tip', from: 'Room', msg: 'Visit /room to step inside the 3D dusk bedroom with fairy lights & CRT monitor!', ts: Date.now() - 43200000 },
];

function readMine() {
  try {
    const v = JSON.parse(localStorage.getItem(MINE_KEY) || '[]');
    return Array.isArray(v) ? v.filter((e) => e && typeof e.id === 'string' && typeof e.msg === 'string' && typeof e.ts === 'number') : [];
  } catch (_) { return []; }
}
function writeMine(list) {
  try { localStorage.setItem(MINE_KEY, JSON.stringify(list.slice(0, 5))); } catch (_) { /* private mode: only this visit */ }
}
function when(ts) {
  try { return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (_) { return ''; }
}

export default {
  id: 'guestbook',
  title: 'Guestbook',
  icon: 'notepad',
  size: [520, 480],
  minSize: [300, 340],
  single: true,
  resizable: true,
  mount(root, ctx) {
    const bag = setupRoot(root);
    if (ctx.isMobile) root.classList.add('gb-mobile');
    let alive = true;
    let entries = null;     // approved entries from the server (null = not loaded yet)
    let mine = readMine();  // this visitor's own entries that the server does not show (yet)
    let loadError = false;
    let sending = false;
    let nick = 'Utkarsh';

    // ---- the book
    const lead = h('p', { class: 'gb-lead' });
    const list = h('ol', { class: 'gb-list', 'aria-label': 'Signed entries' });
    const note = h('div', { class: 'gb-note', role: 'status' });
    const book = h('div', { class: 'gb-book xp-scroll', tabindex: '0', 'aria-label': 'Guestbook pages' },
      h('div', { class: 'gb-head' }, h('span', { class: 'gb-head-ico' }), h('div', {}, h('h2', { class: 'gb-title', text: 'Visitors\' book' }), lead)),
      note, list);
    try { const ic = ctx.icon && ctx.icon('notepad', 32); if (ic) book.querySelector('.gb-head-ico').append(ic); } catch (_) { /* no icon */ }

    // ---- the form
    const name = h('input', { class: 'xp-input', id: 'gb-name', type: 'text', name: 'name', maxlength: String(MAX.name), autocomplete: 'name', placeholder: 'Your name' });
    const from = h('input', { class: 'xp-input', id: 'gb-from', type: 'text', name: 'from', maxlength: String(MAX.from), autocomplete: 'organization', placeholder: 'Company or city (optional)' });
    const msg = h('textarea', { class: 'xp-textarea', id: 'gb-msg', name: 'msg', rows: '2', maxlength: String(MAX.msg), placeholder: 'Say hello, leave a thought, sign off' });
    // honeypot: humans never see or fill this
    const honey = h('input', { class: 'gb-hp', type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', value: '' });
    const counter = h('span', { class: 'gb-count', 'aria-live': 'off', text: `0 / ${MAX.msg}` });
    const err = h('p', { class: 'gb-err', role: 'alert' });
    const btn = h('button', { class: 'xp-btn default', type: 'submit', text: 'Sign the guestbook' });
    const form = h('form', { class: 'gb-form', novalidate: true, autocomplete: 'on' },
      h('fieldset', { class: 'xp-groupbox' },
        h('legend', { text: 'Sign the book' }),
        h('div', { class: 'gb-row2' },
          h('label', { class: 'gb-field', for: 'gb-name' }, h('span', { text: 'Name' }), name),
          h('label', { class: 'gb-field', for: 'gb-from' }, h('span', { text: 'From' }), from)),
        h('label', { class: 'gb-field', for: 'gb-msg' }, h('span', { class: 'gb-msg-head' }, h('span', { text: 'Message' }), counter), msg),
        honey,
        h('div', { class: 'gb-actions' }, err, btn)));
    const status = statusbar([{ text: 'Opening the book...', flex: true }]);
    root.append(book, form, status);

    // ---- render
    function row(e, pending) {
      const who = h('span', { class: 'gb-who', text: e.name || 'Someone' });
      const sig = h('div', { class: 'gb-sig' }, '— ', who);
      if (e.from) sig.append(', ', h('span', { class: 'gb-from', text: e.from }));
      sig.append(h('span', { class: 'gb-date', text: when(e.ts) }));
      return h('li', { class: 'gb-entry' + (pending ? ' pending' : '') },
        h('p', { class: 'gb-msg', text: e.msg }),
        sig,
        pending ? h('div', { class: 'gb-wait', text: `waiting for ${nick} to approve` }) : null);
    }
    function render() {
      lead.textContent = `Thanks for dropping by. Leave a line for ${nick}.`;
      const shown = entries || [];
      const ids = new Set(shown.map((e) => e.id));
      const own = mine.filter((e) => !ids.has(e.id));
      const all = [...own.map((e) => ({ e, pending: e.pending !== false })), ...shown.map((e) => ({ e, pending: false }))]
        .sort((a, b) => b.e.ts - a.e.ts);
      list.textContent = '';
      note.textContent = '';
      note.className = 'gb-note';
      for (const it of all) list.append(row(it.e, it.pending));
      if (entries === null && !loadError) {
        if (!all.length) note.textContent = 'Opening the book...';
      } else if (loadError) {
        note.classList.add('warn');
        note.append('The guestbook could not be opened just now. ', h('button', { class: 'xp-link', type: 'button', text: 'Try again', onclick: () => load() }));
        status.set(0, 'Could not load the guestbook');
      } else if (!all.length) {
        note.classList.add('empty');
        note.textContent = 'Be the first to sign.';
      }
      if (entries !== null && !loadError) {
        const n = shown.length;
        const waiting = own.filter((e) => e.pending !== false).length;
        status.set(0, (n === 1 ? '1 signature' : `${n} signatures`) + (waiting ? ', yours is waiting for approval' : ''));
      }
    }

    // ---- load (static localStorage-backed)
    async function load() {
      loadError = false;
      entries = mine.length ? mine : [...SEED];
      render();
    }

    // ---- sign
    const count = () => {
      const n = msg.value.length;
      counter.textContent = `${n} / ${MAX.msg}`;
      counter.classList.toggle('full', n >= MAX.msg);
    };
    function fail(text, field) {
      err.textContent = text;
      if (field) { field.classList.add('invalid'); field.focus(); }
      ctx.sound && ctx.sound('error');
    }
    async function sign() {
      if (sending) return;
      err.textContent = '';
      [name, from, msg].forEach((f) => f.classList.remove('invalid'));
      const body = { name: name.value.trim(), from: from.value.trim(), msg: msg.value.trim(), website: honey.value };
      if (!body.name) return fail('Please sign with your name.', name);
      if (!body.msg) return fail('Please write a short message.', msg);
      const entry = { id: 'e-' + Date.now(), name: body.name, from: body.from, msg: body.msg, ts: Date.now(), pending: false };
      entries = [entry, ...(entries || SEED)];
      mine = entries.slice(0, 50);
      writeMine(mine);
      msg.value = '';
      count();
      render();
      book.scrollTop = 0;
      ctx.sound && ctx.sound('ding');
      status.set(0, 'Thanks for signing! (Saved locally in this browser)');
    }

    bag.on(msg, 'input', count);
    [name, from, msg].forEach((f) => bag.on(f, 'input', () => { f.classList.remove('invalid'); err.textContent = ''; }));
    bag.on(form, 'submit', (e) => { e.preventDefault(); sign(); });
    bag.on(msg, 'keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); sign(); } });

    ctx.site.then((site) => {
      if (!alive) return;
      const s = (site && site.settings) || {};
      nick = s.nickname || (s.displayName || '').split(' ')[0] || nick;
      render();
    }).catch(() => {});
    render();
    load();

    return {
      unmount() { alive = false; bag.dispose(); },
    };
  },
};
