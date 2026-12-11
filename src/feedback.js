const cues = {
  connect: { wave: 'sine', notes: [[540, 0, .075, .07], [810, .04, .06, .033]] },
  restore: { wave: 'triangle', notes: [[392, 0, .14, .075], [587, .07, .17, .069], [784, .15, .19, .064]] },
  incorrect: { wave: 'triangle', notes: [[233, 0, .12, .075], [175, .085, .18, .067]] },
  won: { wave: 'triangle', notes: [[392, 0, .20, .065], [494, .10, .20, .065], [587, .20, .24, .065], [784, .31, .38, .075], [587, .31, .37, .037], [494, .31, .36, .033]] },
  lost: { wave: 'sine', notes: [[294, 0, .20, .078], [220, .15, .25, .07], [165, .29, .33, .064]] },
};

export function createGameAudio() {
  let context;
  let output;
  let enabled = false;
  let lastConnection = -Infinity;

  async function toggle() {
    if (enabled) {
      enabled = false;
      output.gain.setTargetAtTime(0, context.currentTime, .018);
      return false;
    }

    const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContext) return false;
    try {
      if (!context) {
        context = new AudioContext();
        output = context.createGain();
        output.gain.value = 0;
        output.connect(context.destination);
      }
      await context.resume();
    } catch {
      return false;
    }

    enabled = context.state === 'running';
    if (enabled) output.gain.setTargetAtTime(.7, context.currentTime, .009);
    return enabled;
  }

  function cue(name) {
    if (!enabled || context.state !== 'running' || !Object.hasOwn(cues, name)) return;
    const sound = cues[name];
    const now = context.currentTime;
    if (name === 'connect') {
      if (now - lastConnection < .035) return;
      lastConnection = now;
    }

    for (const [frequency, delay, duration, peak] of sound.notes) {
      const start = now + delay;
      const end = start + duration;
      const oscillator = context.createOscillator();
      const note = context.createGain();
      oscillator.type = sound.wave;
      oscillator.frequency.value = frequency;
      note.gain.setValueAtTime(.0001, start);
      note.gain.exponentialRampToValueAtTime(peak, start + .012);
      note.gain.exponentialRampToValueAtTime(.0001, end);
      oscillator.connect(note).connect(output);
      oscillator.onended = () => { oscillator.disconnect(); note.disconnect(); };
      oscillator.start(start);
      oscillator.stop(end);
    }
  }

  return { toggle, cue };
}
