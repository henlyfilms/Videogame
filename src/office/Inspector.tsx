import { useEffect, useRef, useState } from 'react';
import type { Session } from './model';
import './inspector.css';

export const defaultTemplate = 'http://localhost:3000/chat/{agentId}';
export function chatLink(template: string, agent: Pick<Session, 'id' | 'sessionId' | 'projectPath' | 'provider'>) {
  const values: Record<string, string> = { agentId: agent.id, sessionId: agent.sessionId, project: agent.projectPath, provider: agent.provider };
  try {
    const url = new URL(template.replace(/\{(agentId|sessionId|project|provider)\}/g, (_, key: string) => encodeURIComponent(values[key]!)));
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}
function Close({ onClose }: { onClose: () => void }) {
  return <button className="oi-close" aria-label="Close panel" onClick={onClose}><kbd>Esc</kbd> ×</button>;
}
export function Inspector({ agent, template, onClose }: { agent: Session; template: string; onClose: () => void }) {
  const [follow, setFollow] = useState(true);
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState('');
  const [now, setNow] = useState(Date.now);
  const output = useRef<HTMLPreElement>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => { if (follow && output.current) output.current.scrollTop = output.current.scrollHeight; }, [agent.liveOutput, agent.id, follow]);
  useEffect(() => { setNotice(''); setManual(''); }, [agent.id, template]);
  async function copy(value: string, label: string) {
    try { await navigator.clipboard.writeText(value); setNotice(label + ' copied'); setManual(''); }
    catch { setManual(value); setNotice('Select and copy the text below.'); }
  }
  const url = chatLink(template, agent);
  const seconds = Math.max(0, Math.floor((now - agent.lastActiveAt) / 1000));
  return <aside className="oi-panel" aria-label="Agent inspector">
    <Close onClose={onClose}/><small>Desk terminal</small><h2>{agent.name}</h2>
    <div className="oi-ident">{[agent.provider,agent.model,agent.effort].join(' // ')}</div>
    <dl>{Object.entries({ Status: agent.status, 'Last active': seconds < 60 ? seconds + 's ago' : Math.floor(seconds / 60) + 'm ago' }).map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="oi-row"><h3>Live output</h3><label><input type="checkbox" checked={follow} onChange={e => setFollow(e.target.checked)}/> Auto-scroll</label></div>
    <pre ref={output}>{agent.liveOutput.join('\n') || 'Waiting for output…'}</pre>
    {url ? <a className="oi-open" href={url} target="_blank" rel="noopener noreferrer">Open in Marion Agent Chat ↗</a> : <p>Enter an HTTP or HTTPS chat URL in Settings.</p>}
    <div className="oi-row"><button disabled={!url} onClick={() => url && void copy(url, 'Link')}>Copy link</button><button onClick={() => void copy(agent.sessionId, 'Session ID')}>Copy session ID</button></div>
    <div role="status">{notice}</div>{manual && <input aria-label="Text to copy" readOnly value={manual} onFocus={e => e.target.select()}/>}
  </aside>;
}
export function OfficeSettings({ template, setTemplate, quips, setQuips, crt, setCrt, onClose }: { template: string; setTemplate: (v: string) => void; quips: boolean; setQuips: (b: boolean) => void; crt: boolean; setCrt: (b: boolean) => void; onClose: () => void }) {
  return <aside className="oi-panel" aria-label="Office settings"><Close onClose={onClose}/><small>Arcade service</small><h2>Office settings</h2>
    <label className="oi-switch"><input type="checkbox" checked={crt} onChange={e=>setCrt(e.target.checked)}/> CRT scanlines / bloom</label>
    <label className="oi-switch"><input type="checkbox" checked={quips} onChange={e => setQuips(e.target.checked)}/> Goofy Quips</label>
    <label className="oi-url">Marion Agent Chat URL<input value={template} onChange={e => setTemplate(e.target.value)} spellCheck={false}/></label>
    <p>Use an HTTP or HTTPS address with any of these placeholders.</p><code>{'{agentId} · {sessionId} · {project} · {provider}'}</code>
  </aside>;
}
