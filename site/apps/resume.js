import { RESUME } from '../lib/resume-data.js';

export default {
  id: 'resume',
  title: 'Resume — Utkarsh Tiwari',
  icon: 'resume',
  size: [820, 580],
  minSize: [360, 280],
  single: true,
  mount(root, ctx) {
    root.innerHTML = `
      <div class="rs-bar">
        <button class="os-btn primary" id="rs-dl" type="button">Download PDF</button>
        <button class="os-btn" id="rs-print" type="button">Print</button>
        <button class="os-btn cyan" id="rs-mail" type="button">Request Latest PDF</button>
      </div>
      <div class="rs-scroll">
        <article class="rs-paper" id="rs-paper">
          <h1>${RESUME.name}</h1>
          <div class="rs-sub">${RESUME.role}</div>
          <div class="rs-links">
            <span>${RESUME.location}</span>
            ${RESUME.links.map((l) => `<a href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`).join('')}
          </div>
          <div class="rs-h">Summary</div>
          <p style="font-size:12.5px;line-height:1.55;margin:0;color:#27272a">${RESUME.summary}</p>
          <div class="rs-h">Education</div>
          ${RESUME.education.map((e) => `
            <div class="rs-item">
              <strong>${e.school}</strong>
              <div class="rs-meta">${e.degree} · ${e.period} · ${e.location}</div>
              <p style="font-size:12.5px;margin:0;color:#27272a">${e.notes}</p>
            </div>
          `).join('')}
          <div class="rs-h">Projects</div>
          ${RESUME.projects.map((p) => `
            <div class="rs-item">
              <strong>${p.name}</strong> <a style="font-size:11px;color:#003399;margin-left:6px" href="${p.link}" target="_blank" rel="noopener">GitHub ↗</a>
              <div class="rs-meta">${p.stack}</div>
              <ul>${p.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>
            </div>
          `).join('')}
          <div class="rs-h">Achievements &amp; Recognition</div>
          <ul style="font-size:12.5px;line-height:1.55;padding-left:18px;margin:0;color:#27272a">
            ${RESUME.achievements.map((a) => `<li>${a}</li>`).join('')}
          </ul>
          <div class="rs-h">Skills</div>
          <div class="rs-skills">
            ${Object.entries(RESUME.skills).map(([k, v]) => `<div><strong>${k}:</strong> ${v.join(', ')}</div>`).join('')}
          </div>
        </article>
      </div>
    `;

    let site = null;
    ctx.site.then((d) => { site = d; });

    root.querySelector('#rs-dl').addEventListener('click', () => {
      if (site?.settings?.resumeReady) {
        const a = document.createElement('a');
        a.href = site.settings.resumePdfUrl;
        a.download = 'Utkarsh_Tiwari_Resume.pdf';
        document.body.append(a); a.click(); a.remove();
      } else {
        ctx.toast('PDF slot ready — drop Utkarsh_Tiwari_Resume.pdf into assets/resume/!');
      }
    });
    root.querySelector('#rs-print').addEventListener('click', () => {
      const w = window.open('', '_blank', 'width=840,height=960');
      if (!w) return ctx.toast('Popup blocked — use Ctrl+P');
      w.document.write(`<html><head><title>Utkarsh Tiwari Resume</title><style>body{font-family:Arial,sans-serif;padding:30px;max-width:740px;margin:auto;color:#111}h1{margin:0;color:#003399}h2,.rs-h{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#003399;border-bottom:1px solid #9dbbe8;padding-bottom:3px;margin:16px 0 8px}.rs-meta{font-size:12px;color:#555}</style></head><body>${root.querySelector('#rs-paper').innerHTML}</body></html>`);
      w.document.close(); w.print();
    });
    root.querySelector('#rs-mail').addEventListener('click', () => ctx.openMail('Request for Resume PDF — Utkarsh Tiwari'));
    ctx.setStatus('HTML CV · Print & PDF ready');
  },
};
