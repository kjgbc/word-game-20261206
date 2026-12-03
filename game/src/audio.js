// Optional sound, off by default: short WebAudio blips, no files, no network.
export function createAudio() {
  let context = null;
  let enabled = false;

  function ensure() {
    if (!context) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function blip(frequency, seconds, kind, volume) {
    if (!enabled) return;
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    get enabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      if (enabled) this.type();
      return enabled;
    },
    type() {
      blip(620, 0.05, 'sine', 0.05);
    },
    bank() {
      blip(523, 0.09, 'triangle', 0.09);
      window.setTimeout(() => blip(784, 0.12, 'triangle', 0.09), 70);
    },
    invalid() {
      blip(160, 0.16, 'sawtooth', 0.06);
    },
    level() {
      blip(392, 0.08, 'triangle', 0.08);
      window.setTimeout(() => blip(523, 0.08, 'triangle', 0.08), 80);
      window.setTimeout(() => blip(659, 0.14, 'triangle', 0.08), 160);
    },
    over() {
      blip(330, 0.2, 'triangle', 0.09);
      window.setTimeout(() => blip(220, 0.3, 'triangle', 0.09), 180);
    },
  };
}
