import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { sfx } from '../mystery/audio/sfx';
import { ARCADE_GAMES } from './registry';
import { MYSTERY_ID, useArcade } from './state';
import './cabinet.css';

const Mystery = lazy(() => import('../mystery/ui/MysteryApp'));
const click = () => sfx.play('ui.click');

export function Cabinet({ onClose, onPlaying }: { onClose: () => void; onPlaying: (playing: boolean) => void }) {
  const playing = useArcade(s => s.open === MYSTERY_ID);
  const [expanded, expand] = useState(false);
  const [bloom, glow] = useState(true);
  const [pulse, setPulse] = useState(0);
  const screen = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  const audio = useRef(onPlaying);
  audio.current = onPlaying;
  useEffect(() => { audio.current(playing); }, [playing]);
  useEffect(() => () => { useArcade.getState().close(); audio.current(false); }, []);
  useEffect(() => { if (!playing) start.current?.focus(); }, [playing]);
  useEffect(() => {
    const resize = new ResizeObserver(() => window.dispatchEvent(new Event('resize')));
    if (screen.current) resize.observe(screen.current);
    return () => resize.disconnect();
  }, []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function react() {
      setPulse(value => value === 1 ? 2 : 1);
      clearTimeout(timer);
      timer = setTimeout(() => setPulse(0), 160);
    }
    function key(event: KeyboardEvent) {
      if (event.key === 'F11') {
        event.preventDefault();
        if (!event.repeat) { click(); expand(value => !value); }
      }
      react();
    }
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', react);
    return () => { clearTimeout(timer); window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', react); };
  }, []);
  const live = ARCADE_GAMES.find(game => game.status === 'live');
  return <section className={'cabinet' + (expanded ? ' cab-wide' : '') + (bloom ? ' cab-bloom' : '')} aria-label="Marion arcade cabinet" data-pulse={pulse}>
    <div className="cab-rail"><i/><strong>MARION <b>ARCADE</b></strong><i/></div>
    <div className="cab-crt" ref={screen}>
      {playing ? <Suspense fallback={<div className="cab-loading">LOADING CARTRIDGE…</div>}><Mystery onExit={() => useArcade.getState().close()}/></Suspense> :
        <div className="cab-library">
          <header><span>1UP <b>000000</b></span><span>HI-SCORE <b>010000</b></span></header>
          <main><small>◆ &nbsp; FEATURE CARTRIDGE</small><h1>MARION<br/><em>MYSTERY</em></h1><p>{live?.tagline}</p>
          <button ref={start} onClick={() => { click(); live?.launch?.(); }}>▶ START GAME</button></main>
          <footer><div>{ARCADE_GAMES.filter(g => g.status === 'soon').map(g => <span key={g.id}>{g.name}</span>)}</div><small>COMING SOON</small><small>CREDIT 01</small></footer>
        </div>}
    </div>
    <div className="cab-deck" aria-hidden="true">{[1, 2].map(n => <div key={n}><i/><b/><b/><b/></div>)}</div>
    <nav aria-label="Cabinet controls"><button onClick={() => { click(); if (playing) useArcade.getState().close(); else onClose(); }}>{playing ? '‹ Game library' : '‹ Exit cabinet'}</button>
      <button aria-pressed={bloom} onClick={() => { click(); glow(!bloom); }}>Bloom {bloom ? 'on' : 'off'}</button>
      <button onClick={() => { click(); expand(!expanded); }}>{expanded ? 'Return to Cabinet' : 'Expand Fullscreen'}</button></nav>
  </section>;
}
