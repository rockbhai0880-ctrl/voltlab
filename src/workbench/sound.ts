/* Small Web Audio helper for relay clacks, button clicks and meter beeps. */

export type SoundName = 'click' | 'energize' | 'release' | 'trip' | 'beep' | 'ok';

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(value: boolean) {
  enabled = value;
  if (!value && ctx) void ctx.suspend();
}

export function ensureAudio(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, duration: number, type: OscillatorType, gainValue: number, endFreq?: number, delay = 0) {
  const audio = ensureAudio();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

export function playSound(name: SoundName) {
  if (!enabled) return;
  switch (name) {
    case 'click':
      tone(190, 0.035, 'square', 0.025, 130);
      break;
    case 'energize':
      tone(92, 0.16, 'sawtooth', 0.04, 168);
      tone(230, 0.07, 'triangle', 0.025, 320, 0.02);
      break;
    case 'release':
      tone(160, 0.11, 'triangle', 0.03, 72);
      break;
    case 'trip':
      tone(110, 0.32, 'square', 0.055, 52);
      tone(82, 0.22, 'sawtooth', 0.035, 40, 0.13);
      break;
    case 'beep':
      tone(880, 0.12, 'sine', 0.05);
      break;
    case 'ok':
      tone(620, 0.07, 'sine', 0.035, 880);
      break;
    default:
      break;
  }
}
