/* =========================================================================
 *  audio.js — WebAudio 合成音效（无外部音频文件）
 *  全部音色由振荡器 + 噪声实时合成，风格贴近原版的卡通音效
 * ========================================================================= */
'use strict';

const Audio = {
  ctx: null,
  master: null,
  musicGain: null,
  sfxGain: null,
  enabled: true,
  musicOn: true,
  _musicTimer: null,
  _beat: 0,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.9;
    this.sfxGain.connect(this.master);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.0;
    this.musicGain.connect(this.master);

    this._noiseBuf = this.makeNoise();
  },

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  makeNoise() {
    const len = this.ctx.sampleRate * 1.0;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  },

  /* ---------- 基础音色 ---------- */
  tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  },

  noise(dur, vol = 0.2, freq = 1200, q = 1, type = 'bandpass', delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t0);
    src.stop(t0 + dur);
  },

  /* ---------- 游戏音效 ---------- */
  plant() {
    this.noise(0.14, 0.28, 700, 1.2, 'lowpass');
    this.tone(220, 0.12, 'sine', 0.16, 150);
  },
  shovel() {
    this.noise(0.16, 0.22, 2400, 2, 'bandpass');
    this.tone(160, 0.1, 'triangle', 0.12, 90);
  },
  shoot(kind) {
    if (kind === 'snowpea') {
      this.tone(680, 0.09, 'triangle', 0.10, 980);
      this.noise(0.06, 0.06, 3200, 3);
    } else if (kind === 'repeater') {
      this.tone(520, 0.06, 'square', 0.055, 420);
    } else {
      this.tone(520, 0.07, 'triangle', 0.075, 700);
    }
  },
  hit() {
    this.noise(0.05, 0.11, 1600, 1.6);
  },
  chomp() {
    this.noise(0.09, 0.13, 380, 1.4, 'lowpass');
  },
  sun() {
    this.tone(880, 0.1, 'sine', 0.15, 1320);
    this.tone(1320, 0.14, 'sine', 0.09, 1760, 0.05);
  },
  arm() {
    this.tone(300, 0.08, 'square', 0.1, 520);
  },
  boom() {
    this.noise(0.55, 0.5, 220, 0.8, 'lowpass');
    this.tone(90, 0.45, 'sine', 0.4, 34);
    this.noise(0.3, 0.22, 900, 1.2, 'bandpass', 0.02);
  },
  armorBreak() {
    this.noise(0.18, 0.26, 2600, 2.2, 'bandpass');
    this.tone(1400, 0.1, 'square', 0.06, 500);
  },
  freeze() {
    this.noise(0.5, 0.28, 3200, 2.6, 'highpass');
    this.tone(1800, 0.4, 'sine', 0.12, 600);
    this.tone(2400, 0.3, 'sine', 0.08, 900, 0.08);
  },
  hypno() {
    this.tone(420, 0.16, 'sine', 0.14, 720);
    this.tone(560, 0.18, 'sine', 0.1, 980, 0.1);
    this.tone(300, 0.22, 'triangle', 0.08, 220, 0.2);
  },
  zombieDie() {
    this.tone(240, 0.35, 'sawtooth', 0.11, 70);
    this.noise(0.2, 0.12, 500, 1.1, 'lowpass');
  },
  mower() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    o.type = 'sawtooth';
    f.type = 'lowpass';
    f.frequency.value = 900;
    o.frequency.setValueAtTime(70, t0);
    o.frequency.linearRampToValueAtTime(140, t0 + 0.5);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
    o.connect(f); f.connect(g); g.connect(this.sfxGain);
    o.start(t0); o.stop(t0 + 1.3);
  },
  vault() {
    this.tone(300, 0.18, 'sine', 0.12, 700);
  },
  deny() {
    this.tone(180, 0.09, 'square', 0.09, 120);
  },
  horde() {
    this.tone(160, 0.9, 'sawtooth', 0.14, 110);
    this.tone(240, 0.9, 'triangle', 0.09, 160, 0.02);
    this.noise(0.8, 0.12, 300, 0.8, 'lowpass', 0.05);
  },
  win() {
    const seq = [523, 659, 784, 1046];
    seq.forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.16, null, i * 0.13));
  },
  lose() {
    const seq = [392, 330, 262, 196];
    seq.forEach((f, i) => this.tone(f, 0.42, 'triangle', 0.16, null, i * 0.18));
  },

  /* ---------- 背景音乐（原创轻快循环）---------- */
  startMusic() {
    this.init();
    if (!this.ctx || !this.musicOn) return;
    this.resume();
    this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    this.musicGain.gain.linearRampToValueAtTime(0.42, this.ctx.currentTime + 1.2);
    if (this._musicTimer) return;
    this._beat = 0;
    const BPM = 108;
    const step = 60 / BPM / 2;      // 八分音符
    this._musicTimer = setInterval(() => this._tick(step), step * 1000);
    this._tick(step);
  },

  stopMusic() {
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicGain.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.4);
    }
  },

  // C 大调五声音阶，8 小节循环
  _tick(step) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + 0.02;
    const b = this._beat % 64;

    // 旋律（每格一个八分音符，'-' 表示休止）
    const mel = [
      523, '-', 659, 784, '-', 659, 587, '-',
      523, '-', 587, 659, '-', 523, 440, '-',
      392, '-', 523, 659, '-', 587, 523, '-',
      440, '-', 392, 330, '-', 392, 440, '-',
      523, '-', 659, 784, '-', 880, 784, '-',
      659, '-', 587, 523, '-', 587, 659, '-',
      784, '-', 659, 587, '-', 523, 440, '-',
      392, '-', 440, 523, '-', 392, '-', '-',
    ];
    const note = mel[b];
    if (note !== '-') {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = note;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.075, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + step * 1.7);
      o.connect(g);
      g.connect(this.musicGain);
      o.start(t0);
      o.stop(t0 + step * 2);
    }

    // 低音
    if (b % 4 === 0) {
      const root = [131, 131, 175, 175, 131, 165, 175, 98][Math.floor(b / 8) % 8];
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = root;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.10, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + step * 3.2);
      o.connect(g);
      g.connect(this.musicGain);
      o.start(t0);
      o.stop(t0 + step * 3.6);
    }

    // 沙锤
    if (b % 2 === 1 && this._noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 6000;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.035, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
      src.connect(f); f.connect(g); g.connect(this.musicGain);
      src.start(t0);
      src.stop(t0 + 0.06);
    }

    this._beat++;
  },
};
