import {STEP,BODY,EYE,HEIGHT,LOW,PI,clamp,approach,damp,point,flat,normalized} from './core.js'
import {W,H,D,B,index,LAYER,inside,coords} from './world.js'
import {dashTime} from './progression.js'
import {syncSprint} from './controls.js'

export function spawnBody(where){
  return {...where,vx:0,vy:0,vz:0,onGround:true,step:0}
}
export function overlap(body,r,h,x,y,z){
  return Math.abs(body.x-x-.5)<r+.4999&&Math.abs(body.z-z-.5)<r+.4999&&body.y<y+.9999&&body.y+h>y+.0001
}
export function moveBody(world,b,dt,r,h,step=false,fly=false){
  // Axis sweeps are subdivided to make dashes and long falls safe at all tick rates.
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(b.vx),Math.abs(b.vz),Math.abs(b.vy))*dt/.25)),d=dt/n
  const grounded=b.onGround
  let ground=false
  for(let j=0;j<n;j++){
    for(const key of ['x','z']){
      const v='v'+key,a=b[key],delta=b[v]*d
      if(!delta)continue
      b[key]+=delta
      if(world.collides(b.x,b.y,b.z,r,h)){
        const Y=Math.floor(b.y+.015)+1
        if(step&&(grounded||ground)&&Y-b.y<=1.015&&Y-b.y>.03&&
          !world.collides(b.x,Y,b.z,r,h)&&
          !world.collides(key==='x'?a:b.x,Y,key==='z'?a:b.z,r,h)&&
          world.collides(b.x,Y-.02,b.z,r,h)){
          b.step=Math.min(1.1,(b.step||0)+Y-b.y)
          b.y=Y;ground=true;b.vy=Math.max(b.vy,0)
        }else{
          b[key]=a;b[v]=0
        }
      }
    }
    const y=b.y
    b.y+=b.vy*d
    if(world.collides(b.x,b.y,b.z,r,h)){
      if(b.vy<0){
        b.y=Math.floor(y+.0001);ground=true
      }else if(b.vy>0)b.y=Math.ceil(y+h-.0001)-h
      else b.y=y
      if(world.collides(b.x,b.y,b.z,r,h))b.y=y
      b.vy=0
    }
    if(b.y>world.H+7){b.y=world.H+7;b.vy=Math.min(b.vy,0)}
  }
  b.onGround=ground||(!fly&&b.vy<=0&&world.collides(b.x,b.y-.013,b.z,r,h))
  b.step=damp(b.step||0,0,15,dt)
}
export function liftHeight(t,lift){
  const f=clamp(.5-.64*Math.cos(t*.48),0,1)
  return lift.low+f*(lift.high-lift.low)
}
export function movePlayer(sim,dt,input){
  const p=sim.p,w=sim.w,keys=input.keys
  const down=k=>keys.has(k)
  p.grace=p.onGround?.1:Math.max(0,p.grace-dt)
  const crouch=down('KeyC')
  const floor=p.onGround&&!p.fly?w.get(Math.floor(p.x),Math.floor(p.y-.03),Math.floor(p.z)):0
  let sx=(+down('KeyD'))-(+down('KeyA'))+(input.ax||0)
  let sz=(+down('KeyW'))-(+down('KeyS'))+(input.az||0)
  const strength=Math.min(1,Math.hypot(sx,sz)),dir=normalized(sx,0,sz)
  sx=dir.x*strength;sz=dir.z*strength
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
  const X=c*sx+s*sz,Z=s*sx-c*sz
  const ladder=!p.fly&&w.ladder(p)
  const climb=ladder&&p.dash<=0&&(Z<-.18||down('Space'))&&!crouch
  const run=syncSprint(input)
  const sprint=run&&strength>.15&&!p.aim&&!climb
  if(!crouch)p.latch=false
  if(crouch&&p.onGround&&!p.fly&&!p.latch){
    p.latch=true
    if(floor!==B.frozen&&Math.hypot(p.vx,p.vz)>6&&p.stamina>=10){
      p.slide=.54;p.stamina-=10;sim.sfx('slide')
      p.vx*=1.52;p.vz*=1.52
    }
  }
  const low=(crouch&&!p.fly)||p.slide>0||w.collides(p.x,p.y,p.z,BODY,HEIGHT)
  p.h=low?LOW:HEIGHT
  p.eye=damp(p.eye,low?.78:EYE,18,dt)
  if(low)p.eye=Math.min(p.eye,LOW-.035)
  if(p.onGround)p.jumps=0
  if(p.jumpBuffer>0&&!p.fly&&!climb){
    const ordinary=p.grace>0
    if(ordinary||p.jumps<2){
      p.jumps=ordinary?1:2
      p.vy=ordinary?8.8:8.37
      p.grace=0;p.onGround=false;p.slide=0
      p.jumpBuffer=0
      sim.sfx(ordinary?'jump':'dash')
    }
  }
  if(p.dashRequest&&p.dashCD<=0){
    p.dash=.135;p.dashCD=dashTime(p.mods[3])-(p.dashCarry||0);p.dashCarry=0
    p.slide=0;p.vx=(strength>.25?X/strength:s)*19;p.vz=(strength>.25?Z/strength:-c)*19
    p.vy=Math.max(p.vy,1.1);sim.sfx('dash')
  }
  p.dashRequest=false
  p.sprint=!!(sprint&&!low)
  if(p.dash<=0&&p.slide<=0){
    const speed=p.fly?(run?18:9.2):low?3.05:p.aim?3.85:(sprint?8.65:5.65)*(p.slot===6?1.18:1)*(p.boost>0?1.35:1)
    const ice=floor===B.frozen&&!low
    const accel=p.fly?16:ice?(strength>0?4.7:1.5):p.onGround?19:6.2
    p.vx=damp(p.vx,X*speed,accel,dt)
    p.vz=damp(p.vz,Z*speed,accel,dt)
    if(p.fly){
      const dy=(+down('Space'))-(+crouch)
      p.vy=damp(p.vy,dy*speed,19,dt)
    }
  }else if(p.slide>0){
    p.vx*=Math.exp(-dt*1.17);p.vz*=Math.exp(-dt*1.17)
  }
  if(!p.fly){
    if(w.sea&&p.y<w.sea.height-.38&&w.top(p.x,p.z)<w.sea.height&&(w.top(p.x,p.z)<w.sea.height-2||down('Space'))&&(w.region!==2||p.x>184)){
      p.vy=down('Space')?6.7:Math.max(p.vy,down('KeyC')?-5:-3.1)
    }
    // Stamina is for slides. A held direction never loses sprint speed.
    if(p.slide<=0)p.stamina=Math.min(100,p.stamina+24*dt)
    p.tired=false
    p.vy=Math.max(-31,p.vy-dt*24.5)
  }
  p.climbing=!!climb
  if(climb){
    p.vy=4.7;p.slide=0;p.jumpBuffer=0;p.jumps=0
    if(p.y<ladder.y+ladder.height-.01)p.vz=(ladder.z+.34-p.z)*14
    else p.vz=-3
  }
  const lift=w.lift
  const aboard=lift&&!p.fly&&Math.abs(p.x-lift.x)<1.97&&Math.abs(p.z-lift.z)<1.97&&w.get(129,58,162)
  const before=aboard?liftHeight(sim.time-dt,lift):0
  const origY=p.vy,ground=p.onGround,oldX=p.x,oldZ=p.z,oldY=p.y
  moveBody(w,p,dt,BODY,p.h,!p.fly&&!low&&p.vy<=0,p.fly)
  if(aboard&&p.vy<=0&&oldY>=before-.05){
    const next=liftHeight(sim.time,lift)
    const carried=ground&&Math.abs(oldY-before)<.05
    if((carried||p.y<=next+.05)&&Math.abs(p.x-lift.x)<1.97&&Math.abs(p.z-lift.z)<1.97&&!w.collides(p.x,next,p.z,BODY,p.h)){
      p.onGround=true;p.y=next;p.vy=0
    }
  }
  if(!p.fly&&!crouch&&p.onGround&&w.get(Math.floor(p.x),Math.floor(p.y-.03),Math.floor(p.z))===B.spring){
    p.vy=21.4;p.onGround=false;p.grace=0;p.jumps=1;p.slide=0
    sim.sfx('spring');sim.puff(point(p.x,p.y+.17,p.z),0x4cffe1,21,3.3,.1)
  }
  // Keep objective plinths solid but leave their tops accessible for platforming.
  for(const a of sim.targets){
    if(a.hp<=0||p.y>a.y+3.53||p.y+p.h<a.y||Math.abs(a.x-p.x)>1.21||Math.abs(a.z-p.z)>1.21)continue
    if(origY<=0&&p.y-origY*dt>=a.y+3.48){p.y=a.y+3.5;p.onGround=true;p.vy=0}
    else{p.x=oldX;p.z=oldZ}
  }
  if(p.onGround&&!ground&&origY<-6){
    p.land=clamp(Math.abs(origY)*.012,.03,.24)
    sim.sfx('land')
  }
  if(p.onGround&&!p.fly&&strength>.11){
    const d=Math.hypot(p.x-oldX,p.z-oldZ)
    p.stride+=d;p.distance+=d
    if(p.stride>p.foot+.05&&p.slide<=0){
      p.foot=p.stride+(low?1.4:1.72)
      sim.sfx(floor===B.frozen?'skate':floor===B.snow?'crunch':'step')
    }
  }
  p.tilt=damp(p.tilt,-sx*.025,9,dt)
  p.walk=damp(p.walk,p.onGround?strength*(sprint?1.25:1):0,11,dt)
  p.land=damp(p.land,0,15,dt)
  // Return sub-tick timing error on the next activation, including after a save.
  if(p.dashCD>0&&p.dashCD<=dt)p.dashCarry=Math.min(STEP,dt-p.dashCD)
  for(const key of ['slide','dash','dashCD','jumpBuffer','immune'])p[key]=Math.max(0,p[key]-dt)
}

