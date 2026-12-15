import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, box, cyl, glow, group, mesh, sign } from './kit';
import { colors, providers, spots } from './model';

// Bake static timber, needles and trim into one draw per material family.
function bake(root: T.Group) {
  const batches = new Map<string, T.BufferGeometry[]>();
  for (const child of [...root.children]) {
    if (!(child instanceof T.Mesh) || child.material.map) continue;
    child.updateMatrix();
    const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry;
    geo.applyMatrix4(child.matrix);
    const tint = child.material.color;
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i=0;i<colors.length;i+=3) tint.toArray(colors,i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    const key = child.material.type;
    if (!batches.has(key)) batches.set(key,[]);
    batches.get(key)!.push(geo);
    root.remove(child);
  }
  for (const [key, items] of batches) {
    const paint = key === 'MeshBasicMaterial' ? new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}) : new T.MeshStandardMaterial({vertexColors:true});
    mesh(root,mergeGeometries(items),paint,0,0,0);
  }
}
function lamp(root: T.Group, color: string, x:number,y:number,z:number,power:number,range:number) {
  const light = new T.PointLight(color,power,range,1.6);
  light.position.set(x,y,z); root.add(light);
  return light;
}
export function lodge(scene: T.Scene) {
  const root = group(scene);
  const shell = group(root), roof = group(root), front = group(root);
  const lumber = '#643a32', oak = '#ad6744', edge = '#d9a766', gold = '#ffc662';
  const jewel = ['#ff5252','#ffce68','#65ffd7','#ff879b','#ffe99f'];
  scene.background = new T.Color('#223758');
  scene.fog = new T.FogExp2('#526792',0.009);
  scene.add(new T.HemisphereLight('#ffeaca','#b38db6',1.65));
  const sun = new T.DirectionalLight('#ffe2be',2.15);
  sun.position.set(8,19,7);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17});
  sun.shadow.mapSize.set(1024,1024); sun.shadow.normalBias=0.035;
  scene.add(sun);
  const snow = group(root);
  box(snow,'#92aaca',0,-0.85,0,96,1,96);
  for(let i=0;i<60;i++) {
    const a=i*2.4, r=16+((i*11)%15);
    const x=Math.sin(a)*r,z=Math.cos(a)*r,h=2+(i*17%7);
    ball(snow,'#d0e4ff',x,-0.45,z,2.8).scale.set(1.4,0.42,1.15);
    for(let j=0;j<3;j++) {
      const y=h*(0.27+j*0.22), radius=h*(0.33-j*0.067);
      cyl(snow,'#23525a',x,y,z,radius,h*0.52,0.03);
      cyl(snow,'#accbe3',x,y+0.36,z,radius*0.91,h*0.47,0.04);
    }
  }
  for (const x of [-11,-4,4,11]) {
    cyl(snow,lumber,x,1.2,-11,0.09,2.8); box(snow,glow('#ffdc93'),x,2.7,-11,0.48,0.75,0.48);
    cyl(snow,'#445166',x,3.23,-11,0.55,0.42,0);
  }
  bake(snow);
  const flakes = new Float32Array(3100*3);
  for(let i=0;i<flakes.length;i+=3) {
    const a=i*2.39, r=1.03+Math.random()*1.7;
    flakes[i]=Math.sin(a)*r*17; flakes[i+1]=Math.random()*15; flakes[i+2]=Math.cos(a)*r*13;
  }
  const field = new T.BufferGeometry();
  field.setAttribute('position',new T.BufferAttribute(flakes,3));
  root.add(new T.Points(field,new T.PointsMaterial({size:0.085,color:0xf3fbff})));

  box(shell,lumber,0,-0.29,0,26.6,0.5,17.3);
  for(let i=0;i<36;i++){
    const offset=(i%3)*2.2;
    for(let j=-1;j<4;j++){
      const a=Math.max(-13,-13+6.6*j+offset),b=Math.min(13,-13+6.6*(j+1)+offset);
      if(b>a) box(shell,['#ae6543','#bc784e','#b36f45','#c98956'][(i*7+j+4)%4]!, (a+b)/2,-0.035,-8.25+i*0.468,b-a-0.018,0.07,0.453);
    }
  }
  // Repeating woven inlay and central runner.
  for(const [w,d,c,y] of [[7.6,11,'#521e35',0.01],[7.36,10.76,'#dbab61',0.023],[7.21,10.61,'#9d3440',0.036]] as const)
    box(shell,c,0,y,2.5,w,0.016,d);
  for (const side of [-1,1]) for(let i=0;i<21;i++) box(shell,'#e4ad63',side*3.39,0.05,-2.42+i*0.49,0.18,0.009,0.18).rotation.y=Math.PI/4;
  const panes = group(root,0,0,0,'window');
  const glass = new T.MeshBasicMaterial({color:'#85ccff',transparent:true,opacity:0.15,depthWrite:false});
  for(const side of [-1,1]){
    const frame = group(root,side*13,0,0,'window'); frame.rotation.y=-side*Math.PI/2;
    box(frame,'#215054',0,0.52,0,17,1.04,0.24);
    box(frame,lumber,0,1.12,0,17,0.18,0.35);
    for(let i=0;i<=6;i++) box(frame,lumber,-8.4+i*2.8,3,0,0.18,6,0.29);
    box(frame,'#f5dfb3',0,4.9,0,17,0.1,0.16);
    box(frame,lumber,0,5.92,0,17,0.25,0.35);
    bake(frame);
    box(frame,glass,0,3.5,0,16.8,4.7,0.05);
    if(side===1) frame.name='east'; else frame.name='west';
  }
  box(panes,glass,0,3.5,-8.4,26,4.8,0.07);
  box(shell,'#14484b',0,0.73,-8.45,26,1.46,0.28);
  for(let i=0;i<=12;i++){
    const x=-12.96+i*2.16;
    box(shell,lumber,x,3,-8.31,0.14,6,0.25);
    box(shell,'#e6f5ff',x,1.45,-8.12,2.1,0.12,0.32);
  }
  box(shell,lumber,0,4.65,-8.36,26,0.16,0.22);
  box(shell,lumber,0,5.95,-8.35,26,0.28,0.45);
  for(const [i,name] of providers.entries()){
    const x=(i-1)*8.5;
    box(shell,'#174348',x,0.009,-5.7,8.28,0.018,4.25);
    box(shell,colors[name],x,0.023,-3.63,8.26,0.025,0.075);
    sign(root,name.toUpperCase(),colors[name],x,3.68,-7.99,4.25,0.86);
    lamp(root,colors[name],x,3,-6.5,5,6);
    for(const side of [-1,1]) box(shell,oak,x+side*4.18,2.3,-7.7,0.24,4.6,0.32);
    box(roof,lumber,x,4.66,-6.68,8.47,0.17,3.52);
    box(roof,edge,x,4.55,-4.96,8.45,0.18,0.18);
    for(let j=0;j<25;j++){
      const px=x-4+j/3, y=4.47-0.52*Math.abs(Math.sin(j*Math.PI/12));
      ball(shell,glow(jewel[j%5]!),px,y,-4.92,0.083);
      box(shell,'#214139',px,y+0.1,-4.92,0.36,0.055,0.055);
    }
  }
  for(const z of [-8,-4,0,4,8]) for(const side of [-1,1]){
    box(roof,oak,side*6.6,7.45,z,13.7,0.34,0.32).rotation.z=-side*0.245;
    box(roof,lumber,side*12.9,3,z,0.3,6,0.3);
    box(roof,glow('#ffe195'),side*6.6,7.23,z,13.5,0.06,0.06).rotation.z=-side*0.245;
  }
  for(const side of [-1,1]){
    box(roof,'#864c36',side*7.4,7.65,0,11.65,0.2,17).rotation.z=-side*0.245;
    box(roof,'#5c9cb7',side*0.88,9,0,1.8,0.15,17).rotation.z=-side*0.245;
    box(front,'#174348',side*7.2,2.8,8.42,11.55,5.6,0.23);
    box(shell,oak,side*1.4,2.2,8.39,0.3,4.4,0.32);
  }
  box(shell,lumber,0,4.45,8.4,3.17,0.3,0.4);
  box(root,glass,0,3.84,8.4,2.66,0.79,0.1).material = glass;
  const door = group(root,-1.3,0,8.37,'door');
  box(door,'#8a2833',1.3,1.7,0,2.6,3.4,0.19);
  box(door,'#ecc37c',1.3,1.8,0.1,2.22,2.8,0.04);
  box(door,'#366872',1.3,1.8,0.13,2.1,2.68,0.04);
  ball(door,gold,2.35,1.6,-0.16,0.1);
  sign(root,'WELCOME','#ffe3a9',0,0.075,7.35,2.6,0.81).rotation.x=-Math.PI/2;
  bake(roof); bake(front); bake(shell);
  const tree = group(root,spots.tree.x,0,spots.tree.z,'tree');
  cyl(tree,lumber,0,0.65,0,0.33,1.3);
  const lights: T.MeshBasicMaterial[] = jewel.map(glow);
  for(let j=0;j<5;j++){
    const r=1.95-j*0.315;
    cyl(tree,j%2?'#087456':'#075943',0,1.62+j*0.83,0,r,2.22,0.03);
    for(let i=0;i<26;i++){
      const a=i*2.4+j, f=(i%7)*0.048, size=r*(1-f);
      const x=size*Math.sin(a), z=size*Math.cos(a), y=0.56+j*0.83+f*2.22;
      if(i%3===0) ball(tree,i%2?'#f9ba3e':'#d52f49',x,y,z,0.14);
      else ball(tree,lights[i%5]!,x,y,z,0.076).castShadow=false;
    }
  }
  const star = new T.Shape();
  for(let j=0;j<=10;j++) {
    const a=j*Math.PI/5,r=j%2?0.24:0.55;
    star[j?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a));
  }
  const topper=mesh(tree,new T.ExtrudeGeometry(star,{depth:0.11,bevelSize:0.03,bevelThickness:0.035}),glow('#ffdd67'),0,6.12,0);
  for(let i=0;i<9;i++){
    const a=i*2.4,x=1.8*Math.sin(a),z=1.8*Math.cos(a),h=0.35+i%3*0.14;
    box(tree,['#bb213e','#2a8076','#fcac49'][i%3]!,x,h/2,z,0.64,h,0.6);
    box(tree,'#ffe4a5',x,h/2,z,0.12,h+0.035,0.64); box(tree,'#ffe4a5',x,h+0.01,z,0.68,0.045,0.14);
  }
  const fairy=lamp(root,'#ffad42',-1,3.4,1.85,22,7);
  const splat=group(root,-12.83,3,0);
  for(let i=0;i<12;i++) ball(splat,'#e0f7ff',0,Math.sin(i*2.4)*i*0.06,Math.cos(i*2.4)*i*0.06,i?0.13:0.52).scale.x=0.15;
  const puff=group(root,0,0,7.9);
  for(let j=0;j<15;j++) ball(puff,'#def8ff',Math.sin(j*2.3),Math.random()*1.3,Math.cos(j)*0.5,0.09);
  return { root, tick(t:number, dt:number, eye:T.Vector3, walk:boolean, entering:boolean, reduced:boolean, pattern:number, hit:number) {
    roof.visible=walk; front.visible=walk;
    door.rotation.y=T.MathUtils.damp(door.rotation.y,entering?1.48:0,reduced?100:6,dt);
    puff.visible=entering && !reduced; puff.position.y=(t*1.3)%1;
    for(const node of root.children) if(node.name==='east'||node.name==='west') node.visible=walk||Math.abs(eye.x)<12||((node.name==='east')!==(eye.x>0));
    if(!reduced){
      for(let i=1;i<flakes.length;i+=3) flakes[i]=(flakes[i]!+15-dt*1.6)%15;
      field.attributes.position!.needsUpdate=true;
      topper.rotation.y=Math.sin(t)*0.36;
      fairy.intensity=22+4*Math.sin(t*2);
    }
    lights.forEach((m,i)=>m.color.set(jewel[(pattern+i)%5]!).multiplyScalar(reduced?1:0.76+0.24*Math.sin(t*(2+pattern%3)+i)));
    const age=Math.min(t-hit,t%20);
    splat.visible=age<2.1&&!reduced;
    splat.scale.setScalar(Math.min(1,age*6)*Math.min(1,Math.max(0,2.1-age)));
    splat.position.y=3-age*0.32;
  }};
}
