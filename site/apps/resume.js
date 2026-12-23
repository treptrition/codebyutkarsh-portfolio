import { RESUME } from '../lib/resume-data.js';

export default {
  id: 'resume',
  title: 'Resume — Utkarsh Tiwari',
  icon: 'resume',
  size: [780, 540],
  minSize: [360, 280],
  single: true,
  mount(root, ctx) {
    root.innerHTML = `
      <div class="xp-toolbar">
        <button class="xp-btn xp-btn-primary" id="rs-dl" type="button">Download PDF</button>
        <button class="xp-btn" id="rs-print" type="button">Print</button>
        <button class="xp-btn xp-btn-blue" id="rs-mail" type="button">Request Latest PDF</button>
      </div>
      <div class="rs-scroll">
        <article class="rs-paper" id="rs-paper">
          <h1>${RESUME.name}</h1>
          <div class="rs-sub">${RESUME.role}</div>
          <div class="rs-links">
            <span>${RESUME.location}</span>
            ${RESUME.links.map((l) => `<a href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`).join('')}
          </div>
          <h2>Summary</h2>
          <p>${RESUME.summary}</p>
          <h2>Education</h2>
          ${RESUME.education.map((e) => `<div><strong>${e.school}</strong> — ${e.degree} (${e.period})<div class="rs-meta">${e.location} · ${e.notes}</div></div>`).join('')}
          <h2>Projects</h2>
          ${RESUME.projects.map((p) => `<div class="rs-item"><strong>${p.name}</strong> <a href="${p.link}" target="_blank" rel="noopener">GitHub ↗</a><div class="rs-meta">${p.stack}</div><ul>${p.bullets.map((b) => `<li>${b}</li>`).join('')}</ul></div>`).join('')}
          <h2>Achievements</h2>
          <ul>${RESUME.achievements.map((a) => `<li>${a}</li>`).join('')}</ul>
          <h2>Skills</h2>
          ${Object.entries(RESUME.skills).map(([k, v]) => `<div><strong>${k}:</strong> ${v.join(', ')}</div>`).join('')}
        </article>
      </div>
    `;
    let site = null; ctx.site.then((d) => { site = d; });
    root.querySelector('#rs-dl').addEventListener('click', () => {
      if (site?.settings?.resumeReady) {
        const a = document.createElement('a'); a.href = site.settings.resumePdfUrl; a.download = 'Utkarsh_Tiwari_Resume.pdf';
        document.body.append(a); a.click(); a.remove();
      } else ctx.toast('Drop Utkarsh_Tiwari_Resume.pdf into assets/resume/ and set resumeReady: true');
    });
    root.querySelector('#rs-print').addEventListener('click', () => {
      const w = window.open('', '_blank', 'width=820,height=900');
      if (!w) return ctx.toast('Popup blocked — use Ctrl+P');
      w.document.write(`<html><head><title>Utkarsh Tiwari — Resume</title><style>body{font-family:Arial,sans-serif;padding:28px;max-width:740px;margin:auto;color:#111}h1{color:#003399;margin:0}h2{font-size:12px;text-transform:uppercase;color:#003399;border-bottom:1px solid #9dbbe8;padding-bottom:3px;margin:14px 0 6px}.rs-meta{font-size:11.5px;color:#555}</style></head><body>${root.querySelector('#rs-paper').innerHTML}</body></html>`);
      w.document.close(); w.print();
    });
    root.querySelector('#rs-mail').addEventListener('click', () => ctx.openMail('Resume PDF Request — Utkarsh Tiwari'));
    ctx.setStatus('HTML CV · Print & PDF ready');
  },
};
