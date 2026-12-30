import {finishOf} from './fragments.js'
import * as T from 'three'
import {BLADES,rand,TAU,dist,plus} from './core.js'
import {options} from './lighting-options.js'

// Keep particles out of visible armor pixels. World depth still occludes every
// effect. The weapon pass clears depth only, so this also works when aiming.
export const mask={stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc}
const SPARK=0,BEAM=1,HALO=2,RING=3,SMOKE=5,SHARD=6,FLAME=7
const vertexShader=`
attribute vec4 origin,velocity,params,paint;
uniform float now;
varying vec2 coord;
varying vec3 tint;
varying vec4 info;
varying float gunSmoke;
void main(){
  float t=max(0.,now-origin.w),u=t/params.x;
  float kind=paint.a;
  float angle=params.w;
  vec3 v=velocity.xyz;
  vec3 p=origin.xyz;
  float side=params.y;
  float gravity=velocity.w;
  vec3 span=vec3(0.);
  if(kind==1.){
    span=v;
    side*=1.-u*.66;
  }else if(kind==3.){
    side*=1.-pow(1.-u,2.4);
  }else if(kind==2.){
    side*=.76+.44*u;
  }else{
    if(kind==5.&&params.z>0.){
      p.xz+=.094*u*vec2(sin(5.*u+angle),cos(3.*u+angle));
    }
    float drag=kind==5.?1.55:2.3;
    float speed=exp(-t*drag);
    p+=v*((1.-speed)/drag);
    p.y-=.5*gravity*t*t;
    if(kind==0.){
      span=-(v*speed-vec3(0.,gravity*t,0.))*min(t,params.z);
      side*=1.-.6*u;
    }else if(kind==5.||kind==7.){
      side*=.27+1.05*sqrt(u);
      angle+=u*(fract(angle*12.)-.5);
    }else{
      angle+=t*12.;
      side*=1.-u*u;
    }
  }
  vec3 center=(viewMatrix*vec4(p,1.)).xyz;
  vec2 xy=position.xy;
  vec3 delta=mat3(viewMatrix)*span;
  vec2 dir=delta.xy*center.z-center.xy*delta.z;
  if(kind==0.||kind==1.){
    dir=normalize(dir+vec2(.000001,0.));
    center+=delta*uv.x;
    center.xy+=vec2(-dir.y,dir.x)*xy.y*max(side,-center.z*.0018);
    if(kind==0.)center.xy+=dir*xy.x*side*.35;
  }else{
    if(kind==6.)xy.x*=.42;
    // Bound overdraw when a grenade detonates at the player's feet.
    side=min(side,max(.001,-center.z)*(kind==3.?1.42:.7));
    center.xy+=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*xy*side;
  }
  coord=position.xy;
  tint=paint.rgb;
  info=vec4(u,kind,params.w,smoothstep(.17,.55,-center.z));
  gunSmoke=kind==5.?params.z:0.;
  gl_Position=projectionMatrix*vec4(center,1.);
}
`
const common=`
varying vec2 coord;
varying vec3 tint;
varying vec4 info;
varying float gunSmoke;
float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
`
const luminous=common+`
void main(){
  float protect=info.w;
  if(protect==0.)discard;
  float u=info.x,kind=info.y;
  vec2 q=coord;
  float r=length(q),a=abs(q.y);
  vec3 c=tint;
  float lum=0.;
  if(kind==0.||kind==1.){
    float tip=kind==0.?(1.-q.x)*.5:1.-.45*abs(q.x);
    float line=1.-smoothstep(.08,1.,a/max(tip,.01));
    c=mix(tint,vec3(1.,.97,.83),.88*step(a,.16)*tip);
    lum=(line*line+.13*line)*(kind==0.?2.1:1.55);
  }else if(kind==2.){
    float star=exp(-abs(q.y)*76.)*max(0.,1.-abs(q.x));
    lum=pow(max(0.,1.-r),4.)*1.23+star*.68;
  }else if(kind==3.){
    float f=atan(q.y,q.x);
    float rim=abs(r-.87-.009*sin(12.*f+u*8.));
    float segments=step(.2,fract(f*3.82+u*.33));
    lum=(exp(-rim*128.)*segments+.25*exp(-rim*18.))*(1.-smoothstep(.8,1.,u));
    lum+=.33*exp(-abs(r-.69)*190.)*step(.62,fract(f*1.91+u));
  }else{
    vec2 tile=floor(q*8.);
    float jitter=hash(tile+info.z);
    float heat=max(0.,1.-length(tile/8.)-.35*jitter);
    c=tint.b>tint.r?mix(tint,vec3(.9,1.,1.),heat*heat):mix(tint*vec3(1.,.68,.21),vec3(1.,.81,.34),heat*heat);
    lum=heat*heat*1.63;
  }
  float power=lum*protect*(1.-u)*(kind==0.?1.35:1.-u*.48);
  gl_FragColor=vec4(c*power,0.);
}`
const diffuse=common+`
void main(){
  float u=info.x,kind=info.y;
  float protect=info.w;
  if(protect==0.)discard;
  if(kind==6.){
    gl_FragColor=vec4(tint*(.67+.5*step(0.,coord.x))+.22*step(.68,coord.y),protect*(1.-u*u));
    return;
  }
  vec2 cell=floor(coord*9.);
  float d=length(cell/9.)+.13*hash(cell+info.z)+.19*hash(floor(cell*.35)+info.z);
  float cover=(1.-smoothstep(.48,1.12,d))*min(1.,u*8.)*pow(1.-u,mix(1.7,1.02,gunSmoke));
  float fire=pow(1.-u,7.)*(.47+.53*max(0.,-coord.y));
  vec3 col=mix(vec3(.081,.066,.127),vec3(.52,.52,.61),.36+.32*coord.y+.23*hash(floor(cell*.42)+info.z));
  col+=gunSmoke*vec3(.19,.22,.25)+tint*fire*1.75;
  gl_FragColor=vec4(col,cover*protect*mix(.59,.39,gunSmoke));
}`

