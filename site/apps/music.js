export default {
  id: 'music',
  title: 'Lo-Fi Synth Radio & Spotify',
  icon: 'music',
  size: [560, 500],
  minSize: [340, 320],
  single: true,
  mount(root, ctx) {
    const lofi = ctx.lofi;
    root.innerHTML = `
      <div class="mu-deck">
        <div class="mu-now">
          <div>
            <div class="mu-title" id="mu-t">${lofi.track.title}</div>
            <div class="mu-sub">Built-in WebAudio Synth · zero buffering</div>
          </div>
          <div class="mu-bars" id="mu-bars"><i></i><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="mu-ctrls">
          <button class="os-btn" id="mu-prev" type="button">⏮</button>
          <button class="os-btn primary" id="mu-play" type="button">${lofi.playing ? 'Pause' : 'Play Lo-Fi'}</button>
          <button class="os-btn" id="mu-next" type="button">⏭</button>
          <label style="margin-left:auto;display:flex;align-items:center;gap:6px;font-family:var(--font-mono);font-size:11px;color:var(--text-muted)">
            Vol <input id="mu-vol" type="range" min="0" max="1" step="0.02" value="${lofi.volume}" style="width:90px">
          </label>
        </div>
        <div class="mu-tracks" id="mu-tracks"></div>
      </div>
      <div>
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);margin-bottom:6px">Spotify Lo-Fi Beats (official embed):</div>
        <iframe class="mu-spot" id="mu-spot" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          src="https://open.spotify.com/embed/playlist/37i9dQZF1DWWQRwui0ExPn?utm_source=generator&theme=0"></iframe>
      </div>
    `;
    const titleEl = root.querySelector('#mu-t');
    const playBtn = root.querySelector('#mu-play');
    const bars = root.querySelector('#mu-bars');
    const tracksEl = root.querySelector('#mu-tracks');

    function sync() {
      titleEl.textContent = lofi.track.title;
      playBtn.textContent = lofi.playing ? 'Pause' : 'Play Lo-Fi';
      bars.classList.toggle('play', lofi.playing);
      tracksEl.textContent = '';
      lofi.tracks.forEach((tr, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mu-track' + (i === lofi.trackIdx ? ' on' : '');
        b.innerHTML = `<span>${i + 1}. ${tr.title}</span><span>${tr.bpm} BPM</span>`;
        b.addEventListener('click', () => { lofi.start(i); sync(); });
        tracksEl.append(b);
      });
      ctx.setStatus(lofi.playing ? `Playing · ${lofi.track.title}` : 'Paused');
    }

    root.querySelector('#mu-play').addEventListener('click', () => { lofi.toggle(); sync(); });
    root.querySelector('#mu-prev').addEventListener('click', () => { lofi.prev(); sync(); });
    root.querySelector('#mu-next').addEventListener('click', () => { lofi.next(); sync(); });
    root.querySelector('#mu-vol').addEventListener('input', (e) => lofi.setVolume(e.target.value));
    sync();
  },
};
