import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useMystery } from '../../src/mystery/client/store';
import { lab } from '../../src/mystery/client/playground';
import { TitleScreen } from '../../src/mystery/ui/Menus';
import { SandboxPanel } from '../../src/mystery/ui/SandboxPanel';

it('enters and exits the sandbox inside the same mounted cabinet and document', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const href = location.href;
  function Cabinet() {
    const playing = useMystery(s => s.sandbox);
    return <section aria-label="cabinet">{playing
      ? <SandboxPanel options={lab} command={() => {}} update={() => {}} telemetry="" />
      : <TitleScreen />}</section>;
  }
  try {
    await act(async () => root.render(<Cabinet />));
    const shell = host.firstElementChild;
    const click = async (name: string) => {
      const element = Array.from(host.querySelectorAll('button')).find(b => b.textContent?.trim() === name);
      expect(element).toBeDefined();
      await act(async () => element!.click());
    };
    await click('Sandbox Playground');
    expect(useMystery.getState().sandbox).toBe(true);
    await click('Exit sandbox');
    expect(useMystery.getState().sandbox).toBe(false);
    expect(host.textContent).toContain('Quick Play vs Marion Bots');
    expect(host.firstElementChild).toBe(shell);
    expect(location.href).toBe(href);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
