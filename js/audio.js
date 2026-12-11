'use strict';

/* ============================================================
   极简音效引擎（WebAudio 合成，无外部素材）
   ============================================================ */
const SFX = {
  ctx: null,
  enabled: true,
  master: null,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.enabled = false; return; }
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
    } catch (e) {
      this.enabled = false;
    }
  },

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.32 : 0;
    return this.enabled;
  },

  /* 单个振荡音 */
  tone(freq, dur, type = 'sine', vol = 1, slideTo = null, delay = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  },

  /* 噪声（爆炸、脚步） */
  noise(dur, vol = 1, filterFreq = 1200, delay = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(filterFreq, t0);
    flt.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreq * 0.2), t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt).connect(gain).connect(this.master);
    src.start(t0);
  },

  /* ---- 具体音效 ---- */
  plant()      { this.tone(180, 0.14, 'triangle', 0.6, 320); },
  shoot()      { this.tone(620, 0.09, 'square', 0.16, 380); },
  snowShoot()  { this.tone(900, 0.12, 'triangle', 0.18, 1400); },
  melonShoot() { this.tone(240, 0.16, 'sine', 0.3, 120); },
  sunGet()     { this.tone(880, 0.09, 'sine', 0.35); this.tone(1320, 0.12, 'sine', 0.3, null, 0.06); },
  sunProduce() { this.tone(660, 0.1, 'sine', 0.22); this.tone(990, 0.12, 'sine', 0.2, null, 0.07); },
  explode()    { this.noise(0.45, 0.75, 1600); this.tone(90, 0.35, 'sawtooth', 0.35, 40); },
  chomp()      { this.noise(0.14, 0.45, 900); this.tone(150, 0.1, 'sawtooth', 0.25, 90); },
  hit()        { this.tone(220, 0.05, 'square', 0.1, 160); },
  zombieDie()  { this.tone(150, 0.28, 'sawtooth', 0.22, 70); },
  mower()      { this.noise(0.9, 0.5, 2200); this.tone(110, 0.8, 'sawtooth', 0.3, 80); },
  chompFail()  { this.tone(320, 0.1, 'square', 0.2, 200); },
  win()        { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.3, null, i * 0.14)); },
  lose()       { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.26, null, i * 0.18)); },
  click()      { this.tone(700, 0.05, 'square', 0.14); },
};
