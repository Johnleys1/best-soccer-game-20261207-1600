// Monsoon Cup — all sound is synthesized with WebAudio: no audio files,
// no network. Whistle, kick thump, crowd swell and the goal horn.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, type, gain, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain, filterFreq, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = filterFreq; filter.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  kick() { this.noise(0.09, 0.5, 300); this.tone(90, 0.08, 'sine', 0.35); }
  pass() { this.noise(0.06, 0.25, 500); }
  whistle(long = false) {
    this.tone(2350, long ? 0.5 : 0.16, 'square', 0.12);
    this.tone(2350, long ? 0.5 : 0.16, 'square', 0.12, long ? 0.6 : 0.2);
    if (long) this.tone(2350, 0.7, 'square', 0.12, 1.2);
  }
  goalCheer() {
    this.noise(1.6, 0.5, 900);
    this.tone(392, 0.5, 'sawtooth', 0.08);
    this.tone(523, 0.5, 'sawtooth', 0.08, 0.12);
    this.tone(659, 0.7, 'sawtooth', 0.08, 0.24);
  }
  saveCheer() { this.noise(0.9, 0.35, 1100); }
}
