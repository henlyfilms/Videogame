export const providers = ['claude', 'gemini', 'codex'] as const;
export type Provider = typeof providers[number];
export const colors = { claude: '#ff9668', gemini: '#aa99ff', codex: '#4fe0bf' };
export const roster = {
  claude: ['Daniel', 'Moose', 'Kanye'], gemini: ['Barry', 'Greek', 'Quill'], codex: ['Sift', 'Bot Builder'],
};
export interface Session {
  id: string;
  sessionId: string;
  projectPath: string;
  name: string;
  provider: Provider;
  model: string;
  effort: 'Low' | 'Medium' | 'High' | 'Max' | 'Auto' | 'Default';
  status: 'working' | 'paused' | 'absent';
  lastActiveAt: number;
  liveOutput: string[];
}
export type Point = { x: number; z: number };
export type Desk = Point & { key: string; name: string; provider: Provider; agent?: Session };
export const spots = {
  tree: { x: -1, z: 0.35 }, arcade: { x: 4.4, z: -0.1 }, tub: { x: -8.6, z: 3.3 },
  pool: { x: 8.5, z: 3.6 }, door: { x: 0, z: 8.4 }, window: { x: -12.95, z: 0 },
};
export type Spot = keyof typeof spots;
export function desks(sessions: Session[]): Desk[] {
  return providers.flatMap((provider, index) => {
    const active = sessions.filter(s => s.status !== 'absent' && s.provider === provider);
    // Reserve matched seats first so a guest never displaces a named occupant.
    const prime = active.slice(0, 3);
    const slots = roster[provider].map(name => ({ name, agent: prime.find(s => s.name === name) }));
    for (const agent of active) {
      if (slots.some(d => d.agent === agent)) continue;
      const free = slots.find(d => !d.agent);
      if (free) Object.assign(free, { name: agent.name, agent });
      else slots.push({ name: agent.name, agent });
    }
    return slots.map(({ name, agent }, i) => ({
      key: provider + i, provider, name, agent,
      x: (index - 1) * 8.5 + (i % 3 - 1) * 2.65, z: -6.25 + Math.floor(i / 3) * 2.7,
    }));
  });
}

export type OfficeState = {
  desks: Desk[];
  walk: boolean;
  quips: boolean;
  suspended: boolean;
  pauseAt: 'pool' | 'tub' | null;
};
export type OfficeView = {
  update(s: OfficeState): void;
  focus(key: string): void;
  dispose(): void;
};
