import { advanceElevation, grounded, jump } from '../../src/mystery/core/elevation';
import { compileMap, moveCircle, supportHeight } from '../../src/mystery/core/map';
import { getMap } from '../../src/mystery/core/maps';

const map = compileMap({
  ...getMap('lobby').def, w: 12, h: 8, rooms: [], halls: [{ rect: [1, 1, 9, 6] }],
  doors: [], stations: [], vents: [], props: [
    { kind: 'crate', x: 4.5, y: 3.5, topZ: 0.9, solid: true },
    { kind: 'shelf', x: 7.5, y: 3.5, solid: true },
    { kind: 'crate', x: 4.5, y: 5.5, solid: false, topZ: 0.9 },
  ],
});
const floor = { x: 3, y: 3.5 };
const tick = 1 / 120;

it('jumps onto a crate, lands, and can jump just after stepping off', () => {
  const e = grounded();
  expect(moveCircle(map, floor, 1.5, 0).x).toBeLessThan(4);
  jump(e);
  advanceElevation(map, floor, e, 0.25);
  const ledge = moveCircle(map, floor, 1.5, 0, undefined, undefined, e.z);
  expect(ledge.x).toBeCloseTo(4.5);
  for (let i = 0; i < 90 && !e.grounded; i++) advanceElevation(map, ledge, e, tick);
  expect(e.z).toBe(0.9);
  expect(e.landed).toBeGreaterThan(0);
  const off = moveCircle(map, ledge, -1.5, 0, undefined, undefined, e.z);
  advanceElevation(map, off, e, 0.05);
  expect(e.grounded).toBe(false);
  expect(e.vz).toBeLessThan(0);
  jump(e);
  advanceElevation(map, off, e, tick);
  expect(e.vz).toBeGreaterThan(0);
});

it('buffers an airborne jump until the next landing', () => {
  const e = { ...grounded(), z: 0.08, vz: -3, grounded: false, coyote: 0 };
  jump(e);
  advanceElevation(map, floor, e, tick);
  expect(e.vz).toBeLessThan(0);
  advanceElevation(map, floor, e, 0.08);
  expect(e.vz).toBeGreaterThan(0);
  expect(e.landed).toBeGreaterThan(0);
});

it('blocks fast airborne motion at tall solids and void, while decoration stays passable', () => {
  expect(moveCircle(map, floor, 50, 0, undefined, undefined, 12).x).toBeLessThan(7);
  const lane = { x: 3, y: 5.5 };
  expect(moveCircle(map, lane, 50, 0, undefined, undefined, 12).x).toBeLessThan(10);
  expect(moveCircle(map, lane, 3, 0).x).toBeCloseTo(6);
  expect(supportHeight(map, { x: 4.5, y: 5.5 }, 1)).toBe(0);
});

it('agrees across 30 Hz and 120 Hz updates through flight and landing', () => {
  const host = grounded();
  const client = grounded();
  jump(host);
  jump(client);
  for (let frame = 0; frame < 30; frame++) {
    advanceElevation(map, floor, host, 1 / 30);
    for (let i = 0; i < 4; i++) advanceElevation(map, floor, client, tick);
    expect(client.z).toBeCloseTo(host.z, 9);
    expect(client.vz).toBeCloseTo(host.vz, 9);
    expect(client.grounded).toBe(host.grounded);
  }
  expect(host.grounded).toBe(true);
  expect(host.z).toBe(0);
});
