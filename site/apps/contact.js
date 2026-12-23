export default {
  id: 'contact',
  title: 'Mail — Contact & Location',
  icon: 'contact',
  size: [740, 490],
  minSize: [360, 280],
  single: true,
  mount(root, ctx) {
    root.innerHTML = `
      <div class="ct-wrap">
        <form class="xp-groupbox" id="ct-form" novalidate>
          <h3>Compose Message</h3>
          <label>Name</label><input class="xp-input" id="ct-name" required placeholder="Your name">
          <label>Email</label><input class="xp-input" id="ct-email" type="email" required placeholder="you@company.com">
          <label>Message</label><textarea class="xp-textarea" id="ct-msg" rows="5" required placeholder="Internships, collaborations, or say hi…"></textarea>
          <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">
            <button class="xp-btn xp-btn-primary" type="submit">Open Email Draft</button>
            <button class="xp-btn xp-btn-blue" type="button" id="ct-copy">Copy Email</button>
          </div>
          <div id="ct-st" class="ct-st"></div>
        </form>
        <div class="xp-groupbox">
          <h3>JUIT Solan, Himachal Pradesh</h3>
          <iframe class="ct-map xp-iframe" title="JUIT Solan Map" loading="lazy" src="https://maps.google.com/maps?q=Jaypee%20University%20of%20Information%20Technology%2C%20Waknaghat%2C%20Solan&t=&z=14&ie=UTF8&iwloc=&output=embed"></iframe>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
            <a class="xp-btn" href="https://github.com/treptrition" target="_blank" rel="noopener">GitHub ↗</a>
            <a class="xp-btn" href="https://linkedin.com/in/utkarsht2026" target="_blank" rel="noopener">LinkedIn ↗</a>
            <a class="xp-btn" href="https://instagram.com/pixel_boon" target="_blank" rel="noopener">Instagram ↗</a>
          </div>
        </div>
      </div>
    `;
    const st = root.querySelector('#ct-st');
    root.querySelector('#ct-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const n = root.querySelector('#ct-name').value.trim(), m = root.querySelector('#ct-msg').value.trim();
      if (!n || !m) { st.textContent = 'Please fill in your name and message.'; return ctx.sound('error'); }
      ctx.openMail(`Message from ${n} — codebyutkarsh.in`, m);
      st.textContent = 'Opened pre-filled draft in your email app.'; ctx.sound('ding');
    });
    root.querySelector('#ct-copy').addEventListener('click', () => {
      navigator.clipboard?.writeText(ctx.email()).then(() => { st.textContent = 'Email copied!'; ctx.sound('ding'); });
    });
    ctx.setStatus('Obfuscated mailto protection active');
  },
};
