import {Game,emptyInput,KINDS} from '../src/game.js'
import {STEP,point,flat,dist,toward,clamp,HEIGHT} from '../src/core.js'
import {findRoute} from '../src/motion.js'

// Integration driver. Only input, view rotation and regular upgrades are used.
// The controller follows walkable grid cells and selects targets visible to its rays.
export function playMission(region,difficulty=1,log=()=>{},g=new Game({region,difficulty})){
  const i=emptyInput(),p=g.p
  let goal=null,route=[],stall=0,prev=point(),nextPlan=0,engage=null,move=0,stand=0
  const targetPoint=e=>point(e.x,e.y+(e.label?1.75:e.drone?.42:1.6*KINDS[e.kind].size),e.z)
  function aim(at){
    const eye=g.eye
    p.yaw=Math.atan2(at.x-eye.x,eye.z-at.z)
    p.pitch=Math.atan2(at.y-eye.y,flat(at,eye))
  }
  for(let tick=0;tick<170*90;tick++){
    if(g.status==='down'){
      if(!g.revive())break
      nextPlan=0;route.length=0
    }
    if(g.status!=='playing')break
    if(tick%90===0){
      if(flat(prev,p)<.6)stall++
      else stall=0
      prev=point(p.x,p.y,p.z)
      if(p.hp<55&&p.heal)g.key('KeyH')
      if(p.shards>=5){
        if(!g.upgrade(0)&&!g.upgrade(1))g.upgrade(2)
      }
      if(tick%450===0)log({t:Math.floor(tick/90),x:Math.round(p.x),y:Math.round(p.y),z:Math.round(p.z),remaining:g.units.length,hp:p.hp,shield:p.shield,goal:goal?.label||'pad',r:route.length,kills:g.stats.kills,s:p.slot,stall})
    }
    const next=g.targets.find(t=>t.hp>0)||g.exit
    if(goal!==next||g.time>nextPlan||!route.length&&tick%30===0){
      nextPlan=g.time+2.8
      goal=next;route=findRoute(g.w,p,goal,HEIGHT,9000)
      if(!route.length&&flat(p,goal)>7)log('no progress at '+p.x+' '+p.z)
    }
    if(tick%7===0){
      const list=g.units.slice().sort((x,y)=>dist(p,x)-dist(p,y))
      if(goal.label&&flat(goal,p)<20)list.unshift(goal)
      engage=null
      for(const e of list){
        if(dist(e,p)>22||e.hp<=0)continue
        const at=targetPoint(e),eye=g.eye
        const hit=g.trace(eye,toward(eye,at),26)
        if(hit?.unit===e||hit?.beacon===e){engage=e;break}
      }
    }
    if(p.ammo[p.slot]===0&&p.stock[p.slot]===0){
      const n=p.ammo.findIndex((v,k)=>k<4&&(v||p.stock[k]))
      if(n!==-1)g.switchTo(n)
    }
    if(!engage&&!p.reload&&p.ammo[p.slot]<8&&p.stock[p.slot])g.key('KeyR')
    i.aim=!!engage;i.fire=!!engage&&engage.hp>0
    if(i.fire)aim(targetPoint(engage))
    while(route.length&&flat(p,route[0])<.24)route.shift()
    const dest=route[0]||goal
    const d=flat(p,dest)
    if(!i.fire){
      p.pitch=0;p.yaw=Math.atan2(dest.x-p.x,p.z-dest.z)
    }
    if(d>.065&&(!goal.label||flat(goal,p)>4.4||!i.fire)){
      const dx=(dest.x-p.x)/d,dz=(dest.z-p.z)/d,fac=clamp(d*2.45,.23,1)
      i.ax=(Math.cos(p.yaw)*dx+Math.sin(p.yaw)*dz)*fac
      i.az=(Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)*fac
    }else{i.ax=0;i.az=0}
    if(stall>0&&tick%61===0)g.key('Space')
    if(stall>1&&tick%37===0&&!i.fire){
      aim(point(dest.x,p.y+.61,dest.z));g.key('KeyJ')
      nextPlan=0
    }
    if(stall>3&&tick%42===0)g.key('KeyQ')
    g.tick(STEP,i)
    g.events.length=0
  }
  return {status:g.status,sec:+g.time.toFixed(1),beacons:g.count,region,revives:g.stats.revives,kills:g.stats.kills,shots:g.stats.shots,hits:g.stats.hits,broken:g.stats.broken,distance:Math.round(g.p.distance),final:point(g.p.x,g.p.y,g.p.z)}
}

