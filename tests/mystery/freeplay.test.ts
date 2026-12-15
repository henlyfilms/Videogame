// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GameServer } from '../../src/mystery/server/room';
import type { ServerMsg } from '../../src/mystery/net/protocol';

describe('freeplay practice rooms', () => {
  it('forces the practised role, keeps dummies still and never ends the match', () => {
    const srv = new GameServer({ seed: 3 });
    const msgs: ServerMsg[] = [];
    srv.connect({ id: 'me', send: (m) => msgs.push(m) });
    srv.receive('me', { t: 'hello', v: 1, name: 'Me', platform: 'mac', kind: 'human' });
    srv.receive('me', { t: 'create', settings: { map: 'manor' }, practice: { role: 'murderer' } });
    for (const look of ['daniel', 'moose', 'kanye']) srv.receive('me', { t: 'host.addBot', look });
    srv.receive('me', { t: 'host.start' });
    for (let i = 0; i < 30 * 12; i++) srv.update(1 / 30);
    const room = [...srv.rooms.values()][0]!;
    const st = room.match!;
    const me = Object.values(st.players).find((p) => p.kind === 'human')!;
    expect(st.practice).toBe(true);
    expect(me.role).toBe('murderer');
    const dummies = Object.values(st.players).filter((p) => p.kind === 'bot');
    const before = dummies.map((d) => ({ ...d.pos }));
    for (let i = 0; i < 30 * 5; i++) srv.update(1 / 30);
    dummies.forEach((d, i) => expect(d.pos).toEqual(before[i]));
    for (const d of dummies) d.alive = false; // even with every dummy gone…
    for (let i = 0; i < 30 * 3; i++) srv.update(1 / 30);
    expect(st.phase).toBe('play'); // …practice never ends on its own
    expect(msgs.some((m) => m.t === 'room' && m.room.practice === 'murderer')).toBe(true);
  });
});

it('replays the results on resume and ignores a late disconnect from the superseded socket', async () => {
  const { endMatch } = await import('../../src/mystery/core/match');
  const srv = new GameServer({ seed: 3 });
  const hello = { t:'hello', v:1, name:'Host', platform:'mac', kind:'human' };
  srv.connect({ id:'first', send:()=>{} });
  srv.receive('first', hello);
  srv.receive('first', { t:'create', settings:{ map:'hq' }, practice:{role:'crewmate'} });
  srv.receive('first', { t:'host.start' });
  for (let i=0;i<360;i++) srv.update(1/30);
  const room = [...srv.rooms.values()][0]!;
  const member = room.members.get(room.hostId)!;
  const resume = {code:room.code,pid:member.pid,secret:member.secret};
  endMatch(room.match!,room.ctx!,'draw','timer');
  srv.update(1/30);
  const messages: ServerMsg[] = [];
  srv.connect({ id:'second', send:m=>messages.push(m) });
  srv.receive('second', {...hello,resume});
  srv.disconnect('first');
  expect(member.conn?.id).toBe('second');
  expect(messages.some(m=>m.t==='room' && m.room.stage==='results')).toBe(true);
  expect(messages.some(m=>m.t==='snap' && m.s.result?.winningTeam==='draw')).toBe(true);
  srv.receive('second',{t:'host.lobby'});
  expect(room.stage).toBe('lobby');
});