// Two persistent, fixed-capacity instance streams. Reuse dead slots before
// overwriting the oldest effect. Vertex integration is independent of FPS.
class Stream {
  constructor(scene,capacity,additive){
    this.capacity=capacity
    this.end=new Float64Array(capacity)
    this.count=this.cursor=0
    const geo=new T.InstancedBufferGeometry()
    this.data=new T.InstancedInterleavedBuffer(new Float32Array(capacity*16),16)
    this.data.setUsage(T.DynamicDrawUsage)
    for(const [i,key] of ['origin','velocity','params','paint'].entries()){
      geo.setAttribute(key,new T.InterleavedBufferAttribute(this.data,4,i*4))
    }
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
    geo.setIndex([0,1,2,0,2,3])
    const uniforms=this.uniforms={now:{value:0}}
    const mat=new T.ShaderMaterial({...mask,uniforms,vertexShader,fragmentShader:additive?luminous:diffuse,
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      ...(additive?{blending:T.CustomBlending,blendSrc:T.OneMinusDstColorFactor,blendDst:T.OneFactor}:{blending:T.NormalBlending})})
    this.mesh=new T.Mesh(geo,mat)
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=additive?7:6
    this.mesh.visible=false
    this.mesh.layers.set(2)
    scene.add(this.mesh)
  }
  clear(){
    this.count=this.cursor=0
    this.mesh.visible=false
  }
  add(t,p,x,y,z,color,kind,size,life,gravity,stretch,angle){
    const i=this.count<this.capacity?this.count++:this.cursor++%this.capacity
    const a=this.data.array,j=i*16
    a[j]=p.x;a[j+1]=p.y;a[j+2]=p.z;a[j+3]=t
    a[j+4]=x;a[j+5]=y;a[j+6]=z;a[j+7]=gravity
    a[j+8]=life;a[j+9]=size;a[j+10]=stretch;a[j+11]=angle
    a[j+12]=(color>>16)/255;a[j+13]=(color>>8&255)/255;a[j+14]=(color&255)/255;a[j+15]=kind
    this.end[i]=t+life
    this.dirty=true
  }
  step(now){
    let n=0
    for(let i=0;i<this.count;i++)if(this.end[i]>now){
      if(i!==n){
        this.data.array.copyWithin(n*16,i*16,i*16+16)
        this.end[n]=this.end[i];this.dirty=true
      }
      n++
    }
    this.count=n
    this.mesh.visible=n>0
    if(!n)return
    this.mesh.geometry.instanceCount=n
    if(this.dirty){
      this.data.clearUpdateRanges();this.data.addUpdateRange(0,n*16)
      this.data.needsUpdate=true;this.dirty=false
    }
    this.uniforms.now.value=now
  }
}

