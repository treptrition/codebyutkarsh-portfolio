export default {
  id: 'contact',
  title: 'Contact — Mail & Location',
  icon: 'contact',
  size: [780, 520],
  minSize: [360, 300],
  single: true,
  mount(root, ctx) {
    root.innerHTML = `
      <div class="ct-card">
        <h3>Send a message</h3>
        <form id="ct-form" novalidate>
          <label for="ct-name">Name</label>
          <input class="os-input" id="ct-name" required placeholder="Your name">
          <label for="ct-email">Email</label>
          <input class="os-input" id="ct-email" type="email" required placeholder="you@company.com">
          <label for="ct-msg">Message</label>
          <textarea class="os-textarea" id="ct-msg" required placeholder="Internships, collaborations, photography, or just say hi…"></textarea>
          <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
            <button class="os-btn primary" type="submit">Open Email Draft</button>
            <button class="os-btn cyan" type="button" id="ct-copy">Copy Email</button>
          </div>
          <div class="ct-status" id="ct-status"></div>
        </form>
      </div>
      <div class="ct-card">
        <h3>Location — JUIT Solan</h3>
        <p style="margin:0;font-size:12.5px;color:var(--text-muted);line-height:1.5">Jaypee University of Information Technology, Waknaghat, Solan, Himachal Pradesh, India</p>
        <iframe class="ct-map" title="JUIT Solan Google Map" loading="lazy"
          src="https://maps.google.com/maps?q=Jaypee%20University%20of%20Information%20Technology%2C%20Waknaghat%2C%20Solan%2C%20Himachal%20Pradesh&t=&z=14&ie=UTF8&iwloc=&output=embed"
          referrerpolicy="no-referrer-when-downgrade"></iframe>
        <div class="ct-links">
          <a class="os-btn" href="https://github.com/treptrition" target="_blank" rel="noopener">GitHub ↗</a>
          <a class="os-btn" href="https://linkedin.com/in/utkarsht2026" target="_blank" rel="noopener">LinkedIn ↗</a>
          <a class="os-btn" href="https://instagram.com/pixel_boon" target="_blank" rel="noopener">Instagram ↗</a>
        </div>
      </div>
    `;
    const status = root.querySelector('#ct-status');
    root.querySelector('#ct-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = root.querySelector('#ct-name').value.trim();
      const from = root.querySelector('#ct-email').value.trim();
      const msg = root.querySelector('#ct-msg').value.trim();
      if (!name || !from || !msg) {
        status.textContent = 'Please fill in all fields.';
        ctx.sound('error');
        return;
      }
      ctx.openMail(`Message from ${name} (${from}) — codebyutkarsh.in`, msg);
      status.textContent = 'Opened pre-filled draft in your email app.';
      ctx.sound('ding');
    });
    root.querySelector('#ct-copy').addEventListener('click', () => {
      navigator.clipboard?.writeText(ctx.email()).then(
        () => { status.textContent = 'Email copied to clipboard!'; ctx.sound('ding'); },
        () => { status.textContent = 'Click "Open Email Draft" instead.'; }
      );
    });
    ctx.setStatus('Obfuscated email protection enabled');
  },
};
