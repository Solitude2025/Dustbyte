import * as T from 'three'
import {rand} from './core.js'
import {mask} from './combat-fx.js'
import {lens} from './lens.js'
import {W,D} from './world.js'

// Wind.x is integrated distance. Changes in gust strength never teleport motes.
export function weatherSystem(view){
  const {region,scene,world,pal}=view,weather=pal.common.weather,R=rand(797+region)
  const night=region===2,leaves=region===4,rain=night||leaves,snow=region===6
  const sand=region<=1,flashes=rand(973)
  const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
  const {W,D}=world
  const roof=new T.DataTexture(world.roof,W,D,T.RedFormat)
  roof.needsUpdate=true
  pal.common.canopy.value=roof
  const count=night?19500:leaves?12500:snow?7800:sand?4100:460
  const pos=new Float32Array(count*6)
  for(let i=0;i<count;i++)for(let j=0;j<3;j++)pos[i*6+j]=pos[i*6+j+3]=R()*32
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  const m=new T.ShaderMaterial({...mask,transparent:true,depthWrite:false,
    uniforms:{weather,roof:{value:roof},time:{value:0}},
    vertexShader:`
      uniform vec4 weather;
      uniform float time;
      uniform sampler2D roof;
      varying float gain;
      void main(){
        float end=mod(float(gl_VertexID),2.);
        float seed=fract(position.y*2.7);
        vec3 p=position;
        p.xz+=weather.x*vec2(1.,.29)+vec2(.3,.14)*sin(position.y+time*1.41);
        p.y-=${rain?'time*(15.+seed*6.)':snow?'time*(1.3+seed)':leaves?'time*(.9+seed)':'0.'};
        p=mod(p-cameraPosition+16.,32.)-16.+cameraPosition;
        float h=texture2D(roof,p.xz/vec2(${W}.,${D}.)).r*255.;
        ${rain||leaves||snow?'':'p.y=h+.18+mod(position.y,5.8)+.14*sin(time*3.+position.x);'}
        float d=distance(p,cameraPosition);
        gain=(.37+.63*weather.z)*(1.-smoothstep(10.,16.,d))*smoothstep(.53,1.9,d)*step(h,p.y);
        ${rain?`
          float len=${leaves?'.16+seed*.19':'.27+seed*.38'};
          if(p.y<h+.54){
            // Two arcs kick out from the roof when a streak reaches it.
            float phase=(p.y-h)/.54;
            p.y=h+.023+.126*sin(phase*3.14);
            p.x+=sign(seed-.5)*(.18*phase+.056*end);
            p.y+=.057*end;
          }else{
            p+=end*vec3(weather.y*.048,-1.,.023)*len;
          }`:snow?`
          p+=end*vec3(.014*weather.y,-.059,.018);
        `:`p+=end*vec3(.063*weather.y,-.014,.025);`}
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float gain;
      void main(){gl_FragColor=vec4(${['.94,.66,.38,.36','.99,.57,.27,.51','.58,.79,1.,.45','.92,.61,.44,.21','.63,.93,.89,.41','.65,.93,1.,.46','.86,.95,1.,.64'][region]}*gain);}`
  })
  const streak=new T.LineSegments(g,m)
  streak.frustumCulled=false;streak.layers.set(2);scene.add(streak)
  const sources=region===5?world.decor.filter(o=>['smoke','post','windmill','aerial'].includes(o.kind)):[]
  const base=[4.25,3.38,1.68,.7,.68,.93,2.08][region]
  const frame=lens(scene,region,{weather,time:m.uniforms.time,field:pal.common.field})
  let nextBolt=5,elapsed=Infinity
  let clock=0,next=0
  return {roof,strike:0,update(t,dt,cfg){
    const amount=region===3?0:cfg.weather*.01
    const speed=base+(snow?7.4*amount**5:0)
    const gust=speed*(1+.41*Math.sin(t*1.21)+.23*Math.sin(t*2.17))
    clock+=dt*gust
    weather.value.set(clock,gust,amount,rain?amount:0)
    if(night){
      elapsed+=dt
      if(amount>0&&(nextBolt-=dt*(.42+.58*amount))<=0){
        nextBolt=9+flashes()*11;elapsed=0;this.strike++
        pal.common.boltX.value=this.strike===1?.43:flashes()*Math.PI*2-Math.PI
      }
      const echo=Math.max(0,1-Math.abs(elapsed-.18)/.079)
      pal.common.lightning.value=amount*(reduced?.14*Math.exp(-elapsed*4):Math.exp(-elapsed*8)+echo*.63)
    }
    const eye=view.cam.position
    frame(view.cam,amount,world.top(eye.x,eye.z)<=eye.y,dt)
    streak.visible=amount>0;m.uniforms.time.value=t
    g.setDrawRange(0,Math.floor(count*(snow?amount**2:amount))*2)
    if(!dt||!amount||t<next||!cfg.sparks)return
    next=t+.068/amount
    const {fx,cam}=view
    const o=cam.position
    const x=o.x+R()*20-10,z=o.z+R()*20-10,y=world.top(x,z)
    if(y>o.y+3||x<0||z<0||x>=W||z>=D)return
    const p=new T.Vector3(x,y+.17,z)
    if(sand){
      fx.emit(p,gust*1.6,1.1,.62,0xb68457,6,.066,.64,5)
      fx.emit(p,gust*2,.53,.18,0xc38148,5,.62,1.62,-.21)
    }else if(snow||rain){
      fx.emit(p,gust,.27,gust*.29,leaves?0x66ce99:0x628cb8,5,.81,1.73,-.09)
      if(rain)fx.emit(p,0,0,0,0x39e9ff,0,.017,1.2,-.46,.09)
    }else if(region===5){
      const count=sources.length
      if(!count)return
      let a
      for(let j=0;j<8;j++){
        a=sources[Math.floor(R()*count)]
        if(Math.hypot(a.x-o.x,a.z-o.z)<42)break
      }
      if(!world.get(Math.floor(a.x),Math.floor(a.y-.1),Math.floor(a.z)))return
      if(Math.hypot(a.x-o.x,a.z-o.z)>46)return
      p.set(a.x,a.y+.16,a.z)
      fx.emit(p,gust,2.34,gust*.29,0xbfbacc,5,.53,1.47,-.56)
      if(R()<.3)fx.burst(p,12,3,.017,0x3aeaff,.41)
      if(R()<.25){
        for(let j=0;j<6;j++){
          const y=R()*.64-.18
          fx.emit(p,.36,y,.12,0x60cfff,1,.026,.135)
          p.add(new T.Vector3(.36,y,.12))
        }
      }
    }
  }}
}
