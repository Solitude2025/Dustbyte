import * as T from 'three'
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
  const glove=new Batch(),metal=new Batch(),glow=new Batch(),handle=new Batch(),hinge=new Batch()
  // A separate forearm connects the wrist to the elbow through the entire stroke.
  const cuff=new Batch()
  for(let j=0;j<12;j++){
    const c=j===1?color:j===2?dark:j===3?steel:j<3?iron:0x203346
    cuff.box(0,0,j+.5,4.97+j*.24,4.1+j*.18,1.13,c)
    cuff.box(0,2.07+j*.09,j+.5,3.94,.19,.77,j===3?edge:iron)
  }
  const sleeve=cuff.mesh(mat),wrist=new T.Vector3(),fore=new T.Vector3(),forward=new T.Vector3(0,0,1)
  glove.box(.42,-.7,0,5.2,5.2,4.4,0x201927)
  glove.box(1.9,-.55,1,2.52,4.47,2.7,iron)
  for(let j=id===0?1:0;j<4;j++){
    const y=1.08-j*1.11
    glove.box(-.43,y,1.99,3.91-j*.19,1.03,1.55,0x2a2231)
    glove.box(-.86,y+.17,2.72,2.34-j*.14,.62,.36,j===0?steel:0x545267)
    glove.box(-1.85+j*.09,y,.82,1.3,1,1.97,0x473541)
  }
  if(id===0){
    glove.box(-.4,1.46,.05,1.86,1.56,4.65,iron)
    glove.box(-.4,1.46,2.36,1.43,1.07,.52,steel)
    glove.box(-1.86,.28,1,1.51,1.86,2.55,0x473541)
    glove.box(-1.74,.22,2.29,1.1,1.19,.54,steel)
  }else{
    glove.box(-1.88,1.62,1.31,1.78,1.21,2.59,0x392935)
    glove.box(-1.74,1.89,2.46,1.66,.69,.61,steel)
  }
  glove.box(2.31,.51,2.43,1.36,2.72,.4,dark)
  for(let j=0;j<3;j++)glove.box(2.3,1.21-j*.68,2.7,.85,.33,.21,j===1?edge:color,0)
  piece(pivot,glove,mat)
  if(id===0){
    // Index through pommel ring, cutting edge exits the little-finger side.
    handle.box(-.4,-2.04,.1,1.83,4.46,1.72,dark)
    for(let j=0;j<5;j++)handle.box(-.4,-.64-j*.78,.1,2.24,.53,1.98,j===4?brass:iron)
    handle.box(-.8,-3.54,.13,3.07,.83,2.18,iron)
    handle.box(-.8,-3.54,1.24,2.65,.37,.15,color,0)
    for(let j=0;j<24;j++){
      const a=TAU*j/24
      handle.box(-.4+Math.cos(a)*1.64,1.46+Math.sin(a)*1.64,1.94,.82,.82,.92,j%6===0?brass:dark)
      handle.box(-.4+Math.cos(a)*1.61,1.46+Math.sin(a)*1.61,2.45,.5,.5,.18,edge,0)
    }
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
  piece(weapon,handle,mat)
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
  piece(blade,metal,mat);piece(blade,glow,flow)
  const halo=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{tint:{value:new T.Vector3((color>>16)/255,((color>>8)&255)/255,(color&255)/255)}},
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 tint;void main(){gl_FragColor=vec4(tint,.16);}'})
  piece(blade,aura,halo)
  const motes=new Batch()
  for(let j=0;j<7;j++)motes.box(j%2?-.87:.71,j*.57,0,.21,.32,.19,j%2?edge:white,0)
  const spark=piece(blade,motes,flow)
  // Blade trail samples root-space tip and heel paths, including spins.
  const tip=new T.Vector3(path(1),length,0),heel=new T.Vector3(0,.7,0)
  const history=[],geo=new T.BufferGeometry(),verts=new T.BufferAttribute(new Float32Array(18*12),3)
  geo.setAttribute('position',verts)
  const ribbon=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:true,opacity:.21,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}))
  ribbon.frustumCulled=false
  function update(g,time,aspect,side,up){
    const p=g.p,t=g.inspect?1-g.inspect/1.85:0,show=ease(t*5)*ease((1-t)*5)
    const heavy=g.heavy,move=STRIKES[+heavy],atk=g.slash?clamp(1-g.slash/move.duration,0,1):0
    const dual=id===3,claw=id===0,active=!dual||heavy||(g.combo?1:-1)===sign
    const small=clamp(aspect/1.42,.61,1),wave=Math.sin(t*TAU),swap=clamp(p.swap/.215,0,1)
    const contact=move.impact/move.duration,span=heavy?.145:.225
    const raise=ease(atk/(contact-span)),cut=ease((atk-contact+span)/(2*span))
    const back=ease((atk-contact-span-.035)/(1-contact-span-.035))
    const force=active?1:.13
    const wind=raise*(1-cut)*force,follow=cut*(1-back)*force
    const thrust=Math.sin(PI*cut)*force
    const alt=!heavy&&!dual&&!g.combo
    const jab=id===1&&heavy
    const base=claw?17:dual?15.4:id===2?16:14.2
    const x=base+wind*(alt?-6:heavy?4:2)-follow*(claw?15:jab?8:heavy?19:15)-thrust*(claw?0:jab?5:1)
    const y=(claw?-7.3:-12.6)+wind*(alt?-1:heavy?6:3.4)+follow*(claw?-.7:jab?5:alt?4:2.4)+thrust*(claw?6:jab?3.4:4.4)
    const depth=(claw?-32:-33)-thrust*(id===1&&heavy?17:8)-follow*3+wind*2
    arm.position.set(sign*(x*small-show*(dual?3.2:claw?5:7)+side),
      y+up+show*(claw?1.7:5.1)-swap*15-p.walk*.68,
      depth-show*4-(1-small)*7+(dual?sign*thrust*2:0))
    arm.scale.set(sign,1,1)
    arm.rotation.set(0,0,0)
    const rest=claw?-.53:id===2?.27:.16
    const start=claw?(alt?.17:-.04):alt?1.43:jab?.21:heavy?-.94:-.64
    const end=claw?(alt?-1.52:-1.18):alt?-.36:jab?.68:heavy?1.51:1.38
    const tilt=rest*(1-wind-follow)+start*wind+end*follow
    pivot.rotation.order='ZXY'
    pivot.rotation.set(-.17+.013*side+show*.15-(jab?.59*follow:0)-thrust*(jab?.94:claw?.08:id===2?.51:.29),
      .18+show*wave*.43+(claw?-.42*thrust:.17*thrust),
      tilt+show*(claw?.21:.52)+swap*.48)
    weapon.rotation.set(0,0,0);weapon.position.set(0,0,0)
    blade.rotation.z=claw?1.96:0;blade.scale.y=1
    const spin=ease((t-.12)/.65)
    if(claw){
      const turn=-TAU*spin,c=Math.cos(turn),s=Math.sin(turn)
      weapon.rotation.z=turn
      weapon.position.set(-.4*(1-c)+1.46*s,1.46*(1-c)+.4*s,0)
      pivot.rotation.z+=show*wave*.29
    }else if(id===1){
      latch.rotation.z=TAU*ease((t-.04)/.48)+TAU*ease((t-.46)/.46)
      blade.rotation.z=PI*.92*Math.sin(PI*ease((t-.14)/.57))
      weapon.rotation.z=-TAU*spin
      latch.position.z=-.38+show*1.5
    }else if(id===2){
      blade.scale.y=Math.max(.025,(1-.92*Math.sin(PI*ease((t-.15)/.56)))*(1-swap))
      pivot.rotation.z+=show*(.18+wave*.56)
      weapon.rotation.y=show*wave*.87
    }else{
      weapon.rotation.z=sign*TAU*ease((t-(sign===1?.09:.21))/.56)
      pivot.rotation.z+=show*.58
      arm.position.z+=show*sign*2.1
    }
    wrist.set(.89,-1.83,-.89).applyQuaternion(pivot.quaternion)
    wrist.x*=sign;wrist.add(arm.position)
    sleeve.position.copy(wrist)
    fore.set(sign*18*small,-24,-17).sub(wrist)
    sleeve.scale.z=fore.length()/12
    sleeve.quaternion.setFromUnitVectors(forward,fore.normalize())
    const u=(time*1.24+(sign<0?.5:0))%1
    spark.position.set(path(u)-1.64,u*length,.64)
    spark.rotation.z=Math.sin(time*8)*.33
    const trailing=g.inspect||active&&atk>contact-span&&atk<contact+span+.16
    ribbon.material.opacity=(heavy&&g.slash?.25:.15)*(dual?.67:1)
    if(!trailing||time-history[0]?.time>.13)history.length=0
    if(trailing&&time!==history[0]?.time){
      blade.updateWorldMatrix(true,false)
      history.unshift({time,a:heel.clone().applyMatrix4(blade.matrixWorld),b:tip.clone().applyMatrix4(blade.matrixWorld)})
      while(history.length>12||time-history.at(-1).time>.093)history.pop()
    }
    let n=0
    for(let j=1;j<history.length;j++){
      const old=history[j],now=history[j-1]
      for(const v of [now.a,now.b,old.b,old.b,old.a,now.a])verts.setXYZ(n++,v.x,v.y,v.z)
    }
    verts.needsUpdate=true;geo.setDrawRange(0,n);ribbon.visible=!!n
  }
  return {arm,sleeve,ribbon,update,history}
}
export class BladeRig{
  constructor(scene,mat){
    this.flow=flowMaterial()
    this.sets=BLADES.map((_,i)=>(i===3?[1,-1]:[1]).map(sign=>{
      const obj=knife(i,sign,mat,this.flow)
      scene.add(obj.arm,obj.sleeve,obj.ribbon)
      return obj
    }))
  }
  update(id,g,time,aspect,side,up){
    this.flow.uniforms.time.value=time
    this.sets.forEach((items,i)=>{
      for(const item of items){
        item.arm.visible=item.sleeve.visible=i===id
        if(i===id)item.update(g,time,aspect,side,up)
        else{item.ribbon.visible=false;item.history.length=0}
      }
    })
  }
}
