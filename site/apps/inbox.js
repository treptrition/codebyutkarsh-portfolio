const MSGS = [
  { t: 'Recruiter: Internship interview invite!', k: 'keep' },
  { t: 'FREE 10000x CRYPTO NOW!!!', k: 'spam' },
  { t: 'SIH 2026: Finalist submission confirmed', k: 'keep' },
  { t: 'You won a mystery cruise — click link', k: 'spam' },
  { t: 'GitHub: PR merged in Fit-Forge-2026', k: 'keep' },
  { t: 'Urgent password reset (fake-bank.biz)', k: 'spam' },
  { t: 'Event photography booking inquiry', k: 'keep' },
  { t: 'Miracle RAM extender download.exe', k: 'spam' },
];

export default {
  id: 'inbox', title: 'Inbox Zero', icon: 'inbox', css: false, size: [480, 360], minSize: [340, 260], single: true,
  mount(root, ctx) {
    root.style.cssText = 'display:flex;flex-direction:column;height:100%;padding:16px;gap:12px;background:#ece9d8;align-items:center;justify-content:center;text-align:center';
    root.innerHTML = `<div style="display:flex;width:100%;justify-content:space-between;font:bold 12px monospace"><span>Score: <b id="ib-s" style="color:#003399">0</b></span><span>Left: <b id="ib-t" style="color:#b45309">20</b>s</span></div><div id="ib-card" style="width:100%;padding:26px 16px;background:#fff;border:2px inset #aca899;font-size:15px;font-weight:700;color:#111827">Press Start to triage your inbox!</div><div style="display:flex;gap:12px"><button class="xp-btn" id="ib-sp" type="button">🗑 Spam (←)</button><button class="xp-btn xp-btn-primary" id="ib-kp" type="button">✓ Keep (→)</button></div><button class="xp-btn xp-btn-blue" id="ib-go" type="button">Start Round</button>`;
    const card = root.querySelector('#ib-card'), sEl = root.querySelector('#ib-s'), tEl = root.querySelector('#ib-t');
    let cur = null, score = 0, secs = 20, tm = 0;
    const next = () => { cur = MSGS[Math.random() * MSGS.length | 0]; card.textContent = cur.t; };
    function pick(kind) {
      if (!cur || secs <= 0) return;
      if (cur.k === kind) { score += 10; ctx.sound('ding'); } else { score = Math.max(0, score - 5); ctx.sound('error'); }
      sEl.textContent = String(score); next();
    }
    function start() {
      clearInterval(tm); score = 0; secs = 20; sEl.textContent = '0'; tEl.textContent = '20'; next();
      tm = setInterval(() => { secs--; tEl.textContent = String(secs); if (secs <= 0) { clearInterval(tm); cur = null; card.textContent = `Inbox cleared! Final Score: ${score}`; } }, 1000);
    }
    const kd = (e) => { if (e.key === 'ArrowLeft') pick('spam'); if (e.key === 'ArrowRight') pick('keep'); };
    addEventListener('keydown', kd);
    root.querySelector('#ib-sp').addEventListener('click', () => pick('spam'));
    root.querySelector('#ib-kp').addEventListener('click', () => pick('keep'));
    root.querySelector('#ib-go').addEventListener('click', start);
    ctx.setStatus('Inbox Zero · Triage Blitz');
    return { unmount: () => { clearInterval(tm); removeEventListener('keydown', kd); } };
  },
};
