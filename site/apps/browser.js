export default {
  id: 'browser',
  title: 'Utkarsh Explorer',
  icon: 'browser',
  size: [780, 520],
  minSize: [380, 280],
  single: true,
  async mount(root, ctx) {
    const data = await ctx.site;
    const projects = data.projects || [];
    root.innerHTML = `
      <div class="xp-menubar"><span>File</span><span>Edit</span><span>View</span><span>Favorites</span><span>Help</span></div>
      <div class="xp-addressbar">
        <span>Address</span>
        <input id="br-url" value="https://codebyutkarsh.in/projects" readonly>
        <button class="xp-btn" id="br-home" type="button">Home</button>
      </div>
      <div class="br-page" id="br-page"></div>
    `;
    const page = root.querySelector('#br-page'), urlEl = root.querySelector('#br-url');

    function renderHome() {
      urlEl.value = 'https://codebyutkarsh.in/portal';
      page.innerHTML = `
        <div class="br-hero"><h2>Utkarsh Explorer</h2><p>Quick portal to projects, GitHub, photography &amp; resume.</p></div>
        <div class="br-grid">
          ${projects.map((p) => `<div class="br-card"><strong>${p.title}</strong><p>${p.description}</p><button class="xp-btn xp-btn-blue" data-id="${p.id}" type="button">Inspect</button></div>`).join('')}
        </div>
        <div class="br-links">
          <a class="xp-btn" href="https://github.com/treptrition" target="_blank" rel="noopener">GitHub ↗</a>
          <a class="xp-btn" href="https://linkedin.com/in/utkarsht2026" target="_blank" rel="noopener">LinkedIn ↗</a>
          <a class="xp-btn" href="https://instagram.com/pixel_boon" target="_blank" rel="noopener">Instagram ↗</a>
        </div>
      `;
      page.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => renderProject(b.dataset.id)));
      ctx.setStatus('Done');
    }

    function renderProject(id) {
      const p = projects.find((x) => x.id === id);
      if (!p) return renderHome();
      urlEl.value = `https://codebyutkarsh.in/projects/${p.id}`;
      page.innerHTML = `
        <button class="xp-btn" id="br-back" type="button">← Back to Portal</button>
        <h2 style="color:#003399;margin:12px 0 4px">${p.title} <span class="xp-chip">${p.badge} · ${p.year}</span></h2>
        <p style="color:#374151">${p.description}</p>
        <ul>${(p.points || []).map((pt) => `<li>${pt}</li>`).join('')}</ul>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin:10px 0">${(p.tags || []).map((t) => `<span class="xp-chip">${t}</span>`).join('')}</div>
        <a class="xp-btn xp-btn-primary" href="${p.url}" target="_blank" rel="noopener">Open Repository / Link ↗</a>
      `;
      page.querySelector('#br-back').addEventListener('click', renderHome);
      ctx.setStatus(`Loaded: ${p.title}`);
    }

    root.querySelector('#br-home').addEventListener('click', renderHome);
    if (ctx.args?.projectId) renderProject(ctx.args.projectId);
    else renderHome();
    return { onArgs: (a) => a?.projectId && renderProject(a.projectId) };
  },
};
