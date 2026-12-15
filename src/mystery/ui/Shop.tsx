import { useEffect, useState } from 'react';
import { CURRENCY, type Earnings } from '../characters/shop';
import { sfx } from '../audio/sfx';
import { useMystery } from '../client/store';
import { SeedGlyph } from './common';
import { Bump, Tick } from './kit';

export function SeedCounter({ value, className = '' }: { value: number; className?: string }) {
  return (
    <div className={`mmsh-wallet ${className}`} role="status" aria-label={`${value} ${CURRENCY.name}`}>
      <Bump value={value} className="mmsh-wallet-glyph">
        <SeedGlyph size={26} />
      </Bump>
      <span className="mmsh-wallet-n">
        <Tick value={value} ms={700} />
      </span>
      <span className="mmsh-wallet-unit">{CURRENCY.name}</span>
    </div>
  );
}

export function SeedsEarned({ earnings, balance }: { earnings: Earnings; balance: number }) {
  const reduced = useMystery((s) => s.prefs.reducedMotion);
  const [shown, setShown] = useState(0);
  const [lines, setLines] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (earnings.practice) return;
    const n = earnings.lines.length;
    if (reduced) {
      setLines(n);
      setShown(earnings.total);
      setDone(true);
      sfx.play('shop.earn');
      return;
    }
    // Lines drop in one by one (a coin each), then the total counts up.
    const ts: ReturnType<typeof setTimeout>[] = [];
    const start = 700;
    for (let i = 0; i < n; i++)
      ts.push(
        setTimeout(() => {
          setLines(i + 1);
          sfx.play('shop.coin');
        }, start + i * 160),
      );
    const end = start + n * 160;
    ts.push(
      setTimeout(() => {
        setShown(earnings.total);
        setDone(true);
      }, end),
    );
    ts.push(setTimeout(() => sfx.play('shop.earn'), end + 900));
    return () => ts.forEach(clearTimeout);
  }, [earnings, reduced]);
  if (earnings.practice)
    return (
      <div className="mmr-seeds" data-practice="true">
        <SeedGlyph size={26} />
        <span className="mmr-seeds-note">Practice rounds don’t earn {CURRENCY.name}. Play a real match to fill your pouch.</span>
      </div>
    );
  return (
    <div className="mmr-seeds" role="group" aria-label={`${earnings.total} ${CURRENCY.name} earned`}>
      <div className="mmr-seeds-head">
        <span className="mm-label">{CURRENCY.name} earned</span>
        <span className="mmr-seeds-total">
          <SeedGlyph size={30} />+<Tick value={shown} ms={900} />
        </span>
      </div>
      <ul className="mmr-seeds-lines">
        {earnings.lines.map((l, i) => (
          <li key={l.id} data-on={i < lines}>
            <span>
              {l.label}
              {l.count ? <small> ×{l.count}</small> : null}
            </span>
            <b>+{l.amount}</b>
          </li>
        ))}
      </ul>
      <div className="mmr-seeds-bal">
        <span>Pouch</span>
        <SeedGlyph size={18} />
        <b>
          <Tick value={done ? balance : Math.max(0, balance - earnings.total)} ms={900} />
        </b>
      </div>
    </div>
  );
}
