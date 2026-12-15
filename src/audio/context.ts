// Both sound systems unlock on the same gesture. A context lives for the page.
let context: AudioContext | undefined;
export function liveContext() {
  if (typeof window === 'undefined') return;
  const AC = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  if (!context || context.state === 'closed' || !(context instanceof AC)) context = new AC({ latencyHint: 'interactive' });
  return context;
}
