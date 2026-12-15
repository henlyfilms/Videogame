import { useEffect, useRef, useState } from 'react';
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

const sandbox = new URLSearchParams(location.search).get('sandbox') === 'hq';
function saved(key:string, initial:string) {
  try { return localStorage.getItem('lodge:'+key) ?? initial; } catch { return initial; }
}
export function App(){
  const host=useRef<HTMLDivElement>(null), view=useRef<OfficeView>();
  const [sessions,setSessions]=useState<Session[]>([]);
  const [online,connect]=useState(false),[walk,setWalk]=useState(false),[cabinet,open]=useState(false),[playing,play]=useState(false);
  const [pauseAt,pause]=useState<'pool'|'tub'|null>(null);
  const [selected,inspect]=useState(''),[settings,configure]=useState(false);
  const [template,setTemplate]=useState(()=>saved('url',defaultTemplate)),[quips,setQuips]=useState(()=>saved('quips','yes')==='yes');
  const [plan,setPlan]=useState(false);
  const switchView=()=>setPlan(v=>!v);
  const [page,setPage]=useState(0);
  const mode=useAudioMode(s=>s.mode);
  useEffect(()=>{
    try {localStorage.setItem('lodge:url',template);localStorage.setItem('lodge:quips',quips?'yes':'no');}catch{ /* storage blocked */ }
  },[template,quips]);
  useEffect(()=>{
    if(sandbox)return;
    let closed=false, timer=0, socket:WebSocket;
    function subscribe(){
      const host=location.port==='5173'||location.port==='4173'?location.hostname+':8787':location.host;
      socket=new WebSocket((location.protocol==='https:'?'wss':'ws')+'://'+host+'/hq-agents');
      socket.onmessage=e=>{connect(true);setSessions(JSON.parse(e.data));};
      socket.onclose=()=>{if(!closed){connect(false);setSessions([]);timer=window.setTimeout(subscribe,5000);}};
    }
    timer=window.setTimeout(subscribe,60);
    return ()=>{closed=true;clearTimeout(timer);socket?.close();};
  },[]);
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
  const pages=Math.max(1,...['claude','gemini','codex'].map(p=>Math.ceil(live.filter(a=>a.provider===p).length/3)));
  const visible=['claude','gemini','codex'].flatMap(p=>{
    const group=live.filter(a=>a.provider===p),start=(page%Math.max(1,Math.ceil(group.length/3)))*3;
    return group.slice(start,start+3);
  });
  const current:OfficeState={desks:desks(visible),walk,quips,suspended:cabinet,pauseAt};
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
      if(e.code==='KeyV')toggle();
      if(e.code==='Escape'){configure(false);choose('');}
    }
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[cabinet]);
  return <main className="lodge">
    <div className="lodge-world" ref={host}/>
    <header className="lodge-bar">
      <div className="lodge-brand"><span aria-hidden>✳</span><div>Marion HQ<small>{sandbox?'SANDBOX':online?'LIVE OFFICE':'CONNECTING'}</small></div></div>
      <nav>
        <button onClick={()=>choose('')}>Overview</button>
        <button onClick={switchView}>{plan?'3D':'2D'}</button>
        <button onClick={toggle}>{walk?'Overseer':'Player'} <kbd>V</kbd></button>
        <button onClick={()=>choose('arcade')}>Game library</button>
        <AudioToggle compact/>
        <button onClick={()=>configure(true)}>Settings</button>
      </nav>
    </header>
    <footer className="lodge-info">
      <b>{sandbox?'Demo':online?'Live':'Offline'} · {live.filter(a=>a.status==='working').length} working · {live.filter(a=>a.status==='paused').length} resting</b>
      {pages>1&&<button onClick={()=>setPage((page+1)%pages)}>Desks {page%pages+1}/{pages} ›</button>}
      <span>{plan?(walk?'WASD move · E use':'Choose a desk or activity'):walk?'WASD move · Drag to look · C camera · Space jump · E use':'Drag to orbit · Shift-drag to pan · Scroll to zoom'}</span>
      <a href={sandbox?'/':'/?sandbox=hq'}>{sandbox?'Leave sandbox':'HQ Sandbox'}</a>
    </footer>
    {sandbox&&<Sandbox setSessions={setSessions} pauseAt={pause} interact={choose} toggleWalk={toggle} toggleView={switchView} enable2d/>}
    {agent&&<Inspector agent={agent} template={template} onClose={()=>choose('')}/>}
    {settings&&<OfficeSettings {...{template,setTemplate,quips,setQuips}} onClose={()=>configure(false)}/>}
    {cabinet&&<Cabinet onClose={()=>{open(false);choose('');}} onPlaying={play}/>}
  </main>;
}
