import * as T from 'three';

export function group(parent: T.Object3D, x = 0, y = 0, z = 0, pick?: string) {
  const node = new T.Group();
  node.position.set(x, y, z);
  if (pick) node.userData.pick = pick;
  parent.add(node);
  return node;
}
type Paint = string | T.Material;
export function mesh(p: T.Object3D, geometry: T.BufferGeometry, paint: Paint, x: number, y: number, z: number) {
  const m = new T.Mesh(geometry, typeof paint === 'string' ? new T.MeshStandardMaterial({color: paint, roughness: 0.77}) : paint);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  p.add(m);
  return m;
}
export const box = (p: T.Object3D, c: Paint, x: number, y: number, z: number, w: number, h: number, d: number) => mesh(p, new T.BoxGeometry(w,h,d), c,x,y,z);
export const ball = (p: T.Object3D, c: Paint, x: number, y: number, z: number, r: number) => mesh(p, new T.SphereGeometry(r,12,8),c,x,y,z);
export const cyl = (p: T.Object3D, c: Paint, x: number, y: number, z: number, r: number, h: number, top = r) => mesh(p, new T.CylinderGeometry(top,r,h,24),c,x,y,z);
export const glow = (color: string) => new T.MeshBasicMaterial({ color, toneMapped:false });
export function sign(p: T.Object3D, text: string, color: string, x: number, y: number, z: number, w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512*h/w);
  const g = c.getContext('2d')!;
  g.fillStyle = '#122b31'; g.fillRect(0,0,c.width,c.height);
  g.strokeStyle = g.fillStyle = color; g.lineWidth = 5; g.strokeRect(5,5,502,c.height-10);
  g.font = '900 '+Math.floor(c.height*0.65)+'px system-ui';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text,256,c.height/2,470);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map, toneMapped:false}),x,y,z);
}
