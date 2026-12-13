// audio.js — synthesized WebAudio only: no files, no network. M toggles mute.
let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted || !ensureContext()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export function playSfx(name) {
  switch (name) {
    case 'select': tone(660, 0.07, 'triangle', 0.05); break;
    case 'move': tone(320, 0.12, 'sine', 0.05, 440); break;
    case 'hit': tone(180, 0.16, 'square', 0.07, 90); tone(90, 0.2, 'sine', 0.1, 55); break;
    case 'crit': tone(880, 0.1, 'square', 0.06, 1320); tone(220, 0.22, 'square', 0.08, 80, 0.05); break;
    case 'miss': tone(520, 0.18, 'sine', 0.05, 240); break;
    case 'heal': tone(523, 0.14, 'sine', 0.06); tone(659, 0.14, 'sine', 0.06, null, 0.09);
                 tone(784, 0.2, 'sine', 0.06, null, 0.18); break;
    case 'mark': tone(1180, 0.12, 'triangle', 0.06, 1560); break;
    case 'push': tone(140, 0.2, 'sawtooth', 0.06, 70); break;
    case 'ignite': tone(70, 0.5, 'sawtooth', 0.12, 40); tone(1200, 0.3, 'square', 0.04, 200); break;
    case 'turn': tone(440, 0.1, 'triangle', 0.06); tone(587, 0.14, 'triangle', 0.06, null, 0.1); break;
    case 'victory': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.08, null, i * 0.14)); break;
    case 'defeat': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.08, null, i * 0.16)); break;
    case 'click': tone(740, 0.05, 'triangle', 0.04); break;
  }
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }
