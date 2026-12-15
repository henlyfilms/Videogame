import { modes, useAudioMode } from './mode';

export function AudioToggle({ compact = false }: { compact?: boolean }) {
  const { mode, cycle } = useAudioMode();
  const next = modes[(modes.indexOf(mode) + 1) % modes.length];
  const label = `Audio: ${mode}. Switch to ${next}`;
  return (
    <button type="button" title={label} aria-label={label} onClick={cycle}
      className={compact ? 'mmh-sq' : undefined}
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        minWidth: 36, minHeight: 36, padding: compact ? 5 : '6px 12px', borderRadius: compact ? '50%' : 8,
        border: '1px solid #8296ab', background: '#192637', color: '#f4f8fd', cursor: 'pointer',
        pointerEvents: 'auto', transform: 'none', transition: 'none' }}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none"
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9h4l5-4v14l-5-4H3z" />
        {mode === 'All Muted' ? <path d="m16 9 5 6m0-6-5 6" /> :
          <><path d="M15 9q3 3 0 6" />{mode === 'All On' && <path d="M18 6q6 6 0 12" />}</>}
      </svg>
      {!compact && <span>{mode}</span>}
    </button>
  );
}
