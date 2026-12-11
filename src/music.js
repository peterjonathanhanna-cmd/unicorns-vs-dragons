// Two short loops made in the browser. Fun is a bouncy tune.
// Relaxing is a slow pad. Only one plays at a time.

const FUN = {
  step: 0.24,
  melody: [659, 784, 1047, 784, 880, 784, 659, 587, 698, 880, 1047, 880, 784, 659, 587, 523],
  bass: [262, 196, 220, 165, 175, 262, 196, 262],
};
const CALM = {
  step: 0.95,
  melody: [523, 587, 659, 784, 880, 784, 659, 587],
  drone: [262, 330, 392, 349, 330, 294, 262, 247],
};

export function createMusic() {
  let audio = null;
  let master = null;
  let timer = null;
  let generation = 0;
  let cursor = 0;
  let stepIndex = 0;
  let playing = 'off';
  let volume = 0.85;

  function context() {
    if (!audio) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      audio = new Context();
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
  }

  function silence(contextNow) {
    if (!master || !audio) return;
    const old = master;
    const t = contextNow || audio.currentTime;
    old.gain.cancelScheduledValues(t);
    old.gain.setValueAtTime(Math.max(old.gain.value, 0.0001), t);
    old.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    master = null;
    setTimeout(() => old.disconnect(), 400);
  }

  function stop() {
    generation += 1;
    if (timer) clearInterval(timer);
    timer = null;
    if (audio) silence(audio.currentTime);
    playing = 'off';
  }

  function trackGain(mode) {
    const base = mode === 'calm' ? 0.48 : 0.62;
    return Math.max(0.0001, base * volume);
  }

  function setVolume(next) {
    volume = Math.min(1, Math.max(0, next));
    if (!master || !audio || playing === 'off') return;
    const t = audio.currentTime;
    const target = trackGain(playing);
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t);
    master.gain.exponentialRampToValueAtTime(target, t + 0.06);
  }

  function play(mode) {
    if (mode !== 'fun' && mode !== 'calm') {
      stop();
      return;
    }
    const ctx = context();
    if (!ctx) return;
    if (playing === mode && timer) return;
    stop();
    playing = mode;
    const gen = generation;
    master = ctx.createGain();
    master.gain.value = trackGain(mode);
    master.connect(ctx.destination);
    cursor = ctx.currentTime + 0.06;
    stepIndex = 0;
    const pump = mode === 'fun' ? pumpFun : pumpCalm;
    pump(ctx, gen);
    timer = setInterval(() => {
      if (gen !== generation) return;
      pump(ctx, gen);
    }, 90);
  }

  function pumpFun(ctx, gen) {
    const horizon = ctx.currentTime + 0.45;
    if (cursor < ctx.currentTime) cursor = ctx.currentTime + 0.05;
    while (cursor < horizon && gen === generation && master) {
      const note = FUN.melody[stepIndex % FUN.melody.length];
      blip(ctx, master, note, cursor, FUN.step * 0.85, 'triangle', 0.22);
      if (stepIndex % 2 === 0) {
        const bass = FUN.bass[(stepIndex / 2) % FUN.bass.length];
        blip(ctx, master, bass, cursor, FUN.step * 1.7, 'sine', 0.16);
      }
      if (stepIndex % 2 === 1) tick(ctx, master, cursor);
      stepIndex += 1;
      cursor += FUN.step;
    }
  }

  function pumpCalm(ctx, gen) {
    const horizon = ctx.currentTime + 0.5;
    if (cursor < ctx.currentTime) cursor = ctx.currentTime + 0.05;
    while (cursor < horizon && gen === generation && master) {
      const i = stepIndex % CALM.melody.length;
      blip(ctx, master, CALM.melody[i], cursor, CALM.step * 1.35, 'sine', 0.14);
      blip(ctx, master, CALM.drone[i], cursor, CALM.step * 1.8, 'sine', 0.1);
      blip(ctx, master, CALM.drone[i] / 2, cursor, CALM.step * 1.8, 'sine', 0.08);
      stepIndex += 1;
      cursor += CALM.step;
    }
  }

  return { play, setVolume, unlock: context };
}

function blip(ctx, master, freq, time, dur, type, vol) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(vol, time + Math.min(0.05, dur * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(time);
  osc.stop(time + dur + 0.03);
}

function tick(ctx, master, time) {
  const length = Math.floor(ctx.sampleRate * 0.03);
  const buffer = ctx.createBuffer(1, Math.max(1, length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1800;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.05, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  noise.start(time);
  noise.stop(time + 0.05);
}
