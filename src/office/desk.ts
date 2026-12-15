import * as T from 'three';
import { box, cyl, group, mesh, sign } from './kit';
import { colors, type Desk } from './model';

export function buildDesk(parent: T.Group, d: Desk) {
  const root = group(parent, d.x, 0, d.z, d.key);
  const accent = colors[d.provider], iron = '#283437', brass = '#b98b54';
  box(root, '#905337', 0,.85,0, 2.36,.14,1.12);
  for (const x of [-.98,.98]) {
    box(root, iron,x,.41,0,.085,.78,.83);
    box(root, brass,x,.055,0,.13,.055,.92);
  }
  box(root, '#663b2e',0,.7,-.41,2,.2,.08);
  cyl(root, iron,0,.09,.94,.27,.08);
  cyl(root, brass,0,.28,.94,.055,.34);
  box(root, accent,0,.49,.94,.59,.13,.48);
  box(root, iron,0,.68,1.15,.43,.37,.07);
  box(root, accent,0,.84,1.16,.58,.25,.1);
  box(root, iron,0,.946,-.21,.49,.052,.29);
  box(root, brass,0,1.14,-.23,.10,.4,.08);
  const panel = group(root,0,1.58,-.23);
  panel.rotation.x = -.1;
  box(panel, iron,0,0,0,1.36,.81,.09);
  const canvas = document.createElement('canvas');
  canvas.width = 768; canvas.height = 432;
  const ctx = canvas.getContext('2d')!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  mesh(panel,new T.PlaneGeometry(1.29,.73),new T.MeshBasicMaterial({map,toneMapped:false}),0,0,.047);
  box(root, iron,0,.942,.26,.74,.044,.26);
  const keys = new T.InstancedMesh(new T.BoxGeometry(.051,.015,.048),new T.MeshStandardMaterial({color:'#d4bda6'}),30);
  for (let i=0;i<30;i++) keys.setMatrixAt(i,new T.Matrix4().makeTranslation((i%10-4.5)*.068,.971,.18+Math.floor(i/10)*.071));
  root.add(keys);
  const mouse = mesh(root,new T.SphereGeometry(.085,12,8),accent,.52,.95,.25);
  mouse.scale.set(.8,.52,1.24);
  cyl(root, brass,-.92,.95,-.24,.14,.055);
  cyl(root, brass,-.92,1.18,-.24,.022,.42);
  cyl(root, accent,-.92,1.42,-.24,.18,.16,.08);
  cyl(root,'#fff2b7',-.92,1.338,-.24,.159,.012);
  cyl(root,'#fff0c7',.93,1.032,.17,.099,.22);
  cyl(root,'#583b30',.93,1.145,.17,.082,.005);
  mesh(root,new T.TorusGeometry(.068,.018,8,16), '#fff0c7',1.035,1.035,.17);
  sign(root,'o_o',accent,.93,1.032,.267,.135,.06);
  let badge = sign(root,d.name,accent,.68,.847,.561,.78,.123);
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(.034,8,6),new T.MeshBasicMaterial(),19);
  const wire: T.Vector3[] = [];
  for (let i=0;i<19;i++) {
    const point = new T.Vector3(-1.13+i*.064,.85-.089*Math.abs(Math.sin(i*Math.PI/9)),.575);
    wire.push(point);
    bulbs.setMatrixAt(i,new T.Matrix4().makeTranslation(point.x,point.y,point.z));
    bulbs.setColorAt(i,new T.Color(['#e75f53','#ffd680','#73b48f'][i%3]));
  }
  root.add(bulbs,new T.Line(new T.BufferGeometry().setFromPoints(wire),new T.LineBasicMaterial({color:'#244c3b'})));
  let previous = '', name = d.name;
  function update(next: Desk) {
    if (name !== next.name) {
      name = next.name;
      root.remove(badge);
      badge.geometry.dispose();
      (badge.material as T.MeshBasicMaterial).map?.dispose();
      badge.material.dispose();
      badge = sign(root,name,accent,.68,.847,.561,.78,.123);
    }
    const lines = (next.agent?.liveOutput ?? []).slice(-7).flatMap(line => line.split(/\r?\n/)).flatMap(line => line.match(/.{1,48}/gu) ?? ['']).slice(-7);
    const status = next.agent?.status ?? 'vacant';
    const fingerprint = JSON.stringify([name,status,lines]);
    if (previous === fingerprint) return;
    previous = fingerprint;
    ctx.fillStyle = '#102729'; ctx.fillRect(0,0,768,432);
    ctx.fillStyle = accent; ctx.fillRect(0,0,768,76);
    ctx.fillStyle = '#18282a'; ctx.font = 'bold 36px system-ui'; ctx.fillText(name,24,51,490);
    ctx.font = 'bold 22px monospace'; ctx.textAlign = 'right'; ctx.fillText(status.toUpperCase(),744,48); ctx.textAlign = 'left';
    ctx.font = '24px monospace'; ctx.fillStyle = '#edf4e4';
    lines.forEach((line,i) => ctx.fillText(line,24,127+i*43,720));
    map.needsUpdate = true;
  }
  update(d);
  return {root,update};
}
