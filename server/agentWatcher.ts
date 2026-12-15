import { constants, type Stats } from 'node:fs';
import { open, readdir, lstat, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import type { WebSocket } from 'ws';
import { roster, type Provider, type Session } from '../src/office/model';

const DAY = 86400000;
const LIMIT = 192 * 1024;
export function statusAt(last: number, now: number): Session['status'] {
  return now - last > DAY ? 'absent' : now - last < 90000 ? 'working' : 'paused';
}

function clean(value: unknown) {
  if (typeof value !== 'string') return '';
  return value.replace(/\x1b\[[0-9;]*m/g, '').replace(/[\x00-\x1f]/g, ' ')
    .replace(/(?:data:[^ ]*;base64,)?[A-Za-z0-9+/_=-]{72,}/g, '[binary]')
    .replace(/(?:sk-|gh[pousr]_|github_pat_|AIza|xox[baprs]-)[\w-]+/gi, '[redacted]')
    .replace(/(?:bearer|password|secret|token|api[_-]?key)["'\s:=]+[^\s,}]+/gi, '[redacted]')
    .replace(/\/(?:Users|home|private|var|tmp)\/[^\s]+/g, '[local]').trim().slice(0, 200);
}
function assignName(agent: Session, title: unknown) {
  const name = clean(title);
  if (!name) return;
  const known = Object.values(roster).flat().find(n => n.toLowerCase() === name.toLowerCase());
  agent.name = known ?? name.slice(0, 38);
}

const levels = new Map<string, Session['effort']>([['low','Low'], ['medium','Medium'], ['high','High'], ['xhigh','Max'], ['max','Max'], ['auto','Auto']]);
function metadata(agent: Session, raw: unknown, effort?: unknown) {
  const model = typeof raw === 'string' && /^[\w. :/-]{1,70}$/.test(raw) ? clean(raw) : '';
  const suffix = /-(low|medium|high|xhigh|max)$/i.exec(model);
  const level = levels.get(String(effort).toLowerCase()) ?? levels.get(suffix?.[1]?.toLowerCase() ?? "");
  if (level) agent.effort = level;
  if (!model || model.includes('[')) return;
  const base = model.slice(0, suffix?.index).replace(/^models\//,'');
  agent.model = /^(claude|gemini|gpt|codex|o\d)/i.test(base)
    ? base.replace(/^(claude-[a-z]+-\d+)-(\d+)(?:-\d{8})?$/i,'$1.$2').replace(/[-_]+/g,' ').replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/^Gpt /i,'GPT-').replace(/^O(\d)/,'o$1')
    : base;
}
const reviews = new WeakSet<Session>();
// Antigravity embeds command output, prompts and paths in GENERIC rows.
function activity(raw: unknown) {
  const head = typeof raw === 'string' ? raw.slice(0,100).toLowerCase() : '';
  if (/user[_ ]?(input|prompt|request)|system[_ ]?prompt/.test(head)) return '';
  for (const [pattern, label] of [
    [/command|shell|exec|bash|terminal/, 'Command'],
    [/read|view|list|inspect|open/, 'Inspect files'],
    [/search|grep|find|glob/, 'Search'],
    [/edit|patch|write|replace/, 'Edit files'],
    [/test|check|verify/, 'Verify'],
    [/browser|screen/, 'Browser'],
    [/plan|task/, 'Plan'],
  ] as const) if (pattern.test(head)) return 'Tool · ' + label;
  return 'Step · ' + (/failed|error/.test(head) ? 'Failed' : /running|started/.test(head) ? 'Running' : 'Completed');
}

/** Allowlist visible assistant content and tool names. Never forward arguments,
 * command output, private reasoning, user prompts, environment or configuration. */
export function parseLine(line: string, agent: Session) {
  if (!line || line.length > LIMIT) return;
  try {
    const row = JSON.parse(line);
    const p = row.payload ?? row.message ?? row;
    if (row.type === 'session_meta' && (/review/i.test(String(p.thread_source)) ||
        /auto[-_]review|\breview\b/i.test([p.originator,p.agent_nickname,p.agent_role,JSON.stringify(p.source)].join(' ')))) reviews.add(agent);
    metadata(agent, p.model ?? row.model ?? row.metadata?.model,
      p.effort ?? row.effort ?? p.reasoning_effort ?? p.reasoning?.effort ?? row.thinkingLevel);
    const cwd = p.cwd ?? row.cwd ?? row.projectPath;
    if (typeof cwd === 'string' && cwd) {
      agent.projectPath = basename(cwd);
      if (agent.name.startsWith('Session ')) assignName(agent, agent.projectPath);
    }
    if (row.sessionId || row.type === 'session_meta') {
      const id = row.sessionId ?? p.id;
      if (typeof id === 'string' && /^[\w-]{1,100}$/.test(id)) agent.sessionId = id;
    }
    assignName(agent, row.agentName ?? row.customTitle ?? p.agent_nickname);
    const append = (text: unknown) => {
      if (typeof text !== 'string') return;
      for (const part of text.split('\n').slice(-30)) {
        const item = clean(part);
        if (item && item !== agent.liveOutput.at(-1)) agent.liveOutput.push(item);
      }
      agent.liveOutput = agent.liveOutput.slice(-30);
    };
    if (p.role === 'user' || row.role === 'user' || row.type === 'user') return;
    if (row.type === 'GENERIC') {
      if (typeof row.content === 'string' && row.content.trim()) append(activity(row.content));
      return;
    }
    if (row.type === 'event_msg' && p.type === 'agent_message') append(p.message);
    if (p.type === 'function_call' || row.type === 'TOOL_CALL') append(activity(p.name ?? row.toolName));
    if (row.type === 'PLANNER_RESPONSE' || row.type === 'MODEL_RESPONSE') {
      const body = row.content ?? row.response ?? row.text;
      const calls = row.tool_calls ?? row.toolCalls ?? body?.tool_calls ?? body?.toolCalls;
      if (Array.isArray(calls)) for (const tool of calls) append(activity(tool?.name ?? tool?.function?.name));
      if (typeof body === 'string') append(body);
      else for (const part of Array.isArray(body) ? body : [body]) {
        if (!part || part.role === 'user' || (part.type && !['text','output_text','summary','tool_call'].includes(part.type))) continue;
        if (part.type === 'tool_call') append(activity(part.name));
        else if (part.summary || part.status || part.text) append(activity(part.summary ?? part.status ?? part.text));
      }
      if (!body && !calls && (row.status || row.summary)) append(activity(row.status ?? row.summary));
      return;
    }
    if (p.role === 'assistant' || row.type === 'assistant') {
      if (Array.isArray(p.content)) for (const part of p.content) {
        if (part.type === 'text' || part.type === 'output_text') append(part.text);
        if (part.type === 'tool_use') append(activity(part.name));
      }
      else append(p.content);
    }
  } catch { /* partial, unknown or malformed record */ }
}

type Candidate = { path: string; provider: Provider; stat: Stats };
type Tail = { agent: Session; offset: number; pending: string; decoder: StringDecoder; ino: number };
export async function tail(candidate: Candidate, previous?: Tail): Promise<Tail> {
  const { stat, path, provider } = candidate;
  const id = provider === 'gemini' && basename(path)==='transcript.jsonl' ? basename(dirname(dirname(dirname(path)))) : basename(path, '.jsonl').replace(/^rollout-.{19}-/, '');
  const reset = !previous || previous.ino !== stat.ino || stat.size < previous.offset;
  const state: Tail = reset ? {
    offset: 0, pending: '', decoder: new StringDecoder(), ino: stat.ino,
    agent: { id: provider + '-' + id, sessionId: id, name: 'Session ' + id.slice(-6), provider, effort: 'Default', model: 'Default',
      status: 'working', projectPath: '', lastActiveAt: stat.mtimeMs, liveOutput: [] },
  } : previous;
  if (stat.size === state.offset) return state;
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const read = async (offset: number, length: number) => {
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await file.read(buffer, 0, length, offset);
      return buffer.subarray(0, bytesRead);
    };
    if (stat.size - state.offset > LIMIT) {
      if (reset) {
        const header = await read(0, LIMIT);
        for (const line of header.toString().split('\n').slice(0, -1)) parseLine(line, state.agent);
      }
      state.offset = stat.size - LIMIT;
      state.pending = '';
      state.decoder = new StringDecoder();
    }
    const chunk = await read(state.offset, stat.size - state.offset);
    const lines = (state.pending + state.decoder.write(chunk)).split('\n');
    state.pending = (lines.pop() ?? '').slice(-LIMIT);
    for (const line of lines) parseLine(line, state.agent);
    state.offset += chunk.length;
    state.agent.lastActiveAt = stat.mtimeMs;
    return state;
  } finally { await file.close(); }
}

async function recent(root: string, provider: Provider, depth: number, result: Candidate[], cli=false) {
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  for (const e of entries) {
    const path = join(root, e.name);
    if (e.isDirectory() && depth && (provider !== 'gemini' || cli || depth === 3 || ['logs', '.system_generated'].includes(e.name))) {
      await recent(path, provider, depth - 1, result,cli);
    } else if (e.isFile() && (provider === 'gemini' && !cli ? e.name === 'transcript.jsonl' : e.name.endsWith('.jsonl'))) {
      const stat = await lstat(path).catch(() => null);
      if (stat?.isFile() && stat.size && Date.now() - stat.mtimeMs <= DAY) result.push({ path, provider, stat });
    }
  }
}

// Optional, bounded title lookup. Indexes never create sessions and we never
// open a writer, read message bodies, or make a copy of a private database.
async function supplement(home:string,agents:Session[]) {
  if(!agents.length)return;
  const codex=agents.filter(a=>a.provider==='codex');
  const gemini=agents.filter(a=>a.provider==='gemini');
  const state=join(home,'.codex/.codex-global-state.json');
  if(codex.length)try{
    const stat=await lstat(state);
    if(stat.isFile()&&stat.size<2_000_000){
      const titles=JSON.parse(await readFile(state,'utf8'))?.['thread-titles']?.titles;
      for(const a of codex)if(a.name.startsWith('Session '))assignName(a,titles?.[a.sessionId]);
    }
  }catch{/* no optional JSON index */}
  const presence=join(home,'.gemini/antigravity/presence');
  for(const a of gemini)if(/^[\w-]{1,100}$/.test(a.sessionId)){
    const heartbeat=await lstat(join(presence,a.sessionId+'.json')).catch(()=>null);
    if(heartbeat?.isFile())a.lastActiveAt=Math.max(a.lastActiveAt,heartbeat.mtimeMs);
  }
  for(const [path,group] of [
    [join(home,'.codex/.codex-global-state.sqlite'),codex],
    [join(home,'.gemini/antigravity/conversation_summaries.db'),gemini],
  ] as const){
    const ids=new Map(group.filter(a=>a.name.startsWith('Session ')).map(a=>[a.sessionId,a]));
    if(!ids.size)continue;
    try{
      if(!(await lstat(path)).isFile())continue;
      // Older Node releases ignore readOnly. Skip their index entirely.
      const [major=0,minor=0]=process.versions.node.split('.').map(Number);
      if(major<22||(major===22&&minor<13)||(major===23&&minor<4))continue;
      const {DatabaseSync}=await import('node:sqlite');
      const options={open:true,readOnly:true};
      const db=new DatabaseSync(path,options);
      try{
        db.exec('PRAGMA query_only = ON; PRAGMA busy_timeout = 0; PRAGMA trusted_schema = OFF');
        for(const table of ['threads','conversations','conversation_summaries','summaries']){
          const columns=db.prepare('SELECT name FROM pragma_table_info(?)').all(table).map(c=>c && typeof c==='object' && 'name' in c?c.name:undefined);
          const id=['id','thread_id','conversation_id','session_id'].find(k=>columns.includes(k));
          const title=['title','display_name','name'].find(k=>columns.includes(k));
          if(!id||!title)continue;
          const stmt=db.prepare('SELECT '+id+' AS id, substr('+title+',1,120) AS title FROM '+table+' WHERE '+id+' IN ('+Array(ids.size).fill('?').join(',')+') LIMIT 96');
          for(const row of stmt.all(...ids.keys())){
            if(!row||typeof row!=='object'||!('id' in row)||!('title' in row))continue;
            const a=ids.get(String(row.id));
            if(a)assignName(a,row.title);
          }
        }
      }finally{db.close();}
    }catch{/* Locked, missing, unsupported schema or runtime. JSONL still works. */}
  }
}

/** One scanner shared across local subscribers. No open database or network
 * dependency. Session logs remain authoritative even when indexes are locked. */
export function createWatcher(home = homedir()) {
  const clients = new Set<WebSocket>();
  const states = new Map<string, Tail>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false, round = 0, last = '';
  const skipped = new Map<string, number>();
  const defaults = new Map<Provider, string>();
  const scan = async () => {
    if (running || !clients.size) return;
    running = true;
    try {
      const files: Candidate[] = [];
      const discover=round++ % 10 === 0;
      if(discover) {
        await Promise.all([
          recent(join(home, '.claude/projects'), 'claude', 1, files),
          recent(join(home, '.codex/sessions'), 'codex', 5, files),
          recent(join(home, '.codex/archived_sessions'), 'codex', 5, files),
          recent(join(home, '.gemini/antigravity-cli'), 'gemini', 3, files,true),
          recent(join(home, '.gemini/antigravity/brain'), 'gemini', 3, files),
        ]);
        for (const [provider, path] of [['codex', '.codex/config.toml'], ['claude', '.claude/settings.json']] as const) {
          const value = await readFile(join(home, path), 'utf8').catch(() => '');
          const model = value.match(/^\s*"?model"?\s*[:=]\s*"([\w.:-]+)"/m)?.[1];
          if (model) defaults.set(provider, model);
        }
      } else {
        for (const [path, state] of states) {
          const stat = await lstat(path).catch(() => null);
          if (stat?.isFile()) files.push({ path, stat, provider: state.agent.provider });
        }
      }
      const live = new Set<string>();
      if (discover) {
        const paths = new Set(files.map(f => f.path));
        for (const path of skipped.keys()) if (!paths.has(path)) skipped.delete(path);
      }
      for (const file of files.sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs)) {
        if (live.size >= 96) break;
        if (skipped.get(file.path) === file.stat.mtimeMs) continue;
        const state = await tail(file, states.get(file.path)).catch(() => undefined);
        if (!state) continue;
        const a = state.agent;
        a.status = statusAt(a.lastActiveAt, Date.now());
        if (reviews.has(a) || a.status === 'absent' || (!a.liveOutput.length && !(a.status === 'working' && a.model !== 'Default'))) {
          skipped.set(file.path, file.stat.mtimeMs);
          continue;
        }
        if (a.model === 'Default') metadata(a, defaults.get(a.provider));
        states.set(file.path, state);
        live.add(file.path);
      }
      for (const path of states.keys()) if (!live.has(path)) states.delete(path);
      if(discover) {
        const agents=[...states.values()].map(s=>s.agent);
        await supplement(home,agents);
        for(const a of agents)a.status=statusAt(a.lastActiveAt,Date.now());
      }
      const ordered = [...states.values()].map(s => s.agent).sort((a,b) =>
        Number(b.status === 'working') - Number(a.status === 'working') || b.lastActiveAt - a.lastActiveAt);
      const payload = JSON.stringify(ordered);
      if (payload !== last) {
        last = payload;
        for (const ws of clients) if (ws.readyState === ws.OPEN && ws.bufferedAmount < 1024 * 1024) ws.send(payload);
      }
    } finally {
      running = false;
      if (clients.size) timer = setTimeout(scan, 1500);
      else { states.clear(); last = ''; round = 0; }
    }
  };
  return {
    subscribe(ws: WebSocket) {
      clients.add(ws);
      ws.on('error', () => ws.terminate());
      ws.on('close', () => {
        clients.delete(ws);
        if (!clients.size) { clearTimeout(timer); states.clear(); last = ''; round = 0; }
      });
      if (last) ws.send(last);
      if (clients.size === 1) void scan();
    },
  };
}
