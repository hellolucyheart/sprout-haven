// Tiny sounds, synthesised with WebAudio: no audio files, nothing to download. Each effect
// is a short oscillator blip or a burst of filtered noise. The context is created on the
// first user gesture, so a page that only stages a screenshot stays silent.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (Ctor === undefined) return false;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.25;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, when, slideTo) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + (when ?? 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.9, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, freq) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime;
    const len = Math.floor(context.sampleRate * dur);
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = context.createBufferSource();
    src.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    plant() { tone(520, 0.12, 'triangle', 0, 660); },
    water() { noise(0.45, 900); },
    harvest() { tone(660, 0.1, 'sine'); tone(880, 0.16, 'sine', 0.09); },
    coin() { tone(1180, 0.09, 'sine'); tone(1560, 0.18, 'sine', 0.07); },
    error() { tone(180, 0.16, 'square', 0, 140); },
    sleep() { tone(392, 0.14, 'sine'); tone(523, 0.14, 'sine', 0.12); tone(659, 0.2, 'sine', 0.24); },
    click() { tone(700, 0.05, 'triangle'); },
  };
}
