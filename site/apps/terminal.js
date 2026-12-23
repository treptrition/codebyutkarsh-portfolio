export default {
  id: 'terminal',
  title: 'utkarsh@juit-solan: ~',
  icon: 'terminal',
  size: [720, 440],
  minSize: [340, 220],
  single: true,
  mount(root, ctx) {
    root.innerHTML = `
      <canvas class="tm-matrix" aria-hidden="true"></canvas>
      <div class="tm-out" id="tm-out"></div>
      <form class="tm-inrow" id="tm-form">
        <span class="tm-prompt">utkarsh@juit:~$</span>
        <input class="tm-in" id="tm-in" autocomplete="off" spellcheck="false" placeholder="type 'help'…">
      </form>
    `;
    const out = root.querySelector('#tm-out');
    const inp = root.querySelector('#tm-in');
    const form = root.querySelector('#tm-form');
    const mxCv = root.querySelector('.tm-matrix');
    const hist = [];
    let hi = -1, mxRaf = 0, mxOn = false;
    let site = null;
    ctx.site.then((s) => { site = s; });

    const print = (html) => {
      const d = document.createElement('div');
      d.className = 'tm-line';
      d.innerHTML = html;
      out.append(d);
      out.scrollTop = out.scrollHeight;
    };

    const banner = () => {
      print(`<pre style="margin:0 0 8px;line-height:1.15;font-size:11px;white-space:pre;overflow-x:auto"><span class="tm-p">   ____ ___  ____  _____ ______   ___   _ _____ _  __</span>\n<span class="tm-prompt">  / ___/ _ \\|  _ \\| ____|  _ \\ \\ / / | | |_   _| |/ /</span>\n<span class="tm-a"> | |  | | | | | | |  _| | |_) \\ V /| | | | | | | ' / </span>\n<span class="tm-p">  \\____\\___/|____/|_____|____/ |_|  \\___/  |_| |_|\\_\\</span></pre>`);
      print(`<span class="tm-m">Utkarsh XP Command Prompt · v2.6 · type <b style="color:#55ffff">help</b> to list commands.</span>\n`);
    };

    function runMatrix() {
      mxOn = !mxOn;
      mxCv.classList.toggle('on', mxOn);
      if (!mxOn) { cancelAnimationFrame(mxRaf); return print('<span class="tm-m">matrix stopped.</span>'); }
      const g = mxCv.getContext('2d');
      mxCv.width = root.clientWidth || 700;
      mxCv.height = root.clientHeight || 400;
      const cols = Math.floor(mxCv.width / 14);
      const drops = Array(cols).fill(1);
      const draw = () => {
        if (!mxOn) return;
        g.fillStyle = 'rgba(9,9,16,0.12)';
        g.fillRect(0, 0, mxCv.width, mxCv.height);
        g.fillStyle = '#22d3ee';
        g.font = '13px monospace';
        drops.forEach((y, i) => {
          g.fillText(Math.random() > 0.5 ? '1' : '0', i * 14, y * 14);
          if (y * 14 > mxCv.height && Math.random() > 0.96) drops[i] = 0;
          drops[i]++;
        });
        mxRaf = requestAnimationFrame(draw);
      };
      draw();
      print('<span class="tm-g">matrix enabled. run "matrix" again to stop.</span>');
    }

    const CMDS = {
      help: () => print([
        '<span class="tm-a">Available commands:</span>',
        '  <span class="tm-prompt">whoami</span>         profile &amp; quote',
        '  <span class="tm-prompt">neofetch</span>       system specs &amp; stack',
        '  <span class="tm-prompt">projects</span>       featured builds',
        '  <span class="tm-prompt">skills</span>         technical &amp; creative toolkit',
        '  <span class="tm-prompt">wins</span>           hackathons &amp; recognitions',
        '  <span class="tm-prompt">open &lt;app&gt;</span>     launch window (projects, resume, snake, music…)',
        '  <span class="tm-prompt">redbull</span>        drink a Red Bull (3x = Turbo Mode)',
        '  <span class="tm-prompt">lofi</span>           toggle ambient synth radio',
        '  <span class="tm-prompt">matrix</span>         toggle cyber rain',
        '  <span class="tm-prompt">sudo hire</span>      fast-track recruiter contact',
        '  <span class="tm-prompt">clear</span>          clear output',
      ].join('\n')),
      whoami: () => print(
        `<span class="tm-p">Utkarsh Tiwari</span> — B.Tech CSE @ JUIT Solan\n` +
        `<span class="tm-m">Developer · Photographer (@pixel_boon)</span>\n` +
        `“I build with logic and frame with light — chasing the same patience in both.”`
      ),
      neofetch: () => print(
        `<span class="tm-prompt">utkarsh@juit-solan</span>\n` +
        `─────────────────────────\n` +
        `<span class="tm-a">OS:</span>       Dark Topographic Dev OS v2.6\n` +
        `<span class="tm-a">Host:</span>     codebyutkarsh.in (Blender Cycles + Three.js)\n` +
        `<span class="tm-a">Stack:</span>    Kotlin · Python · C · SQL · JS · Compose\n` +
        `<span class="tm-a">Camera:</span>   @pixel_boon\n` +
        `<span class="tm-a">Caffeine:</span> ${ctx.caffeine.count} Red Bull(s)\n` +
        `<span class="tm-a">Uptime:</span>   shipping since 2024`
      ),
      projects: () => {
        const list = (site?.projects || []).map((p) => `  • <span class="tm-prompt">${p.title}</span> [${p.badge}] — ${p.description}`).join('\n');
        print(list || 'Opening projects…');
      },
      skills: () => print(
        `<span class="tm-a">Tech:</span>     ${(site?.skills?.technical || []).join(', ')}\n` +
        `<span class="tm-a">Creative:</span> ${(site?.skills?.creative || []).join(', ')}`
      ),
      wins: () => {
        const list = (site?.achievements || []).map((a) => `  ★ <span class="tm-g">${a.title}</span> — ${a.meta}`).join('\n');
        print(list);
      },
      ls: () => print('about.md  projects/  resume.pdf  gallery/  contact.eml  games/  redbull.sh'),
      redbull: () => {
        const n = ctx.caffeine.drink();
        print(`<span class="tm-a">*fsssh!*</span> Caffeine level: ${n}${n >= 3 ? ' — <span class="tm-p">TURBO MODE ACTIVE</span>' : ''}`);
      },
      lofi: () => {
        const on = ctx.lofi.toggle();
        print(on ? `<span class="tm-g">♫ Playing:</span> ${ctx.lofi.track.title}` : '<span class="tm-m">Lo-fi radio paused.</span>');
      },
      matrix: runMatrix,
      clear: () => { out.textContent = ''; },
      contact: () => { ctx.openApp('contact'); print('<span class="tm-g">Opened Contact window.</span>'); },
      resume: () => { ctx.openApp('resume'); print('<span class="tm-g">Opened Resume window.</span>'); },
      'sudo hire': () => {
        print('<span class="tm-g">[ACCESS GRANTED]</span> Good instinct. Opening Contact + Resume…');
        ctx.openApp('resume');
        ctx.openApp('contact');
        ctx.sound('ding');
      },
    };

    function exec(raw) {
      const cmd = raw.trim();
      if (!cmd) return;
      hist.push(cmd); hi = hist.length;
      print(`<span class="tm-prompt">utkarsh@juit:~$</span> ${cmd.replace(/[<>]/g, '')}`);
      const low = cmd.toLowerCase();
      if (CMDS[low]) return CMDS[low]();
      if (low.startsWith('open ')) {
        const target = low.slice(5).trim();
        ctx.openApp(target).catch(() => print(`<span class="tm-a">Unknown app:</span> ${target}`));
        return;
      }
      if (low.startsWith('cat ')) {
        const f = low.slice(4).trim();
        if (f === 'about.md') return CMDS.whoami();
        if (f === 'resume.pdf') return CMDS.resume();
        return print(`<span class="tm-m">cat: ${f}: try "open ${f.split('.')[0]}"</span>`);
      }
      print(`<span class="tm-m">command not found:</span> ${low}  (try <span class="tm-prompt">help</span>)`);
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      exec(inp.value);
      inp.value = '';
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && hi > 0) { inp.value = hist[--hi]; e.preventDefault(); }
      else if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || ''; e.preventDefault(); }
    });
    root.addEventListener('click', () => inp.focus());

    banner();
    setTimeout(() => inp.focus(), 60);
    ctx.setStatus('bash · codebyutkarsh-os');
    return { unmount: () => { mxOn = false; cancelAnimationFrame(mxRaf); } };
  },
};
