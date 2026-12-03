/* ============================================================================
 * Basements & Basilisks v0.25 — Combat VFX & Web Audio SFX Engine
 * Unique, clear, tabletop low-poly animations & procedural sound effects for
 * all 48 heroes (basic attacks + signature abilities), summons, and enemies.
 * ============================================================================ */
(function (root) {
  'use strict';

  /* ==================== WEB AUDIO PROCEDURAL SFX ENGINE ==================== */
  const SFX = {
    ctx: null,
    master: null,
    noiseBuf: null,
    enabled: true,
    volume: 0.78,
    buckets: Object.create(null),

    init() {
      try {
        const stored = localStorage.getItem('bb_v025_sound');
        if (stored === '0') this.enabled = false;
      } catch {}
    },

    unlock() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return false;
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.enabled ? this.volume : 0;
          this.master.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return true;
      } catch {
        return false;
      }
    },

    setEnabled(on) {
      this.enabled = !!on;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.015);
      }
      try { localStorage.setItem('bb_v025_sound', this.enabled ? '1' : '0'); } catch {}
    },

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.master && this.ctx && this.enabled) {
        this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
      }
    },

    // Per-channel polyphony & rate throttle to keep chaotic 3v5 combat crisp
    gate(channel = 'basic', maxPerWindow = 3, windowMs = 110) {
      if (!this.enabled) return false;
      if (!this.unlock() || !this.ctx) return false;
      const now = performance.now();
      let b = this.buckets[channel];
      if (!b || now - b.t > windowMs) { b = { t: now, n: 0 }; this.buckets[channel] = b; }
      return ++b.n <= maxPerWindow;
    },

    jitter(scale = 0.05) { return 1 + (Math.random() * 2 - 1) * scale; },

    ensureNoise() {
      if (this.noiseBuf || !this.ctx) return this.noiseBuf;
      const len = Math.floor(this.ctx.sampleRate * 0.8);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      return buf;
    },

    tone(freq, dur = 0.1, type = 'triangle', gain = 0.14, delay = 0, endRatio = 0, attack = 0.005) {
      if (!this.ctx || !this.master) return;
      try {
        const t = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(Math.max(25, freq), t);
        if (endRatio && endRatio > 0) {
          o.frequency.exponentialRampToValueAtTime(Math.max(25, freq * endRatio), t + dur);
        }
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain), t + Math.min(attack, dur * 0.4));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(this.master);
        o.start(t);
        o.stop(t + dur + 0.02);
      } catch {}
    },

    noise(dur = 0.12, gain = 0.12, filterType = 'bandpass', f1 = 1800, f2 = 0, q = 1.4, delay = 0) {
      if (!this.ctx || !this.master) return;
      try {
        const buf = this.ensureNoise();
        if (!buf) return;
        const t = this.ctx.currentTime + delay;
        const s = this.ctx.createBufferSource();
        s.buffer = buf;
        const fl = this.ctx.createBiquadFilter();
        fl.type = filterType;
        fl.Q.value = q;
        fl.frequency.setValueAtTime(Math.max(40, f1), t);
        if (f2 > 0) fl.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain), t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(fl).connect(g).connect(this.master);
        s.start(t);
        s.stop(t + dur + 0.02);
      } catch {}
    },

    play(name, opts = {}) {
      const tier = opts.ability ? 'ability' : (opts.ui ? 'ui' : 'basic');
      const maxWin = tier === 'ability' ? 4 : (tier === 'ui' ? 6 : 3);
      if (!this.gate(tier, maxWin, tier === 'ability' ? 160 : 105)) return;
      const v = (opts.big ? 1.28 : 1.0) * (opts.gainScale || 1.0);
      const j = this.jitter(0.055);

      switch (name) {
        case 'slash':
          this.noise(0.11, 0.14 * v, 'bandpass', 4600 * j, 1100 * j, 2.2);
          this.tone(420 * j, 0.07, 'triangle', 0.06 * v, 0.01, 0.45);
          break;
        case 'heavySlash':
          this.noise(0.17, 0.18 * v, 'bandpass', 3200 * j, 620 * j, 1.5);
          this.tone(175 * j, 0.16, 'sawtooth', 0.11 * v, 0, 0.42);
          this.tone(95 * j, 0.18, 'sine', 0.14 * v, 0.02, 0.5);
          break;
        case 'twinSlash':
          this.noise(0.09, 0.12 * v, 'bandpass', 5200 * j, 1400 * j, 2.5, 0);
          this.noise(0.1, 0.13 * v, 'bandpass', 5800 * j, 1600 * j, 2.5, 0.07);
          break;
        case 'thrust':
          this.noise(0.08, 0.14 * v, 'highpass', 3200 * j, 1200 * j, 1.6);
          this.tone(680 * j, 0.07, 'triangle', 0.09 * v, 0, 0.35);
          break;
        case 'blunt':
          this.tone(110 * j, 0.14, 'sine', 0.2 * v, 0, 0.48);
          this.noise(0.08, 0.12 * v, 'lowpass', 620 * j, 180, 1.0);
          break;
        case 'maulSlam':
          this.tone(82 * j, 0.28, 'sine', 0.24 * v, 0, 0.38);
          this.tone(155 * j, 0.2, 'sawtooth', 0.09 * v, 0, 0.32);
          this.noise(0.18, 0.16 * v, 'lowpass', 720, 140, 0.9, 0.01);
          break;
        case 'spikedCrunch':
          this.tone(96 * j, 0.18, 'sawtooth', 0.14 * v, 0, 0.45);
          this.noise(0.11, 0.15 * v, 'bandpass', 2200 * j, 650, 2.0, 0.01);
          this.tone(1180 * j, 0.06, 'square', 0.05 * v, 0.02, 0.5);
          break;
        case 'flailWhip':
          this.noise(0.14, 0.12 * v, 'bandpass', 2800 * j, 4800 * j, 3.0);
          this.tone(125 * j, 0.14, 'triangle', 0.15 * v, 0.06, 0.45);
          this.tone(980 * j, 0.06, 'square', 0.05 * v, 0.06, 0.7);
          break;
        case 'fistFlurry':
          for (let i = 0; i < 3; i++) {
            this.noise(0.05, 0.1 * v, 'bandpass', (1900 + i * 350) * j, 700, 1.8, i * 0.055);
            this.tone((140 + i * 25) * j, 0.06, 'sine', 0.11 * v, i * 0.055, 0.5);
          }
          break;
        case 'arrow':
          this.noise(0.1, 0.11 * v, 'bandpass', 2800 * j, 5400 * j, 3.2);
          this.tone(240 * j, 0.07, 'triangle', 0.1 * v, 0.07, 0.55);
          break;
        case 'yumiTwang':
          this.tone(190 * j, 0.18, 'triangle', 0.14 * v, 0, 1.35);
          this.noise(0.14, 0.12 * v, 'bandpass', 3600 * j, 6200 * j, 3.5, 0.04);
          this.tone(880 * j, 0.12, 'sine', 0.07 * v, 0.12, 0.5);
          break;
        case 'crossbowSnap':
          this.noise(0.05, 0.14 * v, 'highpass', 3800 * j);
          this.tone(520 * j, 0.06, 'square', 0.07 * v, 0, 0.4);
          this.tone(1040 * j, 0.07, 'triangle', 0.06 * v, 0.03, 1.4);
          break;
        case 'daggerSpin':
          this.noise(0.08, 0.1 * v, 'highpass', 4200 * j);
          this.tone(1320 * j, 0.06, 'sine', 0.07 * v, 0, 1.3);
          this.tone(1760 * j, 0.05, 'triangle', 0.06 * v, 0.04, 0.8);
          break;
        case 'fireBolt':
          this.noise(0.18, 0.14 * v, 'bandpass', 1800 * j, 420, 1.1);
          this.tone(150 * j, 0.14, 'sawtooth', 0.08 * v, 0, 0.55);
          break;
        case 'fireBlast':
          this.noise(0.36, 0.2 * v, 'lowpass', 2600, 220, 0.7);
          this.tone(105 * j, 0.32, 'sawtooth', 0.14 * v, 0, 0.38);
          this.tone(220 * j, 0.18, 'triangle', 0.08 * v, 0.04, 0.5);
          break;
        case 'frostRay':
          this.tone(1760 * j, 0.18, 'sine', 0.09 * v, 0, 1.35);
          this.tone(2637 * j, 0.14, 'sine', 0.06 * v, 0.03, 0.9);
          this.noise(0.12, 0.07 * v, 'highpass', 5800);
          break;
        case 'lightningCrack':
          this.tone(1550 * j, 0.15, 'square', 0.09 * v, 0, 0.14);
          this.tone(420 * j, 0.18, 'sawtooth', 0.09 * v, 0.02, 0.25);
          this.noise(0.16, 0.15 * v, 'highpass', 3200, 900, 1.2);
          break;
        case 'waterSurge':
          this.noise(0.28, 0.16 * v, 'bandpass', 650 * j, 2200 * j, 1.2);
          this.noise(0.22, 0.12 * v, 'lowpass', 900, 240, 0.8, 0.08);
          this.tone(180 * j, 0.22, 'sine', 0.1 * v, 0, 0.65);
          break;
        case 'radiantBeam':
          [587.3, 880, 1174.6, 1760].forEach((f, i) => this.tone(f * j, 0.28, 'sine', (0.09 - i * 0.015) * v, i * 0.035, 1.03));
          break;
        case 'radiantChime':
          this.tone(1046.5 * j, 0.22, 'sine', 0.1 * v, 0);
          this.tone(1568 * j, 0.24, 'sine', 0.08 * v, 0.045);
          this.tone(2093 * j, 0.2, 'triangle', 0.05 * v, 0.09);
          break;
        case 'necroticDrain':
          this.tone(112 * j, 0.3, 'sawtooth', 0.1 * v, 0, 0.65);
          this.tone(119 * j, 0.3, 'sawtooth', 0.08 * v, 0, 0.62);
          this.noise(0.22, 0.08 * v, 'bandpass', 1200, 380, 3.0);
          break;
        case 'funeralBell':
          // Deep resonant metallic bell with inharmonic partials
          [220, 440, 528, 659, 932].forEach((f, i) => {
            this.tone(f * j, 0.55 - i * 0.06, i === 0 ? 'sine' : 'triangle', (0.14 / (i + 1)) * v, 0, 0.995, 0.004);
          });
          break;
        case 'sporePop':
          this.tone(280 * j, 0.14, 'sine', 0.13 * v, 0, 1.65);
          this.noise(0.14, 0.1 * v, 'bandpass', 1100 * j, 340, 3.2, 0.03);
          break;
        case 'beeSwarm':
          this.tone(215 * j, 0.28, 'sawtooth', 0.07 * v, 0, 1.18);
          this.tone(227 * j, 0.28, 'sawtooth', 0.06 * v, 0.02, 0.92);
          this.noise(0.22, 0.07 * v, 'bandpass', 2400, 1800, 4.0);
          break;
        case 'brassHorn':
          [233, 349, 466].forEach((f, i) => this.tone(f * j, 0.34, 'sawtooth', (0.085 - i * 0.015) * v, i * 0.04, 1.02, 0.03));
          break;
        case 'trumpetHonk':
          this.tone(392 * j, 0.18, 'sawtooth', 0.1 * v, 0, 1.06, 0.02);
          this.tone(587 * j, 0.16, 'square', 0.05 * v, 0.05, 1.02, 0.015);
          break;
        case 'luteChord':
          [392, 494, 587, 784].forEach((f, i) => this.tone(f * j, 0.24, 'triangle', 0.08 * v, i * 0.028, 0.99));
          break;
        case 'coinClink':
          this.tone(2480 * j, 0.12, 'sine', 0.09 * v, 0);
          this.tone(3320 * j, 0.15, 'sine', 0.08 * v, 0.04);
          break;
        case 'clockworkTick':
          for (let i = 0; i < 4; i++) {
            this.tone((920 + (i % 2) * 340) * j, 0.045, 'square', 0.06 * v, i * 0.055, 0.8);
          }
          this.tone(660 * j, 0.22, 'triangle', 0.08 * v, 0.12, 1.25);
          break;
        case 'hexShield':
          this.tone(520 * j, 0.2, 'sine', 0.11 * v, 0, 1.45);
          this.tone(1040 * j, 0.22, 'triangle', 0.07 * v, 0.03, 1.15);
          break;
        case 'wardShatter':
          this.noise(0.14, 0.11 * v, 'highpass', 3600 * j, 1800, 1.4);
          this.tone(1480 * j, 0.11, 'triangle', 0.08 * v, 0, 0.55);
          this.tone(920 * j, 0.14, 'sine', 0.07 * v, 0.035, 0.48);
          break;
        case 'healChime':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f * j, 0.2, 'sine', 0.075 * v, i * 0.045));
          break;
        case 'shadowPoof':
          this.noise(0.22, 0.14 * v, 'bandpass', 1400, 320, 1.6);
          this.tone(145 * j, 0.18, 'triangle', 0.09 * v, 0, 0.55);
          break;
        case 'wingDive':
          this.noise(0.24, 0.15 * v, 'bandpass', 2600, 620, 1.4);
          this.tone(640 * j, 0.16, 'triangle', 0.09 * v, 0, 0.32);
          break;
        case 'pantherPounce':
          this.noise(0.18, 0.15 * v, 'bandpass', 1900, 480, 1.5);
          this.tone(165 * j, 0.15, 'sawtooth', 0.1 * v, 0, 0.5);
          break;
        case 'arcaneSpark':
          this.tone(780 * j, 0.11, 'triangle', 0.08 * v, 0, 1.35);
          this.tone(1170 * j, 0.1, 'sine', 0.06 * v, 0.025, 1.1);
          break;
        case 'nat20':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.11 * v, i * 0.045));
          break;
        case 'fizzle':
          this.tone(240, 0.22, 'triangle', 0.11 * v, 0, 0.45);
          this.noise(0.16, 0.08 * v, 'lowpass', 700, 180, 1.0, 0.04);
          break;
        case 'dodge':
          this.noise(0.08, 0.09 * v, 'highpass', 3400 * j);
          this.tone(580 * j, 0.06, 'sine', 0.06 * v, 0, 1.35);
          break;
        case 'kill':
          this.tone(120 * j, 0.22, 'sawtooth', 0.12 * v, 0, 0.4);
          this.noise(0.15, 0.1 * v, 'lowpass', 900, 180);
          break;
        case 'summonPop':
          this.tone(360 * j, 0.14, 'triangle', 0.1 * v, 0, 1.75);
          this.tone(720 * j, 0.16, 'sine', 0.08 * v, 0.05, 1.2);
          break;
        case 'shopBuy':
          // Crisp coin clink + warm register thump
          this.tone(1180 * j, 0.09, 'sine', 0.16 * v, 0, 1.18);
          this.tone(1760 * j, 0.14, 'sine', 0.14 * v, 0.055, 1.05);
          this.tone(240, 0.08, 'triangle', 0.10 * v, 0, 0.6);
          break;
        case 'goldCount': {
          const pitch = (opts && opts.pitch) ? opts.pitch : 1;
          this.tone(920 * pitch * j, 0.055, 'sine', 0.11 * v, 0, 1.12);
          this.tone(1380 * pitch, 0.06, 'triangle', 0.07 * v, 0.015, 1.04);
          break;
        }
        case 'goldChime':
          this.tone(1046, 0.14, 'sine', 0.14 * v, 0, 1.02);
          this.tone(1318, 0.18, 'sine', 0.14 * v, 0.06, 1.02);
          this.tone(1568, 0.24, 'triangle', 0.15 * v, 0.12, 1.04);
          break;
        case 'popupOpen':
          this.noise(0.08, 0.07 * v, 'bandpass', 1400, 2600, 1.2, 0);
          this.tone(523, 0.11, 'triangle', 0.10 * v, 0.01, 1.25);
          this.tone(784, 0.14, 'sine', 0.09 * v, 0.05, 1.04);
          break;
        case 'popupClose':
          this.tone(420, 0.09, 'triangle', 0.09 * v, 0, 0.65);
          this.noise(0.06, 0.05 * v, 'lowpass', 900, 400, 1.0, 0);
          break;
        case 'tierUp':
          // Triumphant 3-note ascending fanfare + shimmer
          this.tone(523.25, 0.16, 'triangle', 0.16 * v, 0, 1.02);
          this.tone(659.25, 0.18, 'triangle', 0.16 * v, 0.09, 1.02);
          this.tone(783.99, 0.22, 'triangle', 0.17 * v, 0.18, 1.02);
          this.tone(1046.5, 0.36, 'sine', 0.18 * v, 0.27, 1.04);
          this.tone(1568, 0.30, 'sine', 0.09 * v, 0.30, 1.06);
          break;
        default:
          this.tone(440 * j, 0.09, 'triangle', 0.08 * v, 0, 0.8);
      }
    }
  };
  SFX.init();

  /* ==================== ALL 48 HERO VFX + SFX SIGNATURES ==================== */
  // Every hero has a distinct Tier-1 `atk` (crisp, fast, readable) and Tier-2 `ab`
  // (iconic low-poly shape + palette + dedicated sound) so abilities never blur together.
  const HERO_FX = {
    /* ---- Core 24 Heroes ---- */
    arthur: {
      col: '#7aa6d4', col2: '#f0b848',
      atk: { shape: 'slash', col: '#d8e4f0', col2: '#6a96c4', sfx: 'slash', lunge: 11 },
      ab:  { shape: 'alertCounter', col: '#ff8a2a', col2: '#ffe07a', sfx: 'heavySlash', label: 'Alert Strike', dur: 0.48, shake: 4 }
    },
    bram: {
      col: '#e8c454', col2: '#c99c3a',
      atk: { shape: 'slam', col: '#cfd6de', col2: '#e8c454', sfx: 'blunt', lunge: 10 },
      ab:  { shape: 'healHand', col: '#ffe27a', col2: '#7df09c', sfx: 'healChime', label: 'Cure Wounds', dur: 0.56 }
    },
    faelan: {
      col: '#7ce8ff', col2: '#2d8a8a',
      atk: { shape: 'frostRay', col: '#8ce8ff', col2: '#dffaff', sfx: 'frostRay', lunge: 5 },
      ab:  { shape: 'hexWard', col: '#7ce8ff', col2: '#ffffff', sfx: 'hexShield', label: 'Shield', dur: 0.62 }
    },
    wallaby: {
      col: '#e2b638', col2: '#4a8c4a',
      atk: { shape: 'dagger', col: '#cfd6de', col2: '#e2b638', sfx: 'daggerSpin', lunge: 9 },
      ab:  { shape: 'daggerFan', col: '#e8eef5', col2: '#ffd452', sfx: 'daggerSpin', label: 'Dagger Toss', dur: 0.48 }
    },
    dane: {
      col: '#3b78e8', col2: '#ffd859',
      atk: { shape: 'slash', col: '#eef4ff', col2: '#4c88f0', sfx: 'slash', lunge: 11 },
      ab:  { shape: 'duelStar', col: '#ffd859', col2: '#3b78e8', sfx: 'radiantChime', label: 'Compelled Duel', dur: 0.64, shake: 3 }
    },
    lorcan: {
      col: '#c44b2c', col2: '#8fa876',
      atk: { shape: 'arrow', col: '#d4b488', col2: '#c44b2c', sfx: 'arrow', lunge: 5 },
      ab:  { shape: 'twinArrow', col: '#ff7048', col2: '#ffe09a', sfx: 'arrow', label: 'Twin Shot', dur: 0.44 }
    },
    juniper: {
      col: '#68a83c', col2: '#e0a82e',
      atk: { shape: 'slam', col: '#8a6238', col2: '#68a83c', sfx: 'blunt', lunge: 9 },
      ab:  { shape: 'vineRing', col: '#4ca63c', col2: '#a8e05a', sfx: 'sporePop', label: 'Entangle', dur: 0.72 }
    },
    rosalind: {
      col: '#c44684', col2: '#f2c84b',
      atk: { shape: 'soundBolt', col: '#d65a96', col2: '#f5d259', sfx: 'luteChord', lunge: 5 },
      ab:  { shape: 'chordWave', col: '#f2c84b', col2: '#d65a96', sfx: 'luteChord', label: 'Inspiring Verse', dur: 0.64 }
    },
    zark: {
      col: '#5488d4', col2: '#e6dec8',
      atk: { shape: 'heavySlash', col: '#cfd6de', col2: '#5488d4', sfx: 'heavySlash', lunge: 13 },
      ab:  { shape: 'cleaveSplit', col: '#ff6a3a', col2: '#7ab0ff', sfx: 'maulSlam', label: 'Reckless Swing', dur: 0.56, shake: 6 }
    },
    naill: {
      col: '#e89c38', col2: '#68a85a',
      atk: { shape: 'fist', col: '#f2c472', col2: '#68a85a', sfx: 'fistFlurry', lunge: 10 },
      ab:  { shape: 'flurryBurst', col: '#ffd268', col2: '#7ad46c', sfx: 'fistFlurry', label: 'Flurry of Blows', dur: 0.52 }
    },
    nettle: {
      col: '#c42434', col2: '#8a3ec4',
      atk: { shape: 'beam', col: '#b832e0', col2: '#ff4a4a', sfx: 'fireBolt', lunge: 5 },
      ab:  { shape: 'hellfireCurse', col: '#ff3b28', col2: '#9b36d6', sfx: 'fireBlast', label: 'Hellfire Curse', dur: 0.68, shake: 4 }
    },
    pillar: {
      col: '#f0c43a', col2: '#9aa0a8',
      atk: { shape: 'slam', col: '#a8aeb6', col2: '#f0c43a', sfx: 'maulSlam', lunge: 13 },
      ab:  { shape: 'monumentShock', col: '#ffd859', col2: '#b8bec6', sfx: 'maulSlam', label: 'Toss', dur: 0.64, shake: 7 }
    },
    laurel: {
      col: '#7ec482', col2: '#f0a6be',
      atk: { shape: 'wideSlash', col: '#92d496', col2: '#f0a6be', sfx: 'slash', lunge: 11 },
      ab:  { shape: 'blossomSweep', col: '#84dc88', col2: '#ffb8d0', sfx: 'radiantChime', label: 'Verdant Strike', dur: 0.62 }
    },
    lumen: {
      col: '#ffe668', col2: '#ffffff',
      atk: { shape: 'beam', col: '#ffe878', col2: '#ffffff', sfx: 'radiantChime', lunge: 5 },
      ab:  { shape: 'sunbeam', col: '#ffea68', col2: '#ffffff', sfx: 'radiantBeam', label: 'Sunbeam', dur: 0.72, shake: 5 }
    },
    jamison: {
      col: '#f0c448', col2: '#fff0c4',
      atk: { shape: 'slam', col: '#f0c448', col2: '#fff0c4', sfx: 'blunt', lunge: 9 },
      ab:  { shape: 'bondThreads', col: '#ffd966', col2: '#fff6d6', sfx: 'healChime', label: 'Emboldening Bond', dur: 0.68 }
    },
    zoe: {
      col: '#5aa8e0', col2: '#e09c38',
      atk: { shape: 'slam', col: '#cfd6de', col2: '#5aa8e0', sfx: 'blunt', lunge: 10 },
      ab:  { shape: 'potionLob', col: '#5aa8e0', col2: '#ffd452', sfx: 'coinClink', label: 'Rummage', dur: 0.56 }
    },
    toot: {
      col: '#e8b832', col2: '#4cc9d6',
      atk: { shape: 'hornPulse', col: '#f2c848', col2: '#4cc9d6', sfx: 'trumpetHonk', lunge: 6 },
      ab:  { shape: 'coinBurst', col: '#ffd84a', col2: '#56d8e6', sfx: 'coinClink', label: 'Animate Gold', dur: 0.64 }
    },
    gilthrax: {
      col: '#e2b638', col2: '#a65ce8',
      atk: { shape: 'heavySlash', col: '#f0c848', col2: '#a65ce8', sfx: 'heavySlash', lunge: 12 },
      ab:  { shape: 'hexWard', col: '#f0c442', col2: '#b66ef5', sfx: 'hexShield', label: 'Gilded Bulwark', dur: 0.66, shake: 3 }
    },
    velith: {
      col: '#c42434', col2: '#443a58',
      atk: { shape: 'twinSlash', col: '#cfd6de', col2: '#c42434', sfx: 'twinSlash', lunge: 12 },
      ab:  { shape: 'shadowStrike', col: '#c42434', col2: '#2e2240', sfx: 'shadowPoof', label: 'Cloak of Darkness', dur: 0.58, shake: 4 }
    },
    cinder: {
      col: '#ff7a24', col2: '#ffd24c',
      atk: { shape: 'fireOrb', col: '#ff7a24', col2: '#ffe066', sfx: 'fireBolt', lunge: 6 },
      ab:  { shape: 'scorchingRays', col: '#ff5e1a', col2: '#ffe266', sfx: 'fireBlast', label: 'Scorching Ray', dur: 0.64, shake: 5 }
    },
    gains: {
      col: '#f0c434', col2: '#7ce042',
      atk: { shape: 'beam', col: '#e8c038', col2: '#8ce652', sfx: 'arcaneSpark', lunge: 5 },
      ab:  { shape: 'gildedBeam', col: '#ffd43b', col2: '#92f058', sfx: 'coinClink', label: 'Gilded Beam', dur: 0.66, shake: 4 }
    },
    corvin: {
      col: '#7488b8', col2: '#242c48',
      atk: { shape: 'twinSlash', col: '#b8c6e0', col2: '#3a4a78', sfx: 'twinSlash', lunge: 12 },
      ab:  { shape: 'dreadSpin', col: '#8ea8e6', col2: '#262e4d', sfx: 'twinSlash', label: 'Dread Ambush', dur: 0.56, shake: 4 }
    },
    saint: {
      col: '#f2ece0', col2: '#d6a531',
      atk: { shape: 'bellWave', col: '#e8dfcc', col2: '#504c4a', sfx: 'funeralBell', lunge: 4 },
      ab:  { shape: 'mirrorSplit', col: '#f5f0e6', col2: '#ffd452', sfx: 'radiantChime', label: 'Mirror Blessing', dur: 0.66 }
    },
    kaska: {
      col: '#cfe2f5', col2: '#566478',
      atk: { shape: 'slash', col: '#dceaff', col2: '#768ca8', sfx: 'slash', lunge: 12 },
      ab:  { shape: 'moonPounce', col: '#dff0ff', col2: '#8cb4e6', sfx: 'pantherPounce', label: 'Moonlit Pounce', dur: 0.62, shake: 4 }
    },

    /* ---- 24 Expansion Heroes (Full 48-Hero Roster) ---- */
    durn: {
      col: '#b8322c', col2: '#78808a',
      atk: { shape: 'fist', col: '#8a929c', col2: '#c4362c', sfx: 'spikedCrunch', lunge: 11 },
      ab:  { shape: 'spikedHug', col: '#d4362c', col2: '#8a929c', sfx: 'spikedCrunch', label: 'Spiked Hug', dur: 0.58, shake: 6 }
    },
    falcorn: {
      col: '#e8b648', col2: '#f0e8d6',
      atk: { shape: 'heavySlash', col: '#ece4d2', col2: '#d49a34', sfx: 'heavySlash', lunge: 12 },
      ab:  { shape: 'falconDive', col: '#f0be4a', col2: '#f4eee0', sfx: 'wingDive', label: 'Falcon Dive', dur: 0.68, shake: 6 }
    },
    moxie: {
      col: '#e04854', col2: '#d8e0e8',
      atk: { shape: 'dagger', col: '#e4ecf5', col2: '#d94868', sfx: 'daggerSpin', lunge: 7 },
      ab:  { shape: 'bladeVortex', col: '#e8f0f8', col2: '#b83878', sfx: 'twinSlash', label: 'Cloud of Daggers', dur: 0.78 }
    },
    corporal_tobbin: {
      col: '#c49c3c', col2: '#7c8656',
      atk: { shape: 'slash', col: '#cfd6de', col2: '#8a9464', sfx: 'slash', lunge: 9 },
      ab:  { shape: 'rallyHorn', col: '#e8bc48', col2: '#a8b878', sfx: 'brassHorn', label: 'Rallying Horn', dur: 0.68 }
    },
    father_gorr: {
      col: '#f5a828', col2: '#6e8050',
      atk: { shape: 'slam', col: '#9aa0a8', col2: '#f5a828', sfx: 'maulSlam', lunge: 12 },
      ab:  { shape: 'syncedHammers', col: '#ffb838', col2: '#fff0a8', sfx: 'maulSlam', label: "War Priest's Command", dur: 0.64, shake: 6 }
    },
    thia: {
      col: '#f07224', col2: '#4c9452',
      atk: { shape: 'lob', col: '#f07224', col2: '#ffd452', sfx: 'fireBolt', lunge: 6 },
      ab:  { shape: 'pineconeBarrage', col: '#ff6418', col2: '#ffe052', sfx: 'fireBlast', label: 'Pinecone Barrage', dur: 0.66, shake: 5 }
    },
    morel: {
      col: '#b4e032', col2: '#7e6244',
      atk: { shape: 'lob', col: '#b4e032', col2: '#e6dec8', sfx: 'sporePop', lunge: 5 },
      ab:  { shape: 'sporeBloom', col: '#c2f238', col2: '#e6dec8', sfx: 'sporePop', label: 'Symbiotic Bloom', dur: 0.74 }
    },
    maxim: {
      col: '#3c86f5', col2: '#d8e0ea',
      atk: { shape: 'twinBolt', col: '#58a0ff', col2: '#e4eef8', sfx: 'crossbowSnap', lunge: 5 },
      ab:  { shape: 'pierceShot', col: '#4898ff', col2: '#ffffff', sfx: 'crossbowSnap', label: 'Sharpshooter Shot', dur: 0.46, shake: 4 }
    },
    vela: {
      col: '#a24ef0', col2: '#ebe4d4',
      atk: { shape: 'fist', col: '#a24ef0', col2: '#ebe4d4', sfx: 'necroticDrain', lunge: 10 },
      ab:  { shape: 'siphonDrain', col: '#b45cff', col2: '#ebe4d4', sfx: 'necroticDrain', label: 'Hand of Harm', dur: 0.62 }
    },
    suna: {
      col: '#d63232', col2: '#4c68c4',
      atk: { shape: 'yumiArrow', col: '#e84040', col2: '#fff0d4', sfx: 'yumiTwang', lunge: 6 },
      ab:  { shape: 'deftShot', col: '#ff3c3c', col2: '#ffe680', sfx: 'yumiTwang', label: 'Deft Shot', dur: 0.56, shake: 5 }
    },
    burbrax: {
      col: '#f57824', col2: '#c4983a',
      atk: { shape: 'fist', col: '#d4a648', col2: '#569c5e', sfx: 'blunt', lunge: 11 },
      ab:  { shape: 'fireCone', col: '#ff7018', col2: '#ffe052', sfx: 'fireBlast', label: 'Firewater Breath', dur: 0.66, shake: 4 }
    },
    lady_malice: {
      col: '#c42834', col2: '#4a4e58',
      atk: { shape: 'flail', col: '#8a909c', col2: '#d4323c', sfx: 'flailWhip', lunge: 11 },
      ab:  { shape: 'conquestAura', col: '#d62838', col2: '#2c242c', sfx: 'maulSlam', label: 'Conquering Presence', dur: 0.72, shake: 5 }
    },
    petra: {
      col: '#e4ecf5', col2: '#78b4ff',
      atk: { shape: 'thrust', col: '#e8f0fa', col2: '#9ac6ff', sfx: 'thrust', lunge: 14 },
      ab:  { shape: 'dragonnelCharge', col: '#ffffff', col2: '#88c4ff', sfx: 'radiantBeam', label: 'Dragonnel Charge', dur: 0.64, shake: 7 }
    },
    tova: {
      col: '#4cb8c8', col2: '#c8d4dc',
      atk: { shape: 'thrust', col: '#cfd8e0', col2: '#4cb8c8', sfx: 'thrust', lunge: 11 },
      ab:  { shape: 'falconStrike', col: '#56d0e0', col2: '#f0c858', sfx: 'wingDive', label: "Falconer's Call", dur: 0.58 }
    },
    colony: {
      col: '#f0c032', col2: '#2c2824',
      atk: { shape: 'flail', col: '#e8b82e', col2: '#2e2a24', sfx: 'beeSwarm', lunge: 10 },
      ab:  { shape: 'beeCone', col: '#ffd038', col2: '#24201c', sfx: 'beeSwarm', label: 'Hive Surge', dur: 0.72 }
    },
    nix: {
      col: '#38e0f5', col2: '#2c7e86',
      atk: { shape: 'lob', col: '#48e6fa', col2: '#d6b084', sfx: 'arcaneSpark', lunge: 5 },
      ab:  { shape: 'mageHandSteal', col: '#42ecff', col2: '#ffffff', sfx: 'hexShield', label: 'Mage Hand Sabotage', dur: 0.66 }
    },
    rico: {
      col: '#52c4ac', col2: '#f0c848',
      atk: { shape: 'slash', col: '#e4ecf2', col2: '#52c4ac', sfx: 'slash', lunge: 13 },
      ab:  { shape: 'duelistFlourish', col: '#62e0c4', col2: '#ffe068', sfx: 'twinSlash', label: 'Fancy Footwork', dur: 0.58 }
    },
    ylowyn: {
      col: '#e89ec8', col2: '#7edce8',
      atk: { shape: 'orb', col: '#e89ec8', col2: '#7edce8', sfx: 'arcaneSpark', lunge: 4 },
      ab:  { shape: 'flumphTrail', col: '#f0a6d2', col2: '#88e6f2', sfx: 'healChime', label: "Flumphry's Spores", dur: 0.68 }
    },
    hewitt: {
      col: '#e0b040', col2: '#3a74d8',
      atk: { shape: 'orb', col: '#e0b040', col2: '#4c88f0', sfx: 'clockworkTick', lunge: 4 },
      ab:  { shape: 'clockworkGear', col: '#f0c048', col2: '#4888f5', sfx: 'clockworkTick', label: 'Overclock', dur: 0.7 }
    },
    chuk: {
      col: '#e840a8', col2: '#ffd038',
      atk: { shape: 'chaosBolt', col: '#e840a8', col2: '#ffd038', sfx: 'lightningCrack', lunge: 7 },
      ab:  { shape: 'wildSurge', col: '#ff42b8', col2: '#ffdc42', sfx: 'lightningCrack', label: 'Wild Surge', dur: 0.72, shake: 7 }
    },
    leagues: {
      col: '#4cd0d8', col2: '#24488c',
      atk: { shape: 'beam', col: '#54dce4', col2: '#244c94', sfx: 'waterSurge', lunge: 5 },
      ab:  { shape: 'abyssalWave', col: '#5ce4ec', col2: '#1a3870', sfx: 'waterSurge', label: 'Abyssal Surge', dur: 0.7, shake: 5 }
    },
    malthrax: {
      col: '#d8242e', col2: '#e8eef5',
      atk: { shape: 'heavySlash', col: '#e02c36', col2: '#eef4fa', sfx: 'heavySlash', lunge: 13 },
      ab:  { shape: 'crimsonCleave', col: '#ff2838', col2: '#e8f0f8', sfx: 'heavySlash', label: "Hexblade's Curse", dur: 0.62, shake: 6 }
    },
    orlo: {
      col: '#5898ff', col2: '#ffffff',
      atk: { shape: 'orb', col: '#78b8ff', col2: '#ffffff', sfx: 'arcaneSpark', lunge: 4 },
      ab:  { shape: 'magicMissiles', col: '#78b8ff', col2: '#ffffff', sfx: 'arcaneSpark', label: 'Magic Missile', dur: 0.56 }
    },
    bellin: {
      col: '#42d878', col2: '#a8b0ba',
      atk: { shape: 'orb', col: '#48dc7c', col2: '#dfd4b4', sfx: 'necroticDrain', lunge: 4 },
      ab:  { shape: 'deathKnell', col: '#48e680', col2: '#e6dcc0', sfx: 'funeralBell', label: 'Death Knell', dur: 0.78, shake: 4 }
    }
  };

  /* ==================== HELPER GEOMETRY ==================== */
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }

  function poly(ctx, pts, fill, stroke, lw) {
    if (!pts.length) return;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
  }

  function ngon(cx, cy, r, n, rot = 0) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  }

  function starPts(cx, cy, rOut, rIn, points = 5, rot = -Math.PI / 2) {
    const pts = [];
    for (let i = 0; i < points * 2; i++) {
      const a = rot + (i / (points * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? rOut : rIn;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  }

  function resolveHeroFx(unitOrId) {
    if (unitOrId && typeof unitOrId === 'object' && unitOrId.minionTag === 'spiritual_weapon') {
      return {
        col: '#ffe268',
        atk: { shape: 'slash', col: '#ffe268', col2: '#ffffff', sfx: 'radiantChime', lunge: 12 },
        ab:  { shape: 'slash', col: '#ffe268', col2: '#ffffff', sfx: 'radiantChime', label: 'Spiritual Weapon', dur: 0.42 }
      };
    }
    const id = typeof unitOrId === 'string' ? unitOrId : (unitOrId && unitOrId.id);
    if (!id) return null;
    if (HERO_FX[id]) return HERO_FX[id];
    // Handle summon ids like "coin_toot", "falcon_tova", "homunculus_bellin"
    if (unitOrId && unitOrId.owner && HERO_FX[unitOrId.owner.id]) return HERO_FX[unitOrId.owner.id];
    for (const k of Object.keys(HERO_FX)) {
      if (id.endsWith('_' + k)) return HERO_FX[k];
    }
    return null;
  }

  function enemyAtkProfile(u) {
    const id = (u && u.id) || '';
    const rng = (u && u.range) || 1;
    if (/archer|crossbow|goblin_archer|skirmisher/.test(id)) return { shape: 'arrow', col: '#d87058', col2: '#ffd4a8', sfx: 'arrow', lunge: 5 };
    if (/spider|nezznar|web/.test(id)) return { shape: 'orb', col: '#b86ef0', col2: '#e6d8ff', sfx: 'sporePop', lunge: 6 };
    if (/flame|skull|mage|glasstaff|cultist|shaman/.test(id)) return { shape: 'fireOrb', col: '#ff6a38', col2: '#ffe07a', sfx: 'fireBolt', lunge: 5 };
    if (/ogre|klarg|bugbear|golem|owlbear/.test(id)) return { shape: 'slam', col: '#e87c58', col2: '#ffd0a8', sfx: 'maulSlam', lunge: 12 };
    if (rng > 1) return { shape: 'orb', col: '#e85d48', col2: '#ffd2a8', sfx: 'arcaneSpark', lunge: 5 };
    return { shape: 'slash', col: '#e86a54', col2: '#ffd8c4', sfx: 'slash', lunge: 10 };
  }

  /* ==================== FX INSTANCE MANAGER ==================== */
  class CombatFXManager {
    constructor() {
      this.fx = [];
      this.particles = [];
      this.shake = 0;
      this.slowUntil = 0;
    }

    reset() {
      this.fx.length = 0;
      this.particles.length = 0;
      this.shake = 0;
      this.slowUntil = 0;
    }

    addShake(amt) {
      this.shake = Math.min(10, Math.max(this.shake, amt || 0));
    }

    burstParticles(gx, gy, col, col2, count = 8, speed = 1.6, dur = 0.42, shape = 'diamond') {
      if (this.particles.length > 180) return;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
        const sp = speed * (0.45 + Math.random() * 0.85);
        this.particles.push({
          x: gx, y: gy,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          col: i % 2 === 0 ? col : (col2 || col),
          sz: 3 + Math.random() * 4.5,
          rot: Math.random() * Math.PI,
          shape, t: 0, dur: dur * (0.7 + Math.random() * 0.5)
        });
      }
    }

    spawnAttack(src, tgt, opts = {}) {
      if (!src || !tgt) return;
      const hfx = src.side === 'H' ? resolveHeroFx(src) : null;
      const prof = hfx ? hfx.atk : enemyAtkProfile(src);
      const isCrit = !!opts.crit;
      const dur = prof.dur || (['arrow', 'yumiArrow', 'twinBolt', 'dagger', 'orb', 'fireOrb', 'lob', 'soundBolt', 'chaosBolt'].includes(prof.shape) ? 0.24 : 0.22);

      this.fx.push({
        layer: 'air',
        shape: prof.shape,
        sx: src.x, sy: src.y,
        tx: tgt.x, ty: tgt.y,
        col: prof.col, col2: prof.col2,
        big: isCrit,
        t: 0, dur,
        seed: Math.random() * 100
      });

      if (isCrit) {
        this.burstParticles(tgt.x, tgt.y, '#ffe066', prof.col, 10, 2.0, 0.45, 'diamond');
        this.addShake(4);
      } else {
        this.burstParticles(tgt.x, tgt.y, prof.col, prof.col2, 4, 1.1, 0.26, 'tri');
      }

      SFX.play(prof.sfx || 'slash', { big: isCrit, gainScale: src.side === 'E' ? 0.65 : 0.9 });
      return prof;
    }

    spawnAbility(caster, tgt, opts = {}) {
      if (!caster) return;
      const hfx = caster.side === 'H' ? resolveHeroFx(caster) : null;
      const isCrit = !!opts.crit || opts.nat === 20;
      const t = tgt || caster.target || { x: caster.x, y: Math.max(0, caster.y + (caster.side === 'H' ? -2 : 2)) };

      if (!hfx) {
        // Enemy cast
        this.fx.push({
          layer: 'ground', shape: 'enemyCast',
          sx: caster.x, sy: caster.y, tx: t.x, ty: t.y,
          col: '#e35d44', col2: '#ffb870', big: isCrit, t: 0, dur: 0.55, seed: Math.random() * 100
        });
        SFX.play('fireBolt', { ability: true, gainScale: 0.8 });
        return null;
      }

      let ab = hfx.ab;
      let targetPos = t;
      if (caster.id === 'cinder' && caster.t2 === 1) {
        ab = { shape: 'livingFlame', col: '#ff7828', col2: '#fff080', sfx: 'fireBurst', label: 'Living Flame', dur: 0.58, shake: 3 };
        targetPos = { x: caster.x, y: caster.y };
      }
      const groundShapes = new Set([
        'vineRing', 'bladeVortex', 'sporeBloom', 'conquestAura', 'rallyHorn',
        'sunbeam', 'fireCone', 'beeCone', 'abyssalWave', 'deathKnell',
        'monumentShock', 'hellfireCurse', 'duelStar', 'chordWave', 'mirrorSplit', 'livingFlame'
      ]);

      this.fx.push({
        layer: groundShapes.has(ab.shape) ? 'ground' : 'air',
        shape: ab.shape,
        sx: caster.x, sy: caster.y,
        tx: targetPos.x, ty: targetPos.y,
        col: ab.col, col2: ab.col2,
        big: isCrit,
        t: 0, dur: ab.dur || 0.6,
        seed: Math.random() * 100
      });

      // Signature burst particles
      this.burstParticles(
        groundShapes.has(ab.shape) ? targetPos.x : caster.x,
        groundShapes.has(ab.shape) ? targetPos.y : caster.y,
        ab.col, ab.col2, isCrit ? 16 : 9, isCrit ? 2.4 : 1.7, 0.52, 'diamond'
      );

      if (ab.shake || isCrit) this.addShake((ab.shake || 3) + (isCrit ? 3 : 0));
      SFX.play(ab.sfx || 'arcaneSpark', { ability: true, big: isCrit });
      if (isCrit) {
        this.fx.push({ layer: 'air', shape: 'nat20Burst', sx: caster.x, sy: caster.y, tx: caster.x, ty: caster.y, col: '#ffe066', col2: '#ffffff', t: 0, dur: 0.7, seed: 1 });
        SFX.play('nat20', { ability: true, big: true });
      }
      return ab;
    }

    spawnSecondaryHit(src, tgt, opts = {}) {
      if (!tgt) return;
      const hfx = src && src.side === 'H' ? resolveHeroFx(src) : null;
      const isCrit = !!opts.crit;
      const col = opts.type === 'radiant' ? '#ffe268' : opts.type === 'magic' ? (hfx ? hfx.col : '#7ce8ff') : (hfx ? hfx.col : '#ff9a68');
      const col2 = '#ffffff';
      if (opts.ability && src && src !== tgt) {
        // Staggered multi-ray / multi-missile / multi-hit ability instance
        const shape = (hfx && hfx.atk && ['fireOrb', 'orb', 'arrow', 'yumiArrow', 'twinBolt', 'dagger', 'chaosBolt', 'soundBolt'].includes(hfx.atk.shape))
          ? hfx.atk.shape
          : (opts.type === 'radiant' ? 'sunRay' : 'orb');
        this.fx.push({
          layer: 'air', shape,
          sx: src.x, sy: src.y, tx: tgt.x, ty: tgt.y,
          col, col2, big: isCrit, t: 0, dur: 0.22, seed: Math.random() * 100
        });
        this.burstParticles(tgt.x, tgt.y, col, col2, isCrit ? 8 : 5, 1.4, 0.3, 'diamond');
        SFX.play((hfx && hfx.atk && hfx.atk.sfx) || 'arcaneSpark', { big: isCrit, gainScale: 0.55 });
      } else {
        // Distinct secondary proc / Smite / Sneak Attack / Splash / Mark burst
        this.fx.push({
          layer: 'air', shape: 'procFlash',
          sx: tgt.x, sy: tgt.y, tx: tgt.x, ty: tgt.y,
          col, col2, big: isCrit, t: 0, dur: 0.34, seed: Math.random() * 100
        });
        this.burstParticles(tgt.x, tgt.y, col, col2, isCrit ? 9 : 6, 1.5, 0.32, 'diamond');
        if (opts.type === 'radiant') SFX.play('radiantChime', { gainScale: 0.45 });
        else SFX.play('arcaneSpark', { gainScale: 0.38 });
      }
    }

    spawnFizzle(caster) {
      if (!caster) return;
      this.fx.push({ layer: 'air', shape: 'fizzleSmoke', sx: caster.x, sy: caster.y, tx: caster.x, ty: caster.y, col: '#9aa0a8', col2: '#ff7068', t: 0, dur: 0.55, seed: Math.random() * 10 });
      SFX.play('fizzle', { ability: true });
    }

    spawnHeal(src, tgt) {
      if (!tgt) return;
      this.fx.push({ layer: 'air', shape: 'healLift', sx: src ? src.x : tgt.x, sy: src ? src.y : tgt.y, tx: tgt.x, ty: tgt.y, col: '#6df09b', col2: '#ffe688', t: 0, dur: 0.45, seed: Math.random() * 10 });
      SFX.play('healChime', { gainScale: 0.65 });
    }

    spawnWard(src, tgt) {
      if (!tgt) return;
      const hfx = src ? resolveHeroFx(src) : null;
      this.fx.push({ layer: 'air', shape: 'wardPulse', sx: tgt.x, sy: tgt.y, tx: tgt.x, ty: tgt.y, col: hfx ? hfx.col : '#6cd8ff', col2: '#ffffff', t: 0, dur: 0.44, seed: Math.random() * 10 });
      SFX.play('hexShield', { gainScale: 0.6 });
    }

    spawnWardBreak(tgt) {
      if (!tgt) return;
      this.burstParticles(tgt.x, tgt.y, '#7ce8ff', '#ffffff', 9, 2.0, 0.42, 'tri');
      SFX.play('wardShatter', { gainScale: 0.75 });
    }

    spawnSummon(src, tgt) {
      if (!tgt) return;
      const hfx = src ? resolveHeroFx(src) : null;
      this.fx.push({ layer: 'ground', shape: 'summonRing', sx: tgt.x, sy: tgt.y, tx: tgt.x, ty: tgt.y, col: hfx ? hfx.col : '#ffd859', col2: '#ffffff', t: 0, dur: 0.55, seed: Math.random() * 10 });
      this.burstParticles(tgt.x, tgt.y, hfx ? hfx.col : '#ffd859', '#ffffff', 10, 1.8, 0.45, 'diamond');
      SFX.play('summonPop', { ability: true });
    }

    // Leagues' spectral tentacles (cast pass 1b): rise when summoned, whip a 2-square line when they slam.
    spawnTentacleRise(src, at) {
      if (!at) return;
      this.fx.push({ layer: 'ground', shape: 'summonRing', sx: at.x, sy: at.y, tx: at.x, ty: at.y, col: '#4cd0d8', col2: '#b8fff6', t: 0, dur: 0.5, seed: Math.random() * 10 });
      this.burstParticles(at.x, at.y, '#4cd0d8', '#24488c', 9, 1.6, 0.45, 'diamond');
      SFX.play('waterSurge', { ability: true, gainScale: 0.45 });
    }

    spawnTentacleSlam(from, cells) {
      if (!from || !cells || !cells.length) return;
      const end = cells[cells.length - 1];
      this.fx.push({ layer: 'air', shape: 'tentacleSlam', sx: from.x, sy: from.y, tx: end.x, ty: end.y, mx: cells[0].x, my: cells[0].y, col: '#4cd0d8', col2: '#24488c', t: 0, dur: 0.42, seed: Math.random() * 10 });
      for (const c of cells) this.burstParticles(c.x, c.y, '#5ce4ec', '#1a3870', 5, 1.4, 0.35, 'diamond');
      this.addShake(1.6);
      SFX.play('flailWhip', { gainScale: 0.5 });
    }

    // Gilthrax's Dragon Breath (cast pass 1): a Ward on him breaks and he breathes a gold-fire cone 2 squares ahead.
    spawnDragonBreath(src, to) {
      if (!src || !to) return;
      const tx = to.x, ty = to.y;
      this.fx.push({ layer: 'air', shape: 'fireCone', sx: src.x, sy: src.y, tx, ty, col: '#ff8a1c', col2: '#ffd75e', t: 0, dur: 0.6, seed: Math.random() * 10 });
      this.burstParticles((src.x + tx) / 2, (src.y + ty) / 2, '#ffb030', '#fff0a0', 12, 2.0, 0.5, 'tri');
      this.addShake(3);
      SFX.play('fireBlast', { ability: true, gainScale: 0.7 });
    }

    spawnSteal(src, tgt, ally) {
      if (!tgt) return;
      this.fx.push({ layer: 'air', shape: 'mageHandSteal', sx: tgt.x, sy: tgt.y, tx: ally ? ally.x : (src ? src.x : tgt.x), ty: ally ? ally.y : (src ? src.y : tgt.y), col: '#42ecff', col2: '#ffffff', t: 0, dur: 0.48, seed: Math.random() * 10 });
    }

    spawnDeath(tgt) {
      if (!tgt) return;
      this.burstParticles(tgt.x, tgt.y, tgt.side === 'H' ? '#ffd468' : '#e85848', '#2a1c12', 14, 2.2, 0.55, 'tri');
      this.addShake(3.5);
      SFX.play('kill', { ability: true, gainScale: 0.85 });
    }

    spawnDodge(tgt) {
      if (!tgt) return;
      this.fx.push({ layer: 'air', shape: 'dodgeSweep', sx: tgt.x, sy: tgt.y, tx: tgt.x, ty: tgt.y, col: '#c4e0ff', col2: '#ffffff', t: 0, dur: 0.3, seed: 0 });
      SFX.play('dodge', { gainScale: 0.7 });
    }

    spawnDot(tgt, kind) {
      if (!tgt) return;
      const col = kind === 'burn' ? '#ff7a2a' : kind === 'poison' ? '#8ce642' : '#d62838';
      this.burstParticles(tgt.x, tgt.y, col, '#ffffff', 3, 0.8, 0.3, 'diamond');
    }

    step(dt) {
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 24);
      for (let i = this.fx.length - 1; i >= 0; i--) {
        this.fx[i].t += dt;
        if (this.fx[i].t >= this.fx[i].dur) this.fx.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.t += dt;
        if (p.t >= p.dur) { this.particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.max(0, 1 - dt * 3.5);
        p.vy *= Math.max(0, 1 - dt * 3.5);
      }
    }

    drawLayer(ctx, layer, cellCenterFn, cellSize) {
      for (const fx of this.fx) {
        if (fx.layer !== layer) continue;
        const p = Math.min(1, fx.t / fx.dur);
        const a = cellCenterFn(fx.sx, fx.sy);
        const b = cellCenterFn(fx.tx, fx.ty);
        ctx.save();
        drawFxShape(ctx, fx, a, b, p, cellSize);
        ctx.restore();
      }
      if (layer === 'air') {
        for (const pt of this.particles) {
          const p = pt.t / pt.dur;
          const pos = cellCenterFn(pt.x, pt.y);
          const sz = pt.sz * (1 - p * 0.65);
          ctx.save();
          ctx.globalAlpha = 1 - p;
          ctx.translate(pos.cx, pos.cy);
          ctx.rotate(pt.rot + p * 3);
          if (pt.shape === 'tri') {
            poly(ctx, [[0, -sz], [sz * 0.85, sz * 0.7], [-sz * 0.85, sz * 0.7]], pt.col);
          } else {
            poly(ctx, [[0, -sz], [sz * 0.75, 0], [0, sz], [-sz * 0.75, 0]], pt.col);
          }
          ctx.restore();
        }
      }
    }
  }

  /* ==================== SHAPE RENDERER (LOW-POLY TABLETOP STYLE) ==================== */
  function drawFxShape(ctx, fx, a, b, p, T) {
    const dx = b.cx - a.cx, dy = b.cy - a.cy;
    const distPx = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const fade = 1 - p * p;
    const fadeOut = Math.max(0, 1 - Math.max(0, p - 0.35) / 0.65);

    switch (fx.shape) {
      /* ---------- BASIC ATTACKS ---------- */
      case 'slash':
      case 'heavySlash':
      case 'wideSlash': {
        const big = fx.shape === 'heavySlash' ? 1.32 : fx.shape === 'wideSlash' ? 1.45 : 1.0;
        const R = T * 0.56 * big;
        const sweep = fx.shape === 'wideSlash' ? 2.1 : 1.45;
        const a0 = ang - sweep * 0.55;
        const a1 = a0 + sweep * easeOutCubic(Math.min(1, p * 1.4));
        const cx = lerp(a.cx, b.cx, 0.65), cy = lerp(a.cy, b.cy, 0.65);
        ctx.globalAlpha = fade;
        // Faceted crescent polygon
        const steps = 6, outer = [], inner = [];
        for (let i = 0; i <= steps; i++) {
          const th = lerp(a0, a1, i / steps);
          const w = Math.sin((i / steps) * Math.PI) * (T * 0.2 * big);
          outer.push([cx + Math.cos(th) * (R + w * 0.4), cy + Math.sin(th) * (R + w * 0.4)]);
          inner.unshift([cx + Math.cos(th) * (R - w), cy + Math.sin(th) * (R - w)]);
        }
        poly(ctx, outer.concat(inner), fx.col, fx.col2, 1.5);
        break;
      }

      case 'twinSlash': {
        const cx = b.cx, cy = b.cy, L = T * 0.52;
        ctx.globalAlpha = fade;
        for (let k = 0; k < 2; k++) {
          const prog = Math.max(0, Math.min(1, (p - k * 0.16) * 1.5));
          if (prog <= 0) continue;
          const th = ang + (k === 0 ? 0.65 : -0.65);
          const ux = Math.cos(th), uy = Math.sin(th), nx = -uy, ny = ux;
          const len = L * easeOutCubic(prog);
          poly(ctx, [
            [cx - ux * len * 0.8, cy - uy * len * 0.8],
            [cx + nx * 6, cy + ny * 6],
            [cx + ux * len, cy + uy * len],
            [cx - nx * 4, cy - ny * 4]
          ], k === 0 ? fx.col : fx.col2);
        }
        break;
      }

      case 'thrust': {
        const prog = easeOutCubic(Math.min(1, p * 1.5));
        const tx = lerp(a.cx, b.cx, prog), ty = lerp(a.cy, b.cy, prog);
        const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
        ctx.globalAlpha = fade;
        poly(ctx, [
          [tx + ux * T * 0.34, ty + uy * T * 0.34],
          [tx - ux * T * 0.35 + nx * 8, ty - uy * T * 0.35 + ny * 8],
          [tx - ux * T * 0.22, ty - uy * T * 0.22],
          [tx - ux * T * 0.35 - nx * 8, ty - uy * T * 0.35 - ny * 8]
        ], fx.col, fx.col2, 1.5);
        break;
      }

      case 'slam': {
        const r = T * (0.28 + easeOutCubic(p) * 0.52);
        ctx.globalAlpha = fade;
        poly(ctx, ngon(b.cx, b.cy, r, 7, fx.seed), null, fx.col2, 3);
        poly(ctx, starPts(b.cx, b.cy, r * 0.85, r * 0.36, 6, fx.seed), fx.col);
        break;
      }

      case 'fist': {
        ctx.globalAlpha = fade;
        for (let i = 0; i < 3; i++) {
          const pp = Math.max(0, Math.min(1, (p - i * 0.14) * 1.6));
          if (pp <= 0) continue;
          const off = (i - 1) * 10;
          const nx = -Math.sin(ang) * off, ny = Math.cos(ang) * off;
          const px = lerp(a.cx, b.cx, 0.55 + pp * 0.45) + nx;
          const py = lerp(a.cy, b.cy, 0.55 + pp * 0.45) + ny;
          poly(ctx, ngon(px, py, 6 + (1 - pp) * 6, 5, ang), i === 1 ? fx.col : fx.col2);
        }
        break;
      }

      case 'flail': {
        const prog = easeOutCubic(p);
        const swingAng = ang - 1.1 + prog * 2.2;
        const rad = Math.min(T * 1.1, distPx * 0.95);
        const bx = a.cx + Math.cos(swingAng) * rad;
        const by = a.cy + Math.sin(swingAng) * rad;
        ctx.globalAlpha = fade;
        ctx.strokeStyle = fx.col2; ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(bx, by); ctx.stroke();
        ctx.setLineDash([]);
        poly(ctx, starPts(bx, by, 10, 5, 6, prog * 5), fx.col, fx.col2, 1.5);
        break;
      }

      case 'arrow':
      case 'yumiArrow': {
        const isYumi = fx.shape === 'yumiArrow';
        const px = lerp(a.cx, b.cx, p), py = lerp(a.cy, b.cy, p);
        const tailP = Math.max(0, p - (isYumi ? 0.42 : 0.28));
        const tx = lerp(a.cx, b.cx, tailP), ty = lerp(a.cy, b.cy, tailP);
        ctx.strokeStyle = fx.col2; ctx.lineWidth = isYumi ? 4 : 2.2;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(px, py); ctx.stroke();
        ctx.translate(px, py); ctx.rotate(ang);
        const s = isYumi ? 11 : 7;
        poly(ctx, [[s, 0], [-s * 0.6, -s * 0.45], [-s * 0.3, 0], [-s * 0.6, s * 0.45]], fx.col);
        break;
      }

      case 'twinBolt': {
        for (let k = 0; k < 2; k++) {
          const pp = Math.max(0, Math.min(1, (p - k * 0.14) * 1.25));
          if (pp <= 0 || pp >= 1) continue;
          const off = (k === 0 ? -5 : 5);
          const nx = -Math.sin(ang) * off, ny = Math.cos(ang) * off;
          const px = lerp(a.cx, b.cx, pp) + nx, py = lerp(a.cy, b.cy, pp) + ny;
          const tx = lerp(a.cx, b.cx, Math.max(0, pp - 0.32)) + nx, ty = lerp(a.cy, b.cy, Math.max(0, pp - 0.32)) + ny;
          ctx.strokeStyle = fx.col; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(px, py); ctx.stroke();
          poly(ctx, ngon(px, py, 3.5, 4, ang), fx.col2);
        }
        break;
      }

      case 'dagger': {
        const px = lerp(a.cx, b.cx, p), py = lerp(a.cy, b.cy, p);
        ctx.translate(px, py); ctx.rotate(p * 14 + fx.seed);
        poly(ctx, [[10, 0], [-4, -4], [-8, 0], [-4, 4]], fx.col, fx.col2, 1.2);
        break;
      }

      case 'orb':
      case 'fireOrb':
      case 'lob': {
        const arc = fx.shape === 'lob' ? Math.sin(p * Math.PI) * T * 0.85 : 0;
        const px = lerp(a.cx, b.cx, p), py = lerp(a.cy, b.cy, p) - arc;
        const r = fx.shape === 'fireOrb' ? 8.5 : 7;
        // Trail
        const px0 = lerp(a.cx, b.cx, Math.max(0, p - 0.22));
        const py0 = lerp(a.cy, b.cy, Math.max(0, p - 0.22)) - (fx.shape === 'lob' ? Math.sin(Math.max(0, p - 0.22) * Math.PI) * T * 0.85 : 0);
        ctx.strokeStyle = fx.col; ctx.lineWidth = 4; ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(px, py); ctx.stroke();
        ctx.globalAlpha = 1;
        poly(ctx, ngon(px, py, r, 6, p * 8), fx.col);
        poly(ctx, ngon(px, py, r * 0.52, 6, -p * 8), fx.col2);
        break;
      }

      case 'beam':
      case 'frostRay': {
        const w = (fx.shape === 'frostRay' ? 5 : 6.5) * (1 - p * 0.55);
        ctx.globalAlpha = fadeOut;
        ctx.strokeStyle = fx.col; ctx.lineWidth = w * 1.9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
        ctx.strokeStyle = fx.col2; ctx.lineWidth = w * 0.8;
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
        if (fx.shape === 'frostRay') {
          poly(ctx, starPts(b.cx, b.cy, T * 0.34 * (1 - p * 0.3), T * 0.12, 6, p * 2), fx.col2);
        }
        break;
      }

      case 'soundBolt':
      case 'hornPulse':
      case 'bellWave': {
        const rings = fx.shape === 'bellWave' ? 3 : 2;
        ctx.globalAlpha = fade;
        for (let i = 0; i < rings; i++) {
          const pp = Math.max(0, Math.min(1, p * 1.3 - i * 0.2));
          const cx = fx.shape === 'bellWave' ? b.cx : lerp(a.cx, b.cx, pp);
          const cy = fx.shape === 'bellWave' ? b.cy : lerp(a.cy, b.cy, pp);
          const rad = T * (0.2 + pp * 0.52);
          ctx.strokeStyle = i % 2 === 0 ? fx.col : fx.col2;
          ctx.lineWidth = 3 * (1 - pp * 0.5);
          ctx.beginPath();
          if (fx.shape === 'bellWave') ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          else ctx.arc(cx, cy, rad, ang - 0.75, ang + 0.75);
          ctx.stroke();
        }
        break;
      }

      case 'chaosBolt': {
        ctx.globalAlpha = fadeOut;
        const segs = 6;
        const pts = [[a.cx, a.cy]];
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        for (let i = 1; i < segs; i++) {
          const f = i / segs;
          const zig = Math.sin(i * 4.7 + fx.seed + p * 18) * 11;
          pts.push([lerp(a.cx, b.cx, f) + nx * zig, lerp(a.cy, b.cy, f) + ny * zig]);
        }
        pts.push([b.cx, b.cy]);
        ctx.strokeStyle = fx.col; ctx.lineWidth = 5;
        ctx.beginPath(); pts.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])); ctx.stroke();
        ctx.strokeStyle = fx.col2; ctx.lineWidth = 2;
        ctx.beginPath(); pts.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])); ctx.stroke();
        break;
      }

      /* ---------- SIGNATURE ABILITIES (48 UNIQUE IDENTITIES) ---------- */
      case 'alertCounter': {
        // Arthur: crisp steel parry arc + orange Flame Gauntlet flare
        const r = T * (0.35 + easeOutCubic(p) * 0.55);
        ctx.globalAlpha = fadeOut;
        poly(ctx, starPts(b.cx, b.cy, r, r * 0.35, 4, ang), fx.col, fx.col2, 2);
        const sweep = 1.9, a0 = ang - 0.95, a1 = a0 + sweep * easeOutCubic(Math.min(1, p * 1.5));
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(lerp(a.cx, b.cx, 0.5), lerp(a.cy, b.cy, 0.5), T * 0.6, a0, a1); ctx.stroke();
        break;
      }

      case 'healHand': {
        // Bram: golden sunburst rising beneath + floating radiant diamonds
        const r = T * (0.3 + easeOutCubic(p) * 0.72);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(a.cx, a.cy, r, 8, p), 'rgba(255,226,122,0.22)', fx.col, 3);
        for (let i = 0; i < 4; i++) {
          const th = (i / 4) * Math.PI * 2 + p * 2;
          const px = a.cx + Math.cos(th) * r * 0.65, py = a.cy + Math.sin(th) * r * 0.45 - p * 24;
          poly(ctx, [[px, py - 7], [px + 5, py], [px, py + 7], [px - 5, py]], i % 2 ? fx.col2 : fx.col);
        }
        break;
      }

      case 'hexWard': {
        // Faelan & Gilthrax: crisp glowing hexagonal barrier facets
        const r = T * (0.42 + easeOutCubic(Math.min(1, p * 1.4)) * 0.36);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(a.cx, a.cy, r, 6, Math.PI / 6), fx.col + '33', fx.col, 3.2);
        poly(ctx, ngon(a.cx, a.cy, r * 0.72, 6, Math.PI / 6), null, fx.col2, 1.8);
        break;
      }

      case 'daggerFan': {
        // Wallaby: 3 spinning throwing blades fanning toward target with gold glint
        [-0.36, 0, 0.36].forEach((off, idx) => {
          const pp = Math.max(0, Math.min(1, p * 1.25 - idx * 0.1));
          const th = ang + off;
          const d = distPx * pp;
          const px = a.cx + Math.cos(th) * d, py = a.cy + Math.sin(th) * d;
          ctx.save();
          ctx.globalAlpha = 1 - pp * 0.3;
          ctx.translate(px, py); ctx.rotate(pp * 18 + idx);
          poly(ctx, [[12, 0], [-4, -4.5], [-9, 0], [-4, 4.5]], fx.col, fx.col2, 1.4);
          ctx.restore();
        });
        break;
      }

      case 'duelStar': {
        // Sir Dane: radiant royal-blue/gold challenge star + challenge tether to target
        const r = T * (0.4 + easeOutCubic(p) * 0.62);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(a.cx, a.cy, r, 8, Math.PI / 8), fx.col2 + '30', fx.col, 3);
        poly(ctx, starPts(b.cx, b.cy, T * 0.45 * (1 - p * 0.25), T * 0.18, 5, p * 1.5), fx.col, '#ffffff', 1.5);
        ctx.strokeStyle = fx.col; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
        break;
      }

      case 'twinArrow': {
        // Lorcan: crisp dual parallel rust-feathered arrows
        for (let k = 0; k < 2; k++) {
          const pp = Math.max(0, Math.min(1, p * 1.35 - k * 0.18));
          const off = (k === 0 ? -7 : 7);
          const nx = -Math.sin(ang) * off, ny = Math.cos(ang) * off;
          const px = lerp(a.cx, b.cx, pp) + nx, py = lerp(a.cy, b.cy, pp) + ny;
          const tx = lerp(a.cx, b.cx, Math.max(0, pp - 0.36)) + nx, ty = lerp(a.cy, b.cy, Math.max(0, pp - 0.36)) + ny;
          ctx.strokeStyle = fx.col2; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(px, py); ctx.stroke();
          ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
          poly(ctx, [[10, 0], [-6, -4.5], [-3, 0], [-6, 4.5]], fx.col);
          ctx.restore();
        }
        break;
      }

      case 'vineRing': {
        // Juniper: jagged green thorny vine bramble erupting on ground
        const r = T * (0.4 + easeOutCubic(Math.min(1, p * 1.4)) * 0.95);
        ctx.globalAlpha = fadeOut;
        poly(ctx, starPts(b.cx, b.cy, r, r * 0.68, 9, fx.seed), fx.col + '38', fx.col, 3);
        poly(ctx, starPts(b.cx, b.cy, r * 0.72, r * 0.42, 7, -fx.seed), null, fx.col2, 2);
        break;
      }

      case 'chordWave': {
        // Rosalind: theatrical swirling gold & plum lute wave + musical notes
        const r = T * (0.35 + easeOutCubic(p) * 1.35);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(a.cx, a.cy, r, 10, p * 1.5), fx.col2 + '22', fx.col, 3);
        poly(ctx, ngon(a.cx, a.cy, r * 0.68, 10, -p * 1.5), null, fx.col2, 2);
        for (let i = 0; i < 4; i++) {
          const th = (i / 4) * Math.PI * 2 + p * 3;
          const nx = a.cx + Math.cos(th) * r * 0.75, ny = a.cy + Math.sin(th) * r * 0.75 - p * 16;
          poly(ctx, ngon(nx, ny, 4.5, 6), fx.col);
          ctx.strokeStyle = fx.col; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(nx + 4, ny); ctx.lineTo(nx + 4, ny - 12); ctx.lineTo(nx + 10, ny - 9); ctx.stroke();
        }
        break;
      }

      case 'cleaveSplit': {
        // Zark: huge brutal red/blue greataxe overhead cleave
        const r = T * 0.95;
        ctx.globalAlpha = fadeOut;
        const a0 = ang - 1.35, a1 = a0 + 2.7 * easeOutCubic(Math.min(1, p * 1.5));
        const steps = 8, out = [], inn = [];
        for (let i = 0; i <= steps; i++) {
          const th = lerp(a0, a1, i / steps);
          const w = Math.sin((i / steps) * Math.PI) * T * 0.34;
          out.push([a.cx + Math.cos(th) * (r + w * 0.35), a.cy + Math.sin(th) * (r + w * 0.35)]);
          inn.unshift([a.cx + Math.cos(th) * (r - w), a.cy + Math.sin(th) * (r - w)]);
        }
        poly(ctx, out.concat(inn), fx.col, fx.col2, 2);
        break;
      }

      case 'flurryBurst': {
        // Naill: 5 rapid afterimage fist impacts fanning around target
        ctx.globalAlpha = fadeOut;
        for (let i = 0; i < 5; i++) {
          const pp = Math.max(0, Math.min(1, (p - i * 0.08) * 1.7));
          if (pp <= 0) continue;
          const th = ang + (i - 2) * 0.42;
          const px = b.cx - Math.cos(th) * T * 0.45 * (1 - pp);
          const py = b.cy - Math.sin(th) * T * 0.45 * (1 - pp);
          poly(ctx, ngon(px, py, 9 * (1 - pp * 0.35), 5, th), i % 2 === 0 ? fx.col : fx.col2, '#ffffff', 1.2);
        }
        break;
      }

      case 'hellfireCurse': {
        // Nettle: burning crimson-purple contract sigil ring beneath target
        const r = T * (0.35 + easeOutCubic(Math.min(1, p * 1.3)) * 0.65);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(b.cx, b.cy, r, 6, p * 2.5), fx.col2 + '40', fx.col, 3);
        poly(ctx, starPts(b.cx, b.cy, r * 0.88, r * 0.38, 6, -p * 2.5), fx.col + '55', '#ffd452', 1.6);
        break;
      }

      case 'monumentShock': {
        // Pillar: stone ground fissure + golden radiant shockwave
        const r = T * (0.35 + easeOutCubic(p) * 1.15);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(b.cx, b.cy, r, 7, fx.seed), fx.col + '28', fx.col, 3.5);
        ctx.strokeStyle = fx.col; ctx.lineWidth = 3;
        for (let i = 0; i < 5; i++) {
          const th = (i / 5) * Math.PI * 2 + fx.seed;
          ctx.beginPath(); ctx.moveTo(b.cx, b.cy);
          ctx.lineTo(b.cx + Math.cos(th + 0.15) * r * 0.55, b.cy + Math.sin(th + 0.15) * r * 0.55);
          ctx.lineTo(b.cx + Math.cos(th) * r, b.cy + Math.sin(th) * r);
          ctx.stroke();
        }
        break;
      }

      case 'blossomSweep': {
        // Mother Laurel: wide verdant glaive arc scattering pink blossoms
        const r = T * 0.95;
        ctx.globalAlpha = fadeOut;
        const a0 = ang - 1.2, a1 = a0 + 2.4 * easeOutCubic(Math.min(1, p * 1.4));
        ctx.strokeStyle = fx.col; ctx.lineWidth = 9 * (1 - p * 0.5); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(a.cx, a.cy, r, a0, a1); ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const th = lerp(a0, a1, i / 5);
          poly(ctx, ngon(a.cx + Math.cos(th) * (r + 8), a.cy + Math.sin(th) * (r + 8), 5.5, 5, p * 4 + i), fx.col2);
        }
        break;
      }

      case 'sunbeam': {
        // Lumen: blazing wide golden pillar beam slicing across the board
        const ext = Math.max(distPx, T * 3.2);
        const ex = a.cx + Math.cos(ang) * ext, ey = a.cy + Math.sin(ang) * ext;
        const w = T * 0.48 * Math.sin(Math.min(1, p * 1.15) * Math.PI);
        ctx.globalAlpha = fadeOut;
        ctx.strokeStyle = fx.col; ctx.lineWidth = Math.max(2, w); ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, w * 0.42);
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(ex, ey); ctx.stroke();
        poly(ctx, starPts(a.cx, a.cy, T * 0.42, T * 0.16, 8, p * 3), fx.col2);
        break;
      }

      case 'bondThreads': {
        // Brother Jamison: warm golden sunlit tether waves radiating to party
        const r = T * (0.4 + easeOutCubic(p) * 1.4);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(a.cx, a.cy, r, 12, p), fx.col + '20', fx.col, 2.8);
        for (let i = 0; i < 6; i++) {
          const th = (i / 6) * Math.PI * 2 + p * 0.8;
          ctx.strokeStyle = fx.col2; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(a.cx, a.cy);
          ctx.quadraticCurveTo(a.cx + Math.cos(th + 0.35) * r * 0.6, a.cy + Math.sin(th + 0.35) * r * 0.6, a.cx + Math.cos(th) * r, a.cy + Math.sin(th) * r);
          ctx.stroke();
        }
        break;
      }

      case 'potionLob': {
        // Zoe: arcing glowing blue potion flask + gold rune pop
        const arc = Math.sin(p * Math.PI) * T * 1.0;
        const px = lerp(a.cx, b.cx, p), py = lerp(a.cy, b.cy, p) - arc;
        ctx.globalAlpha = 1 - p * 0.3;
        poly(ctx, ngon(px, py, 8, 6, p * 9), fx.col, fx.col2, 2);
        if (p > 0.65) {
          const rp = (p - 0.65) / 0.35;
          poly(ctx, starPts(b.cx, b.cy, T * 0.55 * rp, T * 0.22 * rp, 6, rp * 2), fx.col2 + '66', fx.col, 2);
        }
        break;
      }

      case 'coinBurst': {
        // Toot: fanfare shockwave + bursting polygonal gold coins
        const r = T * (0.3 + easeOutCubic(p) * 1.0);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(a.cx, a.cy, r, 8, p), fx.col2 + '28', fx.col, 3);
        for (let i = 0; i < 6; i++) {
          const th = (i / 6) * Math.PI * 2 + fx.seed;
          const cx = a.cx + Math.cos(th) * r * 0.85, cy = a.cy + Math.sin(th) * r * 0.85 - Math.sin(p * Math.PI) * 16;
          poly(ctx, ngon(cx, cy, 6.5, 8), fx.col, '#ffffff', 1.2);
        }
        break;
      }

      case 'shadowStrike': {
        // Velith: dark smoky burst + sharp crimson cross-slash
        const r = T * (0.35 + easeOutCubic(p) * 0.72);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(b.cx, b.cy, r, 7, p * 3), fx.col2 + '88', fx.col, 2.5);
        for (const s of [-1, 1]) {
          ctx.strokeStyle = fx.col; ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.moveTo(b.cx - s * T * 0.5, b.cy - T * 0.45); ctx.lineTo(b.cx + s * T * 0.5, b.cy + T * 0.45); ctx.stroke();
        }
        break;
      }

      case 'scorchingRays': {
        // Cinder: 3 fanned fiery beams converging on target
        [-0.3, 0, 0.3].forEach((off, i) => {
          const pp = Math.max(0, Math.min(1, p * 1.35 - i * 0.14));
          if (pp <= 0) return;
          const mx = lerp(a.cx, b.cx, 0.5) - Math.sin(ang) * off * T * 1.6;
          const my = lerp(a.cy, b.cy, 0.5) + Math.cos(ang) * off * T * 1.6;
          ctx.globalAlpha = Math.max(0, 1 - pp * 0.7);
          ctx.strokeStyle = fx.col; ctx.lineWidth = 6 * (1 - pp * 0.5);
          ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.quadraticCurveTo(mx, my, b.cx, b.cy); ctx.stroke();
          ctx.strokeStyle = fx.col2; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.quadraticCurveTo(mx, my, b.cx, b.cy); ctx.stroke();
        });
        poly(ctx, starPts(b.cx, b.cy, T * 0.55 * easeOutCubic(p), T * 0.22, 8, p * 4), fx.col + '88', fx.col2, 2);
        break;
      }

      case 'gildedBeam': {
        // Gains: golden alchemical beam + sparkling coin triangles at impact
        const w = 11 * Math.sin(Math.min(1, p * 1.1) * Math.PI);
        ctx.globalAlpha = fadeOut;
        ctx.strokeStyle = fx.col; ctx.lineWidth = Math.max(2, w);
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
        ctx.strokeStyle = fx.col2; ctx.lineWidth = Math.max(1, w * 0.35);
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
        poly(ctx, ngon(b.cx, b.cy, T * 0.48 * easeOutCubic(p), 6, p * 2), fx.col + '55', fx.col, 2.5);
        break;
      }

      case 'dreadSpin': {
        // Corvin: night-blue spinning twin-blade X-whirlwind
        const r = T * 0.78;
        ctx.globalAlpha = fadeOut;
        ctx.translate(b.cx, b.cy); ctx.rotate(p * 11);
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 2);
          poly(ctx, [[0, 0], [r * 0.85, -8], [r, 0], [r * 0.75, 9]], k % 2 === 0 ? fx.col : fx.col2);
        }
        break;
      }

      case 'mirrorSplit': {
        // Saint: split white/black halo + shimmering diamond mirror shards
        const r = T * (0.4 + easeOutCubic(p) * 0.85);
        ctx.globalAlpha = fadeOut;
        ctx.fillStyle = 'rgba(245,240,230,0.35)';
        ctx.beginPath(); ctx.arc(a.cx, a.cy, r, -Math.PI / 2, Math.PI / 2); ctx.fill();
        ctx.fillStyle = 'rgba(30,28,26,0.35)';
        ctx.beginPath(); ctx.arc(a.cx, a.cy, r, Math.PI / 2, Math.PI * 1.5); ctx.fill();
        poly(ctx, ngon(a.cx, a.cy, r, 8, Math.PI / 8), null, fx.col2, 2.5);
        break;
      }

      case 'moonPounce': {
        // Kaska: diagonal silver moonlight shaft + 3 claw rake marks
        ctx.globalAlpha = fadeOut;
        poly(ctx, [[b.cx - T * 0.75, b.cy - T * 1.4], [b.cx - T * 0.15, b.cy - T * 1.4], [b.cx + T * 0.45, b.cy + T * 0.35], [b.cx - T * 0.25, b.cy + T * 0.35]], 'rgba(215,236,255,0.42)');
        for (let i = -1; i <= 1; i++) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(b.cx - T * 0.38 + i * 8, b.cy - T * 0.32 + i * 5);
          ctx.lineTo(b.cx + T * 0.38 + i * 8, b.cy + T * 0.32 + i * 5);
          ctx.stroke();
        }
        break;
      }

      case 'spikedHug': {
        // Durn: converging jagged crimson-iron spike jaws clamping target
        const gap = T * 0.58 * (1 - easeOutCubic(Math.min(1, p * 1.6)));
        ctx.globalAlpha = fadeOut;
        for (const s of [-1, 1]) {
          const x = b.cx + s * (gap + 4);
          poly(ctx, [[x + s * 16, b.cy - 18], [x, b.cy - 10], [x + s * 14, b.cy], [x, b.cy + 10], [x + s * 16, b.cy + 18], [x + s * 24, b.cy]], fx.col2, fx.col, 2);
        }
        poly(ctx, starPts(b.cx, b.cy, T * 0.55 * p, T * 0.25 * p, 8, fx.seed), fx.col + '55', fx.col, 2);
        break;
      }

      case 'falconDive': {
        // Falcorn: plunging golden V-wing silhouette + crater burst
        const diveP = Math.min(1, p * 1.45);
        const cx = lerp(a.cx, b.cx, diveP), cy = lerp(a.cy - T * 1.5, b.cy, easeOutQuad(diveP));
        ctx.globalAlpha = fadeOut;
        // Shadow on ground
        poly(ctx, ngon(b.cx, b.cy, T * (0.25 + diveP * 0.55), 8, 0), 'rgba(20,16,12,0.22)');
        // Swept V-wings
        ctx.save(); ctx.translate(cx, cy);
        poly(ctx, [[0, 14], [-34, -22], [-14, -10], [0, -24], [14, -10], [34, -22]], fx.col, fx.col2, 2);
        ctx.restore();
        if (p > 0.55) {
          const bp = (p - 0.55) / 0.45;
          poly(ctx, starPts(b.cx, b.cy, T * (0.4 + bp * 0.75), T * 0.28, 7, fx.seed), fx.col + '44', fx.col, 3);
        }
        break;
      }

      case 'bladeVortex': {
        // Moxie: 2x2 whirling Cloud of Daggers spinning silver blades
        const r = T * 1.08;
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(b.cx, b.cy, r, 10, p * 4), fx.col2 + '28', fx.col2, 2.2);
        for (let i = 0; i < 7; i++) {
          const th = (i / 7) * Math.PI * 2 + p * 9;
          const bx = b.cx + Math.cos(th) * r * 0.72, by = b.cy + Math.sin(th) * r * 0.72;
          ctx.save(); ctx.translate(bx, by); ctx.rotate(th + Math.PI / 2);
          poly(ctx, [[11, 0], [-4, -3.5], [-8, 0], [-4, 3.5]], fx.col, fx.col2, 1);
          ctx.restore();
        }
        break;
      }

      case 'rallyHorn': {
        // Corporal Tobbin: brass rallying shockwave + armored chevron shield wall
        const r = T * (0.35 + easeOutCubic(p) * 1.45);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(a.cx, a.cy, r, 8, Math.PI / 8), fx.col + '24', fx.col, 3.5);
        poly(ctx, ngon(a.cx, a.cy, r * 0.65, 8, Math.PI / 8), null, fx.col2, 2.5);
        break;
      }

      case 'syncedHammers': {
        // Father Gorr: physical slam on target + radiant amber floating Spiritual Weapon smash
        const r = T * (0.35 + easeOutCubic(p) * 0.65);
        ctx.globalAlpha = fadeOut;
        poly(ctx, starPts(b.cx, b.cy, r, r * 0.4, 6, fx.seed), fx.col + '66', fx.col2, 2.5);
        // Floating amber hammer overhead smashing down
        ctx.save();
        ctx.translate(b.cx, b.cy - T * 0.35 * (1 - easeOutCubic(p)));
        ctx.rotate(-0.9 + easeOutCubic(p) * 1.5);
        poly(ctx, [[-14, -22], [14, -22], [16, -6], [-16, -6]], fx.col, fx.col2, 1.8);
        poly(ctx, [[-3, -6], [3, -6], [3, 18], [-3, 18]], fx.col2);
        ctx.restore();
        break;
      }

      case 'pineconeBarrage': {
        // Thia: 3 flaming arcing pinecones exploding in ember bursts
        [-1, 0, 1].forEach((off, i) => {
          const pp = Math.max(0, Math.min(1, p * 1.4 - i * 0.14));
          const tx = b.cx + off * T * 0.52, ty = b.cy + (i === 1 ? -10 : 8);
          const arc = Math.sin(pp * Math.PI) * T * 0.95;
          const px = lerp(a.cx, tx, pp), py = lerp(a.cy, ty, pp) - arc;
          if (pp < 0.85) {
            poly(ctx, ngon(px, py, 7.5, 6, pp * 10), fx.col, fx.col2, 1.5);
          } else {
            const ep = (pp - 0.85) / 0.15;
            poly(ctx, starPts(tx, ty, T * 0.55 * ep, T * 0.24 * ep, 7, i), fx.col + 'aa', fx.col2, 2);
          }
        });
        break;
      }

      case 'sporeBloom': {
        // Morel: sickly chartreuse mycelial bloom + pulsing spore rings
        const r = T * (0.4 + easeOutCubic(p) * 1.25);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(a.cx, a.cy, r, 9, p), fx.col + '28', fx.col, 3);
        for (let i = 0; i < 6; i++) {
          const th = (i / 6) * Math.PI * 2 + fx.seed;
          const mx = a.cx + Math.cos(th) * r * 0.72, my = a.cy + Math.sin(th) * r * 0.72;
          poly(ctx, ngon(mx, my, 8 * (1 - p * 0.4), 6), fx.col, fx.col2, 1.4);
        }
        break;
      }

      case 'pierceShot': {
        // Maxim: cobalt-blue laser-crisp arcane piercing bolt
        const w = 7 * (1 - p * 0.5);
        ctx.globalAlpha = fadeOut;
        ctx.strokeStyle = fx.col; ctx.lineWidth = w * 2;
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w * 0.7;
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
        poly(ctx, starPts(b.cx, b.cy, T * 0.48 * easeOutCubic(p), T * 0.14, 4, ang), fx.col2, fx.col, 2);
        break;
      }

      case 'siphonDrain': {
        // Vela: necrotic violet drain ribbon pulling from target back to Vela
        ctx.globalAlpha = fadeOut;
        const mx = lerp(a.cx, b.cx, 0.5) - Math.sin(ang) * 18;
        const my = lerp(a.cy, b.cy, 0.5) + Math.cos(ang) * 18;
        ctx.strokeStyle = fx.col; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(b.cx, b.cy); ctx.quadraticCurveTo(mx, my, a.cx, a.cy); ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const sp = (p * 1.4 + i * 0.25) % 1;
          const u = 1 - sp;
          const px = u * u * b.cx + 2 * u * sp * mx + sp * sp * a.cx;
          const py = u * u * b.cy + 2 * u * sp * my + sp * sp * a.cy;
          poly(ctx, ngon(px, py, 6, 4, sp * 6), fx.col2, fx.col, 1.5);
        }
        break;
      }

      case 'deftShot': {
        // Suna: blazing crimson-and-gold Yumi ballista streak + shock rings
        ctx.globalAlpha = fadeOut;
        ctx.strokeStyle = fx.col; ctx.lineWidth = 8 * (1 - p * 0.4);
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
        ctx.strokeStyle = fx.col2; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
        for (const f of [0.35, 0.7]) {
          const rx = lerp(a.cx, b.cx, f), ry = lerp(a.cy, b.cy, f);
          ctx.save(); ctx.translate(rx, ry); ctx.rotate(ang);
          ctx.strokeStyle = fx.col2; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(0, 0, 5, 16 * easeOutCubic(p), 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        break;
      }

      case 'fireCone': {
        // Burbrax: wide faceted polygonal cone of bright orange firewater flame
        const len = T * 1.65 * easeOutCubic(Math.min(1, p * 1.5));
        const halfA = 0.56;
        ctx.globalAlpha = fadeOut;
        poly(ctx, [
          [a.cx, a.cy],
          [a.cx + Math.cos(ang - halfA) * len, a.cy + Math.sin(ang - halfA) * len],
          [a.cx + Math.cos(ang) * len * 1.12, a.cy + Math.sin(ang) * len * 1.12],
          [a.cx + Math.cos(ang + halfA) * len, a.cy + Math.sin(ang + halfA) * len]
        ], fx.col + '99', fx.col2, 2.2);
        poly(ctx, [
          [a.cx, a.cy],
          [a.cx + Math.cos(ang - halfA * 0.5) * len * 0.72, a.cy + Math.sin(ang - halfA * 0.5) * len * 0.72],
          [a.cx + Math.cos(ang + halfA * 0.5) * len * 0.72, a.cy + Math.sin(ang + halfA * 0.5) * len * 0.72]
        ], fx.col2 + 'cc');
        break;
      }

      case 'conquestAura': {
        // Lady Malice: towering jagged crimson/obsidian domination spikes
        const r = T * (0.5 + easeOutCubic(p) * 1.35);
        ctx.globalAlpha = fadeOut;
        poly(ctx, starPts(a.cx, a.cy, r, r * 0.65, 10, fx.seed), fx.col2 + '55', fx.col, 3.2);
        poly(ctx, ngon(a.cx, a.cy, r * 0.55, 6, -p * 2), null, fx.col, 2);
        break;
      }

      case 'dragonnelCharge': {
        // Petra: blazing platinum lance lance-cone + swept silver wing trails
        const prog = easeOutCubic(Math.min(1, p * 1.5));
        const tx = lerp(a.cx, b.cx, prog), ty = lerp(a.cy, b.cy, prog);
        const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
        ctx.globalAlpha = fadeOut;
        poly(ctx, [
          [tx + ux * T * 0.6, ty + uy * T * 0.6],
          [a.cx + nx * T * 0.42, a.cy + ny * T * 0.42],
          [a.cx - ux * 10, a.cy - uy * 10],
          [a.cx - nx * T * 0.42, a.cy - ny * T * 0.42]
        ], fx.col2 + '66', '#ffffff', 2.5);
        poly(ctx, starPts(b.cx, b.cy, T * 0.65 * prog, T * 0.22, 6, ang), '#ffffff', fx.col2, 2);
        break;
      }

      case 'falconStrike': {
        // Tova: teal-and-gold sharp diving falcon streak onto marked backline foe
        const px = lerp(a.cx, b.cx, easeOutCubic(p)), py = lerp(a.cy - T * 0.7, b.cy, easeOutCubic(p));
        ctx.globalAlpha = fadeOut;
        ctx.strokeStyle = fx.col; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy - T * 0.5); ctx.lineTo(px, py); ctx.stroke();
        ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
        poly(ctx, [[16, 0], [-10, -18], [-2, 0], [-10, 18]], fx.col, fx.col2, 1.8);
        ctx.restore();
        break;
      }

      case 'beeCone': {
        // Colony: swirling jagged geometric swarm of gold & black bees
        const r = T * (0.45 + easeOutCubic(p) * 1.25);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(a.cx, a.cy, r, 6, p * 1.8), fx.col + '26', fx.col, 2.5);
        for (let i = 0; i < 10; i++) {
          const th = (i / 10) * Math.PI * 2 + p * 5;
          const bx = a.cx + Math.cos(th) * r * (0.55 + (i % 3) * 0.18);
          const by = a.cy + Math.sin(th) * r * (0.55 + (i % 3) * 0.18);
          poly(ctx, [[bx - 5, by], [bx, by - 3.5], [bx + 5, by], [bx, by + 3.5]], fx.col, fx.col2, 1.3);
        }
        break;
      }

      case 'mageHandSteal': {
        // Nix: translucent electric-cyan floating hand pinching a bright spark
        const px = lerp(a.cx, b.cx, easeOutCubic(p)), py = lerp(a.cy, b.cy, easeOutCubic(p)) - Math.sin(p * Math.PI) * 18;
        ctx.globalAlpha = fadeOut;
        ctx.strokeStyle = fx.col; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(px, py); ctx.stroke();
        ctx.setLineDash([]);
        poly(ctx, ngon(px, py, 11, 6, p * 3), fx.col + 'aa', '#ffffff', 2);
        poly(ctx, starPts(px, py, 7, 3, 4, p * 6), '#ffffff');
        break;
      }

      case 'duelistFlourish': {
        // Rico: sweeping seafoam & sunlit-gold fencer ribbon Z-flourish
        const r = T * 0.85;
        ctx.globalAlpha = fadeOut;
        const a0 = ang - 1.5, a1 = a0 + 3.0 * easeOutCubic(Math.min(1, p * 1.4));
        ctx.strokeStyle = fx.col; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(a.cx, a.cy, r * 0.72, a0, a1); ctx.stroke();
        ctx.strokeStyle = fx.col2; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(a.cx, a.cy, r * 0.92, a0 + 0.3, a1); ctx.stroke();
        break;
      }

      case 'flumphTrail': {
        // Ylowyn: cute floating pastel pink/cyan Flumph arc + protective halo
        const px = lerp(a.cx, b.cx, easeOutCubic(p)), py = lerp(a.cy, b.cy, easeOutCubic(p)) - Math.sin(p * Math.PI) * T * 0.65;
        ctx.globalAlpha = fadeOut;
        poly(ctx, [[px - 14, py], [px - 8, py - 10], [px + 8, py - 10], [px + 14, py], [px + 8, py + 5], [px - 8, py + 5]], fx.col, fx.col2, 2);
        poly(ctx, ngon(b.cx, b.cy, T * 0.58 * easeOutCubic(p), 8, p * 2), fx.col2 + '28', fx.col2, 2.5);
        break;
      }

      case 'clockworkGear': {
        // Hewitt: interlocking spinning brass & cobalt clockwork gear burst
        const r = T * (0.38 + easeOutCubic(Math.min(1, p * 1.4)) * 0.46);
        ctx.globalAlpha = fadeOut;
        const cx = a.cx, cy = a.cy;
        poly(ctx, starPts(cx, cy, r * 1.18, r * 0.86, 8, p * 4.5), fx.col + '44', fx.col, 2.5);
        poly(ctx, ngon(cx, cy, r * 0.52, 8, -p * 4.5), fx.col2 + '44', fx.col2, 2);
        break;
      }

      case 'wildSurge': {
        // Chuk: chaotic forked magenta & gold lightning storm explosion
        const r = T * (0.4 + easeOutCubic(p) * 1.25);
        ctx.globalAlpha = fadeOut;
        poly(ctx, starPts(b.cx, b.cy, r, r * 0.42, 9, p * 5), fx.col + '40', fx.col2, 3);
        for (let i = 0; i < 4; i++) {
          const th = (i / 4) * Math.PI * 2 + fx.seed + p * 3;
          ctx.strokeStyle = i % 2 ? fx.col : fx.col2; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(b.cx, b.cy);
          ctx.lineTo(b.cx + Math.cos(th + 0.22) * r * 0.55, b.cy + Math.sin(th + 0.22) * r * 0.55);
          ctx.lineTo(b.cx + Math.cos(th) * r, b.cy + Math.sin(th) * r);
          ctx.stroke();
        }
        break;
      }

      case 'abyssalWave': {
        // Leagues: surging sea-glass cyan water blast + dark abyssal tentacle lash
        const prog = easeOutCubic(Math.min(1, p * 1.4));
        const mx = lerp(a.cx, b.cx, prog), my = lerp(a.cy, b.cy, prog);
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        ctx.globalAlpha = fadeOut;
        poly(ctx, [
          [mx + Math.cos(ang) * 18, my + Math.sin(ang) * 18],
          [mx + nx * T * 0.62, my + ny * T * 0.62],
          [lerp(a.cx, b.cx, Math.max(0, prog - 0.35)), lerp(a.cy, b.cy, Math.max(0, prog - 0.35))],
          [mx - nx * T * 0.62, my - ny * T * 0.62]
        ], fx.col + '88', '#ffffff', 2);
        // Dark tentacle whip at target
        ctx.strokeStyle = fx.col2; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(b.cx - T * 0.4, b.cy + T * 0.3);
        ctx.quadraticCurveTo(b.cx, b.cy - T * 0.5 * prog, b.cx + T * 0.38, b.cy + T * 0.15); ctx.stroke();
        break;
      }

      case 'crimsonCleave': {
        // Malthrax: wide jagged blood-red greatsword arc + frost-white glint
        const r = T * 1.05;
        ctx.globalAlpha = fadeOut;
        const a0 = ang - 1.5, a1 = a0 + 3.0 * easeOutCubic(Math.min(1, p * 1.5));
        const steps = 9, out = [], inn = [];
        for (let i = 0; i <= steps; i++) {
          const th = lerp(a0, a1, i / steps);
          const jag = (i % 2 ? 1.12 : 0.92);
          const w = Math.sin((i / steps) * Math.PI) * T * 0.34 * jag;
          out.push([a.cx + Math.cos(th) * (r + w * 0.35), a.cy + Math.sin(th) * (r + w * 0.35)]);
          inn.unshift([a.cx + Math.cos(th) * (r - w), a.cy + Math.sin(th) * (r - w)]);
        }
        poly(ctx, out.concat(inn), fx.col, fx.col2, 2);
        break;
      }

      case 'magicMissiles': {
        // Orlo: curved fan of 5 star-tipped darts homing into target
        [-1.3, -0.65, 0, 0.65, 1.3].forEach((curve, i) => {
          const pp = Math.max(0, Math.min(1, p * 1.3 - i * 0.06));
          if (pp <= 0) return;
          const nx = -Math.sin(ang), ny = Math.cos(ang);
          const mx = lerp(a.cx, b.cx, 0.45) + nx * curve * T * 0.62;
          const my = lerp(a.cy, b.cy, 0.45) + ny * curve * T * 0.62;
          const u = 1 - pp;
          const px = u * u * a.cx + 2 * u * pp * mx + pp * pp * b.cx;
          const py = u * u * a.cy + 2 * u * pp * my + pp * pp * b.cy;
          ctx.globalAlpha = 1 - pp * 0.25;
          ctx.strokeStyle = fx.col; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.quadraticCurveTo(mx, my, px, py); ctx.stroke();
          poly(ctx, starPts(px, py, 7, 2.8, 4, pp * 8), '#ffffff', fx.col, 1.2);
        });
        break;
      }

      case 'deathKnell': {
        // Bellin: massive tolling sickly-emerald funeral bell ripples across battlefield
        ctx.globalAlpha = fadeOut;
        for (let i = 0; i < 3; i++) {
          const pp = Math.max(0, Math.min(1, p * 1.25 - i * 0.16));
          const r = T * (0.4 + easeOutCubic(pp) * 2.1);
          poly(ctx, ngon(a.cx, a.cy, r, 12, i * 0.3), i === 0 ? fx.col + '18' : null, i % 2 === 0 ? fx.col : fx.col2, 3.2 * (1 - pp * 0.5));
        }
        break;
      }

      /* ---------- UNIVERSAL FEEDBACK ---------- */
      case 'nat20Burst': {
        const r = T * (0.4 + easeOutCubic(p) * 0.95);
        ctx.globalAlpha = fadeOut;
        poly(ctx, starPts(a.cx, a.cy, r, r * 0.42, 8, p * 2.2), 'rgba(255,224,102,0.28)', '#ffe066', 2.8);
        break;
      }
      case 'fizzleSmoke': {
        ctx.globalAlpha = fadeOut;
        for (let i = 0; i < 4; i++) {
          const th = (i / 4) * Math.PI * 2 + fx.seed;
          const px = a.cx + Math.cos(th) * p * 22, py = a.cy - p * 26 + Math.sin(th) * 8;
          poly(ctx, ngon(px, py, 9 * (1 - p * 0.4), 6, p), fx.col + '88');
        }
        break;
      }
      case 'healLift': {
        ctx.globalAlpha = fadeOut;
        const r = T * 0.42;
        poly(ctx, ngon(b.cx, b.cy, r * (0.7 + p * 0.4), 8, p), 'rgba(109,240,155,0.2)', fx.col, 2.2);
        break;
      }
      case 'wardPulse': {
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(b.cx, b.cy, T * (0.42 + p * 0.28), 6, Math.PI / 6), fx.col + '28', fx.col, 2.6);
        break;
      }
      case 'summonRing': {
        ctx.globalAlpha = fadeOut;
        const r = T * (0.25 + easeOutCubic(p) * 0.65);
        poly(ctx, ngon(a.cx, a.cy, r, 8, p * 3), fx.col + '35', fx.col, 3);
        break;
      }
      case 'dodgeSweep': {
        ctx.globalAlpha = fadeOut;
        ctx.strokeStyle = fx.col; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(a.cx, a.cy, T * (0.36 + p * 0.35), -Math.PI * 0.85, -Math.PI * 0.15); ctx.stroke();
        break;
      }
      case 'enemyCast': {
        const r = T * (0.35 + easeOutCubic(p) * 0.72);
        ctx.globalAlpha = fadeOut;
        poly(ctx, ngon(a.cx, a.cy, r, 6, p * 2), 'rgba(227,93,68,0.24)', fx.col, 3);
        break;
      }
      case 'livingFlame': {
        const r = T * (0.28 + easeOutCubic(p) * 0.85);
        ctx.globalAlpha = fadeOut;
        poly(ctx, starPts(a.cx, a.cy, r, r * 0.55, 8, p * 2.2), 'rgba(255,112,32,0.28)', fx.col, 3);
        poly(ctx, ngon(a.cx, a.cy, r * 0.65, 6, -p * 3), 'rgba(255,232,110,0.22)', fx.col2, 2);
        break;
      }
      case 'tentacleSlam': {
        // Wind up (rear back), whip through the target into the square beyond, splash, recoil.
        const ext = p < 0.22 ? -0.18 * (p / 0.22) : Math.min(1, easeOutCubic((p - 0.22) / 0.3));
        const len = distPx * Math.max(-0.18, ext);
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        const bend = Math.sin((fx.seed || 1) + p * 9) * T * 0.16 * (1 - Math.max(0, ext));
        const N = 12; const pts = [];
        for (let i = 0; i <= N; i++) {
          const q = i / N; const along = len * q;
          const curl = Math.sin(q * Math.PI) * (T * 0.22 + bend);
          pts.push([a.cx + Math.cos(ang) * along + nx * curl, a.cy + Math.sin(ang) * along + ny * curl - (1 - q) * T * 0.12]);
        }
        ctx.globalAlpha = fadeOut; ctx.lineCap = 'round';
        for (let i = 0; i < N; i++) {
          const w = (1 - i / N) * T * 0.2 + 2.5;
          ctx.strokeStyle = fx.col2; ctx.lineWidth = w + 2.5;
          ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
          ctx.strokeStyle = fx.col; ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
        }
        if (ext >= 0.95) { // impact rings on both squares of the line
          const ip = Math.min(1, (p - 0.5) / 0.4); const rr = T * (0.2 + ip * 0.42);
          ctx.globalAlpha = Math.max(0, 1 - ip);
          poly(ctx, ngon(b.cx, b.cy, rr, 8, ip * 2), fx.col + '30', '#b8fff6', 2.2);
          if (fx.mx != null && T) { const mc = { cx: a.cx + (b.cx - a.cx) / 2, cy: a.cy + (b.cy - a.cy) / 2 }; poly(ctx, ngon(mc.cx, mc.cy, rr * 0.9, 8, -ip * 2), fx.col + '30', '#b8fff6', 2.2); }
        }
        break;
      }
      case 'procFlash': {
        const r = T * (0.18 + easeOutCubic(p) * 0.44);
        ctx.globalAlpha = fadeOut;
        poly(ctx, starPts(b.cx, b.cy, r, r * 0.35, 4, Math.PI / 4 + p * 0.8), fx.col + '55', fx.col2, 2.2);
        break;
      }
    }
  }

  /* ==================== PERSISTENT STATE-DRIVEN VFX LAYER ==================== */
  // Driven directly by live engine state (F.pods, F.fireTiles, u.st, u.ward, u.form)
  // so every ongoing zone, tether, status, and form lasts for its EXACT gameplay duration.

  function drawPersistentGround(ctx, F, cc, T, timeSec) {
    if (!F) return;
    const t = timeSec || 0;

    // 1. Animated burning ground tiles (Cinder Path A / fire hazards)
    if (F.fireTiles) {
      for (const ft of Object.values(F.fireTiles)) {
        if (!ft || ft.t <= 0) continue;
        const { cx, cy } = cc(ft.tx, ft.ty);
        const fade = Math.min(1, ft.t / 0.4);
        ctx.save();
        ctx.globalAlpha = 0.85 * fade;
        poly(ctx, ngon(cx, cy, T * 0.42, 6, Math.PI / 6), 'rgba(255,96,24,0.26)', 'rgba(255,168,64,0.55)', 1.5);
        for (let i = 0; i < 3; i++) {
          const ph = (t * 3.8 + i * 2.1 + ft.tx * 1.3 + ft.ty) % 1;
          const fx = cx + Math.sin(i * 2.4 + ft.tx) * T * 0.18;
          const fy = cy + T * 0.16 - ph * T * 0.34;
          const h = (1 - ph) * T * 0.24 + 4;
          poly(ctx, [[fx - h * 0.42, fy + h * 0.4], [fx, fy - h * 0.8], [fx + h * 0.42, fy + h * 0.4]], i === 1 ? '#ffe066' : '#ff7420');
        }
        ctx.restore();
      }
    }

    // 2. Live board pods (Moxie's Cloud of Daggers vs Morel's Mushroom Pods)
    if (F.pods && F.pods.length) {
      for (const pod of F.pods) {
        const { cx, cy } = cc(pod.x, pod.y);
        ctx.save();
        if (pod.tag === 'daggers') {
          // Moxie's 2x2 Cloud of Daggers — spins continuously for exact pod.life (3–5s)
          const fade = pod.life != null ? Math.min(1, pod.life / 0.35) : 1;
          const rad = T * 1.08;
          ctx.globalAlpha = 0.88 * fade;
          poly(ctx, ngon(cx, cy, rad, 10, t * 2.2), 'rgba(184,56,120,0.16)', 'rgba(224,96,156,0.68)', 2);
          poly(ctx, ngon(cx, cy, rad * 0.64, 8, -t * 3.1), null, 'rgba(232,240,248,0.4)', 1.4);
          for (let i = 0; i < 6; i++) {
            const th = (i / 6) * Math.PI * 2 + t * 5.2;
            const bx = cx + Math.cos(th) * rad * 0.76;
            const by = cy + Math.sin(th) * rad * 0.76;
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(th + Math.PI / 2);
            poly(ctx, [[10, 0], [-3, -3], [-7, 0], [-3, 3]], '#e8f0f8', '#b83878', 1);
            ctx.restore();
          }
        } else {
          // Morel's Mushroom Pod — swells rhythmically as it nears each poison pulse
          const prog = pod.interval ? Math.min(1, (pod.tickT || 0) / pod.interval) : 0;
          const swell = 1 + Math.sin(t * 3.5 + pod.x + pod.y) * 0.08 + prog * 0.14;
          poly(ctx, ngon(cx, cy, T * 0.34 * swell, 8, t * 0.6), 'rgba(180,224,50,0.2)', 'rgba(180,224,50,0.55)', 1.4);
          // Low-poly mushroom cap + stalk
          poly(ctx, [[cx - 3.5, cy - 2], [cx + 3.5, cy - 2], [cx + 4.5, cy + 7], [cx - 4.5, cy + 7]], '#a6c92c');
          poly(ctx, [[cx - T * 0.18, cy - 1], [cx - T * 0.12, cy - T * 0.14], [cx + T * 0.12, cy - T * 0.14], [cx + T * 0.18, cy - 1]], '#e6dec8', '#5c4530', 1);
          poly(ctx, ngon(cx - 4, cy - 6, 2.2, 5), '#b4e032');
          poly(ctx, ngon(cx + 4, cy - 5, 2.0, 5), '#b4e032');
        }
        ctx.restore();
      }
    }

    // Cast pass 2: Mother Laurel's Garden of Faith (healing squares) and Bram's Forge Aura (embers around him).
    for (const u of (F.units || [])) {
      if (!u.alive) continue;
      const G = u.garden;
      if (G && G.until > (F.t || 0)) {
        const R = (u.def && u.def.cfg && u.def.cfg.cast2 && u.def.cfg.cast2.garden) ? u.def.cfg.cast2.garden.radius : 1;
        const left = G.until - (F.t || 0), fade = Math.min(1, left / 0.5);
        for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
          const { cx, cy } = cc(G.x + dx, G.y + dy);
          ctx.save(); ctx.globalAlpha = 0.8 * fade;
          ctx.fillStyle = 'rgba(96,200,112,0.18)'; ctx.strokeStyle = 'rgba(150,230,140,0.45)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.rect(cx - T * 0.46, cy - T * 0.46, T * 0.92, T * 0.92); ctx.fill(); ctx.stroke();
          for (let i = 0; i < 3; i++) { // small flowers swaying
            const fx = cx + Math.sin(i * 2.1 + dx * 1.7 + dy) * T * 0.26, fy = cy + Math.cos(i * 1.7 + dy * 2.3 + dx) * T * 0.24;
            const sw = Math.sin(t * 2 + i + dx + dy) * T * 0.02, r = T * 0.045;
            ctx.fillStyle = i === 1 ? '#fff3a8' : '#f4fff0';
            for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + t * 0.6; ctx.beginPath(); ctx.arc(fx + sw + Math.cos(a) * r, fy + Math.sin(a) * r, r * 0.7, 0, Math.PI * 2); ctx.fill(); }
            ctx.fillStyle = '#f0c040'; ctx.beginPath(); ctx.arc(fx + sw, fy, r * 0.55, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      }
      if (u.id === 'bram' && u.def && u.def.cfg && u.def.cfg.cast2) {
        const { cx, cy } = cc(u.x, u.y);
        ctx.save(); ctx.globalAlpha = 0.55 + Math.sin(t * 3) * 0.1;
        ctx.strokeStyle = 'rgba(255,132,40,0.65)'; ctx.lineWidth = 2; ctx.setLineDash([5, 6]); ctx.lineDashOffset = -t * 18;
        ctx.strokeRect(cx - T * 1.45, cy - T * 1.45, T * 2.9, T * 2.9); ctx.setLineDash([]);
        for (let i = 0; i < 4; i++) { const ph = (t * 0.7 + i * 0.25) % 1, a = i * 1.9 + t * 0.4; ctx.fillStyle = i % 2 ? '#ffd060' : '#ff7a28';
          ctx.beginPath(); ctx.arc(cx + Math.cos(a) * T * 1.1, cy + Math.sin(a) * T * 1.1 - ph * T * 0.4, 2.2 * (1 - ph) + 0.8, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
    }

    // Leagues' spectral tentacles: a token in each square they hold, swaying, rising in when summoned.
    if (F.tentacles && F.tentacles.length) {
      for (const tn of F.tentacles) {
        const { cx, cy } = cc(tn.x, tn.y);
        const age = Math.max(0, (F.t || 0) - (tn.born || 0));
        const rise = Math.min(1, age / 0.35);
        const ph = (tn.id || 0) * 17;
        ctx.save();
        // dark water pool under it
        ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.24, T * 0.34, T * 0.13, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(16,40,72,0.75)'; ctx.fill();
        ctx.strokeStyle = 'rgba(92,228,236,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
        // the tentacle: tapered, swaying, curling at the tip
        const N = 10; const H = T * 0.72 * rise; const pts = [];
        for (let i = 0; i <= N; i++) {
          const q = i / N;
          const sway = Math.sin(t * 2.4 + ph + q * 3.2) * T * 0.13 * q + Math.sin(t * 1.3 + ph) * T * 0.04;
          const curl = q > 0.75 ? Math.sin((q - 0.75) * 9 + t * 3 + ph) * T * 0.07 : 0;
          pts.push([cx + sway + curl, cy + T * 0.22 - q * H]);
        }
        ctx.lineCap = 'round';
        for (let i = 0; i < N; i++) {
          const w = (1 - i / N) * T * 0.2 + 2;
          ctx.strokeStyle = '#163a66'; ctx.lineWidth = w + 2.4;
          ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
          ctx.strokeStyle = i % 2 ? '#3fbcc6' : '#4cd0d8'; ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
        }
        // suckers
        ctx.fillStyle = 'rgba(184,255,246,0.85)';
        for (let i = 2; i < N - 1; i += 2) { ctx.beginPath(); ctx.arc(pts[i][0] + 2, pts[i][1], Math.max(1, (1 - i / N) * 2.4), 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
    }

    if (!F.units) return;
    const alive = F.units.filter(u => u.alive);
    const colonyAlive = alive.find(u => u.id === 'colony' && !u.summon);

    // 3. Persistent unit-to-unit tethers & ground auras
    for (const u of alive) {
      const pu = cc(u.x, u.y);

      // Brother Jamison's Emboldening Bond golden tether
      if (u.st && u.st.bond > 0 && u.bondBy && u.bondBy.alive && u.bondBy !== u) {
        const pb = cc(u.bondBy.x, u.bondBy.y);
        const fade = Math.min(1, u.st.bond / 0.4);
        ctx.save();
        ctx.globalAlpha = 0.55 * fade;
        ctx.strokeStyle = '#ffd966';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = -t * 24;
        ctx.beginPath(); ctx.moveTo(pb.cx, pb.cy); ctx.lineTo(pu.cx, pu.cy); ctx.stroke();
        ctx.setLineDash([]);
        const mp = (t * 0.75 + (u.fid || 1) * 0.23) % 1;
        poly(ctx, ngon(lerp(pb.cx, pu.cx, mp), lerp(pb.cy, pu.cy, mp), 3.6, 4, t * 4), '#fff6d6');
        ctx.restore();
      }

      // Taunt / Compelled Duel focus line while taunted
      if (u.st && u.st.taunt > 0 && u.st.tauntSrc && u.st.tauntSrc.alive) {
        const pt = cc(u.st.tauntSrc.x, u.st.tauntSrc.y);
        const fade = Math.min(1, u.st.taunt / 0.35);
        ctx.save();
        ctx.globalAlpha = 0.5 * fade;
        ctx.strokeStyle = u.st.tauntSrc.id === 'dane' ? '#ffd859' : '#ff6858';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -t * 32;
        ctx.beginPath(); ctx.moveTo(pu.cx, pu.cy); ctx.lineTo(pt.cx, pt.cy); ctx.stroke();
        ctx.restore();
      }

      // Colony's Swarming Bees persistent aura (around Colony AND Marked enemy!)
      if ((u === colonyAlive) || (colonyAlive && u.side === 'E' && u.st && u.st.marked)) {
        const rad = T * (u === colonyAlive ? 0.62 : 0.48);
        ctx.save();
        ctx.globalAlpha = 0.72;
        poly(ctx, ngon(pu.cx, pu.cy, rad, 6, t * 0.7), 'rgba(240,192,50,0.08)', 'rgba(240,192,50,0.38)', 1.2);
        const beeCount = u === colonyAlive ? 5 : 4;
        for (let i = 0; i < beeCount; i++) {
          const th = (i / beeCount) * Math.PI * 2 + t * (u === colonyAlive ? 3.2 : -4.0);
          const bx = pu.cx + Math.cos(th) * rad;
          const by = pu.cy + Math.sin(th) * rad * 0.82;
          poly(ctx, [[bx - 4, by], [bx, by - 2.6], [bx + 4, by], [bx, by + 2.6]], '#ffd038', '#1f1e22', 1.1);
        }
        ctx.restore();
      }

      // Lady Malice's persistent Conquest Aura
      if (u.id === 'lady_malice' && !u.summon) {
        ctx.save();
        ctx.globalAlpha = 0.28 + Math.sin(t * 2.8) * 0.08;
        poly(ctx, starPts(pu.cx, pu.cy, T * 0.72, T * 0.54, 8, t * 0.35), 'rgba(180,28,44,0.12)', '#d62838', 1.4);
        ctx.restore();
      }

      // Petra's #1 Platinum Aura under empowered allies
      if (u.st && u.st.petraAura > 0) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        poly(ctx, ngon(pu.cx, pu.cy, T * 0.48, 8, -t * 0.8), 'rgba(200,226,255,0.1)', '#b8dcff', 1.5);
        ctx.restore();
      }
    }
  }

  function drawPersistentUnit(ctx, u, cx, cy, r, timeSec) {
    if (!u || !u.alive) return;
    const t = timeSec || 0;
    const st = u.st || {};

    ctx.save();

    // 1. Active Ward — translucent hexagonal shield framing token until broken
    if (u.ward > 0) {
      const wSrcFx = u.wardSrc ? resolveHeroFx(u.wardSrc) : null;
      const wCol = wSrcFx ? wSrcFx.col : '#6cd8ff';
      ctx.save();
      ctx.globalAlpha = 0.65 + Math.sin(t * 4.5 + (u.fid || 0)) * 0.14;
      poly(ctx, ngon(cx, cy, r + 4.5, 6, Math.PI / 6 + t * 0.45), wCol + '18', wCol, 2.2);
      ctx.restore();
    }

    // 2. Wild Shape Forms (persists while formHp > 0)
    if (u.formHp > 0 && u.form) {
      ctx.save();
      if (u.form === 'squirrel') {
        // Thia Flaming Squirrel — flickering blazing orange tail crest behind rim
        const sw = Math.sin(t * 10) * 0.14;
        poly(ctx, [
          [cx - r * 0.85, cy + r * 0.2],
          [cx - r * 1.45, cy - r * (0.45 + sw)],
          [cx - r * 1.15, cy - r * (1.15 + sw)],
          [cx - r * 0.55, cy - r * 0.65]
        ], '#ff6818', '#ffe052', 1.5);
      } else if (u.form === 'symbiotic') {
        // Morel Symbiotic Entity — glowing chartreuse spore halo
        poly(ctx, ngon(cx, cy, r + 6, 8, t * 1.1), 'rgba(180,224,50,0.14)', '#b8e632', 2);
        for (let i = 0; i < 3; i++) {
          const th = t * 2.4 + (i * Math.PI * 2) / 3;
          poly(ctx, ngon(cx + Math.cos(th) * (r + 7), cy + Math.sin(th) * (r + 7), 3.2, 5), '#d8ff72');
        }
      } else if (u.form === 'panther' || u.form === 'stalker') {
        poly(ctx, ngon(cx, cy, r + 5, 6, -t * 1.2), 'rgba(205,230,255,0.12)', '#cfe6ff', 2);
      } else if (u.form === 'bear' || u.form === 'thorns') {
        poly(ctx, starPts(cx, cy, r + 7, r + 2, 10, t * 0.5), 'rgba(120,190,80,0.12)', '#8cd45a', 1.8);
      }
      ctx.restore();
    }

    // 3. Hewitt's Overclock (u.st.statBuffT > 0) — spinning brass & cobalt gear halo
    if (st.statBuffT > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, st.statBuffT / 0.35) * 0.82;
      poly(ctx, starPts(cx, cy, r + 7, r + 3.5, 8, t * 2.6), null, '#f0c048', 1.8);
      poly(ctx, ngon(cx, cy, r + 2.5, 8, -t * 2.6), null, '#4888f5', 1.3);
      ctx.restore();
    }

    // 4. Ylowyn / Cinder Twincast ready (u.st.twincast > 0) — hovering pastel Flumphry/twin diamond
    if (st.twincast > 0) {
      const fx = cx + Math.cos(t * 2.6) * (r + 9);
      const fy = cy - r * 0.55 + Math.sin(t * 5.2) * 3;
      ctx.save();
      poly(ctx, [[fx - 7, fy], [fx - 4, fy - 5], [fx + 4, fy - 5], [fx + 7, fy], [fx + 4, fy + 3], [fx - 4, fy + 3]], '#f0a6d2', '#88e6f2', 1.4);
      ctx.restore();
    }

    // 5. AC / Shield Wall buff (Corporal Tobbin Rallying Horn: st.acModT > 0 && st.acMod > 0)
    if (st.acModT > 0 && st.acMod > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, st.acModT / 0.35) * 0.8;
      poly(ctx, [[cx - r * 0.55, cy + r - 3], [cx, cy + r + 5], [cx + r * 0.55, cy + r - 3]], null, '#e8bc48', 2.4);
      ctx.restore();
    }

    // 6. Invulnerable / Last Stand (st.invuln > 0)
    if (st.invuln > 0) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      poly(ctx, starPts(cx, cy, r + 7, r + 3, 6, t * 2), 'rgba(255,224,102,0.16)', '#ffe066', 2.4);
      ctx.restore();
    }

    // 6b. Cinder Living Flame stacks — escalating fiery aura + orbiting embers
    if (u.flameStacks > 0) {
      ctx.save();
      const cnt = Math.min(6, u.flameStacks);
      ctx.globalAlpha = 0.72 + Math.sin(t * 7) * 0.14;
      poly(ctx, starPts(cx, cy, r + 5 + Math.min(4, cnt), r + 1.5, 8, t * 1.8), 'rgba(255,112,32,0.16)', '#ff8c32', 2);
      for (let i = 0; i < cnt; i++) {
        const ang = t * 3.4 + (i * Math.PI * 2) / cnt;
        const ox = cx + Math.cos(ang) * (r + 7);
        const oy = cy + Math.sin(ang) * (r + 7);
        poly(ctx, ngon(ox, oy, 3.2, 4, ang), '#ffe266', '#ff6420', 1);
      }
      ctx.restore();
    }

    // 6c. Spiritual Weapon floating radiant aura & Mirror Double holographic ring
    if (u.minionTag === 'spiritual_weapon') {
      ctx.save();
      ctx.globalAlpha = 0.7 + Math.sin(t * 5) * 0.15;
      poly(ctx, starPts(cx, cy, r + 6, r + 2, 6, t * 1.4), 'rgba(255,226,104,0.16)', '#ffe268', 2);
      ctx.restore();
    } else if (u.isDouble) {
      ctx.save();
      ctx.globalAlpha = 0.65 + Math.sin(t * 6) * 0.18;
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#7ce8ff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Root / Restrain / Nezznar Webs (st.root > 0) — translucent spiderweb silk lattice draped directly over the hero icon
    if (st.root > 0) {
      const fade = Math.min(1, st.root / 0.3);
      ctx.save();
      ctx.globalAlpha = 0.88 * fade;
      // Clip silk web inside and slightly beyond the portrait circle
      ctx.beginPath();
      ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(225, 232, 240, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(240, 246, 255, 0.88)';
      ctx.lineWidth = 1.6;
      const spokes = 7;
      for (let i = 0; i < spokes; i++) {
        const ang = (i * Math.PI * 2) / spokes + 0.25;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * (r + 3), cy + Math.sin(ang) * (r + 3));
        ctx.stroke();
      }
      ctx.lineWidth = 1.3;
      for (const frac of [0.38, 0.68, 0.96]) {
        const wr = r * frac;
        ctx.beginPath();
        for (let i = 0; i <= spokes; i++) {
          const a0 = (i * Math.PI * 2) / spokes + 0.25;
          const a1 = ((i + 1) * Math.PI * 2) / spokes + 0.25;
          const x0 = cx + Math.cos(a0) * wr, y0 = cy + Math.sin(a0) * wr;
          if (i === 0) ctx.moveTo(x0, y0);
          if (i < spokes) {
            const am = (a0 + a1) * 0.5;
            const cxm = cx + Math.cos(am) * (wr * 0.82), cym = cy + Math.sin(am) * (wr * 0.82);
            const x1 = cx + Math.cos(a1) * wr, y1 = cy + Math.sin(a1) * wr;
            ctx.quadraticCurveTo(cxm, cym, x1, y1);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7b. Slowed (st.slowT > 0 && st.slow > 0) — icy frost tint on lower half + crystalline frost shards (stacks cleanly with web/DoTs)
    if (st.slowT > 0 && st.slow > 0) {
      const fade = Math.min(1, st.slowT / 0.3);
      ctx.save();
      ctx.globalAlpha = 0.72 * fade;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.closePath();
      ctx.fillStyle = 'rgba(110, 215, 255, 0.34)';
      ctx.fill();
      ctx.strokeStyle = '#9beeff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 1.5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        const sx = cx + i * r * 0.52, sy = cy + r * 0.85;
        poly(ctx, [[sx, sy - 6], [sx + 4, sy], [sx, sy + 6], [sx - 4, sy]], '#ccf6ff', '#48b8f0', 1);
      }
      ctx.restore();
    }

    // 7c. Darkness (st.dark > 0) — shadowy smoky veil across the icon
    if (st.dark > 0) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#140c24';
      ctx.fill();
      ctx.strokeStyle = '#7e52c8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // 8. Stun (st.stun > 0) — large golden stars orbiting overhead + dizzy halo
    if (st.stun > 0) {
      const fade = Math.min(1, st.stun / 0.3);
      ctx.save();
      ctx.globalAlpha = 0.96 * fade;
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy - r * 0.78, r * 0.82, r * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const th = t * 5.4 + (i * Math.PI * 2) / 3;
        const sx = cx + Math.cos(th) * (r * 0.82);
        const sy = cy - r * 0.78 + Math.sin(th) * (r * 0.24);
        poly(ctx, starPts(sx, sy, 7.5, 3, 4, t * 4.5), '#ffe45e', '#ffffff', 1.1);
      }
      ctx.restore();
    }

    // 9. Hunter's Mark (green reticle), Hex (purple-crimson rune), & Taunt (crimson crosshairs)
    if (st.marked) {
      const mr = r + 4 + Math.sin(t * 5) * 1.5;
      ctx.save();
      ctx.strokeStyle = '#4ce07a'; ctx.lineWidth = 2.6;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (mr - 5), cy + Math.sin(a) * (mr - 5));
        ctx.lineTo(cx + Math.cos(a) * (mr + 5), cy + Math.sin(a) * (mr + 5));
        ctx.stroke();
      }
      ctx.restore();
    }
    if (st.hexed) {
      ctx.save();
      ctx.globalAlpha = 0.78 + Math.sin(t * 4) * 0.15;
      poly(ctx, ngon(cx, cy, r + 5, 4, Math.PI / 4 + t * 0.5), 'rgba(194,72,232,0.14)', '#d45cff', 2.2);
      ctx.restore();
    }
    if (st.taunt > 0) {
      ctx.save();
      ctx.globalAlpha = 0.82 + Math.sin(t * 8) * 0.15;
      ctx.strokeStyle = '#ff4444'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 10. Reverberate (Bellin: st.reverb > 0) — pulsing emerald bell-echo ring
    if (st.reverb > 0) {
      const rp = (t * 1.8) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - rp) * 0.88;
      poly(ctx, ngon(cx, cy, r + 2 + rp * 12, 10, t), null, '#48e680', 2.4);
      ctx.restore();
    }

    // 11. Necrosis (Vela / Bellin: st.necrosis > 0) — dark violet anti-heal vignette + jagged halo
    if (st.necrosis > 0) {
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(116, 36, 178, 0.28)';
      ctx.fill();
      poly(ctx, starPts(cx, cy, r + 6, r + 2, 7, -t * 1.6), null, '#b85eff', 2.2);
      ctx.restore();
    }

    // 12. Stackable DoT overlays & larger rising motes (Burn / Poison / Bleed)
    if (st.burnT > 0 && st.burn > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 106, 20, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 138, 36, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const ph = (t * 2.8 + i * 0.33 + (u.fid || 0) * 0.19) % 1;
        const bx = cx + (i - 1) * r * 0.56;
        const by = cy + r * 0.45 - ph * r * 1.55;
        ctx.globalAlpha = (1 - ph) * 0.95;
        poly(ctx, [[bx - 5, by + 4], [bx, by - 8], [bx + 5, by + 4]], i === 1 ? '#ffe066' : '#ff6e1a', '#ff3b08', 0.8);
      }
      ctx.restore();
    }
    if (st.poison > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(104, 212, 42, 0.24)';
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const ph = (t * 2.1 + i * 0.34 + (u.fid || 0) * 0.31) % 1;
        const bx = cx + (i - 1) * r * 0.48;
        const by = cy + r * 0.38 - ph * r * 1.35;
        ctx.globalAlpha = (1 - ph) * 0.92;
        poly(ctx, ngon(bx, by, 4.6 * (1 - ph * 0.25), 6), '#94f248', '#2d6812', 1);
      }
      ctx.restore();
    }
    if (st.bleed > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(235, 32, 48, 0.82)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.48, cy - r * 0.38); ctx.lineTo(cx + r * 0.28, cy + r * 0.42);
      ctx.moveTo(cx - r * 0.18, cy - r * 0.48); ctx.lineTo(cx + r * 0.52, cy + r * 0.22);
      ctx.stroke();
      for (let i = 0; i < 2; i++) {
        const ph = (t * 2.5 + i * 0.5 + (u.fid || 0) * 0.13) % 1;
        const bx = cx + (i === 0 ? -r * 0.36 : r * 0.36);
        const by = cy - r * 0.05 + ph * r * 1.2;
        ctx.globalAlpha = 1 - ph;
        poly(ctx, [[bx, by - 5.5], [bx + 4, by + 3], [bx - 4, by + 3]], '#e82438', '#5c0810', 0.8);
      }
      ctx.restore();
    }
    if (st.disadv > 0) {
      ctx.save();
      ctx.globalAlpha = 0.72 + Math.sin(t * 9) * 0.2;
      ctx.strokeStyle = '#c89eff'; ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.arc(cx, cy, r + 4, -Math.PI * 0.9, -Math.PI * 0.1); ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  /* ==================== VERTICAL-LAYERING BGM ENGINE (STREAMING) ==================== */
  const BGM = {
    // Act 3 currently uses Act 1 BGM until dedicated Act 3 stems are added.
    TRACKS: {
      1: { calm: 'assets/audio/act1_calm', combat: 'assets/audio/act1_combat' },
      2: { calm: 'assets/audio/act2_calm', combat: 'assets/audio/act2_combat' },
      3: { calm: 'assets/audio/act1_calm', combat: 'assets/audio/act1_combat' },
    },
    enabled: true,
    volume: 0.28,
    unlocked: false,
    wantAct: 1,
    wantMode: 'calm', // 'calm' | 'combat'
    playingKey: null,
    ctx: null,
    master: null,
    pairs: Object.create(null), // key -> { calmEl, combatEl, calmGain, combatGain, useWebAudio }
    active: null,
    _syncTimer: 0,
    _fadeTimer: 0,
    _ext: null,

    init() {
      try {
        const stored = localStorage.getItem('bb_v025_music');
        if (stored === '0') this.enabled = false;
      } catch {}
    },

    getExt() {
      if (this._ext) return this._ext;
      let oggOk = false;
      try {
        const a = typeof Audio !== 'undefined' ? new Audio() : null;
        if (a && a.canPlayType) {
          const r = a.canPlayType('audio/ogg; codecs="vorbis"');
          oggOk = r === 'probably' || r === 'maybe';
        }
      } catch {}
      // Desktop Chrome/Firefox/Android use seamless .ogg; iOS Safari uses .m4a
      this._ext = oggOk ? '.ogg' : '.m4a';
      return this._ext;
    },

    ensureMaster() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return false;
          this.ctx = new AC();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        if (!this.master) {
          this.master = this.ctx.createGain();
          this.master.gain.value = this.enabled ? this.volume : 0;
          this.master.connect(this.ctx.destination);
        }
        return true;
      } catch {
        return false;
      }
    },

    _trackKeyFor(act) {
      return act === 2 ? 'act2' : 'act1'; // Act 3 shares Act 1 pair seamlessly
    },

    _getOrCreatePair(act) {
      const key = this._trackKeyFor(act);
      if (this.pairs[key]) return this.pairs[key];
      if (typeof Audio === 'undefined') return null;
      const spec = this.TRACKS[act] || this.TRACKS[1];
      const ext = this.getExt();
      const mkEl = (base) => {
        const el = new Audio();
        el.crossOrigin = 'anonymous';
        el.preload = 'auto';
        el.loop = true;
        el.playsInline = true;
        el.src = base + ext;
        return el;
      };
      const calmEl = mkEl(spec.calm);
      const combatEl = mkEl(spec.combat);
      let calmGain = null, combatGain = null, useWebAudio = false;
      if (this.ensureMaster() && this.ctx && typeof this.ctx.createMediaElementSource === 'function') {
        try {
          const ctx = this.ctx;
          const cSrc = ctx.createMediaElementSource(calmEl);
          const bSrc = ctx.createMediaElementSource(combatEl);
          calmGain = ctx.createGain();
          combatGain = ctx.createGain();
          calmGain.gain.value = 1;
          combatGain.gain.value = 0;
          cSrc.connect(calmGain);
          bSrc.connect(combatGain);
          calmGain.connect(this.master);
          combatGain.connect(this.master);
          useWebAudio = true;
        } catch {}
      }
      const pair = { key, calmEl, combatEl, calmGain, combatGain, useWebAudio, calmVol: 1, combatVol: 0 };
      this.pairs[key] = pair;
      return pair;
    },

    isPlaying() {
      return !!(this.active && !this.active.calmEl.paused && (!this.ctx || this.ctx.state === 'running'));
    },

    unlock() {
      this.unlocked = true;
      SFX.unlock();
      this.ensureMaster();
      if (this.ctx && this.ctx.state === 'suspended') {
        try { this.ctx.resume(); } catch {}
      }
      if (this.enabled) this._sync();
    },

    setEnabled(on) {
      this.enabled = !!on;
      try { localStorage.setItem('bb_v025_music', this.enabled ? '1' : '0'); } catch {}
      if (this.master && this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(this.master.gain.value, now);
        this.master.gain.linearRampToValueAtTime(this.enabled ? this.volume : 0, now + 0.25);
      }
      if (!this.enabled && this.active) {
        try { this.active.calmEl.pause(); this.active.combatEl.pause(); } catch {}
      } else if (this.enabled && this.unlocked) {
        this._sync();
      }
    },

    setState(act, mode) {
      const a = (act === 2 || act === 3) ? act : 1;
      const m = mode === 'combat' ? 'combat' : 'calm';
      const changed = (a !== this.wantAct) || (m !== this.wantMode);
      this.wantAct = a;
      this.wantMode = m;
      if (!this.unlocked || !this.enabled) return;
      if (changed || !this.isPlaying()) this._sync();
    },

    _applyCrossfade(fadeSec) {
      const p = this.active;
      if (!p) return;
      const dur = fadeSec != null ? fadeSec : (this.wantMode === 'combat' ? 1.15 : 1.35);
      const calmTarget = this.wantMode === 'combat' ? 0.0 : 1.0;
      const combatTarget = this.wantMode === 'combat' ? 1.0 : 0.0;
      if (p.useWebAudio && this.ctx) {
        const now = this.ctx.currentTime;
        p.calmGain.gain.cancelScheduledValues(now);
        p.combatGain.gain.cancelScheduledValues(now);
        p.calmGain.gain.setValueAtTime(p.calmGain.gain.value, now);
        p.combatGain.gain.setValueAtTime(p.combatGain.gain.value, now);
        p.calmGain.gain.linearRampToValueAtTime(calmTarget, now + dur);
        p.combatGain.gain.linearRampToValueAtTime(combatTarget, now + dur);
      } else {
        if (this._fadeTimer) clearInterval(this._fadeTimer);
        const steps = Math.max(1, Math.round(dur * 25));
        const c0 = p.calmVol, b0 = p.combatVol;
        let step = 0;
        this._fadeTimer = setInterval(() => {
          step++;
          const k = Math.min(1, step / steps);
          p.calmVol = c0 + (calmTarget - c0) * k;
          p.combatVol = b0 + (combatTarget - b0) * k;
          const m = this.enabled ? this.volume : 0;
          try { p.calmEl.volume = p.calmVol * m; p.combatEl.volume = p.combatVol * m; } catch {}
          if (k >= 1) { clearInterval(this._fadeTimer); this._fadeTimer = 0; }
        }, 40);
      }
    },

    _ensureDriftGuard() {
      if (this._syncTimer || typeof setInterval !== 'function') return;
      this._syncTimer = setInterval(() => {
        const p = this.active;
        if (!p || !this.enabled || p.calmEl.paused || p.combatEl.paused) return;
        const diff = Math.abs(p.combatEl.currentTime - p.calmEl.currentTime);
        if (diff > 0.08 && isFinite(p.calmEl.currentTime)) {
          try { p.combatEl.currentTime = p.calmEl.currentTime; } catch {}
        }
      }, 1500);
    },

    _sync() {
      if (!this.enabled) return;
      const key = this._trackKeyFor(this.wantAct);
      if (this.active && this.playingKey === key) {
        if (this.ctx && this.ctx.state === 'suspended') {
          try { this.ctx.resume(); } catch {}
        }
        if (this.active.calmEl.paused) {
          try {
            this.active.combatEl.currentTime = this.active.calmEl.currentTime || 0;
            this.active.calmEl.play().catch(() => {});
            this.active.combatEl.play().catch(() => {});
          } catch {}
        }
        this._applyCrossfade();
        return;
      }

      // Switching Acts: pause previous pair cleanly
      if (this.active) {
        try { this.active.calmEl.pause(); this.active.combatEl.pause(); } catch {}
      }

      const pair = this._getOrCreatePair(this.wantAct);
      if (!pair) return;
      this.active = pair;
      this.playingKey = key;

      const calmTarget = this.wantMode === 'combat' ? 0.0 : 1.0;
      const combatTarget = this.wantMode === 'combat' ? 1.0 : 0.0;
      if (pair.useWebAudio && this.ctx) {
        const now = this.ctx.currentTime;
        pair.calmGain.gain.cancelScheduledValues(now);
        pair.combatGain.gain.cancelScheduledValues(now);
        pair.calmGain.gain.setValueAtTime(calmTarget, now);
        pair.combatGain.gain.setValueAtTime(combatTarget, now);
      } else {
        pair.calmVol = calmTarget;
        pair.combatVol = combatTarget;
        try { pair.calmEl.volume = calmTarget * this.volume; pair.combatEl.volume = combatTarget * this.volume; } catch {}
      }

      try {
        pair.calmEl.currentTime = 0;
        pair.combatEl.currentTime = 0;
        pair.calmEl.play().catch(() => {});
        pair.combatEl.play().catch(() => {});
      } catch {}
      this._ensureDriftGuard();
    },
  };
  BGM.init();

  root.BB_SFX = SFX;
  root.BB_BGM = BGM;
  root.BB_HERO_FX = HERO_FX;
  root.BB_CombatFX = CombatFXManager;
  root.BB_resolveHeroFx = resolveHeroFx;
  root.BB_PersistentFX = { drawGround: drawPersistentGround, drawUnit: drawPersistentUnit };
})(typeof window !== 'undefined' ? window : globalThis);
