export default {
  id: 'media',
  title: 'My Pictures — @pixel_boon',
  icon: 'media',
  size: [760, 500],
  minSize: [340, 260],
  single: true,
  mount(root, ctx) {
    const items = [
      { src: './assets/images/profile.jpg', t: 'Portrait Frame', d: 'Utkarsh Tiwari · @pixel_boon' },
      { src: './room/art/art-mountains.jpg', t: 'Solan Dusk — JUIT Hills', d: 'Original print from the bedroom wall' },
      { src: './room/art/art-camera.jpg', t: 'Frame the Light', d: 'Vintage camera illustration (@pixel_boon)' },
      { src: './room/art/art-startsmall.jpg', t: 'Start Small', d: 'Cozy desk postcard print' },
      { src: './room/art/art-sky.jpg', t: 'Go Look At The Sky', d: 'Night sky print from the wall' },
      { src: './room/poster.jpg', t: 'Bedroom Setup at Dusk', d: 'Blender 5.3 Cycles render' },
    ];
    root.innerHTML = `
      <div class="xp-toolbar">
        <strong>Through the Lens — @pixel_boon</strong>
        <a class="xp-btn xp-btn-blue" style="margin-left:auto" href="https://instagram.com/pixel_boon" target="_blank" rel="noopener">Instagram ↗</a>
      </div>
      <div class="md-grid">
        ${items.map((it, i) => `<figure data-i="${i}"><img src="${it.src}" alt="${it.t}" loading="lazy"><figcaption><strong>${it.t}</strong>${it.d}</figcaption></figure>`).join('')}
      </div>
      <div class="md-lb" id="md-lb"><img id="md-img" alt=""><div id="md-cap"></div><button class="xp-btn" id="md-x" type="button">Close</button></div>
    `;
    const lb = root.querySelector('#md-lb'), img = root.querySelector('#md-img'), cap = root.querySelector('#md-cap');
    root.querySelectorAll('figure').forEach((f) => f.addEventListener('click', () => {
      const it = items[Number(f.dataset.i)];
      img.src = it.src; cap.textContent = `${it.t} — ${it.d}`; lb.classList.add('on');
    }));
    const close = () => lb.classList.remove('on');
    root.querySelector('#md-x').addEventListener('click', close);
    lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
    ctx.setStatus(`${items.length} pictures`);
  },
};
