import {landscape} from './landscape.js'
import {frontier} from './frontier.js'
import {quarry} from './quarry.js'
import {harbour} from './harbour.js'
import {emerald} from './emerald.js'
import {aerostat} from './aerostat.js'
import {winter} from './winter.js'
export const dimensions={5:[256,192],4:[320,128],2:[256,192],1:[288,160],0:[320,128],6:[320,144]}
export function createArena(w){
  const build={5:aerostat,4:emerald,2:harbour,1:quarry,0:frontier,6:winter}[w.region]
  build(landscape(w))
  // Min solid height is conservative at tunnel mouths; it can only skip
  // enclosed faces. Edited columns invalidate this acceleration structure.
  const {W,H,D,LAYER,data}=w
  w.terrain=new Uint8Array(LAYER)
  for(let i=0;i<LAYER;i++){
    let y=1
    while(y<H&&data[i+y*LAYER])y++
    w.terrain[i]=y
  }
  // Discard unanchored fragments created where two procedural cuts meet.
  const stack=[],marks=new Uint8Array(Math.ceil(data.length/8))
  const visit=i=>{
    if(data[i]&&!(marks[i>>3]&(1<<(i&7)))&&Math.floor(i/LAYER)>=w.terrain[i%LAYER]){
      marks[i>>3]|=1<<(i&7);stack.push(i)
    }
  }
  for(let i=0;i<LAYER;i++){
    const h=w.terrain[i]
    const end=Math.max(h,i%W?w.terrain[i-1]:1,i%W<W-1?w.terrain[i+1]:1,w.terrain[i-W]||1,w.terrain[i+W]||1)
    for(let j=h;j<end;j++)visit(i+j*LAYER)
  }
  while(stack.length){
    const i=stack.pop(),x=i%W,z=Math.floor(i/W)%D
    visit(i-LAYER);visit(i+LAYER)
    if(x)visit(i-1)
    if(x<W-1)visit(i+1)
    if(z)visit(i-W)
    if(z<D-1)visit(i+W)
  }
  for(let i=LAYER;i<data.length;i++)if(data[i]&&!(marks[i>>3]&(1<<(i&7)))&&Math.floor(i/LAYER)>=w.terrain[i%LAYER])data[i]=0
  const secret=w.loot.find(o=>o.kind==='upgrade')||w.loot[0]
  for(const [kind,anchor,dx] of [['shoes',w.start,2],['heart',w.targets[0],-3],['shield',w.targets[1],3],['shoes',secret,-2]]){
    w.loot.push({kind,x:anchor.x+dx,y:anchor.y,z:anchor.z})
  }
  // Reconcile hand-placed encounter anchors after cuts, stairs and dressing.
  for(const p of [...w.spawns,...w.loot]){
    const h=p.kind==='heavy'?2.61:2
    let best=Infinity,spot
    for(let i=-4;i<=4;i++)for(let k=-4;k<=4;k++)for(let j=-6;j<=6;j++){
      const x=p.x+i,y=p.y+j,z=p.z+k,d=i*i+k*k+j*j
      if(d>=best||y<=(w.voidY||0)||!w.get(x-.5,y-1,z-.5)||w.collides(x,y,z,.46,h))continue
      if(w.targets.some(t=>Math.abs(x-t.x)<1.6&&Math.abs(z-t.z)<1.6))continue
      best=d;spot={x,y,z}
    }
    if(spot)Object.assign(p,spot)
    else throw Error('No landing '+JSON.stringify(p))
  }
}
