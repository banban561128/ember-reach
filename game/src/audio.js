// Synthesised sound: no audio files, everything is a WebAudio oscillator, so
// the game loads nothing over the network. Created lazily on the first user
// gesture, since browsers block audio before one.
export function createAudio() {
  let context = null;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch { context = null; }
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(frequency, seconds, type, gainValue, slideTo) {
    const ctx = ensure();
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + seconds);
  }

  return {
    unlock() { ensure(); },
    scanStart() { tone(660, 0.18, 'sine', 0.08, 990); },
    discovered() {
      tone(523, 0.14, 'triangle', 0.1);
      setTimeout(() => tone(659, 0.14, 'triangle', 0.1), 120);
      setTimeout(() => tone(784, 0.3, 'triangle', 0.12), 240);
    },
    pickup() { tone(880, 0.12, 'sine', 0.09, 1320); },
    hit() { tone(140, 0.25, 'sawtooth', 0.12, 60); },
    charted() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.11), i * 140));
    },
  };
}
