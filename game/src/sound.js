// Sound made from nothing: a referee's whistle, a boot on the ball and a crowd that
// rises when the ball crosses the line, all synthesised with WebAudio. The context is
// only created after a real gesture, and every call is safe when there is no audio.

let context = null;
let master = null;

export function unlockAudio() {
  if (context !== null) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  try {
    context = new (window.AudioContext || window.webkitAudioContext)();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
  } catch {
    context = null;
  }
}

function tone(freqFrom, freqTo, seconds, type, gainPeak, when = 0) {
  if (context === null) return;
  const start = context.currentTime + when;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function noise(seconds, gainPeak, filterFreq, when = 0) {
  if (context === null) return;
  const start = context.currentTime + when;
  const frames = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, frames, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = context.createGain();
  gain.gain.value = gainPeak;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(start);
}

export const sound = {
  kick(power = 0.5) {
    noise(0.09, 0.25 + power * 0.4, 300);
    tone(120, 55, 0.1, 'sine', 0.5);
  },
  whistle(times = 1) {
    for (let i = 0; i < times; i += 1) {
      tone(2350, 2100, 0.16, 'square', 0.12, i * 0.22);
      noise(0.16, 0.05, 2400, i * 0.22);
    }
  },
  cheer() {
    noise(1.4, 0.5, 900);
    noise(1.1, 0.3, 1400, 0.15);
    tone(392, 392, 0.5, 'triangle', 0.08, 0.05);
    tone(523, 523, 0.6, 'triangle', 0.08, 0.2);
    tone(659, 659, 0.8, 'triangle', 0.08, 0.35);
  },
  groan() {
    tone(220, 130, 0.7, 'triangle', 0.14);
    noise(0.7, 0.16, 500);
  },
  click() {
    tone(660, 660, 0.05, 'sine', 0.15);
  },
};
