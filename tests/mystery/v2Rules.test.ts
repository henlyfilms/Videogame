// @vitest-environment node
import { expect, it } from 'vitest';
import { randomCosmetics } from '../../src/mystery/characters/catalog';
import { circleFree, PLAYER_RADIUS, INTERACT_RANGE } from '../../src/mystery/core/map';
import { getMap } from '../../src/mystery/core/maps';
import { applyAction, createMatch, tick, type Action, type PlayerSeed } from '../../src/mystery/core/match';
import { project } from '../../src/mystery/core/project';
import { defaultSettings, sanitizeSettings, type Settings } from '../../src/mystery/core/settings';

function scenario(over: Partial<Settings> = {}) {
  const settings = sanitizeSettings({ ...defaultSettings(), ...over });
  const ctx = { settings, map: getMap(settings.map) };
  const seeds: PlayerSeed[] = Array.from({ length: 6 }, (_, i) => ({
    id: 'p' + i, name: 'P' + i, kind: 'bot', platform: 'bot', cosmetics: randomCosmetics(i + 1),
  }));
  const st = createMatch(seeds, ctx, 1234);
  tick(st, ctx, 7);
  const { x, y } = ctx.map.def.spawn;
  for (const [i, seed] of seeds.entries()) {
    const p = st.players[seed.id]!;
    p.role = i === 0 ? 'murderer' : i === 1 ? 'sheriff' : 'crewmate';
    p.team = i === 0 ? 'murderers' : 'crew';
    p.hasGun = i === 1;
    p.killCd = p.gunCd = p.abilityCd = 0;
    p.pos = { x: i === 0 ? x : i === 1 ? x + 1 : x - 1, y };
  }
  st.emergencyReadyAt = 0;
  const act = (id: string, a: Action) => applyAction(st, ctx, id, a).ok;
  const you = (id: string) => project(st, ctx, id, { chatSince: 0 }).you;
  const advance = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 100); i++) tick(st, ctx, 0.01);
  };
  return { st, ctx, act, you, advance };
}

it.each(['melee', 'throw', 'dual'] as const)('%s enforces its melee and throw permissions', (weapon) => {
  for (const attack of ['kill', 'throw'] as const) {
    const { act, you, advance } = scenario({ murdererWeapon: weapon });
    const allowed = weapon === 'dual' || (weapon === 'melee') === (attack === 'kill');
    expect(act('p0', attack === 'kill' ? { a: attack, target: 'p1' } : { a: attack, dir: 0 })).toBe(allowed);
    advance(0.5);
    expect(you('p1').alive).toBe(!allowed);
  }
});

it('resolves the bat after its windup', () => {
  const { act, you, advance, st } = scenario({ murdererWeapon: 'bat' });
  const before = st.players.p1!.pos.x;
  expect(act('p0', { a: 'kill', target: 'p1' })).toBe(true);
  advance(0.30);
  expect(you('p1').alive).toBe(true);
  advance(0.03);
  expect(st.players.p1!.pos.x).toBeGreaterThan(before);
  expect(you('p0').stunned).toBeGreaterThan(0);
  advance(0.1);
  expect(you('p0').stunned).toBe(0);
  expect(you('p1').alive).toBe(false);
});

it.each(['revolver', 'plasma', 'taser'] as const)('%s eliminates the murderer', (weapon) => {
  const { act, advance, you } = scenario({ sheriffWeapon: weapon, taserMode: 'eliminate' });
  expect(act('p1', { a: 'shoot', target: 'p0' })).toBe(true);
  if (weapon === 'plasma') expect(you('p0').alive).toBe(true);
  advance(0.5);
  expect(you('p0').alive).toBe(false);
});

it('stuns the murderer for two seconds', () => {
  const { act, you, advance } = scenario({ sheriffWeapon: 'taser', taserMode: 'stun' });
  expect(act('p1', { a: 'shoot', target: 'p0' })).toBe(true);
  expect(you('p0').stunned).toBeCloseTo(2, 1);
  expect(act('p0', { a: 'kill', target: 'p1' })).toBe(false);
  advance(2.05);
  expect(you('p0').stunned).toBe(0);
  expect(you('p0').alive).toBe(true);
});

it('projects the jump and landing', () => {
  const { act, advance, you } = scenario();
  expect(act('p2', { a: 'jump' })).toBe(true);
  advance(0.12);
  expect(you('p2').z).toBeGreaterThan(you('p2').floor);
  expect(you('p2').grounded).toBe(false);
  advance(1);
  expect(you('p2').grounded).toBe(true);
});

it('spends one emergency call and starts the meeting after three seconds', () => {
  const { st, ctx, act, advance, you } = scenario({ emergencyMeetings: 2 });
  st.players.p2!.pos = { ...ctx.map.emergency! };
  expect(you('p2').emergencyCooldown).toBe(0);
  expect(act('p2', { a: 'emergency' })).toBe(true);
  expect(you('p2').emergencyIn).toBeCloseTo(3);
  expect(act('p2', { a: 'emergency' })).toBe(false);
  expect(you('p2').emergencyLeft).toBe(1);
  advance(2.95);
  expect(st.phase).toBe('play');
  advance(0.10);
  expect(st.phase).toBe('meeting');
});

it.each([true, false])('drains a lit flashlight only when battery is limited (unlimited=%s)', (unlimitedBattery) => {
  const { ctx, st, act, you, advance } = scenario({ mode: 'lightsout', unlimitedBattery });
  const stations = ctx.map.def.stations;
  const spot = stations.find(p => stations.every(s => s.kind !== 'recharge' || Math.hypot(s.x-p.x, s.y-p.y) > 3))!;
  st.players.p2!.pos = { x: spot.x, y: spot.y };
  expect(act('p2', { a: 'flashlight', on: false })).toBe(true);
  const initial = you('p2').battery;
  advance(1);
  expect(you('p2').battery).toBe(initial);
  expect(act('p2', { a: 'flashlight', on: true })).toBe(true);
  advance(3);
  if (unlimitedBattery) expect(you('p2').battery).toBe(initial);
  else expect(you('p2').battery).toBeLessThan(initial);
});

it('keeps practice arrivals clear of all four emergency tables and within reach', () => {
  for (const id of ['hq', 'manor', 'greenhouse', 'express'] as const) {
    const m = getMap(id);
    const { x, y } = m.emergency!;
    expect(1.56).toBeLessThan(INTERACT_RANGE);
    expect(circleFree(m, x - 1.56, y, PLAYER_RADIUS, undefined, 0), id).toBe(true);
  }
});

it('does not round a local correction across the gallery edge', () => {
  const { st, you } = scenario({ map: 'hq' });
  st.players.p0!.floor = 1;
  st.players.p0!.z = 3.2;
  st.players.p0!.pos = { x: 48.72, y: 32.998 };
  expect(you('p0').pos.y).toBe(32.998);
});
it('leaving before the solo host loads cancels the pending room', async () => {
  const { LocalTransport } = await import('../../src/mystery/client/transport');
  const events: string[] = [];
  const t = new LocalTransport({ onState: state => events.push(state), onMessage: () => {}, onOpen: () => events.push('opened') });
  t.close();
  await import('../../src/mystery/server/room');
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(events).toEqual(['closed']);
  expect(t.srv).toBeNull();
});
