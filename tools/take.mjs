/* Deterministic demo inputs. The game performs every hit, edit and movement. */
export const cuts=[
  {mode:0,region:0,length:222},
  {mode:2,region:1,length:204},
  {mode:1,region:2,length:156,skip:111},
  {mode:2,region:1,length:108,skip:70},
  {mode:0,region:4,length:210}
]
export function director(g,scene,f){
  const p=g.p,i={keys:new Set(),fire:false,aim:false,ax:0,az:0,run:false}
  const focus=(x,y,z,strength=.3)=>{
    const a=g.eye,u=Math.atan2(x-a.x,a.z-z)-p.yaw,v=Math.atan2(y-a.y,Math.hypot(z-a.z,x-a.x))
    p.yaw+=Math.atan2(Math.sin(u),Math.cos(u))*strength
    p.pitch+=(v-p.pitch)*strength
  }
  const center=(e,ease=.28)=>{if(e)focus(e.x,e.y+(e.drone?.44:1.54),e.z,ease)}
  const move=(x,z)=>{
    i.ax=x*Math.cos(p.yaw)+z*Math.sin(p.yaw)
    i.az=x*Math.sin(p.yaw)-z*Math.cos(p.yaw)
  }
  const at=(n,code)=>{if(f===n)g.key(code)}
  if(scene===0){
    const pick=id=>g.units.find(e=>e.id===g.w.loot.length+id)
    if(f<43){
      if(f>4)center(pick(0),.22)
      i.fire=f>=15&&f<27
      if(f>=4)move(.09,-.8)
    }else if(f<87){
      center(pick(1),.19)
      i.aim=f>=44&&f<=78
      i.fire=f>=56&&f<=68
      move(.49,-.47)
    }else if(f<128){
      if(f<100)focus(64.5,12.6,81,.22)
      else focus(60.5,11.47,88.5,.19)
      move(f<104?-.47:-.14,-.76)
      at(88,'Digit6')
      i.fire=f===116
    }else if(f<163){
      focus(60.5,11.3,88.5,.11)
      move(.14,-.32)
    }else{
      if(f<192)focus(69.5,11.5,81.5,.16)
      else focus(67.5,12.4,76,.1)
      i.fire=f===179
      move(f<197?.02:-.25,-.84)
      i.run=f>188
      at(188,'Space')
    }
  }
  if(scene===1){
    at(0,'KeyV');at(0,'Digit8');at(0,'KeyY');at(0,'KeyY')
    if(f===0)g.setMaterial(2)
    if(f<14)i.keys.add('Space')
    if(f<39){
      focus(62.5,10.95,96.5,.22)
      i.fire=f===30
    }else if(f<65){
      focus(67.5,10.95,96.5,.21);i.fire=f===54
    }else if(f<91){
      if(f===65){g.setMaterial(3);i.keys.add('Space')}
      if(f<78)i.keys.add('Space')
      focus(67.5,13.96,96.5,.31)
      i.fire=f===83
    }else if(f<115){
      focus(62.5,13.96,96.5,.17)
      i.fire=f===107
    }else if(f<145){
      move(.65,.45)
      if(f===115)g.switchTo(3)
      focus(64.5,14,96.5,.14)
    }else{
      i.fire=f===149||f===173
      focus(f<163?63.5:67.5,12.6,96.5,.19)
      move(-.57,f<189?0:-.65)
      if(f>188)i.keys.add('Space')
    }
  }
  if(scene===2){
    const t=f-111
    at(0,'Digit5')
    if(t<19)focus(75.5,16.35,96.5,.092)
    else if(t<59){
      const u=g.units.find(e=>e.id===g.w.loot.length)
      center(u,.24)
      i.aim=t>=21&&t<49
      i.fire=t===37
    }else if(t<104){
      center(g.units.find(e=>e.id===g.w.loot.length+1),.148)
      move(.28,-.66)
      i.fire=t===84
    }else{
      at(216,'Digit1')
      move(.56,-.54)
      focus(64.5,13.9,73,.069)
      if(t>134)i.run=true
      at(249,'KeyQ')
    }
  }
  if(scene===3){
    at(0,'KeyV')
    if(f<33)i.keys.add('Space')
    if(f<55){i.run=true;move(0,-.74)}
    else{move(.66,-.65)}
    focus(63,20+Math.max(0,f-116)*.113,59,.08)
  }
  if(scene===4){
    const pick=id=>g.units.find(e=>e.id===g.w.loot.length+id)
    at(0,'Digit2')
    if(f<44){
      center(pick(0),.15);i.fire=f===37
    }else if(f<66){
      center(pick(2),.24);i.fire=f===59
    }else if(f<105){
      at(74,'Digit6')
      focus(64.5,21.5,73.5,.13)
    }else{
      focus(64.5,21.7,73.5,.17)
      i.fire=f===113||f===138||f===163
    }
    if(f<102){i.run=true;move(0,-1)}
    else if(f<129)move(.42,-.24)
    else if(f<187)move(-.62,-.04)
    else move(.14,-.54)
  }
  for(let n=0;n<3;n++)g.tick(1/90,i)
  return i
}

