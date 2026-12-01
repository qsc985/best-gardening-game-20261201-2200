// All sound is made, never loaded: short WebAudio bleeps and a little filtered noise for
// water, so the game stays fully offline. Audio starts only after a first gesture, and M
// mutes it; nothing here reads a file.

export function createAudio() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      const length = Math.floor(context.sampleRate * 0.4);
      noiseBuffer = context.createBuffer(1, length, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    } catch {
      context = null;
    }
    return context;
  }

  /** One oscillator note: frequency slides from `from` to `to` over `seconds`. */
  function tone(from, to, seconds, type, gainValue, delay = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    try {
      const start = ctx.currentTime + delay;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(from, start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds + 0.05);
    } catch {
      // Sound is garnish: a failed note never stops the game.
    }
  }

  /** A short burst of filtered noise, for the watering can. */
  function splash() {
    const ctx = ensure();
    if (ctx === null || muted || noiseBuffer === null) return;
    try {
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      const start = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start(start);
      source.stop(start + 0.4);
    } catch {
      // See tone(): sound never blocks play.
    }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    click() { tone(660, 520, 0.07, 'triangle', 0.08); },
    plant() { tone(300, 520, 0.12, 'sine', 0.12); tone(520, 780, 0.1, 'sine', 0.08, 0.06); },
    water() { splash(); tone(420, 300, 0.2, 'sine', 0.05); },
    harvest() { tone(523, 523, 0.09, 'triangle', 0.12); tone(659, 659, 0.09, 'triangle', 0.12, 0.08); tone(784, 784, 0.14, 'triangle', 0.12, 0.16); },
    coin() { tone(988, 1319, 0.12, 'square', 0.05); },
    error() { tone(180, 120, 0.16, 'sawtooth', 0.06); },
    weed() { tone(220, 90, 0.14, 'triangle', 0.1); },
    orderDone() { tone(523, 523, 0.1, 'triangle', 0.1); tone(659, 659, 0.1, 'triangle', 0.1, 0.09); tone(784, 784, 0.1, 'triangle', 0.1, 0.18); tone(1047, 1047, 0.18, 'triangle', 0.12, 0.27); },
    season() { tone(392, 392, 0.12, 'sine', 0.1); tone(494, 494, 0.12, 'sine', 0.1, 0.11); tone(587, 587, 0.2, 'sine', 0.1, 0.22); },
  };
}
