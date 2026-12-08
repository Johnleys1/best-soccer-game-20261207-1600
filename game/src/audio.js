// Synthesised sound: no audio files, everything is built with WebAudio when a
// gesture has unlocked it. A kick thumps, the whistle tweets, a goal raises a
// short crowd roar, and a click ticks. Mute silences all of it.

export function createAudio() {
  let context = null;
  let muted = false;
  let roarNodes = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** Call from any user gesture so later sounds are allowed to play. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function noiseBuffer(seconds) {
    const ctx = ensure();
    if (!ctx) return null;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function kick() {
    const ctx = ensure();
    if (!ctx || muted) return;
    tone(150, 0.12, 'sine', 0.5);
    tone(70, 0.16, 'sine', 0.4, 0.01);
    const src = ctx.createBufferSource();
    const buffer = noiseBuffer(0.08);
    if (!buffer) return;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.25, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    src.buffer = buffer;
    src.connect(amp).connect(ctx.destination);
    src.start();
  }

  function whistle(blasts) {
    if (muted) return;
    // A pea whistle wobbles: two quick tweets, or three for full time.
    const pattern = blasts === 3 ? [0, 0.22, 0.5] : [0, 0.25];
    const length = blasts === 3 ? 0.16 : 0.2;
    for (const at of pattern) {
      const ctx = ensure();
      if (!ctx) return;
      const t0 = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoAmp = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t0);
      lfo.frequency.setValueAtTime(32, t0);
      lfoAmp.gain.setValueAtTime(120, t0);
      lfo.connect(lfoAmp).connect(osc.frequency);
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
      amp.gain.setValueAtTime(0.12, t0 + length - 0.03);
      amp.gain.exponentialRampToValueAtTime(0.001, t0 + length);
      osc.connect(amp).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + length + 0.02);
      lfo.start(t0);
      lfo.stop(t0 + length + 0.02);
    }
  }

  function cheer() {
    const ctx = ensure();
    if (!ctx || muted) return;
    if (roarNodes) return;
    const src = ctx.createBufferSource();
    const buffer = noiseBuffer(2.2);
    if (!buffer) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, ctx.currentTime);
    filter.frequency.linearRampToValueAtTime(500, ctx.currentTime + 2.0);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.15);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.2);
    src.buffer = buffer;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start();
    roarNodes = { src };
    src.onended = () => { roarNodes = null; };
  }

  function click() {
    tone(880, 0.06, 'sine', 0.18);
  }

  return {
    unlock,
    kick,
    whistle,
    cheer,
    click,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
