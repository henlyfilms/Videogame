import { getMap } from '../../src/mystery/core/maps';
import { beamMist, hazeAt } from '../../src/mystery/core/haze';
it('scatters a beam entering a cold exterior and keeps the lobby clear',()=>{
  const m=getMap('express'),deck=m.def.rooms.find(r=>r.outdoor)!;
  const [x,y]=deck.rect,inside={x:x+1,y:y+1},outside={x:x-3,y:y+1};
  expect(hazeAt(m,inside)).toBeGreaterThan(0.6);
  expect(beamMist(m,outside,0,6)).toBeGreaterThanOrEqual(hazeAt(m,inside));
  expect(hazeAt(getMap('lobby'),inside)).toBe(0);
});
