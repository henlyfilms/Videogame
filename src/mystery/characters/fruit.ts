export type FruitSkin = (ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,wrapped:boolean)=>void;
// Coordinates are the clipped body bounds in the painter or the full UV atlas.
export const kiwi: FruitSkin = (ctx,x,y,w,h,wrapped) => {
  ctx.save();
  ctx.translate(x+w/2,y+h*0.48);
  ctx.scale(w*(wrapped?0.22:0.47),h*0.46);
  for(let i=0;i<3;i++){
    ctx.fillStyle=['#81532ac4','#77bf4ecc','#dded9da6'][i]!;
    ctx.beginPath();ctx.arc(0,0,[1.17,0.96,0.56][i]!,0,Math.PI*2);ctx.fill();
  }
  for(let i=0;i<28;i++){
    ctx.rotate(Math.PI/14);
    ctx.fillStyle='#eef8ae9e';ctx.fillRect(-0.022,0.4,0.044,0.48);
    ctx.fillStyle='#332828';ctx.beginPath();ctx.ellipse(0,0.77,0.03,0.069,0,0,2*Math.PI);ctx.fill();
  }
  ctx.restore();
};

export const pineapple: FruitSkin = (ctx, x, y, w, h, wrapped) => {
  const step = w / (wrapped ? 12 : 4);
  const row = h / 10;
  ctx.save();
  ctx.lineWidth = row * 0.12;
  ctx.strokeStyle = '#74431a99';
  for (let j = -1; j < 11; j++) {
    for (let i = -1; i <= (wrapped ? 12 : 4); i++) {
      const cx = x + (i + (j & 1) / 2) * step;
      const cy = y + j * row;
      ctx.beginPath();
      ctx.moveTo(cx - step / 2, cy);
      ctx.lineTo(cx, cy + row);
      ctx.lineTo(cx + step / 2, cy);
      ctx.stroke();
      ctx.fillStyle = '#fff3a3a6';
      ctx.fillRect(cx - step * 0.08, cy, step * 0.16, row * 0.14);
    }
  }
  ctx.restore();
};

export const banana: FruitSkin = (ctx, x, y, w, h) => {
  ctx.save();
  ctx.fillStyle = '#754c31';
  ctx.fillRect(x, y, w * 1.3, h * 0.045);
  ctx.fillRect(x, y + h * 0.95, w * 1.3, h * 0.05);
  ctx.fillStyle = '#a5883f88';
  ctx.fillRect(x, y + h * 0.085, w * 1.3, h * 0.025);
  ctx.restore();
};
