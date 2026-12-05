// audio.js — synthesized sound, no audio files.
// One job: every beep, ping and chime the game makes, built with the
// Web Audio API at run time. Silent until the pilot's first input
// (browsers require a gesture), and a no-op in screenshot mode.

let context = null;
let thrustNodes = null;

export function ensureAudio() {
  try {
    if (!context) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
    }
    if (context.state === 'suspended') void context.resume();
    return true;
  } catch {
    return false;
  }
}

function tone(freq, dur, type, gainValue, slideTo) {
  if (!context) return;
  try {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, context.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + dur);
    gain.gain.setValueAtTime(gainValue, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + dur);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + dur);
  } catch {
    // Audio is garnish; a failure here must never break the game.
  }
}

export function playScanPing() {
  tone(880, 0.5, 'sine', 0.12, 1320);
}

export function playDiscoveryChime() {
  tone(523, 0.25, 'triangle', 0.14);
  setTimeout(() => tone(659, 0.25, 'triangle', 0.14), 110);
  setTimeout(() => tone(784, 0.45, 'triangle', 0.16), 220);
}

export function playThud() {
  tone(90, 0.2, 'square', 0.14, 55);
}

export function playDock() {
  tone(392, 0.3, 'sine', 0.12, 523);
}

export function setThrustHum(on) {
  if (!context) return;
  try {
    if (on && !thrustNodes) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      gain.gain.value = 0.045;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      osc.connect(filter).connect(gain).connect(context.destination);
      osc.start();
      thrustNodes = { osc, gain };
    } else if (!on && thrustNodes) {
      thrustNodes.osc.stop();
      thrustNodes.osc.disconnect();
      thrustNodes = null;
    }
  } catch {
    thrustNodes = null;
  }
}
