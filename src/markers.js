import {clamp,dist,wrap} from './core.js'

// Leave a clear patch above and below the reticle. Place the closest objective
// first when several directions share an edge or line up through a wall.
export function markerLayout(sim,project,w,h,b){
  const centreX=w/2,centreY=h/2,player=sim.p
  const tags=[]
  function add(at,label,offset,priority){
    const distance=Math.round(dist(player,at))
    if(distance<2)return
    const q=project(at,offset)
    const delta=wrap(Math.atan2(at.x-player.x,player.z-at.z)-player.yaw)
    const altitude=at.y-player.y
    const vertical=altitude>=3.5?1:altitude<=-3.5?-1:0
    // For a goal above the roof or at the bottom of a shaft, show it at
    // the top/bottom of the view instead of arbitrarily pointing right.
    const frontal=q.depth>.1&&q.x>36*b&&q.x<w-36*b
    const edge=!frontal
    const side=delta<0?-1:1
    let x=edge?centreX+side*(centreX-34*b):q.x
    let y=edge?centreY+clamp(delta*side-1.6,-1,1)*36*b:q.y
    const nearAim=Math.abs(x-centreX)<55*b
    if(!edge&&nearAim&&Math.abs(y-centreY)<69*b)y=centreY+(y>centreY+22*b?80:-82)*b
    if(!edge&&y<h*.31&&Math.abs(x-centreX)>centreX-240*b)y=Math.min(centreY-20*b,250*b)
    y=clamp(y,Math.min(centreY*.64,78*b),h-Math.min(h*.28,150*b))
    tags.push({x,y,edge,side,distance,vertical,at,label,priority})
  }
  if(sim.extraction)add(sim.exit,'H',4.2,0)
  else for(const t of sim.targets)if(t.hp>0)add(t,t.label,5.3,0)
  if(sim.waypoint)add(sim.waypoint,'+',1,1)
  tags.sort((a,b)=>a.priority-b.priority||a.distance-b.distance)
  const placed=[]
  for(const tag of tags){
    const x0=tag.x,y0=tag.y,edge=tag.edge
    for(let j=0;j<25;j++){
      const k=Math.ceil(j/2)*(j%2?1:-1)
      const x=edge?x0:x0+(j<=8?k:0)*67*b
      const shift=edge?k:j<=8?0:Math.sign(k)*(Math.abs(k)-4)
      const y=y0+shift*(edge?42:65)*b
      if(x<25*b||x>w-25*b||y<38*b||y>h-52*b)continue
      if(Math.abs(x-centreX)<48*b&&Math.abs(y-centreY)<64*b)continue
      if(placed.some(o=>Math.abs(x-o.x)<62*b&&Math.abs(y-o.y)<(edge&&o.edge?40:62)*b))continue
      tag.x=x;tag.y=y
      placed.push(tag)
      break
    }
  }
  return placed
}

