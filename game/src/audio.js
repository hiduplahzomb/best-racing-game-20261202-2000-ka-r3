// Synthesized sound — WebAudio oscillators only, no audio files, nothing
// downloaded. Engine hum follows speed, with a boost zap, a checkpoint beep
// and a countdown tone. Everything is guarded so a browser without audio
// still plays the game in silence.
export function createSoundEngine() {
  let ctx = null, engineOsc = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch (e) {
      ctx = null;
      return false;
    }
  }

  function beep(freq, seconds, type, volume) {
    if (muted || !ensure() || !ctx) return;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume || 0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch (e) { /* silence is acceptable */ }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setEngine(speedKmh, boosting) {
      if (muted || !ensure() || !ctx || !engineOsc) return;
      try {
        engineOsc.frequency.value = 55 + speedKmh * 0.55 + (boosting ? 40 : 0);
        engineGain.gain.value = speedKmh > 5 ? 0.045 : 0;
      } catch (e) { /* ignore */ }
    },
    countdown(final) { beep(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.16); },
    checkpoint() { beep(660, 0.12, 'sine', 0.2); beep(990, 0.16, 'sine', 0.14); },
    boostPad() { beep(220, 0.3, 'sawtooth', 0.14); beep(440, 0.3, 'sawtooth', 0.1); },
    lap() { beep(523, 0.15, 'square', 0.16); beep(784, 0.3, 'square', 0.16); },
    finish() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.35, 'square', 0.16), i * 140)); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    isMuted() { return muted; },
  };
}
