export default {
  id: 'music',
  title: 'Media Player',
  icon: 'music',
  size: [540, 440],
  minSize: [340, 280],
  single: true,
  async mount(root, ctx) {
    const data = await ctx.site;
    const spotUrl = data?.settings?.spotifyEmbedUrl || 'https://open.spotify.com/embed/playlist/37i9dQZF1DWWQRwui0ExPn?utm_source=generator&theme=0';
    const lofi = ctx.lofi;
    root.innerHTML = `
      <div class="mu-deck">
        <div class="mu-now">
          <div><div class="mu-t" id="mu-t">${lofi.track.title}</div><div class="mu-s">Built-in Lo-Fi Radio</div></div>
          <div class="mu-eq ${lofi.playing ? 'on' : ''}" id="mu-eq"><i></i><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="mu-btns">
          <button class="xp-btn" id="mu-prev" type="button">⏮</button>
          <button class="xp-btn xp-btn-primary" id="mu-play" type="button">${lofi.playing ? '⏸ Pause' : '▶ Play'}</button>
          <button class="xp-btn" id="mu-next" type="button">⏭</button>
          <label style="margin-left:auto;font-size:11px;display:flex;align-items:center;gap:5px">Vol <input id="mu-vol" type="range" min="0" max="1" step="0.05" value="0.28" style="width:76px"></label>
        </div>
        <div class="mu-list" id="mu-list">
          ${lofi.tracks.map((tr, i) => `<button type="button" class="mu-tr${i === lofi.idx ? ' on' : ''}" data-i="${i}">${tr.title}</button>`).join('')}
        </div>
      </div>
      <div style="font-size:11px;color:#374151;margin-top:4px">Spotify Lo-Fi Playlist (official embed):</div>
      <iframe class="mu-spot xp-iframe" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" src="${spotUrl}"></iframe>
    `;
    const sync = () => {
      root.querySelector('#mu-t').textContent = lofi.track.title;
      root.querySelector('#mu-play').textContent = lofi.playing ? '⏸ Pause' : '▶ Play';
      root.querySelector('#mu-eq').classList.toggle('on', lofi.playing);
      root.querySelectorAll('.mu-tr').forEach((b, i) => b.classList.toggle('on', i === lofi.idx));
    };
    root.querySelector('#mu-play').addEventListener('click', () => { lofi.toggle(); sync(); });
    root.querySelector('#mu-prev').addEventListener('click', () => { lofi.prev(); sync(); });
    root.querySelector('#mu-next').addEventListener('click', () => { lofi.next(); sync(); });
    root.querySelector('#mu-vol').addEventListener('input', (e) => lofi.setVolume(Number(e.target.value)));
    root.querySelectorAll('.mu-tr').forEach((b) => b.addEventListener('click', () => { lofi.play(Number(b.dataset.i)); sync(); }));
    ctx.setStatus('WebAudio Lo-Fi Synth + Spotify');
  },
};
