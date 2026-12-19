/**
 * Subtle, optional haptic & Web Audio feedback (sound muted by default).
 * Never essential for understanding any operational event.
 */

export function triggerHaptic(pattern: 'light' | 'success' | 'warning' = 'light'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (pattern === 'success') navigator.vibrate([12, 30, 18]);
    else if (pattern === 'warning') navigator.vibrate([24, 24]);
    else navigator.vibrate(10);
  } catch {
    // Ignore restricted contexts
  }
}

export function playAlertTone(kind: 'success' | 'warning' | 'error', soundEnabled: boolean): void {
  if (!soundEnabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    const freq = kind === 'success' ? 620 : kind === 'warning' ? 420 : 280;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.14);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Ignore audio context restrictions
  }
}
