import { fetchRepos } from '../lib/github.js';

export default {
  id: 'projects',
  title: 'Projects Explorer',
  icon: 'projects',
  size: [860, 560],
  minSize: [380, 300],
  single: true,
  mount(root, ctx) {
    root.innerHTML = `
      <div class="pj-bar">
        <button class="pj-tab on" data-tab="featured" type="button">Featured Projects</button>
        <button class="pj-tab" data-tab="github" type="button">GitHub Repos (@treptrition)</button>
        <a class="os-btn" style="margin-left:auto;padding:5px 11px;font-size:12px" href="https://github.com/treptrition" target="_blank" rel="noopener">github.com/treptrition ↗</a>
      </div>
      <div class="pj-scroll" id="pj-list"></div>
    `;
    const list = root.querySelector('#pj-list');
    let siteData = null;
    let activeTab = 'featured';

    function renderFeatured() {
      list.textContent = '';
      const projects = siteData?.projects || [];
      for (const p of projects) {
        const card = document.createElement('article');
        card.className = 'pj-card';
        const pts = (p.points || []).map((pt) => `<li>${pt}</li>`).join('');
        const tags = (p.tags || []).map((t) => `<span class="os-chip">${t}</span>`).join('');
        card.innerHTML = `
          <div class="pj-head">
            <h3>${p.title}</h3>
            <span class="pj-badge">${p.badge || p.year || 'Project'}</span>
          </div>
          <p class="pj-desc">${p.description}</p>
          ${pts ? `<ul class="pj-pts">${pts}</ul>` : ''}
          <div class="pj-tags">${tags}</div>
          <div class="pj-actions">
            <a class="os-btn primary" href="${p.url}" target="_blank" rel="noopener">View Source ↗</a>
            <button class="os-btn cyan" type="button" data-code="${p.id}">Architecture Notes</button>
          </div>
        `;
        card.querySelector('[data-code]').addEventListener('click', () => ctx.openApp('code', { projectId: p.id }));
        list.append(card);
      }
      ctx.setStatus(`${projects.length} featured projects`);
    }

    async function renderGitHub() {
      list.innerHTML = `<div class="pj-note">Syncing public repositories from GitHub (@treptrition)…</div>`;
      ctx.setStatus('Fetching GitHub API…');
      try {
        const user = siteData?.settings?.githubUser || 'treptrition';
        const { repos, cached } = await fetchRepos(user);
        list.textContent = '';
        if (!repos.length) {
          list.innerHTML = `<div class="pj-note">No public repositories returned. Visit github.com/${user}.</div>`;
          return;
        }
        for (const r of repos) {
          const card = document.createElement('article');
          card.className = 'pj-card';
          const dt = r.updated ? new Date(r.updated).toLocaleDateString() : '';
          card.innerHTML = `
            <div class="pj-head">
              <h3>${r.name}</h3>
              <span class="pj-badge">${r.language}</span>
            </div>
            <p class="pj-desc">${r.description}</p>
            <div class="pj-meta">★ ${r.stars} · Updated ${dt}</div>
            <div class="pj-actions">
              <a class="os-btn" href="${r.url}" target="_blank" rel="noopener">Open Repo ↗</a>
            </div>
          `;
          list.append(card);
        }
        ctx.setStatus(`${repos.length} GitHub repos${cached ? ' (cached)' : ' (live)'}`);
      } catch (e) {
        list.innerHTML = `<div class="pj-note">Could not reach GitHub API (${e.message}). Open <a style="color:#003399;font-weight:700" href="https://github.com/treptrition" target="_blank" rel="noopener">github.com/treptrition</a> directly.</div>`;
        ctx.setStatus('Offline fallback');
      }
    }

    root.querySelectorAll('.pj-tab').forEach((b) => {
      b.addEventListener('click', () => {
        root.querySelectorAll('.pj-tab').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        activeTab = b.dataset.tab;
        if (activeTab === 'featured') renderFeatured();
        else renderGitHub();
      });
    });

    ctx.site.then((data) => {
      siteData = data;
      renderFeatured();
    });
  },
};
