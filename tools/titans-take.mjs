// Fixed-time gameplay capture, staged encounters and scripted inputs.
export const cuts=[
  ...[0,4,2,6].map(region=>({mode:2,region,length:72})),
  {mode:2,region:0,length:96},
  {mode:1,region:5,length:109},
  {mode:1,region:0,length:180,skip:55},
  {mode:1,region:0,length:100,skip:279},
  {mode:1,region:4,length:119,skip:105},
  {mode:1,region:4,length:106,skip:270},
  {mode:1,region:6,length:117,skip:110},
  {mode:1,region:6,length:185,skip:272}
]
export function director(g,scene,f){
  const p=g.p,i={keys:new Set(),fire:false,aim:false,ax:0,az:0,run:false}
  if(scene<4){
    if(!f){
      dev.settings.blade=scene
      g.switchTo(6);p.swap=p.cool=0
    }
    if(f===4)g.key('KeyF')
    p.yaw=.16*Math.sin(f*.043)
    if(f===60)i.fire=true
  }else{
    if(scene===4){
      if(!f){g.key('Digit4');p.pitch=-.13}
      if(f===33)i.fire=true
      for(let j=0;j<3;j++)g.tick(1/90,i)
      return
    }
    scene--
    if(scene===4){
      if(!f){p.mods=[45,37,14,14];g.wave.number=20;g.wave.incoming=-1;g.fire()}
      for(let j=0;j<3;j++)g.tick(1/90,i)
      if(!f)g.wave.incoming=8.55
      return
    }
    scene--
    const id=Math.floor((scene-4)/2)
    if(!f){
      p.mods=[27,22,6,6];p.shield=g.shieldMax
      Object.assign(g.wave,{number:20,incoming:6.005,rebuild:true,champion:id})
      dev.settings.blade=id;g.switchTo(6)
    }
    const e=g.units[0]
    if(e){
      const yaw=Math.atan2(e.x-p.x,p.z-e.z)-p.yaw
      p.yaw+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*.29
      const h=scene===9&&f>343?3.31:2
      p.pitch+=(Math.atan2(e.y+h-g.eye.y,Math.max(.25,Math.hypot(e.z-p.z,e.x-p.x)))-p.pitch)*.29
    }
    if((scene===5||scene===7)&&f>=306&&f<340)i.keys.add('KeyD')
    if(scene===4&&f===166)g.key('Space')
    if(scene===9&&f===329)g.switchTo(0)
    if(scene===9&&f>351&&e)i.fire=true
  }
  for(let j=0;j<3;j++)g.tick(1/90,i)
}
