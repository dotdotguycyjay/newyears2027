/**
 * Subtle Web Audio broadcast chimes synthesizer.
 * Muted by default; initializes AudioContext on first user interaction.
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume();
  }
  return sharedCtx;
}

export function primeBroadcastAudio(): void {
  getAudioContext();
}

/**
 * Refined broadcast pip heard during the final 10 seconds (23:59:50–23:59:59).
 */
export function playCountdownPip(secondsLeft: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  // Slightly warmer and brighter as it approaches zero
  const baseFreq = secondsLeft <= 3 ? 880 : 660;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(baseFreq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(secondsLeft <= 3 ? 0.085 : 0.055, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.32);
}

/**
 * Subtle warm harmonic tone when toggling broadcast audio on or skipping facts.
 */
export function playSoftChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(523.25, now); // C5
  osc.frequency.exponentialRampToValueAtTime(523.25 * 1.002, now + 0.6);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.032, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.8);
}

/**
 * Warm cinematic midnight chime chord (golden broadcast bell sequence) for 00:00:00.
 */
export function playMidnightChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Westminster-inspired resonant fifths & major ninth voicing (warm D major 9)
  const notes = [
    { freq: 293.66, delay: 0.0, dur: 4.5, vol: 0.09 },  // D4
    { freq: 440.0, delay: 0.14, dur: 4.2, vol: 0.075 }, // A4
    { freq: 587.33, delay: 0.28, dur: 4.0, vol: 0.065 },// D5
    { freq: 739.99, delay: 0.44, dur: 3.9, vol: 0.05 }, // F#5
    { freq: 659.25, delay: 0.62, dur: 3.6, vol: 0.04 }, // E5
    { freq: 880.0, delay: 0.8, dur: 4.2, vol: 0.045 },  // A5
  ];

  // Low warm brass-like bass bloom
  const sub = ctx.createOscillator();
  const subGain = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(146.83, now); // D3
  subGain.gain.setValueAtTime(0.0001, now);
  subGain.gain.exponentialRampToValueAtTime(0.11, now + 0.08);
  subGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
  sub.connect(subGain);
  subGain.connect(ctx.destination);
  sub.start(now);
  sub.stop(now + 5.0);

  notes.forEach(({ freq, delay, dur, vol }) => {
    const start = now + delay;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overtoneGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, start);
    filter.frequency.exponentialRampToValueAtTime(650, start + dur);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    overtoneGain.gain.setValueAtTime(0.0001, start);
    overtoneGain.gain.exponentialRampToValueAtTime(vol * 0.25, start + 0.015);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.45);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    overtone.start(start);
    osc.stop(start + dur + 0.1);
    overtone.stop(start + dur + 0.1);
  });
}
