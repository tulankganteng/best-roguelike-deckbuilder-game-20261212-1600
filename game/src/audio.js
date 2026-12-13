// Tiny WebAudio synth: paper whooshes, ink splats, harbour bells.
// No assets, no network — every sound is folded out of oscillators.

let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', vol = 0.12, slide = 0, delay = 0 } = {}) {
  const a = ac(); if (!a || muted) return;
  const t = a.currentTime + delay;
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, { vol = 0.1, freq = 1200, delay = 0 } = {}) {
  const a = ac(); if (!a || muted) return;
  const t = a.currentTime + delay;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

export const sfx = {
  draw()    { noise(0.12, { vol: 0.05, freq: 2400 }); },
  play()    { noise(0.16, { vol: 0.09, freq: 1600 }); tone(520, 0.1, { type: 'triangle', vol: 0.05, slide: 160 }); },
  hit()     { noise(0.14, { vol: 0.16, freq: 700 }); tone(150, 0.16, { type: 'square', vol: 0.06, slide: -70 }); },
  bigHit()  { noise(0.3, { vol: 0.22, freq: 420 }); tone(90, 0.35, { type: 'square', vol: 0.1, slide: -40 }); },
  block()   { tone(340, 0.12, { type: 'triangle', vol: 0.1 }); tone(510, 0.14, { type: 'triangle', vol: 0.07, delay: 0.05 }); },
  hurt()    { tone(220, 0.22, { type: 'sawtooth', vol: 0.08, slide: -110 }); noise(0.18, { vol: 0.1, freq: 500 }); },
  poison()  { tone(880, 0.2, { type: 'sine', vol: 0.06, slide: -420 }); },
  coin()    { tone(1320, 0.09, { type: 'square', vol: 0.045 }); tone(1760, 0.16, { type: 'square', vol: 0.045, delay: 0.07 }); },
  heal()    { [523, 659, 784].forEach((f, i) => tone(f, 0.22, { type: 'sine', vol: 0.07, delay: i * 0.09 })); },
  power()   { tone(392, 0.3, { type: 'triangle', vol: 0.09, slide: 392 }); },
  turn()    { tone(660, 0.1, { type: 'triangle', vol: 0.06 }); },
  select()  { tone(740, 0.06, { type: 'triangle', vol: 0.05 }); },
  deny()    { tone(180, 0.14, { type: 'square', vol: 0.05 }); },
  win()     { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.1, delay: i * 0.14 })); },
  lose()    { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, { type: 'triangle', vol: 0.1, delay: i * 0.18 })); },
  bell()    { tone(1175, 0.7, { type: 'sine', vol: 0.08 }); tone(1568, 0.5, { type: 'sine', vol: 0.04 }); },
};
