// Farlight Survey — sound, synthesized live with WebAudio. No audio files:
// every beep is an oscillator, every rumble is filtered noise. The context
// is created on the first real gesture, so browsers never block it, and M
// silences everything at once.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  // One short tone: frequency, length in seconds, wave shape, volume.
  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    // Call from any user gesture so the context is allowed to start.
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = value ? 0 : 0.5;
      if (value) this.stopThrust();
    },
    isMuted() {
      return muted;
    },
    ping(freq, dur = 0.1) {
      tone(freq, dur, 'sine', 0.18);
    },
    // Two-note chime when a scan or a salvage completes.
    chime() {
      tone(523, 0.16, 'sine', 0.22);
      setTimeout(() => tone(784, 0.28, 'sine', 0.22), 110);
    },
    // Metallic tick when ore comes aboard.
    clink() {
      tone(1180, 0.07, 'triangle', 0.16, 900);
    },
    // Low thud for a rock strike.
    thud() {
      tone(90, 0.25, 'sawtooth', 0.3, 45);
    },
    // Docking clunk, then a soft confirmation tone.
    dock() {
      tone(180, 0.18, 'square', 0.14, 120);
      setTimeout(() => tone(392, 0.22, 'sine', 0.18), 140);
    },
    // Scan tick while a scan runs, called by the updater.
    tick() {
      tone(980, 0.05, 'sine', 0.08);
    },
    // Continuous engine rumble while thrusting: filtered noise whose gain
    // follows the throttle. Started and stopped by the updater.
    startThrust() {
      if (muted || !ensure() || thrustNodes) return;
      const len = ctx.sampleRate * 1;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = ctx.createGain();
      gain.gain.value = 0.0;
      gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.15);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
      thrustNodes = { src, gain };
    },
    stopThrust() {
      if (!thrustNodes) return;
      const { src, gain } = thrustNodes;
      thrustNodes = null;
      try {
        gain.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.1);
        src.stop(ctx.currentTime + 0.15);
      } catch {
        // Already stopped; nothing to clean up.
      }
    },
  };
}
