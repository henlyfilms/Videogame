import { useMystery } from '../client/store';
import { useState } from 'react';
import type { LabOptions, PanelProps } from '../client/playground';
import './sandbox-panel.css';

const choices = {
  map: { hq: 'HQ After Hours', greenhouse: 'Orbital Greenhouse', express: 'Midnight Express', manor: 'Hollowberry Manor' },
  mode: { classic: 'Classic', lightsout: 'Lights Out', hideseek: 'Hide & Seek' },
  view: { '3d-fp': 'First person', '3d-tp': 'Third person', '2d': 'Top down' },
  role: { crewmate: 'Crewmate', murderer: 'Murderer', sheriff: 'Sheriff', seeker: 'Seeker', hider: 'Hider' },
  gear: { melee: 'Melee', throw: 'Throw', dual: 'Dual', bat: 'Bat', revolver: 'Revolver', plasma: 'Plasma', taser: 'Taser' },
  floor: { 0: 'Ground floor', 1: 'Upper floor' },
};
const fields = [['map', 'Map'], ['mode', 'Mode'], ['view', 'View'], ['floor', 'Floor'], ['role', 'Role'], ['gear', 'Weapon']] as const;
const toggles = [['wire', 'Wireframe'], ['zero', 'Zero cooldown'], ['moving', 'Moving targets']] as const;
const actions = [['reset', 'Reset dummies'], ['countdown', 'Emergency'], ['entry', 'Go to connector'], ['pedestal', 'Go to pedestal'], ['jump', 'Jump'], ['restart', 'Restart game']] as const;

export function SandboxPanel({ options, update, command, telemetry }: PanelProps) {
  const [open, setOpen] = useState(true);
  function select(key: keyof typeof choices, value: string) {
    if (key === 'floor') update({ floor: Number(value) as LabOptions['floor'] });
    else update({ [key]: value });
  }
  return <aside className="sandbox-panel" aria-label="Sandbox controls" onKeyDown={e => e.stopPropagation()} onKeyUp={e => e.stopPropagation()}>
    <button className="sandbox-heading" aria-expanded={open} aria-controls="sandbox-settings" onClick={() => setOpen(!open)}>
      Sandbox controls <span aria-hidden="true">{open ? '−' : '+'}</span>
    </button>
    {open && <div id="sandbox-settings">
      <div className="sandbox-fields">{fields.map(([key, label]) => <label key={key}>{label}
        <select aria-label={label} value={options[key]} onChange={e => { select(key, e.currentTarget.value); e.currentTarget.blur(); }}>
          {Object.entries(choices[key]).map(([value, title]) => <option value={value} key={value}>{title}</option>)}
        </select>
      </label>)}</div>
      <label className="sandbox-fog">Fog <output>{Math.round(options.fog * 100)}%</output>
        <input aria-label="Fog" type="range" min="0" max="1" step=".01" value={options.fog} onChange={e => update({ fog: e.currentTarget.valueAsNumber })}/>
      </label>
      <div className="sandbox-toggles">{toggles.map(([key, label]) => <label key={key}>
        <input type="checkbox" checked={options[key]} onChange={e => update({ [key]: e.currentTarget.checked })}/> {label}
      </label>)}</div>
      <div className="sandbox-actions">{actions.map(([action, label]) => <button key={action} onClick={e => { command(action); e.currentTarget.blur(); }}>{label}</button>)}</div>
      <p className="sandbox-readout">{telemetry}</p>
      <button className="sandbox-exit" onClick={() => useMystery.getState().leave()}>Exit sandbox</button>
    </div>}
  </aside>;
}
