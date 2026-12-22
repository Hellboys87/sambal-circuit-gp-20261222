// Sambal Circuit GP — all sound is synthesized with WebAudio.
// No audio files, no network: a two-oscillator engine hum that follows
// the player's speed, plus short jingles for items, hits and the podium.
// Audio starts on the first user gesture, as browsers require; M mutes.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startEngine();
  }

  startEngine() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineSub = ctx.createOscillator();
    this.engineSub.type = 'square';
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineSub.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineSub.start();
  }

  // Called every frame with the player speed (px/s) and boost state.
  updateEngine(speed, boosting, racing) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const rev = Math.min(1, Math.abs(speed) / 640);
    const base = 62 + rev * 215 + (boosting ? 38 : 0);
    this.engineOsc.frequency.setTargetAtTime(base, t, 0.06);
    this.engineSub.frequency.setTargetAtTime(base * 0.5 + 3, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(360 + rev * 1500, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + rev * 0.05 : 0.012, t, 0.1);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + dur);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  noiseBurst(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const frames = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
  }

  countdownBeep(final) {
    this.tone(final ? 880 : 440, final ? 0.42 : 0.18, 'square', 0.13);
  }

  itemJingle() {
    this.tone(660, 0.1, 'triangle', 0.15);
    this.tone(880, 0.1, 'triangle', 0.15, null, 0.08);
    this.tone(1320, 0.16, 'triangle', 0.15, null, 0.16);
  }

  boostWhoosh() {
    this.noiseBurst(0.45, 0.2, 900);
    this.tone(240, 0.4, 'sawtooth', 0.07, 720);
  }

  shellLaunch() {
    this.tone(520, 0.22, 'square', 0.1, 980);
  }

  dropBlip() {
    this.tone(380, 0.14, 'sine', 0.13, 190);
  }

  shieldHum() {
    this.tone(520, 0.3, 'sine', 0.11, 780);
    this.tone(1040, 0.3, 'sine', 0.06, 1240, 0.05);
  }

  shieldPop() {
    this.noiseBurst(0.18, 0.18, 2200);
    this.tone(980, 0.16, 'triangle', 0.12, 420);
  }

  spinWhistle() {
    this.tone(1200, 0.55, 'sine', 0.13, 260);
  }

  lapChime(finalLap) {
    this.tone(784, 0.14, 'triangle', 0.15);
    this.tone(finalLap ? 1175 : 988, 0.22, 'triangle', 0.15, null, 0.12);
  }

  fanfare(won) {
    const notes = won ? [523, 659, 784, 1047, 784, 1047] : [392, 523, 659, 784];
    notes.forEach((freq, i) => this.tone(freq, 0.34, 'triangle', 0.16, null, i * 0.16));
  }
}
