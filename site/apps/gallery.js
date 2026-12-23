export default {
  id: 'gallery',
  title: 'Photography — @pixel_boon',
  icon: 'gallery',
  size: [780, 520],
  minSize: [340, 260],
  single: true,
  mount(root, ctx) {
    const items = [
      { src: './assets/images/profile.jpg', title: 'Portrait Frame', desc: 'Utkarsh Tiwari · @pixel_boon' },
      { src: './room/art/poster-che.jpg', title: 'Studio Wall — Portrait I', desc: 'Red/black screenprint from the desk wall' },
      { src: './room/art/poster-bhagat.jpg', title: 'Studio Wall — Portrait II', desc: 'Monochrome charcoal print from the desk wall' },
      { src: './room/art/poster-discipline.jpg', title: 'Discipline Creates Freedom', desc: 'Studio wall print' },
      { src: './room/art/poster-revolution.jpg', title: 'Revolution in Thought', desc: 'Studio wall quote print' },
      { src: './room/desktop.jpg', title: 'Rolling Hills Meadow', desc: 'Original sunlit sky & meadow wallpaper powering Utkarsh XP' },
    ];
    root.innerHTML = `
      <div class="gl-head">
        <div>
          <h3>Through the Lens</h3>
          <span style="font-size:12px;color:var(--text-muted)">Event photography, visual studies &amp; studio frames.</span>
        </div>
        <a class="os-btn primary" href="https://instagram.com/pixel_boon" target="_blank" rel="noopener">@pixel_boon on Instagram ↗</a>
      </div>
      <div class="gl-grid">
        ${items.map((it, i) => `
          <figure data-i="${i}">
            <img src="${it.src}" alt="${it.title}" loading="lazy">
            <figcaption><strong>${it.title}</strong>${it.desc}</figcaption>
          </figure>
        `).join('')}
      </div>
      <div class="gl-note">Drop your new camera photos into <code>assets/images/</code> and add them to <code>apps/gallery.js</code> anytime.</div>
      <div class="gl-lb" id="gl-lb">
        <img id="gl-lb-img" alt="">
        <div id="gl-lb-cap" style="font-family:var(--font-mono);font-size:12px;color:#e2e8f0"></div>
        <button class="os-btn" id="gl-lb-x" type="button">Close</button>
      </div>
    `;
    const lb = root.querySelector('#gl-lb');
    const lbImg = root.querySelector('#gl-lb-img');
    const lbCap = root.querySelector('#gl-lb-cap');
    root.querySelectorAll('figure').forEach((f) => {
      f.addEventListener('click', () => {
        const it = items[Number(f.dataset.i)];
        lbImg.src = it.src; lbImg.alt = it.title;
        lbCap.textContent = `${it.title} — ${it.desc}`;
        lb.classList.add('on');
        ctx.sound('click');
      });
    });
    const close = () => lb.classList.remove('on');
    root.querySelector('#gl-lb-x').addEventListener('click', close);
    lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
    ctx.setStatus(`${items.length} frames loaded`);
  },
};
