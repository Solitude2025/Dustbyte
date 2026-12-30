import * as T from 'three'
import {mount} from './kit.js'
import {gauntlet} from './gauntlet.js'
import {mask} from './combat-fx.js'
import {Batch} from './mesh.js'
import {BLADES,STRIKES,PI,TAU,clamp} from './core.js'
const dark=0x111327,iron=0x303951,steel=0x758699,white=0xeaffff,brass=0xf9ac49
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)}
function flowMaterial(){
  return new T.ShaderMaterial({
    uniforms:{time:{value:0}},
    vertexShader:`attribute vec3 pigment; varying vec3 rgb; varying vec2 p;
    void main(){rgb=pigment;p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 rgb; varying vec2 p;uniform float time;
    void main(){
      float t=fract(floor((p.y+.2*p.x)*2.)*.048-time*1.45);
      float v=pow(t,5.);
      gl_FragColor=vec4(rgb*(.79+.36*v)+vec3(.66,.83,1.)*v,1.);
    }`
  })
}
function piece(parent,b,mat){
  const m=b.mesh(mat)
  parent.add(m)
  return m
}
function knife(id,sign,mat,flow){
  const {color,edge}=BLADES[id]
  const arm=new T.Group(),pivot=new T.Group(),weapon=new T.Group(),blade=new T.Group()
  arm.add(pivot);pivot.add(weapon);weapon.add(blade)
  const metal=new Batch(),glow=new Batch(),handle=new Batch(),hinge=new Batch()
  const grip=gauntlet(pivot,weapon,id===0),sleeve=grip.sleeve,elbow=new T.Vector3()
  if(id===0){
    // Index through pommel ring, cutting edge exits the little-finger side.
    mount(weapon,'claw',['Grip','Ring','Pivot'])
    blade.position.set(-.86,-3.88,.1)
  }else{
    handle.box(0,-.92,0,1.76,10.48,1.73,dark)
    for(let j=0;j<11;j++){
      handle.box(0,-5.86+j*.87,0,1.95,.66,1.98,j===0||j===10?brass:iron)
      if(j%2===0)handle.box(0,-5.9+j*.87,1.03,.94,.38,.16,edge,0)
    }
    handle.box(0,3.45,0,2.87,1.12,2.25,steel)
    handle.box(0,3.32,1.15,2.62,.5,.2,color,0)
  }
  if(id===1){
    for(let j=0;j<9;j++){
      hinge.box(.55,-j*1.06,0,1.3,1.16,1.42,j%3===0?steel:dark)
      hinge.box(.64,-j*1.06,.81,.59,.68,.31,j%2?color:edge,0)
    }
    hinge.box(.32,-9.4,0,1.72,1.08,1.65,brass)
    handle.box(0,3.5,1.18,1.34,1.32,.35,brass)
    handle.box(0,3.5,1.4,.68,.68,.24,dark)
    blade.position.y=3.71
  }else if(id>1){
    handle.box(0,3.5,0,id===2?4.96:6.23,.95,2.06,iron)
    for(const side of [-1,1]){
      handle.box(side*2.22,4.06,0,1.13,1.46,1.89,steel)
      handle.box(side*2.21,4.73,.12,.73,.45,1.69,edge,0)
    }
    handle.box(0,4.29,0,3.28,1.26,1.74,dark)
    handle.box(0,4.28,.97,2.63,.57,.24,color,0)
    blade.position.y=4.73
  }
  if(id===2)mount(weapon,'saber',['Grip','Pivot'])
  else if(id!==0)piece(weapon,handle,mat)
  const latch=id===1?piece(weapon,hinge,mat):null
  if(latch)latch.position.set(.73,3.54,-.38)
  const length=[12.6,16,26,17.8][id],steps=Math.ceil(length*2)
  const path=t=>id===0?9.7*t*t-5.05*t:id===1?-2.44*t*t:id===3?-2.7*t*t:0
  const aura=new Batch()
  for(let j=0;j<steps;j++){
    const t=j/steps,y=length*t,x=path(t),thin=Math.min(1,(1-t)*(id===2?23:4.2))
    const w=thin*(id===0?3.8:id===1?2.87:id===2?2.24:3.36)
    const bladeColor=id===2?color:j%9===0?iron:dark
    metal.box(x,y,0,w,.67,.98,bladeColor)
    metal.box(x+w*.29,y,0,.47*thin,.66,1.04,id===2?edge:steel)
    for(const z of [-1,1]){
      glow.box(x-w*.45,y,.48*z,w*.31,.65,.23,color,0)
      glow.box(x-w*.58,y,.51*z,.29*thin,.59,.29,edge,0)
      glow.box(x+.08,y,.51*z,(id===2?1.42:.31)*thin,.55,.13,id===2?white:color,0)
      if(id!==2&&j%7<3)metal.box(x+w*.19,y,.53*z,.27*thin,.54,.13,j%7===0?white:steel)
    }
    aura.box(x,y,0,w+1.28,.57,1.31,color,0)
  }
  let sockets,restAngle=0
  if(id===0||id===2){
    const {Blade}=mount(weapon,id?'saber':'claw',['Blade'])
    blade.position.copy(Blade.position);restAngle=Blade.rotation.z
    blade.add(Blade);Blade.position.set(0,0,0);Blade.rotation.set(0,0,0)
    sockets=mount(blade,id?'saber':'claw',['BladeRoot','BladeTip','Edge','Spine'])
  }else{piece(blade,metal,mat);piece(blade,glow,flow)}
  const halo=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{tint:{value:new T.Vector3((color>>16)/255,((color>>8)&255)/255,(color&255)/255)}},
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 tint;void main(){gl_FragColor=vec4(tint,.16);}'})
  const auraMesh=piece(blade,aura,halo)
  const motes=new Batch()
  for(let j=0;j<7;j++)motes.box(j%2?-.87:.71,j*.57,0,.21,.32,.19,j%2?edge:white,0)
  const spark=piece(blade,motes,flow)
  // Blade trail samples root-space tip and heel paths, including spins.
  if(!sockets){
    sockets={}
    for(const [name,x,y] of [['BladeTip',path(1),length],['BladeRoot',0,0],['Edge',-1,0],['Spine',1,0]]){
      const obj=sockets[name]=new T.Group()
      obj.name=name;obj.position.set(x,y,0);blade.add(obj)
    }
  }
  const history=[],geo=new T.BufferGeometry(),capacity=64
  let speed=0,previous=-1,stop=0
  const verts=new T.BufferAttribute(new Float32Array(18*capacity),3)
  const uv=new T.BufferAttribute(new Float32Array(12*capacity),2)
  geo.setAttribute('uv',uv)
  geo.setAttribute('position',verts)
  const rgb=c=>new T.Vector3((c>>16)/255,((c>>8)&255)/255,(c&255)/255)
  const ribbon=new T.Mesh(geo,new T.ShaderMaterial({...mask,transparent:true,side:T.DoubleSide,
    forceSinglePass:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{outer:{value:rgb(color)},inner:{value:rgb(edge)},power:{value:0},strength:{value:0},phase:{value:0},kind:{value:id},charge:{value:0}},
    vertexShader:`varying vec2 sweep;
      void main(){sweep=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 sweep;
      uniform vec3 outer,inner;
      uniform float power,strength,phase,kind,charge;
      void main(){
        float t=sweep.y,r=sweep.x;
        float flow=fract(floor(62.*r)*.381+floor(21.*t-phase*26.)*.37);
        float taper=pow(max(0.,1.-t),1.3);
        float wave=.016*sin(30.*t-18.*phase+kind);
        float edge=.985-mix(.11,.39,step(1.,kind))*t*t+wave;
        float band=abs(r-edge);
        float filament=exp(-band*125.)+.38*exp(-band*28.);
        float cell=floor(r*54.)*.84;
        float split=fract(cell+t*1.68-phase*3.);
        float echo=exp(-abs(r-.8+.29*t+wave)*137.)+.63*exp(-abs(r-.62+.38*t)*118.);
        if(kind==0.)echo+=exp(-abs(r-.51-.32*t)*80.);
        if(kind==1.)echo*=step(.26,flow);
        if(kind==3.)echo+=exp(-abs(r-.9+.41*t-wave)*108.);
        float plume=smoothstep(.025,.91,r)*(1.-smoothstep(edge,1.,r));
        float fade=taper*step(.68*t*t,flow);
        vec3 glow=outer*(plume*(.45+.51*split)+1.32*filament);
        glow+=inner*(.89*echo+.52*filament)+vec3(.95,.91,1.)*exp(-band*204.);
        if(kind==2.)glow+=inner*(.68*pow(split,8.)*plume+charge*exp(-abs(t-.55)*13.)*(.45+echo));
        gl_FragColor=vec4(glow*fade,power*strength);
      }`}))
  ribbon.frustumCulled=false
  function update(g,time,aspect,side,up,strength){
    const p=g.p,t=g.inspect?1-g.inspect/1.85:0,show=ease(t*5)*ease((1-t)*5)
    const heavy=g.heavy,move=STRIKES[+heavy],elapsed=g.slash?move.duration-g.slash:0
    if(elapsed<previous||!g.slash){stop=0;if(elapsed)history.length=0}
    previous=elapsed
    if(g.slash&&g.contactFX&&elapsed>=move.impact)stop=heavy?.046:.022
    const freeze=stop*(1-ease((elapsed-move.impact-stop)/(move.duration-move.impact-stop)))
    const atk=(elapsed>move.impact?Math.max(move.impact,elapsed-freeze):elapsed)/move.duration
    const dual=id===3,claw=id===0,active=!dual||heavy||(g.combo?1:-1)===sign
    const small=clamp(aspect/1.42,.61,1),wave=Math.sin(t*TAU),swap=clamp(p.swap/.215,0,1)
    const contact=move.impact/move.duration,span=heavy?(id===2?.134:.118):id===1?.181:.207
    // Compressed spacing around the apex, then a slower braking arc.
    const raise=ease(atk/(contact-span)),phase=(atk-contact)/span
    const cut=phase<0?.5*ease(1+phase*.95):.5+.5*ease(phase*.82)
    const stroke=phase<0?.5*Math.pow(clamp(1+phase,0,1),2.42):1-.5*Math.pow(clamp(1-phase*.82,0,1),2.95)
    const back=ease((atk-contact-span*1.16-.035)/(1-contact-span*1.16-.035))
    const force=active?1:.13
    const wind=raise*(1-stroke)*force,follow=stroke*(1-back)*force
    const thrust=Math.sin(PI*stroke)*force
    const alt=!heavy&&!dual&&!g.combo&&!claw
    const jab=id===1&&heavy
    const base=claw?17:dual?15.4:id===2?16:14.2
    const x=base+wind*(alt?-17:heavy?5:2)-follow*(claw?12:jab?8:heavy?22:17)-thrust*(claw?-2:jab?5:1)
    const y=(claw?-7.3:-12.6)+wind*(alt?-1:heavy?6:3.4)+follow*(claw?-.7:jab?5:alt?4:2.4)+thrust*(claw?9:jab?3.4:4.4)
    const depth=(claw?-32:-33)-(jab?21*stroke*(1-back):8*thrust)-follow*3+wind*2
    arm.position.set(sign*(x*small-show*(dual?3.2:claw?5:7)+side),
      y+up+show*(claw?1.7:5.1)-swap*15-p.walk*.68,
      depth-show*4-(1-small)*7+(dual?sign*thrust*2:0))
    arm.scale.set(sign,1,1)
    arm.rotation.set(0,0,0)
    const rest=claw?-.53:id===2?.27:.16
    const start=claw?(g.combo?-1.69:-1.39):alt?1.43:jab?.21:heavy?-.94:-.64
    const end=claw?(g.combo?.44:.87):alt?-.36:jab?.68:heavy?1.51:1.38
    const tilt=rest*(1-wind-follow)+start*wind+end*follow
    const drive=wind+follow
    const lag=drive*Math.sin((stroke-.42)*PI)
    arm.rotation.y=sign*(.13*lag+(dual?.065*sign*drive:0))
    pivot.rotation.order='ZXY'
    pivot.rotation.set(-.17+.013*side+show*.15-(jab?1.27*drive:0)-thrust*(jab?.05:claw?.08:id===2?.51:.29),
      .18+show*wave*.43+(claw?-.32*thrust:.12*thrust)+drive*(alt?PI:0),
      tilt+show*(claw?.21:.52)+swap*.48)
    weapon.rotation.set(.07*lag,0,(jab?.02:claw?.24:.16)*lag);weapon.position.set(0,0,0)
    blade.rotation.z=restAngle;blade.scale.y=1
    const spin=ease((t-.12)/.65)
    if(claw){
      const turn=-TAU*spin,c=Math.cos(turn),s=Math.sin(turn)
      weapon.rotation.z+=turn
      weapon.position.set(-.4*(1-c)+1.46*s,1.46*(1-c)+.4*s,0)
      pivot.rotation.z+=show*wave*.29
    }else if(id===1){
      latch.rotation.z=wind*.74-lag*.28+TAU*ease((t-.04)/.48)+TAU*ease((t-.46)/.46)
      blade.rotation.z=PI*.92*Math.sin(PI*ease((t-.14)/.57))
      weapon.rotation.z=-TAU*spin
      latch.position.z=-.38+show*1.5
    }else if(id===2){
      blade.scale.y=Math.max(.025,(1-.92*Math.sin(PI*ease((t-.15)/.56)))*(1-swap))
      blade.scale.x=1+wind*.18
      pivot.rotation.z+=show*(.18+wave*.56)
      weapon.rotation.y=show*wave*.87
    }else{
      weapon.rotation.z+=sign*TAU*ease((t-(sign===1?.09:.21))/.56)
      pivot.rotation.z+=show*.58
      arm.position.z+=show*sign*2.1
    }
    grip.pose(g.inspect?'inspect':heavy?'heavy':'light',g.inspect?t:active?atk:0)
    elbow.set(sign*(18*small-4*lag),-24+drive*3,-17-3*cut*drive)
    grip.reach(arm,sign,elbow)
    const u=(time*1.24+(sign<0?.5:0))%1
    auraMesh.visible=spark.visible=strength>0
    spark.position.set(path(u)-1.64,u*length,.64)
    spark.rotation.z=Math.sin(time*8)*.33
    const trailing=strength>0&&(g.inspect||active&&phase>-.9&&phase<1.4)
    const boosted=heavy&&g.slash
    const ufx=ribbon.material.uniforms
    ufx.strength.value=strength
    ufx.phase.value=time
    ufx.charge.value=boosted?1:0
    if(!strength||time-history[0]?.time>.2||time<history[0]?.time)history.length=0
    if(trailing&&time!==history[0]?.time){
      const a=sockets.BladeRoot.getWorldPosition(new T.Vector3()),b=sockets.BladeTip.getWorldPosition(new T.Vector3())
      const prev=history[0]
      speed=prev?Math.min(1,b.distanceTo(prev.b)/(time-prev.time)/480):0
      history.unshift({time,a,b,speed})
    }
    const top=history.reduce((v,h)=>Math.max(v,h.speed),0)
    const life=.067+strength*(boosted&&id===2?.124:boosted?.081:.035)+top*.038
    ufx.power.value=(.58+top*.68)*(boosted?1.32:1)*(dual?.8:1)*(g.inspect?.74:1)
    while(history.length>capacity||history.length&&time-history.at(-1).time>life)history.pop()
    let n=0
    for(let j=1;j<history.length;j++){
      const old=history[j],now=history[j-1]
      const put=(v,r,t)=>{
        uv.setXY(n,r,(time-t)/life)
        verts.setXYZ(n++,v.x,v.y,v.z)
      }
      put(now.a,0,now.time);put(now.b,1,now.time);put(old.b,1,old.time)
      put(old.b,1,old.time);put(old.a,0,old.time);put(now.a,0,now.time)
    }
    uv.needsUpdate=verts.needsUpdate=true;geo.setDrawRange(0,n);ribbon.visible=!!n
  }
  return {arm,grip,sleeve,ribbon,update,history,sockets,get speed(){return speed}}
}
export class BladeRig{
  constructor(scene,mat){
    this.flow=flowMaterial()
    this.sets=BLADES.map((_,i)=>(i===3?[1,-1]:[1]).map(sign=>{
      const obj=knife(i,sign,mat,this.flow)
      scene.add(obj.arm,obj.ribbon)
      return obj
    }))
  }
  update(id,g,time,aspect,side,up,strength=0){
    this.flow.uniforms.time.value=time
    this.sets.forEach((items,i)=>{
      for(const item of items){
        item.arm.visible=item.sleeve.visible=i===id
        if(i===id)item.update(g,time,aspect,side,up,strength)
        else{item.ribbon.visible=false;item.history.length=0}
      }
    })
  }
}
