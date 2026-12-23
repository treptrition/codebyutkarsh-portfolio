import { fetchRepos } from '../lib/github.js';

export default {
  id: 'projects',
  title: 'My Projects',
  icon: 'projects',
  size: [820, 520],
  minSize: [420, 300],
  single: true,
  async mount(root, ctx) {
    const data = await ctx.site;
    const projects = data.projects || [];
    root.innerHTML = `
      <div class="xp-toolbar">
        <button class="xp-tool on" data-tab="feat" type="button">Featured</button>
        <button class="xp-tool" data-tab="gh" type="button">GitHub (@treptrition)</button>
        <a class="xp-btn" style="margin-left:auto" href="https://github.com/treptrition" target="_blank" rel="noopener">github.com/treptrition ↗</a>
      </div>
      <div class="pj-wrap">
        <aside class="xp-sidepane">
          <div class="xp-sidepane-box">
            <h4>Project Tasks</h4>
            <div class="sp-body">
              <button type="button" id="pj-t1">View Featured</button>
              <button type="button" id="pj-t2">Sync Live GitHub</button>
              <button type="button" id="pj-t3">Open Explorer</button>
            </div>
          </div>
          <div class="xp-sidepane-box">
            <h4>Stats</h4>
            <div class="sp-body">
              <span>${projects.length} featured projects</span>
              <span>Offline-first &amp; 3D Web</span>
            </div>
          </div>
        </aside>
        <div class="pj-grid" id="pj-grid"></div>
      </div>
    `;
    const grid = root.querySelector('#pj-grid');

    function showFeatured() {
      grid.innerHTML = projects.map((p) => `
        <div class="pj-card">
          <div class="pj-top"><h3>${p.title}</h3><span class="pj-badge">${p.badge}</span></div>
          <p class="pj-desc">${p.description}</p>
          <ul>${(p.points || []).map((pt) => `<li>${pt}</li>`).join('')}</ul>
          <div class="pj-tags">${(p.tags || []).map((t) => `<span class="xp-chip">${t}</span>`).join('')}</div>
          <div class="pj-act">
            <a class="xp-btn xp-btn-primary" href="${p.url}" target="_blank" rel="noopener">Source ↗</a>
            <button class="xp-btn" type="button" data-open="${p.id}">Preview in Explorer</button>
          </div>
        </div>
      `).join('');
      grid.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => ctx.openApp('browser', { projectId: b.dataset.open })));
      ctx.setStatus(`${projects.length} featured projects`);
    }

    async function showGH() {
      grid.innerHTML = '<div style="padding:14px">Syncing repositories from api.github.com…</div>';
      try {
        const { repos, cached } = await fetchRepos('treptrition');
        grid.innerHTML = repos.map((r) => `
          <div class="pj-card">
            <div class="pj-top"><h3>${r.name}</h3><span class="pj-badge">${r.language}</span></div>
            <p class="pj-desc">${r.description}</p>
            <div class="pj-act"><a class="xp-btn xp-btn-blue" href="${r.url}" target="_blank" rel="noopener">Open Repo ↗</a><span style="font-size:10.5px;color:#4b5563">★ ${r.stars}</span></div>
          </div>
        `).join('');
        ctx.setStatus(`${repos.length} GitHub repos${cached ? ' (cached)' : ''}`);
      } catch (e) {
        grid.innerHTML = `<div style="padding:14px">Could not reach GitHub API (${e.message}). <a href="https://github.com/treptrition" target="_blank" rel="noopener">Open GitHub ↗</a></div>`;
      }
    }

    const tabs = root.querySelectorAll('[data-tab]');
    const setTab = (t) => {
      tabs.forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
      if (t === 'feat') showFeatured(); else showGH();
    };
    tabs.forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
    root.querySelector('#pj-t1').addEventListener('click', () => setTab('feat'));
    root.querySelector('#pj-t2').addEventListener('click', () => setTab('gh'));
    root.querySelector('#pj-t3').addEventListener('click', () => ctx.openApp('browser'));
    showFeatured();
  },
};
