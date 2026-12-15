// @vitest-environment node
import { expect, it } from 'vitest';
import { BotBrain } from '../../src/mystery/ai/bot';
import { randomCosmetics } from '../../src/mystery/characters/catalog';
import { getMap, MAP_ORDER } from '../../src/mystery/core/maps';
import { applyAction, createMatch, tick, type PlayerSeed } from '../../src/mystery/core/match';
import { project } from '../../src/mystery/core/project';
import { defaultSettings, sanitizeSettings } from '../../src/mystery/core/settings';
import type { MapId } from '../../src/mystery/core/types';

function scenario(map: MapId) {
  const settings = sanitizeSettings({ ...defaultSettings(), map });
  const ctx = { settings, map: getMap(map) };
  const seeds: PlayerSeed[] = Array.from({ length: 6 }, (_, i) => ({
    id: 'p' + i, name: 'P' + i, kind: 'bot', platform: 'bot', cosmetics: randomCosmetics(i + 1),
  }));
  const st = createMatch(seeds, ctx, 1234);
  st.practice = true;
  tick(st, ctx, 7);
  const p = st.players.p2!;
  p.role = 'crewmate';
  p.team = 'crew';
  p.pos = { ...ctx.map.def.spawn };
  return { st, ctx, p };
}

it.each(MAP_ORDER)('%s bot completes tasks on the gallery and ground floors', (map) => {
  const { st, ctx, p } = scenario(map);
  const brain = new BotBrain(p.id, 1234);
  const ground = ctx.map.def.stations.find(s => !s.floor && s.kind === 'lightLantern') ??
    ctx.map.def.stations.find(s => !s.floor)!;
  const task = { taskId: 'lightLanterns', stations: ['gallery-light', ground.id], step: 0, done: false };
  p.tasks = [task];
  expect(p.floor).toBe(0);
  for (const [index, floor] of [1, 0].entries()) {
    for (let i = 0; i < 3600 && task.step === index; i++) {
      const snap = project(st, ctx, p.id, { chatSince: 0 });
      for (const action of brain.update(snap, ctx.map, ctx.settings, 0.05)) applyAction(st, ctx, p.id, action);
      tick(st, ctx, 0.05);
    }
    expect(task.step, JSON.stringify({ map, floor: p.floor, pos: p.pos, station: task.stations[index] })).toBe(index + 1);
    expect(p.floor).toBe(floor);
  }
  expect(task.done).toBe(true);
});

it.each(['manor', 'express'] as const)('%s rejects ground-floor use of its one-way connector', map => {
  const { st, ctx, p } = scenario(map);
  const link = ctx.map.def.deck!.links.find(l => l.kind === 'hatch' || l.kind === 'chute')!;
  p.pos = { ...link.bottom };
  expect(applyAction(st, ctx, p.id, { a: 'traverse' }).ok).toBe(false);
  expect(p.floor).toBe(0);
});