const temp=new T.Vector3()
export class CombatFX {
  constructor(view){
    this.view=view
    this.time=0
    this.noise=rand(75129)
    this.hot=new Stream(view.scene,1536,true)
    this.smoke=new Stream(view.scene,384,false)
    this.pending=[]
    this.embers=[]
    this.budget=12
    this.tracks=new Map();this.after=[];this.dashTime=0
  }
  get live(){return this.hot.count+this.smoke.count}
  clear(){
    this.arc=null;this.after.length=0;this.dashTime=0;this.dashing=false;this.hot.clear();this.smoke.clear()
    this.pending.length=0;this.tracks.clear()
    this.budget=12;this.embers.length=0
  }
  emit(p,x,y,z,c,kind,size,life,gravity=0,stretch=0,angle=this.noise()*TAU){
    const stream=kind===SMOKE||kind===SHARD?this.smoke:this.hot
    stream.add(this.time,p,x,y,z,c,kind,size,life,gravity,stretch,angle)
  }
  halo(p,color,size,life){
    this.emit(p,0,0,0,color,HALO,size,life,0,0,0)
  }
  burst(p,amount,speed,radius,color,life,bias=null){
    const R=this.noise,cfg=options(this.view.settings)
    const scale=dist(p,this.view.sim.p)>30?.32:1
    if(this.view.cam&&scale<1){
      temp.copy(p).applyMatrix4(this.view.cam.matrixWorldInverse)
      const margin=speed*life+2
      if(temp.z>margin||Math.abs(temp.x)>margin-temp.z*2.4||Math.abs(temp.y)>margin-temp.z*1.55)return
    }
    const n=Math.ceil(amount*cfg.sparks*.01*scale)
    for(let i=0;i<n;i++){
      const a=TAU*R(),v=speed*(.22+1.21*R()),up=R()*1.54-.54,h=Math.sqrt(1-up*up)
      const x=(Math.cos(a)*h+(bias?.x||0))*v
      const y=(up+(bias?.y||0))*v
      const z=(Math.sin(a)*h+(bias?.z||0))*v
      const c=i%6===0?0xffebad:i%3===0?0xff8022:color
      const size=radius*(.38+R()),ttl=life*(.36+.64*R())
      this.emit(p,x,y,z,c,SPARK,size,ttl,speed*1.12,.016+R()*.085)
      if(i<2&&life>=.5&&cfg.lights>=2){
        if(this.embers.length===6)this.embers.shift()
        this.embers.push({p,x,y,z,g:speed*1.12,start:this.time,life:Math.min(ttl,.34)})
      }
      if(i%8===0&&speed>5&&this.view.settings.fragments!==0)
        this.emit(p,x*.75,y*.8,z*.75,i%16?0x7f5662:0x353344,SHARD,radius*2.6,life*1.35,16)
    }
  }
  plume(p,amount,speed,radius,color,life){
    const R=this.noise,n=Math.ceil(amount*options(this.view.settings).plume/100)
    for(let i=0;i<n;i++){
      const a=R()*TAU,v=speed*(.19+R()*.81)
      this.emit(p,Math.cos(a)*v,v*(.21+R()),Math.sin(a)*v,color,SMOKE,
        radius*(.56+.7*R()),life*(.65+.35*R()),-speed*.26)
    }
  }
  explosion(p,r,small=false){
    const cost=small?1:3
    if(this.budget<cost||dist(p,this.view.sim.eye)>70)return
    this.budget-=cost
    const cfg=options(this.view.settings),R=this.noise
    const color=small?0xff4511:0xff4b08
    if(!small&&this.after.length<8)this.after.push({p,r,at:this.time+.155})
    this.burst(p,small?96:295,r*6.8,.015+r*.005,0xffad27,small?.52:.82)
    this.plume(p,small?11:30,r*1.77,r*.45,color,small?.87:1.32)
    if(!cfg.tracer)return
    const power=cfg.tracer/100
    this.halo(p,color,r*1.57*power,.33)
    this.emit(p,0,0,0,0xffb04a,RING,r*1.48,.43)
    this.emit(p,0,0,0,color,RING,r*1.03,.28)
    for(let i=0;i<38*power;i++){
      const a=TAU*R(),v=r*(.6+R()*2.4)
      this.emit(p,Math.cos(a)*v,v*(R()*1.5-.18),Math.sin(a)*v,
        i%3?color:0xffae16,FLAME,r*(.24+R()*.36),.17+R()*.32,-3)
    }
  }
  // Match the palette and direction of each cut. A missed swing leaves
  // wisps along the edge, while contact generates the bright radial burst.
  slash({at,dir,heavy,combo,tile}){
    const {settings,sim,light}=this.view,cfg=options(settings)
    const {color,edge}=BLADES[settings.blade??0],R=this.noise
    const p=at?plus(at,dir,-.095):plus(sim.eye,dir,1.85)
    const yaw=sim.p.yaw,dx=Math.cos(yaw),dz=Math.sin(yaw)
    const dual=settings.blade===3&&heavy
    const metal=finishOf(tile)==='clank',wall=tile&&!metal
    if(at&&wall)this.plume(p,9,2.4,.35,0xad876a,.64)
    const speed=Math.max(0,...(this.view.viewmodel.blades?.sets[settings.blade??0]||[]).map(o=>o.speed))
    const n=Math.ceil((1+speed*.27)*(at?(heavy?172:94):(heavy?43:23))*cfg.sparks*.01)
    const origin=new T.Vector3()
    for(let j=0;j<n;j++){
      const side=dual?j%2?1:-1:combo?1:-1
      const tangent=(R()-.5)*(at?2.3:1.15),v=(at?16:6)*(heavy?1.37:1)
      const a=tangent*v,b=(R()-.5)*v*(at?1:.3),lift=a*side*.6+(R()-.39)*v*.69
      const offset=tangent*(at?.67:.32)
      origin.set(p.x+offset*dx,p.y+offset*side*.61,p.z+offset*dz)
      this.emit(origin,dx*a+dir.x*b,lift,dz*a+dir.z*b,metal?(j%3?0xffad28:0xffffe2):wall?0xddaf83:j%4===0?edge:color,
        SPARK,(at?.016:.007)*(.52+R()),(.16+.29*R())*(heavy?1.25:1),8,.036+R()*.072)
    }
    if(heavy&&settings.blade===2&&cfg.tracer)this.arc={p,color,start:this.time,dx,dz}
    if(!at&&cfg.tracer)light.flash(p,color,2.9,.49*cfg.tracer/100,.125)
    if(!at)return
    if(cfg.tracer){
      const f=cfg.tracer*.01
      this.halo(p,color,(heavy?1.56:.87)*f,.18)
      this.emit(p,0,0,0,edge,RING,(heavy?1.68:.88)*f,heavy?.32:.22)
    }
    light.flash(p,color,heavy?5:3.35,heavy?1.48:.95,heavy?.26:.16)
  }
  impact(e){
    const p=plus(e.to,e.dir,-.095),cfg=options(this.view.settings)
    if(dist(p,this.view.sim.eye)>65)return
    const mat=finishOf(e.tile),ice=mat==='tinkle',wood=mat==='splinter',metal=mat==='clank'
    const color=ice?0x9fefff:wood?0xd48741:metal?0xffe082:e.target==='unit'?e.color:0xffad39
    this.burst(p,metal?59:wood?13:34,metal?13:9,.019,color,.34,{x:-e.dir.x*.3,y:.12,z:-e.dir.z*.3})
    this.plume(p,metal?2:5,2.5,.26,color,.54)
    if(cfg.tracer)this.halo(p,e.color,.89,.15)
  }
  // Use the current viewmodel transform, including recoil and aim transitions.
  fire(e,tip){
    const cfg=options(this.view.settings),p=this.view.sim.p,R=this.noise
    const color=p.slot===0?0x20deff:e.color
    const scale=(p.slot===1?1.42:p.slot===3?1.26:1)*(1-.6*p.zoom)
    const d=e.dir
    this.view.light.flash(tip,color,5.5,1.8,.116)
    if(this.view.viewmodel.hidden)return
    if(p.slot<4&&cfg.sparks&&this.view.fragments){
      const gun=this.view.viewmodel.frames[p.slot],cam=this.view.cam
      const socket=gun.sockets.Eject
      const pos=new T.Vector3(.41,-.24,0)
      if(socket){socket.getWorldPosition(pos).project(this.view.viewmodel.camera);pos.z=0}
      pos.unproject(cam).sub(cam.position).normalize().multiplyScalar(.56).add(cam.position)
      const vel=new T.Vector3(2.85+R(),1.8+R()*1.5,.76+R()).applyQuaternion(cam.quaternion)
      this.view.fragments.casing(pos,vel)
    }
    this.burst(tip,[82,134,48,112,30,16][p.slot],7.6,.006*scale,color,.22,d)
    // The muzzle mesh lives on the gun. Leave a drifting wake in world space.
    for(let i=0;i<Math.ceil(8*cfg.plume*.01);i++){
      const speed=.32+R()*1.63
      this.emit(tip,d.x*speed+R()*.44-.22,d.y*speed+.19+R()*.61,d.z*speed+R()*.44-.22,
        color,SMOKE,(.119+.101*R())*scale,.79+.27*R(),-.46,1)
    }
  }
  // Follow two representative hot fragments, matching the GPU integration.
  illuminate(add){
    for(let i=this.embers.length-1;i>=0;i--){
      const e=this.embers[i],t=this.time-e.start
      if(t>=e.life){this.embers.splice(i,1);continue}
      const d=(1-Math.exp(-t*2.3))/2.3
      temp.set(e.p.x+e.x*d,e.p.y+e.y*d-.5*e.g*t*t,e.p.z+e.z*d)
      add(temp,0xff7022,2.85,1.6*(1-t/e.life))
    }
  }
  dash(dt,p,cfg){
    const speed=Math.hypot(p.vx,p.vz),k=cfg.tracer*.01*this.view.settings.shake
    if(!k||!dt||!speed)return
    const active=p.dash>0
    if(active||p.sprint){
      const R=this.noise,dx=p.vx/speed,dz=p.vz/speed
      const tile=this.view.sim.w.get(Math.floor(p.x),Math.floor(p.y-.3),Math.floor(p.z))
      const ice=tile===56||tile===55
      const pos=new T.Vector3()
      this.dashTime+=dt*(active?270:31)*cfg.sparks*.01
      for(;this.dashTime>=1;this.dashTime--){
        const across=(R()>.5?1:-1)*(.57+R()*1.25),t=R()*4
        pos.set(p.x+dx*t-dz*across,p.y+.16+R()*2.35,p.z+dz*t+dx*across)
        this.emit(pos,-dx*speed,.1,-dz*speed,ice?0xcefeff:0x51d6ff,SPARK,k*(active?.011:.005),.094,0,.067)
        if(tile&&R()<.3){
          pos.set(p.x-dz*across,p.y+.13,p.z+dx*across)
          this.emit(pos,-dx*3,1+R()*2,-dz*3,ice?0xbaffff:0xc39565,ice?SHARD:SMOKE,.11,.39,ice?9:0)
        }
      }
    }else this.dashTime=0
    if(this.dashing&&!active)this.burst(this.view.sim.eye,25,4,.009*k,0x68d9ff,.28)
    this.dashing=active
  }
  step(dt){
    this.budget=12
    const {cam,viewmodel,settings,sim}=this.view
    const cfg=options(settings)
    this.dash(dt,sim.p,cfg)
    for(let i=this.after.length-1;i>=0;i--){
      const {p,r,at}=this.after[i]
      if(this.time<at)continue
      this.after.splice(i,1)
      this.plume(p,13,2,r*.43,0x69556a,1.04)
      this.burst(p,37,4,.022,0xff5c12,.88,{x:0,y:.65,z:0})
      for(let j=0;j<16*cfg.plume/100;j++){
        const a=j*2.4
        this.emit(p,Math.cos(a)*r*3,.45,Math.sin(a)*r*3,0x9c7360,SMOKE,r*.22,.63,-.42)
      }
    }
    if(this.arc&&this.time-this.arc.start>.085){
      const {p,color,dx:x,dz:z}=this.arc
      if(cfg.tracer){
        for(let i=-14;i<14;i++){
          const a=i*.096,b=a+.098,k=1.42
          const point=t=>new T.Vector3(p.x+x*k*Math.sin(t),p.y+.68*k*Math.sin(t)+.74*Math.cos(t)-.54,p.z+z*k*Math.sin(t))
          const q=point(a),v=point(b).sub(q)
          this.emit(q,v.x,v.y,v.z,color,BEAM,.029*cfg.tracer/100,.138)
        }
        this.burst(p,47,10,.016,color,.43)
        this.view.light.flash(p,color,4,.85,.18)
      }
      this.arc=null
    }
    const gun=viewmodel.frames[sim.p.slot]
    if(this.pending.length&&gun){
      if(viewmodel.hidden)temp.set(0,-.12,0)
      else gun.flash.getWorldPosition(temp).project(viewmodel.camera)
      temp.z=0
      temp.unproject(cam).sub(cam.position).normalize().multiplyScalar(.91).add(cam.position)
      for(const e of this.pending){
        if(e.kind==='muzzle')this.fire(e,temp)
        else if(cfg.tracer){
          const end=e.to,w=e.width*cfg.tracer/100
          this.emit(temp,end.x-temp.x,end.y-temp.y,end.z-temp.z,e.color,BEAM,w,.108)
        }
      }
    }
    this.pending.length=0
    if(!cfg.sparks&&!cfg.tracer&&!cfg.plume)this.clear()
    if(dt>0&&cfg.tracer){
      for(const q of sim.orbs){
        const c=q.tint||(q.kind==='enemy'?0xff3116:0xff9416)
        const last=this.tracks.get(q)
        if(last&&q.age>last.age){
          this.emit(q,last.x-q.x,last.y-q.y,last.z-q.z,c,BEAM,.056*cfg.tracer/100,.18)
          if(q.age>=last.next){
            this.burst(q,3,2.9,.019,c,.22)
            this.halo(q,c,.56,.09)
            last.next=q.age+.032
          }
        }
        if(!last)this.tracks.set(q,{x:q.x,y:q.y,z:q.z,age:q.age,next:q.age})
        else {last.x=q.x;last.y=q.y;last.z=q.z;last.age=q.age}
      }
    }
    for(const q of this.tracks.keys())if(!sim.orbs.includes(q))this.tracks.delete(q)
    this.time+=dt
    this.hot.step(this.time)
    this.smoke.step(this.time)
  }
}
