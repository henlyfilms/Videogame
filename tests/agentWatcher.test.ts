// @vitest-environment node
import { expect, it } from 'vitest';
import type { Session } from '../src/office/model';
import { parseLine, statusAt } from '../server/agentWatcher';

function session(provider: Session['provider']): Session {
  return { id: 'fixture', sessionId: 'fixture', projectPath: '/sample', name: 'Fixture', provider,
    model: '', effort: 'Default', status: 'working', lastActiveAt: 0, liveOutput: [] };
}

function claude(text: string) {
  return JSON.stringify({ type: 'assistant', message: { model: 'claude-sonnet-4-5', role: 'assistant', content: [{ type: 'text', text }] } });
}

it('handles the exact working and absence cutoffs', () => {
  const now = 100_000_000;
  expect([89_999, 90_000, 86_400_000, 86_400_001].map(age => statusAt(now - age, now))).toEqual(['working', 'paused', 'paused', 'absent']);
});

it('retains the latest 30 Claude messages in order', () => {
  const agent = session('claude');
  for (let i = 0; i < 32; i++) parseLine(claude('Update number ' + i), agent);
  expect(agent.model).toMatch(/sonnet/i);
  expect(agent.liveOutput).toHaveLength(30);
  agent.liveOutput.forEach((line, i) => expect(line).toContain('Update number ' + (i + 2)));
});

it('extracts Codex turn metadata and visible messages', () => {
  const agent = session('codex');
  parseLine(JSON.stringify({ type: 'turn_context', payload: { model: 'gpt-5-codex', effort: 'high' } }), agent);
  parseLine(JSON.stringify({ type: 'event_msg', payload: { type: 'agent_message', message: 'Finished the review' } }), agent);
  expect(agent.model).toMatch(/gpt|codex/i);
  expect(agent.effort).toBe('High');
  expect(agent.liveOutput.join(' ')).toContain('Finished the review');
});

it('extracts visible Gemini planner text', () => {
  const agent = session('gemini');
  parseLine(JSON.stringify({ type: 'PLANNER_RESPONSE', content: 'Updated the diagram', model: 'gemini-2.5-pro' }), agent);
  expect(agent.model).toMatch(/gemini|pro/i);
  expect(agent.liveOutput.join(' ')).toContain('Updated the diagram');
});

it('ignores malformed records, user text and hidden reasoning', () => {
  const agent = session('claude');
  parseLine('{"truncated"', agent);
  parseLine(JSON.stringify({ type: 'user', message: { role: 'user', content: 'user-only fixture' } }), agent);
  parseLine(JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'thinking', thinking: 'private fixture' }] } }), agent);
  expect(agent.liveOutput).toEqual([]);
});

it('keeps readable text without embedded credentials or image data', () => {
  const agent = session('claude');
  const key = 'sk-' + 'fixture'.repeat(8);
  const encoded = 'YWJj'.repeat(80);
  parseLine(claude('Preview ready'), agent);
  parseLine(claude(key), agent);
  parseLine(claude('data:image/png;base64,' + encoded), agent);
  const output = agent.liveOutput.join(' ');
  expect(output).toContain('Preview ready');
  expect(output).not.toContain(key);
  expect(output).not.toContain(encoded.slice(0, 32));
});

it('tails split UTF-8 writes once and recovers after truncation', async () => {
  const fs = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { tail } = await import('../server/agentWatcher');
  const dir = await fs.mkdtemp(tmpdir() + '/marion-tail-');
  const path = dir + '/fixture.jsonl';
  try {
    const bytes = Buffer.from(claude('A 🌲 tree') + '\n');
    const split = bytes.indexOf('🌲') + 1;
    const file = async () => ({ path, stat: await fs.stat(path), provider: 'claude' as const });
    await fs.writeFile(path, bytes.subarray(0, split));
    const state = await tail(await file());
    expect(state.agent.liveOutput).toEqual([]);
    await fs.appendFile(path, bytes.subarray(split));
    await tail(await file(), state);
    expect(state.offset).toBe(bytes.length);
    expect(state.agent.liveOutput).toEqual(['A 🌲 tree']);
    await fs.writeFile(path, claude('New') + '\n');
    expect((await tail(await file(), state)).agent.liveOutput).toEqual(['New']);
  } finally { await fs.unlink(path); await fs.rmdir(dir); }
});

it('maps Antigravity summaries and structured calls without leaking their contents', () => {
  const a = session('gemini');
  const parse = (v:unknown) => parseLine(JSON.stringify(v), a);
  parse({ type:'PLANNER_RESPONSE', model:'gemini-4-neon-high', thinking:'private', tool_calls:[{name:'view_file', arguments:'private'}] });
  parse({ type:'GENERIC', content:'Command completed\nprivate\n' + 'YWJj'.repeat(100) });
  parse({ type:'MODEL_RESPONSE', content:{summary:'Test complete private', output:'private'} });
  parse({ type:'GENERIC', role:'user', content:'private' });
  expect(a).toMatchObject({ model:'Gemini 4 Neon', effort:'High', liveOutput:['Tool · Inspect files','Tool · Command','Tool · Verify'] });
});
it.each([['low','Low'],['medium','Medium'],['high','High'],['xhigh','Max'],['max','Max']])('recognizes %s effort and formats provider names', (suffix,expected) => {
  const a = session('codex');
  parseLine(JSON.stringify({type:'turn_context',payload:{model:'gpt-6.3-astra-'+suffix}}),a);
  expect([a.model,a.effort]).toEqual(['GPT-6.3 Astra',expected]);
  parseLine(JSON.stringify({type:'assistant',effort:'medium',message:{role:'assistant',model:'claude-opus-4-6'}}),a);
  expect([a.model,a.effort]).toEqual(['Claude Opus 4.6','Medium']);
});
it('seats visitors in vacant personalized desks before adding overflow',async()=>{
  const {desks}=await import('../src/office/model');
  const guests=['CLI','Moose','CLI','Daniel'].map((name,i)=>({...session('claude'),name,id:String(i)}));
  const rows=desks(guests).filter(d=>d.provider==='claude');
  expect(rows.map(d=>d.agent?.id)).toEqual(['0','1','2','3']);
  expect(rows[2]!.z).toBe(rows[0]!.z);
  expect(rows[3]!.z).toBeGreaterThan(rows[0]!.z);
});
