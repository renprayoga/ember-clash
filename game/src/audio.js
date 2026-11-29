// Synthesized sound effects — WebAudio only, no audio files, no network.
// The context is created lazily on the first user gesture; screenshot
// mode never unlocks it, so staging stays silent. Everything routes
// through one master gain so muting is a single switch.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = 0.9;
        master.connect(ctx.destination);
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo = null, delay = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, cutoff, delay = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    punch() {
      noise(0.09, 0.5, 900);
      tone(160, 0.1, 'square', 0.25, 60);
    },
    clash() {
      tone(1200, 0.08, 'square', 0.2, 500);
      noise(0.08, 0.3, 3200);
    },
    block() {
      tone(320, 0.06, 'triangle', 0.2, 240);
      noise(0.05, 0.18, 2400);
    },
    whoosh() { noise(0.16, 0.22, 1400); },
    special() {
      tone(220, 0.3, 'sawtooth', 0.22, 880);
      noise(0.25, 0.2, 1800);
    },
    jump() { tone(300, 0.12, 'sine', 0.15, 520); },
    ko() {
      tone(392, 0.16, 'square', 0.3);
      tone(311, 0.16, 'square', 0.3, null, 0.15);
      tone(233, 0.4, 'square', 0.32, null, 0.3);
      noise(0.5, 0.3, 700);
    },
    round() {
      tone(523, 0.12, 'square', 0.22);
      tone(784, 0.2, 'square', 0.24, null, 0.13);
    },
    perfect() {
      tone(523, 0.12, 'square', 0.22);
      tone(659, 0.12, 'square', 0.22, null, 0.12);
      tone(784, 0.12, 'square', 0.22, null, 0.24);
      tone(1047, 0.3, 'square', 0.26, null, 0.36);
    },
  };
}
