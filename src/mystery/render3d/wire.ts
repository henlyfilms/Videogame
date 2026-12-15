import * as T from 'three';
import { collisionLines } from '../client/wire';
import type { FrameData } from '../render2d/renderer';

export class DebugLines {
  private pos=new T.BufferAttribute(new Float32Array(60000*3),3).setUsage(T.DynamicDrawUsage);
  private tint=new T.BufferAttribute(new Float32Array(this.pos.array.length),3).setUsage(T.DynamicDrawUsage);
  private geometry=new T.BufferGeometry().setAttribute('position',this.pos).setAttribute('color',this.tint);
  private material=new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:0.84,depthTest:false,depthWrite:false});
  mesh=new T.LineSegments(this.geometry,this.material);
  constructor(){
    this.mesh.renderOrder=300;
    this.mesh.frustumCulled=false;
  }
  update(f:FrameData){
    let i=0;
    const c=new T.Color();
    collisionLines(f,(x,y,z,u,v,w,color)=>{
      if(i+2>this.pos.count)return;
      c.setHex(color);
      this.pos.setXYZ(i,x,z,y);this.pos.setXYZ(i+1,u,w,v);
      this.tint.setXYZ(i,c.r,c.g,c.b);this.tint.setXYZ(i+1,c.r,c.g,c.b);
      i+=2;
    });
    this.geometry.setDrawRange(0,i);
    this.pos.needsUpdate=this.tint.needsUpdate=true;
  }
  dispose(){this.geometry.dispose();this.material.dispose();this.mesh.removeFromParent();}
}
