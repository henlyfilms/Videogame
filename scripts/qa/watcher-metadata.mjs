// node --import tsx scripts/qa/watcher-metadata.mjs
// Never log a transcript, identifier, title, path, exception or the original payload.
import { EventEmitter } from 'node:events';
import { createWatcher } from '../../server/agentWatcher.ts';
const client = Object.assign(new EventEmitter(), {
  OPEN: 1, readyState: 1, bufferedAmount: 0,
  send(data) {
    this.emit('close');
    const sessions = JSON.parse(data);
    for (const provider of ['claude','codex','gemini']) {
      const rows = sessions.filter(s => s.provider === provider);
      const valid = rows.filter(s => s.liveOutput.length && s.effort !== 'Default' &&
        /^(?:Claude (?:Opus|Sonnet|Haiku|Fable)|Gemini [0-9]|GPT-[0-9]|o\d)[a-zA-Z0-9 .-]{0,34}$/.test(s.model));
      console.log({provider, count:rows.length, withOutput:rows.filter(s=>s.liveOutput.length).length,
        withModelAndEffort:valid.length, sample:valid.slice(0,1).map(({status,model,effort,liveOutput})=>({status,model,effort,lineCount:liveOutput.length}))});
      if (!valid.length) process.exitCode = 1;
    }
  },
});
createWatcher().subscribe(client);
