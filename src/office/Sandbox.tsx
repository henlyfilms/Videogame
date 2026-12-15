import { useEffect, useRef, useState } from 'react'
import { providers, roster, type Session, type Spot } from './model'
import './sandbox.css'

interface Props {
  setSessions: (sessions: Session[]) => void
  pauseAt: (at: 'pool' | 'tub') => void
  interact: (spot: Spot) => void
  toggleWalk: () => void
  toggleView: () => void
  enable2d: boolean
}

const choices = providers.flatMap(provider => [...roster[provider], provider + ' guest'].map(name => ({ provider, name })))
const lines = ['Reading the office layout', 'Checking desk assignments', 'Rendering the floor plan', 'Comparing the preview', 'Verifying room interactions']
const actions = [['Tree', 'tree'], ['Duck', 'tub'], ['Cue shot', 'pool'], ['Snowball', 'window'], ['Arcade', 'arcade']] as const

export function Sandbox({ setSessions, pauseAt, interact, toggleWalk, toggleView, enable2d }: Props) {
  const [open, setOpen] = useState(true)
  const [selected, select] = useState(0)
  const [sessions, update] = useState<Session[]>([])
  const { name, provider } = choices[selected]!
  const id = 'demo-' + name
  const current = sessions.find(s => s.id === id)
  const log = useRef<HTMLDivElement>(null)
  useEffect(() => { setSessions(sessions) }, [sessions, setSessions])
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight }, [current, open])
  const running = sessions.some(s => s.status === 'working')
  useEffect(() => {
    if (!running) return
    let step = 0
    const timer = window.setInterval(() => {
      const line = 'Demo · ' + lines[step++ % lines.length]
      update(all => all.map(s => s.status === 'working' ? { ...s, lastActiveAt: Date.now(), liveOutput: [...s.liveOutput.slice(-19), line] } : s))
    }, 2200)
    return () => window.clearInterval(timer)
  }, [running])
  function change(status: Session['status'], location?: 'pool' | 'tub') {
    if (location) pauseAt(location)
    update(all => {
      const old = all.find(s => s.id === id)
      const session: Session = { id, sessionId: id, projectPath: '/demo/office', model: provider + ' demo', effort: 'Default', provider, name, status, lastActiveAt: Date.now(), liveOutput: [...(old?.liveOutput ?? []).slice(-19), 'Demo · ' + (location || status)] }
      return old ? all.map(s => s.id === id ? session : s) : [...all, session]
    })
  }
  return <aside className="office-sandbox" aria-label="HQ sandbox">
    <button aria-expanded={open} onClick={() => setOpen(!open)}>Sandbox service {open ? '−' : '+'}</button>
    {open && <div className="office-sandbox-body">
      <select aria-label="Demo agent" value={selected} onChange={e => select(Number(e.target.value))}>{choices.map((c, i) => <option key={c.name} value={i}>{c.name} · {c.provider}</option>)}</select>
      <fieldset><legend>Agent state</legend><button onClick={() => change('working')}>Summon</button><button onClick={() => change('working')}>Working</button><button onClick={() => change('paused', 'tub')}>Hot tub</button><button onClick={() => change('paused', 'pool')}>Pool table</button><button onClick={() => change('absent')}>Absent</button></fieldset>
      {current && <div ref={log} className="office-sandbox-log" aria-label="Demo activity">{current.liveOutput.map((line,i) => <div key={i}>{line}</div>)}</div>}
      <fieldset><legend>Test triggers</legend>{actions.map(([label, spot]) => <button key={spot} onClick={() => interact(spot)}>{label}</button>)}</fieldset>
      <div><button onClick={toggleWalk}>Walk</button><button onClick={toggleView} disabled={!enable2d}>2D/3D</button></div>
    </div>}
  </aside>
}
