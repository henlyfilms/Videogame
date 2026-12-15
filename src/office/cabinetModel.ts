import * as T from 'three';
import { ball, box, cyl, glow, group, mesh } from './kit';
import { spots } from './model';

function artwork(kind: 'screen' | 'marquee' | 'side' | 'kick') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = kind === 'marquee' ? 104 : kind === 'side' ? 768 : 288;
  const ctx = canvas.getContext('2d')!;
  const h = canvas.height;
  const sky = ctx.createLinearGradient(0, 0, 512, h);
  sky.addColorStop(0, '#111634');
  sky.addColorStop(.55, '#372050');
  sky.addColorStop(1, '#12122c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, h);
  for (let i = 1; i < 90; i++) {
    ctx.fillStyle = i % 4 ? '#807ba3' : '#fff2bc';
    ctx.fillRect((i * 137) % 508, (i * i * 19) % h, i % 5 + 1, 2);
  }
  function berry(x: number, y: number, size: number, color: string) {
    const sprite = ['    ll  ', '   lll  ', '  bbbbl ', ' bwbbbbb', ' bbbebeb', '  bbbbb ', '   bbb  '];
    sprite.forEach((row, j) => [...row].forEach((p, i) => {
      if (p === ' ') return;
      ctx.fillStyle = p === 'l' ? '#70e1a4' : p === 'w' ? '#ffe6cb' : p === 'e' ? '#261736' : color;
      ctx.fillRect(x + size * i, y + size * j, size, size);
    }));
  }
  function title(value: string, y: number, size: number, color: string) {
    ctx.textAlign = 'center';
    ctx.font = '900 ' + size + 'px monospace';
    ctx.fillStyle = color;
    ctx.fillText(value, 256, y, 480);
  }
  if (kind === 'screen') {
    title('M A R I O N', 52, 46, '#f7bc88');
    title('SELECT YOUR BERRY', 85, 17, '#9be7d7');
    ['#ff6070', '#ab7fff', '#e99d4f', '#669fff'].forEach((c,i) => berry(58+i*105,102,9,c));
    ctx.fillStyle = '#385a62';
    ctx.fillRect(89, 199, 334, 50);
    title('▶ START GAME', 236, 34, '#fff4c2');
    for (let y=0; y<h; y+=4) {
      ctx.fillStyle = 'rgba(8,12,31,.16)';
      ctx.fillRect(0,y,512,1);
    }
  } else if (kind === 'marquee') {
    title('M A R I O N', 79, 82, '#ef5389');
    title('M A R I O N', 74, 82, '#ffdb87');
  } else {
    for (let i=0; i<4; i++) {
      ctx.beginPath();
      ctx.ellipse(252,h*.51,220-i*8,h*.14,-.61,0,2*Math.PI);
      ctx.strokeStyle = ['#ffbb73','#e96594','#ad5bc3','#7ee7de'][i]!;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    berry(118,h*.5-118,34,'#f16c96');
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map, toneMapped:false});
}

export function buildCabinet(parent: T.Group): void {
  const g = group(parent, spots.arcade.x, 0, spots.arcade.z, 'arcade');
  const shell = '#23203b', trim = '#b44d78';
  const profile = new T.Shape();
  // Cross section drawn in negative Z / Y, then rotated onto the X axis.
  const outline = [[.73,.04],[-.55,.04],[-.55,1.34],[-.74,1.43],[-.74,1.63],[-.29,1.76],[.02,2.85],[-.40,2.99],[-.48,3.42],[.73,3.42]];
  outline.forEach(([u,v],i) => i ? profile.lineTo(u!,v!) : profile.moveTo(u!,v!));
  profile.closePath();
  const body = new T.ExtrudeGeometry(profile,{depth:1.78,bevelEnabled:false});
  mesh(g,body,shell,-.89,0,0).rotation.y = Math.PI/2;
  const sideArt = artwork('side');
  for (const side of [-1,1]) {
    const cheek = new T.ExtrudeGeometry(profile,{depth:.035,bevelEnabled:false});
    mesh(g,cheek,trim,side<0 ? -.925 : .89,0,0).rotation.y = Math.PI/2;
    mesh(g,new T.PlaneGeometry(.74,2.94),sideArt,side*.926,1.76,-.32).rotation.y = side*Math.PI/2;
  }
  const crt = group(g,0,2.3,.19);
  crt.rotation.x = -.28;
  box(crt,'#10101d',0,0,0,1.63,1.06,.12);
  mesh(crt,new T.PlaneGeometry(1.44,.83),artwork('screen'),0,.02,.063);
  const hood = group(g,0,3.20,.46);
  hood.rotation.x=.16;
  box(hood,'#251a33',0,0,0,1.78,.45,.12);
  mesh(hood,new T.PlaneGeometry(1.68,.34),artwork('marquee'),0,0,.063);
  for (const y of [-.2,.2]) box(hood,glow('#fbb76f'),0,y,.065,1.69,.018,.012);
  box(g,'#38283d',0,1.64,.50,1.78,.09,.49);
  for (const x of [-.43,.42]) {
    cyl(g,'#161624',x-.14,1.70,.48,.085,.025);
    cyl(g,'#b6b2c5',x-.14,1.78,.48,.026,.16);
    ball(g,'#fa344d',x-.14,1.87,.48,.077).scale.y=1.36;
    for (let b=0;b<3;b++) cyl(g,['#fe5d76','#ffbf67','#70dad8'][b]!,x+.035+b*.115,1.71,.51-(b%2)*.08,.047,.045);
    box(g,'#121320',x,.98,.567,.40,.49,.04);
    box(g,glow('#ed765e'),x,1.10,.596,.17,.064,.023);
    box(g,'#676071',x,.91,.60,.18,.10,.027);
    box(g,'#141323',x,.925,.62,.12,.047,.016);
    for (let i=0;i<4;i++) box(g,'#0b0c17',x,2.975,.39+i*.017,.28,.014,.016);
  }
  mesh(g,new T.PlaneGeometry(1.47,.52),artwork('kick'),0,.41,.554);
  box(g,'#151321',0,.07,0,1.77,.14,1.39);
}
