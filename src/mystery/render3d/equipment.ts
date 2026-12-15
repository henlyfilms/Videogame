import * as T from 'three';
import { paletteColor } from '../characters/catalog';
import type { DrawPlayer, FrameData } from '../render2d/renderer';
import type { Held } from '../characters/rig3d';

export function equipped(f:FrameData,p:DrawPlayer):Held {
  if(p.ghost)return null;
  if(p.hasGun)return f.gear?.sheriffWeapon==='plasma'?'plasma':f.gear?.sheriffWeapon==='taser'?'taser':'gun';
  if(p.role==='murderer')return f.gear?.murdererWeapon==='bat'?'bat':'knife';
  return f.night&&p.flashlight!==undefined?'flashlight':null;
}
function disposeTree(root:T.Object3D) {
  root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose();}});
  root.clear();
}

export class Hands {
  private scene=new T.Scene();
  private camera=new T.PerspectiveCamera(60,1,0.01,5);
  private right=new T.Group();
  private left=new T.Group();
  private thumb=new T.Group();
  private flash=new T.PointLight('#ffd773',0,1);
  private lens=new T.MeshBasicMaterial();
  private signature='';
  private yaw=0;
  private sway=0;
  private lift=0;
  private clicked=0;
  private on=false;
  constructor(){
    this.scene.add(this.right,this.left,new T.HemisphereLight('#fff9e6','#c7beca',1.9),this.flash);
    const key=new T.DirectionalLight('#fff1cd',2);key.position.set(2,5,1);this.scene.add(key);
  }
  private build(p:DrawPlayer,held:Held){
    disposeTree(this.left);disposeTree(this.right);
    this.thumb=new T.Group();this.right.add(this.thumb);
    const pal=paletteColor(p.cosmetics.color);
    const piece=(parent:T.Object3D,geo:T.BufferGeometry,color:string|T.Material,x:number,y:number,z:number)=>{
      const m=new T.Mesh(geo,typeof color==='string'?new T.MeshToonMaterial({color}):color);
      m.position.set(x,y,z);parent.add(m);return m;
    };
    for(const sign of [-1,1]){
      const hand=sign<0?this.left:this.right;
      const arm=piece(hand,new T.CapsuleGeometry(0.062,0.36,6,16),pal.dark,sign*0.055,-0.092,0.155);
      arm.rotation.set(1.12,0,sign*0.34);
      piece(hand,new T.SphereGeometry(0.087,20,14),pal.hex,0,0,0).scale.set(0.9,1,1.1);
      piece(hand,new T.CylinderGeometry(0.074,0.078,0.046,20),'#ffe4ac',sign*0.022,-0.046,0.087).rotation.x=1.12;
      for(let j=0;j<3;j++)piece(hand,new T.SphereGeometry(0.029,12,8),pal.hex,-sign*0.035,0.042-j*0.036,-0.058).scale.x=1.4;
      piece(sign===1?this.thumb:hand,new T.SphereGeometry(0.039,14,10),pal.light,-sign*0.06,0.042,0.01).scale.z=1.36;
    }
    const tube=(r:number,h:number,z:number,c:string|T.Material,y=0.067)=>{
      const m=piece(this.right,new T.CylinderGeometry(r,r,h,20),c,0,y,z);
      m.rotation.x=Math.PI/2;return m;
    };
    const block=(w:number,h:number,d:number,x:number,y:number,z:number,c:string)=>piece(this.right,new T.BoxGeometry(w,h,d),c,x,y,z);
    const iron='#243142',steel='#91b3c7';
    if(held==='flashlight'){
      tube(0.053,0.39,-0.08,iron);tube(0.08,0.095,-0.27,'#ffb931');
      for(let i=0;i<5;i++)tube(0.056,0.012,0.076-i*0.029,'#465774');
      tube(0.067,0.018,-0.33,this.lens);tube(0.061,0.036,-0.17,'#f9c646');
      block(0.044,0.02,0.038,-0.013,0.123,0,'#e65336');
    }else if(held==='knife'||held==='bat'){
      const bat=held==='bat';
      const stick=piece(this.right,new T.CylinderGeometry(bat?0.078:0.028,0.026,bat?0.74:0.28,16),bat?'#ab6644':iron,0,bat?0.22:0,0);
      stick.rotation.x=-0.32;
      if(!bat){
        block(0.16,0.02,0.04,0,0.11,-0.034,'#f5b24f');
        const blade=piece(this.right,new T.ConeGeometry(0.066,0.4,4),steel,0,0.3,-0.092);
        blade.rotation.x=-0.32;blade.scale.z=0.34;
      }
    }else if(held){
      const accent=held==='plasma'?'#11dbee':held==='taser'?'#e4ef43':'#c87646';
      block(0.07,0.17,0.087,0,0.04,0,iron);
      block(0.096,0.098,0.29,0,0.127,-0.09,iron);
      tube(0.045,0.19,-0.29,steel,0.134);tube(0.054,0.02,-0.27,accent,0.134);
      for(const side of [-1,1]){
        block(0.014,0.04,0.19,side*0.05,0.126,-0.1,accent);
        if(held==='taser')block(0.021,0.027,0.14,side*0.045,0.16,-0.37,accent);
      }
    }
    this.lift=0.18;
  }
  render(renderer:T.WebGLRenderer,f:FrameData,p:DrawPlayer,aspect:number,yaw:number,dt:number,action:number,kind?:string){
    if(p.ghost)return;
    const held=equipped(f,p),key=held+'-'+p.cosmetics.color;
    if(key!==this.signature){this.build(p,held);this.signature=key;}
    const rm=f.reducedMotion;
    this.camera.aspect=aspect;this.camera.updateProjectionMatrix();
    this.sway=T.MathUtils.damp(this.sway,T.MathUtils.clamp((this.yaw-yaw)*0.35,-0.06,0.06),13,dt);this.yaw=yaw;
    this.lift=T.MathUtils.damp(this.lift,(p.landed??0)*0.3,14,dt);
    if(this.on!==!!p.flashlight){this.clicked=0.18;this.on=!!p.flashlight;}
    this.clicked=Math.max(0,this.clicked-dt);
    this.lens.color.set(this.on?'#fffbd7':'#223044');
    this.thumb.position.y=rm?0:Math.sin(this.clicked/0.18*Math.PI)*0.041;
    const swing=rm?0:Math.sin(Math.PI*action);
    const melee=held==='bat'||held==='knife';
    const bob=rm?0:Math.sin(f.t*(p.moving?12:2.1))*(p.moving?0.014:0.004);
    const offset=Math.min(0.29,0.2*aspect);
    this.right.position.set(offset+(rm?0:this.sway)-(melee?0.23*swing:0),-0.235+bob-(rm?0:this.lift),-0.52+(melee?-0.18:0.08)*swing);
    this.right.rotation.set(melee?-swing*1.4:0.34*swing,0.16,melee?swing*1.4:0.04);
    if (kind==='throw') {
      this.right.rotation.set(-1.6*swing,0.16,-0.28*swing);
      this.right.position.y+=0.16*swing;
    } else if (held==='bat') {
      this.right.rotation.z += (rm ? 0 : Math.sin(2*Math.PI*action))*1.24;
    }
    this.left.position.set(-offset,-0.264-bob,-0.49);this.left.rotation.y=-0.3;
    this.flash.position.copy(this.right.position);this.flash.position.z-=0.29;
    this.flash.intensity=held==='flashlight'&&this.on?0.12:!melee&&action>0.82?0.45:0;
    const auto=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(this.scene,this.camera);renderer.autoClear=auto;
  }
  dispose(){disposeTree(this.scene);this.lens.dispose();}
}

/** The unit cone points along local Y, with its tip at the origin. */
export function beam(){
  const geometry=new T.CylinderGeometry(1,0.015,1,40,1,true).translate(0,0.5,0);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{mist:{value:0},time:{value:0}},
    vertexShader: 'varying vec3 local; varying vec3 normalV; varying vec3 eye; void main(){local=position;normalV=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform float mist,time; varying vec3 local,normalV,eye; void main(){float along=clamp(local.y,0.,1.);float rim=smoothstep(0.,.42,abs(dot(normalize(normalV),normalize(eye))));float fade=smoothstep(.0,.09,along)*(1.-smoothstep(.15,1.,along));vec3 q=floor((local+vec3(0.,time*.015,0.))*143.);float dust=smoothstep(.989,1.,fract(sin(dot(q,vec3(12.98,78.23,39.13)))*43758.54));gl_FragColor=vec4(1.,.88,.60,rim*fade*(.035+.16*mist+.22*dust));}',
  });
  return new T.Mesh(geometry,material);
}
