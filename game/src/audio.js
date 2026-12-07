// Sound, all synthesised with WebAudio in code: no audio files at all.
// A kick thump, a referee whistle and a crowd-cheer noise burst on goals.

export function createAudio() {
  return {
    context: null,
    muted: false,
    cheerNodes: null,
  };
}

// The context only starts after a user gesture, so create it lazily.
export function ensureAudio(audio) {
  if (audio.context) {
    if (audio.context.state === 'suspended') audio.context.resume();
    return true;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.context = new Ctx();
    return true;
  } catch (e) {
    return false;
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.context) {
    if (audio.muted) audio.context.suspend();
    else audio.context.resume();
  }
  return audio.muted;
}

// A short low thump for kicks, passes and tackles.
export function playKick(audio) {
  if (!audio.context || audio.muted) return;
  const ctx = audio.context;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, now);
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
  gain.gain.setValueAtTime(0.5, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

// A short metallic ping when a shot rattles the woodwork.
export function playPostPing(audio) {
  if (!audio.context || audio.muted) return;
  const ctx = audio.context;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1240, now);
  osc.frequency.exponentialRampToValueAtTime(820, now + 0.12);
  gain.gain.setValueAtTime(0.3, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}

// The referee's whistle: two sharp tones, one after the other.
export function playWhistle(audio, blasts) {
  if (!audio.context || audio.muted) return;
  const ctx = audio.context;
  const count = blasts || 1;
  for (let i = 0; i < count; i++) {
    const start = ctx.currentTime + i * 0.32;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, start);
    osc.frequency.setValueAtTime(2350, start + 0.2);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
    gain.gain.setValueAtTime(0.22, start + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  }
}

// The crowd roars: filtered noise that swells, holds and fades.
export function playCheer(audio) {
  if (!audio.context || audio.muted) return;
  const ctx = audio.context;
  const duration = 1.8;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.5, now + 0.15);
  gain.gain.setValueAtTime(0.5, now + 0.9);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(now);
}
