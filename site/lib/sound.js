// Original WebAudio UI chimes & clicks (zero copyrighted sounds)
let ctx = null;
let muted = false;
try { muted = localStorage.getItem('ux.muted') === '1'; } catch (_) {}

function ensure() {
  if (muted) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.04, end = null, delay = 0) {
  const c = ensure(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (end) o.frequency.exponentialRampToValueAtTime(end, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export function play(name = 'click') {
  if (muted) return;
  switch (name) {
    case 'click': tone(760, 0.04, 'triangle', 0.026, 520); break;
    case 'open': tone(380, 0.10, 'sine', 0.032, 640); tone(540, 0.14, 'triangle', 0.02, 820, 0.035); break;
    case 'close': tone(500, 0.10, 'sine', 0.028, 280); break;
    case 'ding': tone(880, 0.18, 'sine', 0.04); tone(1318, 0.28, 'sine', 0.026, null, 0.08); break;
    case 'error': tone(240, 0.12, 'sawtooth', 0.026, 170); tone(190, 0.18, 'sawtooth', 0.022, 120, 0.09); break;
    case 'switch': tone(1280, 0.028, 'square', 0.025, 860); break;
    case 'boot':
      tone(261.63, 0.34, 'sine', 0.035);
      tone(329.63, 0.38, 'triangle', 0.026, null, 0.10);
      tone(392.00, 0.44, 'sine', 0.030, null, 0.20);
      tone(523.25, 0.62, 'sine', 0.026, null, 0.34);
      break;
    default: tone(620, 0.04, 'sine', 0.022);
  }
}

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('ux.muted', muted ? '1' : '0'); } catch (_) {}
  return muted;
}
