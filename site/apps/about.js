export default {
  id: 'about',
  title: 'About Me — Utkarsh Tiwari',
  icon: 'about',
  size: [740, 500],
  minSize: [360, 280],
  single: true,
  async mount(root, ctx) {
    const data = await ctx.site;
    const st = data.settings || {};
    const edu = data.education || [];
    const wins = data.achievements || [];
    const skills = data.skills || {};
    root.innerHTML = `
      <div class="ab-wrap">
        <aside class="xp-sidepane">
          <div class="xp-sidepane-box">
            <h4>Quick Actions</h4>
            <div class="sp-body">
              <button type="button" id="ab-res">View Resume</button>
              <button type="button" id="ab-prj">My Projects</button>
              <button type="button" id="ab-pic">My Pictures</button>
              <button type="button" id="ab-mail">Send Mail</button>
            </div>
          </div>
          <div class="xp-sidepane-box">
            <h4>Details</h4>
            <div class="sp-body">
              <span><strong>${st.displayName || 'Utkarsh Tiwari'}</strong></span>
              <span>JUIT Solan, HP</span>
              <span>@treptrition</span>
              <span>@pixel_boon</span>
            </div>
          </div>
        </aside>
        <div class="ab-main">
          <div class="ab-hero">
            <img src="./assets/images/profile.jpg" alt="Utkarsh Tiwari" onerror="this.style.display='none'">
            <div>
              <h2>${st.displayName || 'Utkarsh Tiwari'}</h2>
              <p class="ab-role">${st.role || 'CSE Undergrad · Developer · Photographer'}</p>
              <p class="ab-q">${st.quote || ''}</p>
            </div>
          </div>
          <div class="xp-groupbox">
            <h3>Bio</h3>
            <p style="margin:0;line-height:1.5">${st.about || ''}</p>
          </div>
          <div class="xp-groupbox">
            <h3>Education</h3>
            ${edu.map((e) => `<div><strong>${e.title}</strong><div class="ab-meta">${e.subtitle} · ${e.when}</div><p style="margin:2px 0 0">${e.detail}</p></div>`).join('')}
          </div>
          <div class="xp-groupbox">
            <h3>Hackathons &amp; Creative Recognition</h3>
            <div class="ab-grid">
              ${wins.map((w) => `<div class="ab-card"><strong>${w.title}</strong><small>${w.meta}</small><p>${w.description}</p></div>`).join('')}
            </div>
          </div>
          <div class="xp-groupbox">
            <h3>Skills</h3>
            <div class="ab-tags">${(skills.technical || []).map((t) => `<span class="xp-chip">${t}</span>`).join('')}</div>
            <div class="ab-tags" style="margin-top:6px">${(skills.creative || []).map((t) => `<span class="xp-chip ab-amber">${t}</span>`).join('')}</div>
          </div>
        </div>
      </div>
    `;
    root.querySelector('#ab-res').addEventListener('click', () => ctx.openApp('resume'));
    root.querySelector('#ab-prj').addEventListener('click', () => ctx.openApp('projects'));
    root.querySelector('#ab-pic').addEventListener('click', () => ctx.openApp('media'));
    root.querySelector('#ab-mail').addEventListener('click', () => ctx.openApp('contact'));
    ctx.setStatus('JUIT Solan · Himachal Pradesh, India');
  },
};
