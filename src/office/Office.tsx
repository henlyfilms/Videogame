import { useEffect, useRef, useState } from 'react';
import { UpdateButton } from '../ui/UpdateButton';
import { AudioToggle } from '../audio/AudioToggle';
import { useAudioMode } from '../audio/mode';
import { Cabinet } from '../arcade/Cabinet';
import { sfx } from '../mystery/audio/sfx';
import { music } from '../mystery/audio/music';
import { engine } from '../mystery/audio/engine';
import { desks, type Session, type OfficeState, type OfficeView } from './model';
import { defaultTemplate, Inspector, OfficeSettings } from './Inspector';
import { Sandbox } from './Sandbox';
import { mountPlan } from './floorplan';
import { mountOffice } from './view';
import './office.css';

export function watcherUrl(url: Pick<Location, 'protocol' | 'hostname' | 'port' | 'host'>) {
  if (url.protocol === 'app:' || url.protocol === 'file:') return 'ws://127.0.0.1:8787/hq-agents';
  const host = ['5173', '4173'].includes(url.port) ? url.hostname + ':8787' : url.host;
  return (url.protocol === 'https:' ? 'wss://' : 'ws://') + host + '/hq-agents';
}
function saved(key:string, initial:string) {
  try { return localStorage.getItem('lodge:'+key) ?? initial; } catch { return initial; }
}
export function App(){
  const host=useRef<HTMLDivElement>(null), view=useRef<OfficeView>();
  const [sandbox,setSandbox]=useState(()=>new URLSearchParams(location.search).get('sandbox')==='hq');
  const [crt,setCrt]=useState(()=>saved('crt','yes')==='yes');
  const [sessions,setSessions]=useState<Session[]>([]);
  const [online,connect]=useState(false),[walk,setWalk]=useState(false),[cabinet,open]=useState(false),[playing,play]=useState(false);
  const [pauseAt,pause]=useState<'pool'|'tub'|null>(null);
  const [selected,inspect]=useState(''),[settings,configure]=useState(false);
  const [template,setTemplate]=useState(()=>saved('url',defaultTemplate)),[quips,setQuips]=useState(()=>saved('quips','yes')==='yes');
  const [plan,setPlan]=useState(false);
  const switchView=()=>setPlan(v=>!v);
  const [page,setPage]=useState(0);
  function toggleSandbox() {
    const next=!sandbox;
    setSessions([]);connect(false);setPage(0);inspect('');pause(null);view.current?.focus('');
    if(location.protocol==='http:'||location.protocol==='https:'){
      const url=new URL(location.href);
      if(next)url.searchParams.set('sandbox','hq');else url.searchParams.delete('sandbox');
      history.replaceState(history.state,'',url);
    }
    setSandbox(next);
  }
  const mode=useAudioMode(s=>s.mode);
  useEffect(()=>{
    try {localStorage.setItem('lodge:crt',crt?'yes':'no');localStorage.setItem('lodge:url',template);localStorage.setItem('lodge:quips',quips?'yes':'no');}catch{ /* storage blocked */ }
  },[template,quips,crt]);
  useEffect(()=>{
    if(sandbox)return;
    let closed=false, timer=0, socket:WebSocket;
    function subscribe(){
      socket=new WebSocket(watcherUrl(location));
      socket.onmessage=e=>{if(!closed){connect(true);setSessions(JSON.parse(e.data));}};
      socket.onclose=()=>{if(!closed){connect(false);setSessions([]);timer=window.setTimeout(subscribe,5000);}};
    }
    timer=window.setTimeout(subscribe,60);
    return ()=>{closed=true;clearTimeout(timer);socket?.close();};
  },[sandbox]);
  useEffect(()=>{
    if(playing)return;
    function sync(){
      sfx.configure({muted:mode==='All Muted',volume:0.8,music:mode==='All On'?0.72:0});
      if(engine.ctx)music.play('hq-winter',0.65);
    }
    const gesture=(e:Event)=>{
      engine.unlock();sync();
      if(e.target instanceof Element&&e.target.closest('button,a,select'))sfx.play('ui.click');
    };
    sync();
    window.addEventListener('pointerdown',gesture,true);
    window.addEventListener('keydown',gesture,true);
    return ()=>{window.removeEventListener('pointerdown',gesture,true);window.removeEventListener('keydown',gesture,true);};
  },[mode,playing]);
  const live=sessions.filter(a=>a.status!=='absent');
  const agent=live.find(a=>a.id===selected);
  const pages=Math.max(1,...['claude','gemini','codex'].map(p=>Math.ceil(live.filter(a=>a.provider===p).length/6)));
  const visible=['claude','gemini','codex'].flatMap(p=>{
    const group=live.filter(a=>a.provider===p),start=(page%Math.max(1,Math.ceil(group.length/6)))*6;
    return group.slice(start,start+6);
  });
  const current:OfficeState={desks:desks(visible),walk,quips,suspended:cabinet||settings,pauseAt};
  const latest=useRef(current); latest.current=current;
  const pending=useRef(0);
  function choose(key:string) {
    view.current?.focus(key);
    const match=latest.current.desks.find(d=>d.key===key||d.agent?.id===key);
    inspect(match?.agent?.id??'');
    if(key==='arcade')pending.current=window.setTimeout(()=>open(true),matchMedia('(prefers-reduced-motion: reduce)').matches?0:680);
  }
  useEffect(()=>{
    const handle=(plan?mountPlan:mountOffice)(host.current!,latest.current,choose);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)host.current!.animate([{opacity:0.3},{opacity:1}],{duration:280});
    view.current=handle;
    return ()=>{clearTimeout(pending.current);handle.dispose();};
  },[plan]);
  useEffect(()=>view.current?.update(current));
  function toggle(){setWalk(v=>!v);inspect('');view.current?.focus('');}
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(cabinet||e.repeat||e.target instanceof HTMLInputElement)return;
      if(e.code==='KeyV'&&!settings){sfx.play('ui.click');toggle();}
      if(e.code==='Escape'){configure(false);choose('');}
    }
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[cabinet,settings]);
  return <main className="lodge" data-crt={crt}>
    <div className="lodge-world" ref={host}/>
    <header className="lodge-bar">
      <div className="lodge-brand"><i className="lodge-stripes" aria-hidden/><div><strong>Marion HQ</strong><small data-signal={sandbox?'demo':online?'on':'off'}>{sandbox?'Sandbox':online?'Live office':'Offline'}</small></div></div>
      <nav>
        <button onClick={()=>choose('')}>Overview</button>
        <button onClick={switchView}>{plan?'3D':'2D'}</button>
        <button onClick={toggle}>{walk?'Overseer':'Player'} <kbd>V</kbd></button>
        <button onClick={()=>choose('arcade')}>Game library</button>
        <AudioToggle compact/>
        <button onClick={()=>{inspect('');configure(v=>!v);}} aria-expanded={settings}>Settings</button>
        <UpdateButton/>
      </nav>
    </header>
    <footer className="lodge-info">
      <b className="lodge-counts">Working <strong>{String(live.filter(a=>a.status==='working').length).padStart(2,'0')}</strong><i/> Lounge <strong>{String(live.filter(a=>a.status==='paused').length).padStart(2,'0')}</strong></b>
      {pages>1&&<button onClick={()=>setPage((page+1)%pages)}>Desks {page%pages+1}/{pages} ›</button>}
      <span>{plan?(walk?'WASD move · E use':'Choose a desk or activity'):walk?'WASD move · Drag to look · C camera · Space jump · E use':'Drag to orbit · Shift-drag to pan · Scroll to zoom'}</span>
      <button onClick={toggleSandbox} aria-pressed={sandbox}>{sandbox?'Leave sandbox':'HQ Sandbox'}</button>
    </footer>
    {sandbox&&<Sandbox setSessions={setSessions} pauseAt={pause} interact={choose} toggleWalk={toggle} toggleView={switchView} enable2d/>}
    {agent&&<Inspector agent={agent} template={template} onClose={()=>choose('')}/>}
    {settings&&<OfficeSettings {...{template,setTemplate,quips,setQuips,crt,setCrt}} onClose={()=>configure(false)}/>}
    {cabinet&&<Cabinet onClose={()=>{open(false);choose('');}} onPlaying={play}/>}
  </main>;
}
