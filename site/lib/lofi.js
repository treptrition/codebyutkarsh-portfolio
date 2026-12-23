// Built-in WebAudio warm cozy lo-fi synth radio (zero external files)
const TRACKS = [
  { title: 'Dusk Over Solan', bpm: 74, chords: [[220, 261.63, 329.63, 392], [174.61, 220, 261.63, 329.63], [196, 246.94, 293.66, 349.23], [164.81, 196, 246.94, 293.66]] },
  { title: 'Warm CRT Hum', bpm: 80, chords: [[196, 246.94, 293.66, 369.99], [164.81, 196, 246.94, 293.66], [130.81, 164.81, 196, 246.94], [146.83, 185, 220, 261.63]] },
  { title: 'Late Night Kotlin', bpm: 70, chords: [[246.94, 293.66, 369.99, 440], [220, 261.63, 329.63, 392], [174.61, 220, 261.63, 349.23], [196, 246.94, 293.66, 392]] },
];

export function createLofi({ onChange } = {}) {
  let ctx = null, master = null, noise = null, timer = null, step = 0;
  let playing = false, idx = 0, vol = 0.28;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = vol;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function startNoise() {
    if (noise || !ctx) return;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() > 0.996 ? 0.14 : 0.015);
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1400;
    const g = ctx.createGain(); g.gain.value = 0.18;
    s.connect(hp).connect(g).connect(master); s.start();
    noise = s;
  }

  function stopNoise() { if (noise) { try { noise.stop(); } catch (_) {} noise = null; } }

  function tick() {
    if (!playing || !ctx) return;
    const tr = TRACKS[idx];
    const chord = tr.chords[step % tr.chords.length];
    const dur = (60 / tr.bpm) * 2.0;
    const t = ctx.currentTime;
    chord.forEach((f, i) => {
      const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = i === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f * (1 + (Math.random() - 0.5) * 0.004), t);
      lp.type = 'lowpass'; lp.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.15);
      o.connect(lp).connect(g).connect(master);
      o.start(t); o.stop(t + dur * 1.2);
    });
    step++;
    timer = setTimeout(tick, dur * 1000);
  }

  function emit() { if (onChange) onChange({ playing, idx, track: TRACKS[idx] }); }

  return {
    tracks: TRACKS,
    get playing() { return playing; },
    get track() { return TRACKS[idx]; },
    get idx() { return idx; },
    setVolume(v) { vol = Math.max(0, Math.min(1, v)); if (master) master.gain.value = vol; },
    play(i) {
      if (typeof i === 'number') idx = (i + TRACKS.length) % TRACKS.length;
      ensure(); stopNoise(); clearTimeout(timer);
      playing = true; step = 0; startNoise(); tick(); emit();
    },
    stop() { playing = false; clearTimeout(timer); stopNoise(); emit(); },
    toggle() { if (playing) this.stop(); else this.play(idx); return playing; },
    next() { this.play(idx + 1); },
    prev() { this.play(idx - 1); },
  };
}
