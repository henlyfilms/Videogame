import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { AudioToggle } from '../../src/audio/AudioToggle';
import { useAudioMode } from '../../src/audio/mode';

it('cycles both controls together and restores a saved mode on reload', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const original = useAudioMode.getState().mode;
  const saved = localStorage.getItem('marion:audio-mode');
  try {
    useAudioMode.getState().setMode('All On');
    act(() => root.render(<><AudioToggle /><AudioToggle compact /></>));
    const [full, compact] = container.querySelectorAll('button');
    for (const expected of ['Music Off', 'All Muted', 'All On']) {
      act(() => compact!.click());
      expect(full!.textContent).toBe(expected);
      expect(compact!.getAttribute('aria-label')).toContain(expected);
      expect(localStorage.getItem('marion:audio-mode')).toBe(expected);
    }
    act(() => full!.click());
    vi.resetModules();
    const reloaded = await import('../../src/audio/mode');
    expect(reloaded.useAudioMode.getState().mode).toBe('Music Off');
  } finally {
    act(() => root.unmount());
    useAudioMode.getState().setMode(original);
    if (saved === null) localStorage.removeItem('marion:audio-mode');
    else localStorage.setItem('marion:audio-mode', saved);
    vi.unstubAllGlobals();
  }
});
