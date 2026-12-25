// Staged scenes with the same simulation, renderer and audio as the release.
export const cuts=[0,4,2,6,0,4].map((region,i)=>({region,mode:2,length:i<4?116:139}))
export function director(g,scene,f){
  const p=g.p,i={keys:new Set(),fire:false,aim:false,ax:0,az:0,run:false}
  if(!f){
    dev.settings.blade=scene%4
    g.key(scene<4?'Digit3':'Digit4')
    p.swap=p.cool=0
  }
  if(scene<4){
    if(f===7)g.key('KeyF')
    p.yaw=.13*Math.sin(f*.061)
    i.fire=f===65||f===77
    i.aim=f===90
    if(f===57){
      const e=g.addUnit('heavy',{x:p.x+6.4,y:p.y,z:p.z-3.9})
      if(e)e.shot=4
    }
    if(f>=58){
      const u=Math.min(1,(f-58)/34)
      const e=g.units[0]
      if(e)p.yaw=-.05+(Math.atan2(e.x-p.x,p.z-e.z)+.05)*u*u*(3-2*u)
      else p.yaw=window.lastHeading
      window.lastHeading=p.yaw
      if(f>=71&&f<89)i.keys.add('KeyW')
    }
  }else{
    const a=Math.min(1,Math.max(0,(f-13)/51))
    p.pitch=scene===4?-.34+.46*a:-.04-.22*a
    p.yaw=(scene===4?1:-1)*Math.sin(a*Math.PI)*.21
    i.fire=f>=10&&f<77
    if(f>77)p.pitch-=.003
  }
  for(let n=0;n<3;n++)g.tick(1/90,i)
}
