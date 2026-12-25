import * as T from 'three'
import {Batch} from './mesh.js'
import {TITANS,phase,titanLift} from './titans.js'
import {TAU,PI,clamp,flat} from './core.js'

const ink=0x191529,black=0x0c1120,plate=0x36445a,rim=0x788597,ivory=0xffefcd,gold=0xffad32
const cset=[[0xba3320,0xee5122],[0x164fb0,0x52b6ef],[0x542d92,0x8b52ca]]
function trim(b,x,y,z,w,h,d,c){
  b.box(x,y,z,w,h*.77,d,c)
  b.box(x,y,z,w*.78,h,d+.02,c)
}
function ring(b,r,n,s,c,z=0){
  for(let j=0;j<n;j++){
    const a=TAU*j/n
    b.box(Math.cos(a)*r,Math.sin(a)*r,z,s,s,s*.62,c,0)
  }
}
export function titanModel(id,mat){
  const root=new T.Group(),parts=[],arms=[],legs=[],orbit=[]
  const k=TITANS[id],hot=k.light,c=k.tint,[shell,cap]=cset[id]
  function joint(x,y,z,build){
    const batch=new Batch()
    build(batch)
    const m=batch.mesh(mat)
    root.add(m);m.position.set(x,y,z);parts.push(m)
    return m
  }
  const chest=joint(0,1.8,0,b=>{
    trim(b,0,0,0,2.03,1.61,1.26,ink)
    trim(b,0,.09,.16,2.21,1.22,1.09,shell)
    for(let j=0;j<3;j++){
      const w=1.76-j*.27
      b.box(0,-.26-j*.25,.68,w,.19,.37,plate)
      b.box(0,-.21-j*.25,.89,w*.72,.056,.06,j===2?hot:rim)
    }
    for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        b.box(s*(.27+j*.163),.22+j*.064,.76,.22,.51,.19,j===4?gold:cap)
        b.box(s*(.27+j*.163),.08+j*.064,.88,.19,.084,.08,hot,0)
      }
      b.box(s*.72,.24,-.71,.45,1.4,.44,plate)
      b.box(s*.72,.84,-.71,.36,.38,.38,hot,0)
    }
    trim(b,0,.14,.85,.65,.65,.22,ink)
    b.box(0,.14,1,.32,.32,.16,c,0)
    b.box(0,.14,1.1,.15,.15,.1,ivory,0)
  })
  const head=joint(0,3,0,b=>{
    trim(b,0,0,0,1.61,1.21,1.39,ink)
    trim(b,0,.23,0,1.7,.94,1.47,cap)
    trim(b,0,.04,.7,1.48,.62,.25,black)
    b.box(0,.08,.84,1.25,.23,.12,c,0)
    b.box(0,.09,.92,.74,.148,.08,hot,0)
    b.box(0,.1,.97,.29,.27,.06,0xffffff,0)
    for(let j=-2;j<=2;j++)b.box(j*.158,-.38,.727,.098,.18,.14,rim)
    for(const s of [-1,1]){
      b.box(s*.73,-.16,.63,.24,.65,.38,shell)
      b.box(s*.7,-.28,.86,.17,.19,.1,gold)
      for(let j=0;j<(id===2?7:4);j++){
        const w=.31-j*.033
        b.box(s*(.59+j*(id===0?.17:.088)),.52+j*.133,.32,w,.25,.51,j>=3?hot:gold)
      }
    }
    if(id===2)b.box(0,.84,.59,.23,.87,.32,hot,0)
    if(id===1)b.box(0,.67,-.26,.27,.62,1.14,ivory)
  })
  for(const s of [-1,1]){
    const leg=joint(s*.55,1.22,0,b=>{
      trim(b,0,-.52,0,.73,1.13,.81,plate)
      trim(b,0,-.45,.37,.81,.66,.43,shell)
      b.box(0,-.4,.62,.56,.13,.11,hot,0)
      trim(b,0,-1,.18,.86,.47,1.16,ink)
      b.box(0,-.89,.63,.69,.16,.33,rim)
      if(id===1)b.box(0,-1.24,0,.49,.26,.7,c,0)
    })
    legs.push(leg)
    const arm=joint(s*1.29,2.37,0,b=>{
      trim(b,0,-.42,0,.65,1.14,.81,plate)
      trim(b,s*.13,.03,0,1.04,.89,1.17,cap)
      b.box(s*.13,.5,0,.81,.14,.96,id===1?ivory:rim)
      for(let j=-1;j<=1;j++)b.box(s*.16+j*.21,.08,.61,.13,.29,.1,j?ink:hot)
      if(id===0){
        trim(b,s*.18,-1.18,.25,1.24,1.35,1.36,ink)
        for(let j=0;j<4;j++){
          b.box(s*.18,-.76-j*.26,.25,1.28,.18,1.39,j===1?hot:shell)
          b.box(s*.18+j*.245-.36,-1.56,1.04,.21,.47,.29,plate)
        }
        b.box(s*.18,-1.93,.25,1.02,.18,1.13,c,0)
        for(let j=0;j<3;j++)b.box(s*(.1+j*.21),.64,0,.14,.39,.32,gold)
      }else if(id===1){
        for(let j=0;j<7;j++){
          const x=s*(.42+j*.34)
          b.box(x,.04+j*.19,-.32,.44,.53,.95,j%2?ivory:plate)
          b.box(x,-.53+j*.15,-.55,.33,1.33-j*.09,.69,shell)
          b.box(x,-1.14+j*.19,-.49,.24,.25,.62,c,0)
          b.box(x,.25+j*.19,.11,.31,.09,.2,hot,0)
        }
        trim(b,0,-1.15,.42,.71,.76,1.6,ink)
        b.box(0,-1.13,1.29,.51,.51,.22,c,0)
        b.box(0,-1.13,1.43,.25,.25,.18,ivory,0)
      }else{
        trim(b,s*.32,-.86,.23,.74,.87,.88,ink)
        for(let j=0;j<4;j++)b.box(s*(.04+.19*j),-1.29,.61,.136,.54,.22,gold)
        b.box(s*.32,-.78,.74,.46,.45,.16,c,0)
      }
    })
    arms.push(arm)
  }
  if(id===2){
    const halo=joint(0,2.78,-.9,b=>{
      ring(b,1.99,48,.235,hot);ring(b,2.18,48,.158,shell)
      for(let j=0;j<8;j++){
        const a=j*PI/4
        trim(b,Math.cos(a)*2.14,Math.sin(a)*2.14,0,.51,.51,.45,ink)
        b.box(Math.cos(a)*2.14,Math.sin(a)*2.14,.27,.3,.3,.16,gold)
      }
    })
    orbit.push(halo)
    for(let j=0;j<3;j++)orbit.push(joint(0,0,0,b=>{
      trim(b,0,0,0,.61,.61,.61,shell);ring(b,.42,12,.13,gold,.23)
      b.box(0,0,.36,.31,.31,.17,hot,0)
    }))
  }
  return {root,parts,head,chest,arms,legs,orbit}
}
export function poseTitan(r,s,e,time){
  const id=e.titan,k=TITANS[id],t=phase(e),wind=e.state==='windup'?t:0
  const cast=e.state==='cast'?1-t:0,entry=e.state==='entry'?1-t:0
  const slow=Math.sin(time*2.6),flap=Math.sin(time*6)
  const lift=titanLift(e,time)
  s.root.position.set(e.x,e.y+lift,e.z)
  s.root.rotation.set(0,e.yaw,0)
  for(const m of s.parts)m.material=e.flash>.052?r.hurtMat:r.pal.plain
  s.head.rotation.y=.11*Math.sin(time*1.85)
  s.head.rotation.x=wind*.24-cast*.32
  s.chest.rotation.x=wind*.14-cast*.17
  for(let j=0;j<2;j++){
    const arm=s.arms[j],leg=s.legs[j],side=j?1:-1
    leg.rotation.x=id===0?.49*side*Math.sin(e.walk):.36+side*.14*flap
    leg.position.y=1.22+(id===0?Math.max(0,side*Math.sin(e.walk))*.24:0)
    if(id===0){
      arm.rotation.x=-.14+side*.14*Math.sin(e.walk)-(e.skill?1.42:2.79)*wind-(e.skill?1.45:.37)*cast
      arm.rotation.z=side*(.09+wind*.32)
    }else if(id===1){
      arm.rotation.z=side*(.21*flap+wind*.38-cast*.49)
      arm.rotation.x=e.skill?.52*cast:-.42*wind
      s.chest.rotation.x=e.skill?cast*.55:0
    }else{
      arm.rotation.z=side*(.42+wind*1.17+cast*.53+slow*.1)
      arm.rotation.x=-wind*.88
    }
  }
  if(id===2){
    s.orbit[0].rotation.z=time*(e.rage?1.54:.65)+wind*2
    for(let j=1;j<=3;j++){
      const a=time*1.82+j*TAU/3+wind*2
      const orb=s.orbit[j]
      orb.position.set(Math.cos(a)*2.79,1.71+.68*Math.sin(a*2)+wind*1.91,Math.sin(a)*1.65)
      orb.rotation.set(time,a,PI/4)
    }
  }
  const cube=(x,y,z,w,h,c)=>r.putCube(x,y,z,w,h,w,c)
  const circle=(at,rad,n,y,c,size)=>{
    for(let i=0;i<n;i++){
      const a=TAU*i/n+time*.58
      const x=at.x+Math.cos(a)*rad,z=at.z+Math.sin(a)*rad
      const floor=r.world.surface(x,z,at.y+1)
      cube(x,Math.max(floor,at.y)+y,z,size,.09,c)
    }
  }
  if(entry){
    circle(e,2.35,44,.1,k.light,.28)
    for(let j=0;j<15;j++){
      const a=TAU*j/15+time*1.8
      cube(e.x+2*Math.cos(a),e.y+entry*4,e.z+2*Math.sin(a),.09,entry*9,k.tint)
    }
  }
  if(e.rage||wind){
    for(let i=0;i<16;i++){
      const a=TAU*i/16+time*2
      cube(e.x+1.42*Math.cos(a),e.y+3.22+Math.sin(a*2)*.5,e.z+1.42*Math.sin(a),.112,.18,k.light)
    }
  }
  if(wind){
    const mark=e.targets[0]
    if(e.skill&&id===0){
      for(const side of [-1,1])for(let j=0;j<46;j++){
        const a=e.angle,x=e.x+Math.sin(a)*j*.5+side*Math.cos(a)*1.9,z=e.z+Math.cos(a)*j*.5-side*Math.sin(a)*1.9
        cube(x,r.world.surface(x,z,e.y+1)+.13,z,.33,.12,j%4===0?k.light:k.tint)
      }
    }else if(e.skill){
      for(const m of e.targets){
        const rad=id===1?3.75:3
        circle(m,rad,62,.1,k.tint,.29)
        circle(m,rad*(1-wind),38,.13,k.light,.2)
        cube(m.x,m.y+2,m.z,.08,4,k.tint)
      }
    }else{
      circle(e,1.6+wind*1.2,54,.14,k.light,.29)
      if(id!==0)for(let j=0;j<(id===1?9:18);j++){
        const a=e.angle+(id===1?(j-4)*.135:j*TAU/18)
        const rad=2.28+wind*.95
        cube(e.x+Math.sin(a)*rad,e.y+1.94,e.z+Math.cos(a)*rad,.24,.34,k.light)
      }
    }
  }
  if(cast&&id===0&&!e.skill){
    circle(e,24*t,125,.13,k.tint,.45)
    circle(e,24*t+.25,125,.26,k.light,.35)
  }
  if(cast&&id===2&&e.skill)for(const m of e.targets){
    circle(m,3,48,.14,k.light,.34)
    for(let i=0;i<19;i++)cube(m.x+Math.sin(i*4)*.28,m.y+i*.64,m.z+Math.sin(i)*.31,.52*cast,.82,i%3?k.tint:k.light)
  }
}
