export default {
  id: 'about',
  title: 'About & Achievements',
  icon: 'about',
  size: [760, 560],
  minSize: [360, 280],
  single: true,
  mount(root, ctx) {
    ctx.site.then((data) => {
      const st = data.settings || {};
      const edu = data.education || [];
      const wins = data.achievements || [];
      const tech = data.skills?.technical || [];
      const creative = data.skills?.creative || [];
      root.innerHTML = `
        <div class="ab-hero">
          <img class="ab-photo" src="./assets/images/profile.jpg" alt="Utkarsh Tiwari" onerror="this.style.display='none'">
          <div>
            <h2>${st.displayName || 'Utkarsh Tiwari'}</h2>
            <p class="ab-role">${st.role || ''}</p>
            <p class="ab-quote">“${st.quote || ''}”</p>
          </div>
        </div>
        <div class="ab-sec">
          <h3>Profile</h3>
          <p style="margin:0;line-height:1.58;color:#dad7ea">${st.about || ''}</p>
          <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
            <button class="os-btn primary" id="ab-res" type="button">Open Resume</button>
            <button class="os-btn" id="ab-proj" type="button">View Projects</button>
            <button class="os-btn cyan" id="ab-cnt" type="button">Contact Me</button>
          </div>
        </div>
        <div class="ab-sec">
          <h3>Education</h3>
          ${edu.map((e) => `
            <div>
              <strong style="color:#fff">${e.title}</strong>
              <div style="font-family:var(--font-mono);font-size:11px;color:var(--accent-cyan);margin:2px 0 4px">${e.when} · ${e.subtitle}</div>
              <p style="margin:0;font-size:12.5px;color:var(--text-muted)">${e.detail}</p>
            </div>
          `).join('')}
        </div>
        <div class="ab-sec">
          <h3>Hackathons, Leadership &amp; Creative Wins</h3>
          <div class="ab-grid">
            ${wins.map((w) => `
              <div class="ab-win">
                <strong>${w.title}</strong>
                <small>${w.meta}</small>
                <p>${w.description}</p>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="ab-sec">
          <h3>Technical Stack</h3>
          <div class="ab-tags">${tech.map((t) => `<span class="os-chip">${t}</span>`).join('')}</div>
        </div>
        <div class="ab-sec">
          <h3>Creative Craft</h3>
          <div class="ab-tags">${creative.map((t) => `<span class="os-chip" style="border-color:rgba(245,158,11,.35);background:rgba(245,158,11,.12);color:#fde68a">${t}</span>`).join('')}</div>
        </div>
      `;
      root.querySelector('#ab-res').addEventListener('click', () => ctx.openApp('resume'));
      root.querySelector('#ab-proj').addEventListener('click', () => ctx.openApp('projects'));
      root.querySelector('#ab-cnt').addEventListener('click', () => ctx.openApp('contact'));
      ctx.setStatus(st.location || 'JUIT Solan');
    });
  },
};
