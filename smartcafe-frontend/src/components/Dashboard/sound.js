// WebAudio beeps, so there is no audio file to load. Browsers keep the context
// suspended until the user touches the page.
const STORAGE_KEY = "smartcafe_sound";
let context = null;

export const soundWanted = () => localStorage.getItem(STORAGE_KEY) === "on";

export function rememberSound(on) {
  localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
}

export async function unlockSound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return false;
  context = context || new Audio();
  if (context.state === "suspended") await context.resume();
  return context.state === "running";
}

export const soundReady = () => context?.state === "running";

function tone(frequency, start, length) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const at = context.currentTime + start;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + length + 0.05);
}

// Two rising notes for each new order.
export function chime(times = 1) {
  if (!soundReady()) return;
  for (let i = 0; i < times; i += 1) {
    tone(660, i * 0.7, 0.25);
    tone(988, i * 0.7 + 0.18, 0.4);
  }
}

// Three short beeps for a table that is calling.
export function alarm() {
  if (!soundReady()) return;
  [0, 0.25, 0.5].forEach((at) => tone(880, at, 0.18));
}
