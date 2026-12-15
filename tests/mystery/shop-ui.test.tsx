import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultCosmetics } from '../../src/mystery/characters/catalog';
import { useMystery } from '../../src/mystery/client/store';
import { CustomizeEditor } from '../../src/mystery/ui/CustomizeEditor';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  if (root) act(() => root!.unmount());
  host?.remove();
  root = null;
  host = null;
});
async function mount(el: JSX.Element): Promise<HTMLDivElement> {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(el));
  return host;
}
const tab = (h: HTMLElement, name: string) => Array.from(h.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find((t) => t.textContent === name)!;

describe('unlocked wardrobe', () => {
  it.each(['halo','beanie','tophat'])('equips %s with an empty wallet and no purchase dialog', async hat => {
    useMystery.getState().setPrefs({ seeds: 0, owned: [] });
    const onChange = vi.fn();
    const h = await mount(<CustomizeEditor value={defaultCosmetics()} onChange={onChange} preview="2d" />);
    await act(async () => tab(h, 'Hat').click());
    const tile = h.querySelector('[data-item="'+hat+'"]') as HTMLButtonElement;
    expect(tile.classList.contains('locked')).toBe(false);
    expect(tile.getAttribute('aria-label')).not.toMatch(/Seeds|locked/);
    await act(async () => tile.click());
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ hat }));
    expect(h.querySelector('[role=dialog]')).toBeNull();
    expect(useMystery.getState().prefs.seeds).toBe(0);
  });
});
