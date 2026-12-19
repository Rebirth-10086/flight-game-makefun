// Synthesized sound: engine hum tied to throttle, ring chimes, wind, touchdown.
// No audio files — everything is WebAudio oscillators and filtered noise.

let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engineOsc = ctx.createOscillator(); engineOsc.type = "sawtooth"; engineOsc.frequency.value = 55;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420;
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engineOsc.connect(lp).connect(engineGain).connect(ctx.destination); engineOsc.start();
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 700; bp.Q.value = 0.6;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  src.connect(bp).connect(windGain).connect(ctx.destination); src.start();
}

export function setEngine(throttle, speedKt, flying) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(48 + throttle * 85 + speedKt * 0.12, t, 0.1);
  engineGain.gain.setTargetAtTime(flying ? 0.018 + throttle * 0.05 : 0, t, 0.15);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.09, speedKt / 2600) : 0, t, 0.2);
}

function tone(freq, dur, type = "sine", vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  ring: (perfect) => { tone(perfect ? 1180 : 880, 0.35, "sine", 0.18); tone(perfect ? 1760 : 1320, 0.45, "sine", 0.12, null, 0.07); },
  miss: () => tone(240, 0.3, "triangle", 0.12, 170),
  warn: () => tone(660, 0.12, "square", 0.05),
  thud: () => { tone(70, 0.35, "sine", 0.3, 42); tone(140, 0.15, "triangle", 0.12, 80); },
  crash: () => { tone(160, 0.7, "sawtooth", 0.2, 38); tone(60, 0.9, "sine", 0.3, 30); },
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, "triangle", 0.16, null, i * 0.13)),
  click: () => tone(740, 0.06, "triangle", 0.08),
};

export function toggleMute() {
  muted = !muted;
  if (ctx && muted) { engineGain.gain.value = 0; windGain.gain.value = 0; }
  return muted;
}
