// Reproducible demonstration of two staged late-wave encounters.
export const cuts=[{mode:1,region:0,length:111},{mode:1,region:5,length:390}]
export function director(g,scene,f){
  const p=g.p,i={keys:new Set(),fire:false,aim:false,ax:0,az:0,run:false}
  if(!f){
    p.mods=[45,37,14,14];p.shield=g.shieldMax;p.shards=526
    Object.assign(g.wave,{number:20,incoming:-1,remaining:1})
    const e=g.addUnit('heavy',{x:64.5,y:11,z:98.4},true)
    e.shot=3.6
    if(scene===1){
      // Stage the last weakened guard directly in front of the factory.
      e.hp=38
      g.p.pitch=Math.atan2(e.y+1.91-g.eye.y,g.eye.z-e.z)
    }
  }
  const e=g.units[0]
  if(e&&g.wave.number===20){
    const a=g.eye,u=Math.atan2(e.x-a.x,a.z-e.z)-p.yaw
    p.yaw+=Math.atan2(Math.sin(u),Math.cos(u))*.29
    p.pitch+=(Math.atan2(e.y+(scene||f>=30?2.05:.9)-a.y,Math.hypot(e.z-a.z,e.x-a.x))-p.pitch)*.38
    i.fire=f>=14&&f%10===4
  }else if(scene){
    p.yaw*=.76;p.pitch*=.72
    if(f===39){p.pitch=p.yaw=0;i.fire=true}
    if(f>90&&f<117)i.keys.add('KeyW')
    if(f>224&&f<248)i.keys.add('KeyD')
    if(f>256&&f<279)i.keys.add('KeyA')
    if(f>285&&f<316)i.keys.add('KeyS')
  }else p.pitch+=(-.21-p.pitch)*.065
  for(let j=0;j<3;j++)g.tick(1/90,i)
}