// Bounded A* on walkable cells. Include height in the node id so underpasses
// and bridges can coexist. Plans are short lived and recalculated after edits.
export function findRoute(world,body,target,height=2,limit=400){
  const {W,D,index,coords}=world
  if(world.modern&&limit>=9000)limit=Math.max(limit,120000)
  const x=Math.floor(body.x),z=Math.floor(body.z),y=Math.round(body.y)
  const tx=Math.floor(target.x),tz=Math.floor(target.z),ty=Math.round(target.y)
  const h=Math.ceil(height)
  const start=index(x,y,z)
  const cost=(x,y,z)=>Math.abs(tx-x)+Math.abs(tz-z)+Math.abs(ty-y)*.47
  const open=[{x,y,z,i:start,g:0,f:0}],seen=new Map([[start,{g:0,prev:null}]])
  // Modern levels have long detours. Keep the legacy tie order for old arenas.
  const push=n=>{
    let i=open.length
    open.push(n)
    while(world.modern&&i>0){
      const parent=(i-1)>>1
      if(open[parent].f<=n.f)break
      open[i]=open[parent];i=parent
    }
    open[i]=n
  }
  const pop=()=>{
    if(!world.modern){
      let bestIdx=0
      for(let i=1;i<open.length;i++)if(open[i].f<open[bestIdx].f)bestIdx=i
      const n=open[bestIdx];open[bestIdx]=open[open.length-1];open.pop()
      return n
    }
    const first=open[0],last=open.pop()
    if(open.length){
      let i=0
      while(2*i+1<open.length){
        let j=2*i+1
        if(j+1<open.length&&open[j+1].f<open[j].f)j++
        if(last.f<=open[j].f)break
        open[i]=open[j];i=j
      }
      open[i]=last
    }
    return first
  }
  let best=cost(x,y,z),end=start
  while(open.length&&limit-->0){
    const n=pop()
    if(n.g!==seen.get(n.i).g)continue
    const d=cost(n.x,n.y,n.z)
    if(d<best||world.modern&&d<1.1&&n.y===ty){best=d;end=n.i}
    if(d<1.1&&(!world.modern||n.y===ty))break
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const a=n.x+dx,b=n.z+dz
      if(a<0||b<0||a>=W||b>=D)continue
      let v=n.y
      if(world.get(a,v,b)){
        if(world.get(n.x,n.y+h,n.z))continue
        v++
      }else while(v>0&&!world.get(a,v-1,b)&&n.y-v<(world.modern?2:5))v--
      if(!world.get(a,v-1,b)||world.modern&&world.get(a,v-1,b)===B.spring)continue
      if(world.get(a,v,b)||world.get(a,v+1,b)||(h>2&&world.get(a,v+2,b)))continue
      const i=index(a,v,b),g=n.g+1+.2*Math.abs(n.y-v)
      if(g>=(seen.get(i)?.g??1e9))continue
      seen.set(i,{g,prev:n.i});push({x:a,y:v,z:b,i,g,f:g+cost(a,v,b)*1.15})
    }
  }
  const path=[]
  while(end!==start&&path.length<Math.max(W,D)*4){
    const p=coords(end)
    path.push(point(p.x+.5,p.y,p.z+.5))
    end=seen.get(end).prev
  }
  return path.reverse()
}

