import {clamp,dist,flat,point,normalized,toward,TAU,wrap,plus,STEP} from './core.js'
import {moveBody,spawnBody} from './motion.js'
import {W,D,H} from './world.js'

// Budget the whole cycle in simulation ticks, including warning and recovery.
const windup=rage=>rage?.64:.96
const castTicks=(rage,skill)=>rage?(skill?39:36):(skill?54:49)
const recoveryTicks=rage=>rage?14:18
function huntTime(e){
  const ticks=e.rage?162:225
  return STEP*(ticks-Math.ceil(windup(e.rage)/STEP)-castTicks(e.rage,e.skill)-recoveryTicks(e.rage))
}
function blink(g,e,facing){
  if(g.time<(e.blinkReady??0)||g.rand()>=.1)return
  const k=TITANS[e.titan]
  g.puff(center(e),k.light,32,6,.19)
  Object.assign(e,spawnBody(landing(g,facing)))
  e.blocked=0;e.blinkReady=g.time+8
  g.puff(center(e),k.tint,36,6,.24)
  g.sfx('restore')
}
const titanAttack=g=>3*g.waveScale.attack
export const TITANS=[
  {name:'熔炉巨像',tint:0xff602d,light:0xffda63,hp:1520,skills:['裂地重锤 · 跳起躲避','熔岩冲锋 · 侧移']},
  {name:'霜翼裁决者',tint:0x31dcff,light:0xbeffff,hp:1190,skills:['冰棱齐射 · 横移','俯冲轰击 · 离开光圈']},
  {name:'虚空织星者',tint:0xcb52ff,light:0xffb6fd,hp:1330,skills:['星轨阵列 · 穿过缺口','折跃雷暴 · 远离落点']}
]
export const isTitan=e=>e?.titan!==undefined
export const RADIUS=.94,HEIGHT=3.82
export const reward=w=>30+Math.floor(4*Math.sqrt(w))
export const center=e=>point(e.x,e.y+1.9,e.z)
export const phase=e=>clamp(1-e.timer/e.duration,0,1)
export function titanLift(e,time){
  const entry=e.state==='entry'?1-phase(e):0
  return entry*entry*5+(e.titan===2?.26+Math.sin(time*2.6)*.15:e.titan===1?.18*Math.sin(time*6):.042*Math.sin(time*2.6))
}
const stage=(e,state,duration)=>{e.state=state;e.timer=e.duration=duration}
export function landing(g,facing=g.p.yaw){
  const p=g.p,w=g.w,{W,H,D}=w
  let best,score=Infinity
  for(let j=0;j<64;j++){
    const angle=facing+(j%2?-1:1)*Math.ceil(j/2)*.263,r=12+j%5*1.6
    const x=Math.floor(p.x+Math.sin(angle)*r)+.5,z=Math.floor(p.z-Math.cos(angle)*r)+.5
    if(x<2||z<2||x>=W-2||z>=D-2)continue
    let pos=g.freeSpot(point(x,p.y,z),RADIUS,HEIGHT,1)
    if(!pos){
      let y=w.top(x,z)
      if(y<=(w.voidY||0))continue
      while(y<H&&w.collides(x,y,z,RADIUS,HEIGHT))y++
      pos=point(x,y,z)
    }
    const eye=point(x,pos.y+2,z)
    const cost=Math.abs(p.y-pos.y)+j*.31+(w.trace(g.eye,toward(g.eye,eye),dist(g.eye,eye))?30:0)
    if(cost<score){best=pos;score=cost}
    if(score<1)break
  }
  return best||(w.voidY?g.freeSpot(w.start,RADIUS,HEIGHT,16):null)||point(64.5,H,64.5)
}
export function deploy(g,id){
  const k=TITANS[id],pos=landing(g)
  const e=g.addUnit('heavy',pos,true)
  const hp=Math.round(.70*15*Math.round(k.hp*g.waveScale.hp*[.8,1,1.23][g.difficulty]))
  Object.assign(e,{titan:id,hp,max:hp,cycle:0,skill:0,targets:[],rage:false,impact:false,blocked:0,angle:e.yaw})
  stage(e,'entry',.95)
  Object.assign(g.wave,{boss:true,incoming:-1,remaining:1,reserve:0,rebuild:false})
  g.banner(k.name+' 来袭','击破头部核心  ·  击败后进入下一波')
  g.sfx('titan')
  g.puff(center(e),k.tint,45,6,.24)
  return e
}
function aim(g,e){
  const {W,D}=g.w
  const p=g.p
  e.skill=e.cycle++%2
  e.angle=Math.atan2(p.x-e.x,p.z-e.z)
  e.yaw=e.angle
  e.targets=[point(p.x,p.y,p.z)]
  if(e.titan===2&&e.skill){
    for(const side of [-1,1]){
      const x=clamp(p.x+side*4.8*Math.cos(e.angle),1,W-1)
      const z=clamp(p.z-side*4.8*Math.sin(e.angle),1,D-1)
      e.targets.push(point(x,g.w.surface(x,z,p.y),z))
    }
  }
  e.impact=false
  stage(e,'windup',windup(e.rage))
  g.sfx('alarm',center(e))
}
function strike(g,e){
  const p=g.p,origin=center(e),target=e.targets[0],mul=titanAttack(g)
  const k=TITANS[e.titan],r=e.rage?1.13:1
  const shoot=(a,v,s,d)=>{g.orb('enemy',a,v,s,d*mul,4.2,origin).tint=k.tint}
  if(!e.skill){
    if(e.titan===0){
      for(let j=0;j<12;j++){
        const a=TAU*j/12
        const at=point(e.x+1.6*Math.sin(a),e.y+.2,e.z+1.6*Math.cos(a))
        g.puff(at,k.tint,5,4,.2)
      }
      g.event('shake',{amount:.09});g.sfx('boom',e)
    }else if(e.titan===1){
      const yaw=e.angle,dy=(target.y+.94-origin.y)/Math.max(1,flat(target,e))
      for(let i=-4;i<=4;i++){
        const a=yaw+i*.135
        shoot(origin,normalized(Math.sin(a),dy,Math.cos(a)),15*r,14)
      }
      g.sfx('rail',origin)
    }else{
      for(let j=0;j<18;j++){
        const a=TAU*j/18+e.angle
        shoot(origin,normalized(Math.sin(a),(target.y+.75-origin.y)/Math.max(3,flat(e,target)),Math.cos(a)),9*r,18)
      }
      g.sfx('nova',origin)
    }
  }else if(e.titan===2){
    blink(g,e,p.yaw+(e.cycle%4===2?1.3:-1.3))
    for(const mark of e.targets)g.puff(mark,k.tint,22,6,.21)
    if(e.targets.some(a=>flat(a,p)<3&&Math.abs(a.y-p.y)<4))g.hurt(35*mul,origin)
  }else g.sfx('dash',e)
  stage(e,'cast',STEP*castTicks(e.rage,e.skill))
}
function breach(g,e,dir){
  const eye=center(e),h=g.w.trace(eye,dir,3.6)
  if(h&&h.y>0){
    const tile=g.w.hit(h.x,h.y,h.z,200)
    if(tile)g.broken(h.x,h.y,h.z,tile,false,true,h)
    g.puff(h.at,TITANS[e.titan].tint,9)
  }
}
export function stepTitan(g,e,dt){
  const p=g.p,w=g.w,k=TITANS[e.titan],d=flat(e,p)
  e.flash=Math.max(0,e.flash-dt);e.hurt=Math.max(0,e.hurt-dt)
  e.timer=Math.max(0,e.timer-dt-1e-12)
  const yaw=Math.atan2(p.x-e.x,p.z-e.z)
  if(e.state==='hunt'||e.state==='entry'||e.state==='recover')e.yaw+=wrap(yaw-e.yaw)*Math.min(1,dt*6)
  e.seen=true;e.alert=30
  if(!e.rage&&e.hp<=e.max*.5){
    e.rage=true;g.sfx('titan');g.toast(k.name+'  ·  核心过载，攻击加速','red')
    g.puff(center(e),k.light,36,5,.2)
  }
  let speed=0,angle=e.yaw
  if(e.state==='hunt'){
    if(e.titan===0)speed=d>5.3?4.3:d<3?-2.2:0
    else{speed=3.9;angle+=(e.cycle%2?1:-1)*(d>16?.45:d<7?2.5:1.48)}
    if(e.timer<=0)aim(g,e)
  }else if(e.state==='windup'){
    if(e.timer<=0)strike(g,e)
  }else if(e.state==='cast'){
    const t=phase(e)
    if(!e.skill&&e.titan===0){
      const radius=24*t
      if(!e.impact&&d<=radius+.8&&d>=radius-24*dt/e.duration-.8&&p.y-e.y<1.25&&p.y-e.y>-3){
        e.impact=true;g.hurt(31*titanAttack(g),e)
      }
    }else if(e.skill&&e.titan===0){
      speed=e.impact?0:22.36/Math.max(.18,e.duration);angle=e.angle
      if(!e.impact&&d<2.25&&Math.abs(e.y-p.y)<3){
        speed=0;e.impact=true;g.hurt(42*titanAttack(g),e)
        p.vx+=Math.sin(angle)*13;p.vz+=Math.cos(angle)*13;p.vy=6
      }
    }else if(e.skill&&e.titan===1){
      const mark=e.targets[0]
      angle=Math.atan2(mark.x-e.x,mark.z-e.z)
      speed=Math.min(24.48/Math.max(.18,e.duration),flat(e,mark)/Math.max(dt,e.timer+dt))
      if(d<2.15&&Math.cos(angle-yaw)>.4)speed=0
      if(e.timer<=0){
        if(flat(mark,p)<3.75&&Math.abs(mark.y-p.y)<3)g.hurt(34*titanAttack(g),mark)
        g.puff(mark,k.light,50,7,.23);g.sfx('boom',mark);g.event('shake',{amount:.067})
      }
    }
    if(e.timer<=0)stage(e,'recover',STEP*recoveryTicks(e.rage))
  }else if(e.timer<=0)stage(e,'hunt',huntTime(e))
  e.vx=Math.sin(angle)*speed;e.vz=Math.cos(angle)*speed
  if(e.titan===1){
    const y=p.y+(e.skill&&e.state==='cast'?0:e.state==='windup'?3.7:1.65)
    const diving=e.skill&&e.state==='cast'
    e.vy=diving?clamp((y-e.y)/Math.max(dt,e.timer+dt),-28,8):clamp((y-e.y)*7,-12,10)
  }else e.vy=Math.max(-22,e.vy-dt*24)
  moveBody(w,e,dt,RADIUS,HEIGHT,true,e.titan===1)
  if(w.voidY&&e.y<w.voidY){
    Object.assign(e,spawnBody(landing(g)),{targets:[],blocked:0})
    stage(e,'entry',.95)
    g.puff(center(e),k.tint,36,6,.24)
    return
  }
  e.walk+=Math.hypot(e.vx,e.vz)*dt*2.2
  const src=center(e),target=plus(p,point(0,1,0)),dir=toward(src,target)
  const obstructed=d>31||!!w.trace(src,dir,dist(src,target))
  e.blocked=obstructed?e.blocked+dt:0
  if(e.blocked>=5&&e.state==='hunt'){
    // One roll per sustained obstruction, never one per frame.
    e.blocked=0
    blink(g,e,g.p.yaw)
  }else if(obstructed&&e.state==='hunt'&&Math.floor(e.blocked*3)!==Math.floor((e.blocked-dt)*3))breach(g,e,dir)
  const gap=flat(e,p)
  if(gap<1.6&&Math.abs(p.y-e.y)<3){
    const force=Math.max(0,1.65-gap)*dt*235
    p.vx+=Math.sin(yaw)*force;p.vz+=Math.cos(yaw)*force
  }
}
