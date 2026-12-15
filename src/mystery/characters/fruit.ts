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
