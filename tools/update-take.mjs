// Sandbox setups. The simulation handles movement, hit tests and destruction.
export const cuts=[
  {mode:2,region:0,length:113},
  {mode:2,region:5,length:118},
  {mode:0,region:0,length:165},
  {mode:2,region:1,length:103,skip:120}
]
export function director(g,scene,f){
  const p=g.p,i={keys:new Set(),fire:false,aim:false,ax:0,az:0,run:false,latched:p.sprint}
  const focus=(x,y,z,s=.18)=>{
    const a=g.eye,u=Math.atan2(x-a.x,a.z-z)-p.yaw,v=Math.atan2(y-a.y,Math.hypot(z-a.z,x-a.x))
    p.yaw+=Math.atan2(Math.sin(u),Math.cos(u))*s
    p.pitch+=(v-p.pitch)*s
  }
  if(scene===0){
    if(!f){g.addUnit('heavy',{x:64.5,y:11,z:98.3});g.key('Digit2')}
    const e=g.units[0]
    if(e&&e.hp>0){focus(e.x,e.y+1.83,e.z,.33);i.fire=f===19||f===41||f===63}
    else{
      focus(64.5,11.12,96.5,.065)
      if(f>36&&f<50)i.keys.add('KeyD')
      if(f>45&&f<61)i.keys.add('KeyW')
    }
  }
  if(scene===1){
    i.fire=f===16
    if(f>40){
      focus(64.5,11.7,93,.045)
      if(f<77)i.keys.add('KeyW')
    }
  }
  if(scene===2){
    const e=g.units.find(a=>a.id===g.w.loot.length+(f<46?0:1))
    if(f<97&&e)focus(e.x,e.y+(e.drone?.44:1.54),e.z,.2)
    if(f>91)focus(60.5,11.5,88.5,.13)
    i.fire=f>=14&&f<28||f>=58&&f<74||f===118
    if(f===91)g.key('Digit6')
    if(f>=5&&f<67)i.keys.add('KeyW')
    if(f===5)i.keys.add('ShiftLeft')
    if(f>=48&&f<79)i.keys.add('KeyD')
    if(f>=104&&f<142)i.keys.add('KeyA')
  }
  if(scene===3){
    if(!f){g.key('KeyV');g.key('Digit8');g.key('KeyY');g.key('KeyY');g.setMaterial(2)}
    if(f<14)i.keys.add('Space')
    if(f<39){focus(62.5,10.95,96.5,.22);i.fire=f===30}
    else if(f<65){focus(67.5,10.95,96.5,.21);i.fire=f===54}
    else if(f<91){
      if(f===65)g.setMaterial(3)
      if(f<78)i.keys.add('Space')
      focus(67.5,13.96,96.5,.31);i.fire=f===83
    }else if(f<115){focus(62.5,13.96,96.5,.17);i.fire=f===107}
    else{
      if(f===115)g.switchTo(3)
      if(f<145){i.ax=.65;i.az=-.45;focus(64.5,14,96.5,.14)}
      else{
        i.fire=f===149||f===173
        focus(f<163?63.5:67.5,12.6,96.5,.19)
        i.ax=-.57;i.az=f<189?0:.65
        if(f>188)i.keys.add('Space')
      }
    }
  }
  for(let n=0;n<3;n++)g.tick(1/90,i)
}
