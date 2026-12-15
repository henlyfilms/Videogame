import { create } from 'zustand';

export const modes = ['All On', 'Music Off', 'All Muted'] as const;
export type AudioMode = typeof modes[number];
const key = 'marion:audio-mode';
function initial(): AudioMode {
  try {
    const saved = localStorage.getItem(key);
    return modes.find(m => m === saved) ?? (JSON.parse(localStorage.getItem('marion-mystery:v1') ?? '{}').muted ? 'All Muted' : 'All On');
  } catch { return 'All On'; }
}
export const useAudioMode = create<{ mode: AudioMode; setMode(mode: AudioMode): void; cycle(): void }>((set, get) => ({
  mode: initial(),
  setMode(mode) {
    try { localStorage.setItem(key, mode); } catch { /* private browsing */ }
    set({ mode });
  },
  cycle() { get().setMode(modes[(modes.indexOf(get().mode) + 1) % modes.length]!); },
}));
