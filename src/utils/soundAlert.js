// Web Audio API sound alert (zero external mp3 dependency, works offline/local)
export function playOrderAlertSound(type = 'new_order') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes =
      type === 'warning'
        ? [
            { freq: 520, start: 0, dur: 0.14 },
            { freq: 440, start: 0.17, dur: 0.18 },
          ]
        : [
            { freq: 659.25, start: 0, dur: 0.13 },
            { freq: 880.0, start: 0.15, dur: 0.13 },
            { freq: 1046.5, start: 0.3, dur: 0.24 },
          ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'warning' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore autoplay restrictions until user interacts with page
  }
}
