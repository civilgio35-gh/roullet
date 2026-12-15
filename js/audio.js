(function (global) {
  'use strict';

  const NS = (global.PinballRoulette = global.PinballRoulette || {});

  const MIN_HIT_INTERVAL_MS = 82; // ~12 triggers/sec cap to prevent clipping with many marbles

  let ctx = null;
  let enabled = true;
  let lastHitAt = 0;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (c && c.state === 'suspended') {
      c.resume().catch(() => {});
    }
  }

  function setEnabled(flag) {
    enabled = Boolean(flag);
    if (enabled) unlock();
  }

  function isEnabled() {
    return enabled;
  }

  /**
   * Short percussive clack on pin/wall collision (throttled).
   */
  function playHit(intensity) {
    if (!enabled) return;
    const nowMs = performance.now();
    if (nowMs - lastHitAt < MIN_HIT_INTERVAL_MS) return;
    lastHitAt = nowMs;

    const c = ensureContext();
    if (!c) return;

    const level = Math.max(0.05, Math.min(1, intensity || 0.4));
    const t = c.currentTime;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    const baseFreq = 320 + level * 420 + Math.random() * 90;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.045);

    const peak = 0.03 + level * 0.055;
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.05);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  /**
   * Bright pitch-rising chime when hitting a high-restitution bumper.
   */
  function playBumper() {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;

    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.08);

    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  /**
   * Sci-fi shockwave sweep when a marble unleashes its shockwave skill.
   */
  function playSkill() {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;

    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.28);

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, t);
    filter.frequency.exponentialRampToValueAtTime(300, t + 0.28);

    gain.gain.setValueAtTime(0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.29);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  /**
   * Crisp bell chime when a marble crosses the finish line.
   */
  function playFinish() {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;

    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.setValueAtTime(1174.66, t + 0.06);

    gain.gain.setValueAtTime(0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  /**
   * Subtle ascending chime when the tracked marble enters a new course zone.
   */
  function playZone() {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;

    const t = c.currentTime;
    const notes = [587.33, 880]; // D5 -> A5
    notes.forEach((freq, idx) => {
      const start = t + idx * 0.075;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.06, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.18);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  }

  /**
   * Sci-fi frequency sweep when a marble enters a warp portal.
   */
  function playPortal(isTrap) {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;

    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';

    if (isTrap) {
      osc.frequency.setValueAtTime(720, t);
      osc.frequency.exponentialRampToValueAtTime(240, t + 0.22);
    } else {
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(980, t + 0.22);
    }

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  /**
   * Crystalline glass-shatter burst when a breakable block breaks.
   */
  function playShatter() {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;

    const t = c.currentTime;

    // Short filtered noise burst
    const bufSize = Math.floor(c.sampleRate * 0.14);
    const buffer = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
    }

    const noise = c.createBufferSource();
    noise.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2200, t);

    const noiseGain = c.createGain();
    noiseGain.gain.setValueAtTime(0.11, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(c.destination);
    noise.start(t);

    // High crystalline ping shards
    [1850, 2420, 2890].forEach((freq, idx) => {
      const start = t + idx * 0.018;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.055, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.14);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(start);
      osc.stop(start + 0.16);
    });
  }

  /**
   * Celebratory arpeggio fanfare on winner determination.
   */
  function playFanfare() {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    const t0 = c.currentTime;

    notes.forEach((freq, idx) => {
      const start = t0 + idx * 0.085;
      const dur = idx === notes.length - 1 ? 0.55 : 0.22;
      const osc = c.createOscillator();
      const gain = c.createGain();

      osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }

  NS.Audio = {
    unlock,
    setEnabled,
    isEnabled,
    playHit,
    playBumper,
    playSkill,
    playFinish,
    playZone,
    playPortal,
    playShatter,
    playFanfare
  };
})(window);
