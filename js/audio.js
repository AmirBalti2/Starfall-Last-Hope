/* Procedural Web Audio API synthesizer for SFX & ambient space soundtrack */
(function (global) {
  'use strict';

  const AudioSystem = {
    ctx: null,
    masterGain: null,
    musicEnabled: true,
    sfxEnabled: true,
    volume: 0.7,
    muted: false,
    musicTimer: null,
    musicStep: 0,
    musicMode: 'menu', // 'menu' | 'battle' | 'boss' | 'victory'
    unlocked: false,
    adMuted: false,

    applySettings(settings) {
      if (!settings) return;
      this.musicEnabled = settings.music !== false;
      this.sfxEnabled = settings.sfx !== false;
      this.volume = Number.isFinite(settings.volume) ? settings.volume : 0.7;
      this.updateGain();
    },

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      try {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.unlocked = true;
        this.updateGain();
        this.startMusicLoop();
      } catch (_) {}
    },

    updateGain() {
      if (!this.masterGain || !this.ctx) return;
      const target = (this.muted || this.adMuted) ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
    },

    setMuted(m) {
      this.muted = Boolean(m);
      this.updateGain();
    },

    setAdMuted(m) {
      this.adMuted = Boolean(m);
      this.updateGain();
    },

    setMusicMode(mode) {
      this.musicMode = mode;
    },

    startMusicLoop() {
      if (this.musicTimer) return;
      const bassNotes = {
        menu: [110, 110, 130.81, 98],
        battle: [110, 110, 130.81, 146.83, 110, 110, 98, 87.31],
        boss: [82.41, 82.41, 98, 82.41, 110, 103.83, 92.5, 73.42],
        victory: [130.81, 164.81, 196, 261.63]
      };
      const arpNotes = {
        menu: [220, 261.63, 329.63, 392, 329.63, 261.63],
        battle: [440, 523.25, 659.25, 523.25, 587.33, 659.25, 783.99, 659.25],
        boss: [329.63, 392, 311.13, 466.16, 329.63, 246.94, 311.13, 392],
        victory: [523.25, 659.25, 783.99, 1046.5]
      };

      this.musicTimer = global.setInterval(() => {
        if (!this.ctx || !this.musicEnabled || this.muted || this.adMuted || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        const mode = this.musicMode || 'menu';
        const bassArr = bassNotes[mode] || bassNotes.menu;
        const arpArr = arpNotes[mode] || arpNotes.menu;

        if (this.musicStep % 2 === 0) {
          const bf = bassArr[(this.musicStep / 2) % bassArr.length];
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = mode === 'boss' ? 'sawtooth' : 'triangle';
          osc.frequency.setValueAtTime(bf, now);
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(mode === 'boss' ? 420 : 320, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(mode === 'battle' || mode === 'boss' ? 0.11 : 0.06, now + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.4);
        }

        const af = arpArr[this.musicStep % arpArr.length];
        if (mode !== 'menu' || this.musicStep % 2 === 1) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(af, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(mode === 'battle' ? 0.038 : 0.028, now + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.24);
        }
        this.musicStep = (this.musicStep + 1) % 64;
      }, 240);
    },

    playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.12, gain = 0.14 } = {}) {
      if (!this.ctx || !this.sfxEnabled || this.muted || this.adMuted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    },

    playNoise(duration = 0.22, gain = 0.18, cutoff = 900) {
      if (!this.ctx || !this.sfxEnabled || this.muted || this.adMuted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);
      noise.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + duration);
    },

    playLaser() {
      this.playTone({ freq: 860, endFreq: 210, type: 'sawtooth', duration: 0.09, gain: 0.075 });
    },

    playPlasma() {
      this.playTone({ freq: 520, endFreq: 120, type: 'triangle', duration: 0.15, gain: 0.12 });
      this.playTone({ freq: 240, endFreq: 90, type: 'sine', duration: 0.14, gain: 0.08 });
    },

    playMissile() {
      this.playNoise(0.18, 0.11, 1400);
      this.playTone({ freq: 210, endFreq: 520, type: 'sawtooth', duration: 0.16, gain: 0.07 });
    },

    playExplosion(size = 1) {
      this.playNoise(0.18 + 0.12 * size, Math.min(0.32, 0.14 * size), 720);
      this.playTone({ freq: 140, endFreq: 32, type: 'sine', duration: 0.22 + 0.12 * size, gain: Math.min(0.28, 0.16 * size) });
    },

    playPlayerHit() {
      this.playNoise(0.14, 0.2, 600);
      this.playTone({ freq: 190, endFreq: 68, type: 'square', duration: 0.16, gain: 0.12 });
    },

    playPowerup() {
      this.playTone({ freq: 523.25, endFreq: 783.99, type: 'sine', duration: 0.12, gain: 0.12 });
      global.setTimeout(() => this.playTone({ freq: 783.99, endFreq: 1046.5, type: 'triangle', duration: 0.14, gain: 0.1 }), 70);
    },

    playSpecial() {
      this.playTone({ freq: 120, endFreq: 980, type: 'sawtooth', duration: 0.35, gain: 0.14 });
      this.playNoise(0.45, 0.22, 1600);
    },

    playBossBeam() {
      this.playTone({ freq: 220, endFreq: 80, type: 'sawtooth', duration: 0.42, gain: 0.14 });
      this.playNoise(0.38, 0.15, 1100);
    },

    playClick() {
      this.playTone({ freq: 620, endFreq: 420, type: 'triangle', duration: 0.05, gain: 0.07 });
    },

    playVictory() {
      this.setMusicMode('victory');
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        global.setTimeout(() => this.playTone({ freq: f, type: 'triangle', duration: 0.24, gain: 0.14 }), idx * 120);
      });
    },

    playDefeat() {
      [261.63, 220, 174.61, 130.81].forEach((f, idx) => {
        global.setTimeout(() => this.playTone({ freq: f, type: 'sawtooth', duration: 0.26, gain: 0.11 }), idx * 150);
      });
    }
  };

  global.AudioSystem = AudioSystem;
})(window);
