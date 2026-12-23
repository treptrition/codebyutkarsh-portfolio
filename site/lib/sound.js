// Synthesized WebAudio UI sounds (100% original, zero copyrighted files)
let ctx = null;
let muted = false;
try { muted = localStorage.getItem('ut.muted') === '1'; } catch (_) {}

function ensure() {
  if (muted) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.04, freqEnd = null, delay = 0) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function play(name = 'click') {
  if (muted) return;
  switch (name) {
    case 'click': tone(720, 0.045, 'triangle', 0.03, 520); break;
    case 'open': tone(340, 0.12, 'sine', 0.04, 620); tone(510, 0.16, 'triangle', 0.025, 860, 0.04); break;
    case 'close': tone(520, 0.11, 'sine', 0.03, 280); break;
    case 'ding': tone(880, 0.18, 'sine', 0.045); tone(1320, 0.24, 'sine', 0.025, null, 0.08); break;
    case 'error': tone(220, 0.14, 'sawtooth', 0.03, 150); tone(180, 0.18, 'sawtooth', 0.025, 110, 0.1); break;
    case 'switch': tone(1400, 0.032, 'square', 0.035, 900); break;
    case 'fizz': tone(2400, 0.14, 'sawtooth', 0.015, 6200); break;
    case 'boot':
      tone(220, 0.32, 'sine', 0.035);
      tone(330, 0.36, 'triangle', 0.025, null, 0.1);
      tone(440, 0.45, 'sine', 0.03, null, 0.2);
      tone(660, 0.55, 'sine', 0.025, null, 0.32);
      break;
    default: tone(600, 0.04, 'sine', 0.025);
  }
}

export function isMuted() { return muted; }
export function setMuted(m) {
  muted = !!m;
  try { localStorage.setItem('ut.muted', muted ? '1' : '0'); } catch (_) {}
}
export function toggleMute() { setMuted(!muted); return muted; }
