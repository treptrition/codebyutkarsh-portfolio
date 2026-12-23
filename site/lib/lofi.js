// Built-in WebAudio ambient lo-fi synth radio (plays both in the 3D room speaker and the Music app!)
const CHORDS = [
  [220.0, 261.63, 329.63, 392.0],   // Am7
  [174.61, 220.0, 261.63, 329.63],  // Fmaj7
  [196.0, 246.94, 293.66, 349.23],  // G7
  [164.81, 196.0, 246.94, 293.66],  // Em7
];

export const TRACKS = [
  { id: 'night-compile', title: 'Night Compile (Lo-Fi)', artist: 'codebyutkarsh radio', bpm: 74, chords: [0, 1, 2, 3], cutoff: 680 },
  { id: 'solan-rain', title: 'Solan Dusk & Rain', artist: 'codebyutkarsh radio', bpm: 66, chords: [1, 3, 0, 2], cutoff: 520 },
  { id: 'redbull-loop', title: '2AM Topographic Loop', artist: 'codebyutkarsh radio', bpm: 84, chords: [0, 2, 1, 3], cutoff: 820 },
];

export function createLofi({ onChange } = {}) {
  let ctx = null, master = null, timer = null, noiseSrc = null;
  let playing = false, trackIdx = 0, step = 0, vol = 0.28;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = vol;
    master.connect(ctx.destination);
    return ctx;
  }

  function startVinyl() {
    if (!ctx || noiseSrc) return;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.012 + (Math.random() > 0.9994 ? (Math.random() - 0.5) * 0.22 : 0);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1800; hp.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = 0.22;
    src.connect(hp).connect(g).connect(master);
    src.start();
    noiseSrc = src;
  }

  function stopVinyl() {
    if (noiseSrc) { try { noiseSrc.stop(); } catch (_) {} noiseSrc = null; }
  }

  function playChord(freqs, dur, cutoff) {
    const t = ctx.currentTime;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = cutoff; lp.Q.value = 0.8;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.linearRampToValueAtTime(0.11, t + 0.14);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(cg).connect(master);
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 === 0 ? 'triangle' : 'sine';
      o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004);
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.08);
    });
  }

  function kick() {
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(118, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.25);
  }

  function snare() {
    const t = ctx.currentTime;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.12, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = ctx.createBufferSource(); s.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    s.connect(bp).connect(g).connect(master);
    s.start(t);
  }

  function tick() {
    if (!playing || !ctx) return;
    const tr = TRACKS[trackIdx];
    const barBeat = step % 8;
    const chord = CHORDS[tr.chords[Math.floor(step / 8) % tr.chords.length]];
    const beatSec = 60 / tr.bpm / 2;
    if (barBeat === 0) playChord(chord, beatSec * 8.2, tr.cutoff);
    if (barBeat === 0 || barBeat === 5) kick();
    if (barBeat === 2 || barBeat === 6) snare();
    step++;
  }

  function notify() { if (onChange) onChange({ playing, track: TRACKS[trackIdx], trackIdx, volume: vol }); }

  function start(idx) {
    if (typeof idx === 'number') trackIdx = ((idx % TRACKS.length) + TRACKS.length) % TRACKS.length;
    const c = ensure();
    if (!c) return false;
    c.resume().catch(() => {});
    stopTimer();
    playing = true;
    startVinyl();
    const tr = TRACKS[trackIdx];
    const ms = Math.round((60000 / tr.bpm) / 2);
    tick();
    timer = setInterval(tick, ms);
    notify();
    return true;
  }

  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function stop() {
    playing = false;
    stopTimer();
    stopVinyl();
    notify();
  }
  function toggle() { return playing ? (stop(), false) : start(); }
  function next() { start(trackIdx + 1); }
  function prev() { start(trackIdx - 1); }
  function setVolume(v) {
    vol = Math.max(0, Math.min(1, Number(v) || 0));
    if (master) master.gain.setTargetAtTime(vol, ctx.currentTime, 0.05);
    notify();
  }
  function duck(factor) {
    if (master && ctx) master.gain.setTargetAtTime(vol * factor, ctx.currentTime, 0.18);
  }

  return {
    tracks: TRACKS,
    get playing() { return playing; },
    get trackIdx() { return trackIdx; },
    get track() { return TRACKS[trackIdx]; },
    get volume() { return vol; },
    start, stop, toggle, next, prev, setVolume, duck,
  };
}
