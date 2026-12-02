// audio.js — tiny synthesised sounds (Web Audio, no audio files, no network).
// Every effect is a short oscillator blip; the game stays silent until the
// player first interacts, as browsers require.

let audioCtx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ctx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  return audioCtx;
}

/** Play one note: a sine/triangle blip sliding from freq to freq*slide. */
function blip(freq, duration, type, volume, slide = 1) {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), ac.currentTime + duration);
  gain.gain.setValueAtTime(volume, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + duration + 0.02);
}

/** Named effects the game triggers. */
export const sfx = {
  plant() { blip(320, 0.12, 'triangle', 0.12, 0.7); },
  water() { blip(620, 0.18, 'sine', 0.1, 0.55); setTimeout(() => blip(520, 0.14, 'sine', 0.08, 0.6), 70); },
  harvest() { blip(520, 0.1, 'triangle', 0.12, 1.4); setTimeout(() => blip(780, 0.14, 'triangle', 0.12, 1.2), 90); },
  coin() { blip(990, 0.09, 'sine', 0.1, 1.3); setTimeout(() => blip(1320, 0.12, 'sine', 0.09, 1), 80); },
  error() { blip(160, 0.16, 'square', 0.05, 0.8); },
  weed() { blip(220, 0.1, 'sawtooth', 0.05, 0.6); },
  sleep() { blip(440, 0.25, 'sine', 0.08, 0.5); setTimeout(() => blip(330, 0.3, 'sine', 0.07, 0.6), 160); },
  dawn() { blip(392, 0.16, 'triangle', 0.09, 1.25); setTimeout(() => blip(523, 0.2, 'triangle', 0.09, 1.2), 130); },
  click() { blip(700, 0.05, 'square', 0.04, 1); },
};
