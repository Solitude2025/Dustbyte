import * as T from 'three'
import {W,D} from './world.js'
import {Batch} from './mesh.js'
import {rand,TAU} from './core.js'

// The port sits beyond the destructible basin. Its own reflection layer keeps
// the wet street capture independent of the number of actors and debris.
export function nightPort(scene,world){
  const {W,D,modern}=world
  const root=new T.Group(),R=rand(49111),city=new Batch(),works=new Batch()
  scene.add(root)
  const mat=new T.ShaderMaterial({
    vertexShader:`attribute vec3 pigment;varying vec3 rgb;varying vec3 p;
      void main(){rgb=pigment;p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 rgb,p;
      void main(){
        float haze=smoothstep(55.,225.,length(p-cameraPosition));
        vec3 col=mix(rgb,vec3(.13,.25,.37),haze*.65);
        gl_FragColor=vec4(col,1.);
      }`
  })
  const windows=mat.clone()
  windows.fragmentShader=`varying vec3 rgb,p;
    float hash(vec2 a){return fract(dot(fract(a*.1031),vec2(271.1,113.7)));}
    void main(){
      vec3 n=abs(cross(dFdx(p),dFdy(p)));
      vec2 st=vec2(n.x>n.z?p.z:p.x,p.y)/vec2(1.46,2.24);
      vec2 k=floor(st),s=fract(st);
      float district=hash(floor(k/vec2(9.,6.)));
      float neon=step(.66,s.x)*step(.52,s.y)*step(.26,hash(k));
      vec3 col=rgb*(.78+.32*step(.16,s.x));
      col+=neon*mix(vec3(.16,.78,1.),vec3(1.,.58,.27),step(.73,district))*(.25+.75*hash(k.yx));
      col+=vec3(.04,.18,.29)*step(.87,s.x)*step(.6,district);
      gl_FragColor=vec4(mix(col,vec3(.11,.22,.33),.69*smoothstep(90.,209.,distance(p,cameraPosition))),1.);
    }`
  function build(batch,material=mat){
    const mesh=batch.mesh(material);mesh.layers.enable(3);root.add(mesh)
    return mesh
  }
  const dark=0x0b1121,steel=0x2c405a,red=0xff3821,amber=0xffbc50,cyan=0x27eaff
  for(let j=0;j<3;j++)for(let i=0;i<40;i++){
    // The inner ring clears even a corner of the full playable square.
    const a=i*TAU/40+j*.043,r=Math.hypot(W,D)*.5+19+j*21+R()*11
    const x=W*.5+Math.sin(a)*r,z=D*.5-Math.cos(a)*r
    const w=9+R()*13,h=31+R()*65+j*15
    city.box(x,h*.5,z,w,h,w,[0x0c182a,0x172a43,0x101631][j])
    city.box(x,h+4,z,w*.6,8,w*.68,0x122139)
    works.box(x,h+10,z,.41,10,.43,steel)
    works.box(x,h+15,z,.83,.86,.82,red,0)
    const c=[cyan,red,amber,0xfc3388][i%4]
    works.box(x+w*.42,h*.68,z+w*.51,.72,h*.5,.5,c,0)
    works.box(x,h-1,z,w*1.03,.35,w*1.03,c,0)
    if(i%3===1){
      works.box(x-w*.32,h*.55,z+w*.53,4,18,1,dark)
      for(let k=0;k<7;k++)works.box(x-w*.32,h*.55-6+k*2,z+w*.54+.6,1+R()*2,1.16,.2,c,0)
    }
  }
  build(city,windows)
  // Six concentric rings with inset shutters, maintenance ribs and hot core.
  const rotor=new Batch(),hub=new Batch()
  function sector(batch,a,b,r,s,z,color,offset=0){
    const p=(t,d)=>[Math.sin(t)*d,Math.cos(t)*d,z]
    batch.quad([...p(a,r),...p(b,r),...p(b+offset,s),...p(a+offset,s)],color)
  }
  for(let j=0;j<96;j++){
    const a=j*TAU/96,b=(j+1)*TAU/96
    sector(hub,a,b,0,32,-3,dark)
    sector(hub,a,b,0,8,-1,j%4?0xffbf47:0xffe275)
    sector(hub,a,b,8,9,0,red)
    sector(hub,a,b,10,20,-1,0xff4411)
    sector(hub,a,b,20,21,0,j%3?0x893020:0xfd6922)
    sector(hub,a,b,22,24,0,0x302238)
    sector(hub,a,b,24,26,0,j%8<6?red:steel)
    sector(hub,a,b,26,26.38,.12,0xff8041)
    sector(hub,a,b,27.5,30,0,j%4?0x382737:0x482731)
    sector(hub,a,b,30,30.4,0,j%8<5?0xf34726:0x3e4658)
    if(j%4===0){
      sector(rotor,a,a+.11,10,20,.1,0x45172a,.15)
      sector(rotor,a+.11,a+.128,10,20,.2,amber,.15)
      sector(hub,a,a+.042,19,31,.55,dark)
      sector(hub,a,a+.021,26.5,31,.65,0x663540)
      sector(hub,a+.08,a+.13,27,27.65,.3,amber)
    }
  }
  const wheel=build(rotor),station=build(hub)
  wheel.position.set(modern?128.5:64.5,modern?62:45,-7);station.position.copy(wheel.position)
  const glow=new T.Mesh(new T.PlaneGeometry(89,89),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){
      float d=length(p);
      float flare=.76*exp(-d*d*24.)+.34*exp(-abs(d-.279)*37.);
      gl_FragColor=vec4(1.,.21,.017,flare);
    }`
  }))
  glow.position.copy(station.position);glow.position.z+=1;glow.layers.enable(3);root.add(glow)
  for(const s of [-1,1]){
    const x=(modern?128.5:64.5)+s*31
    works.box(x,23,-9,6,46,6,dark)
    for(let i=0;i<10;i++)works.box(x,6+i*4,-5.9,3,.68,.41,i%3?red:amber,0)
  }
  const train=new Batch()
  for(let i=0;i<5;i++){
    const x=i*12.5
    train.box(x,0,0,12,3.95,3.7,steel)
    train.box(x,.11,1.86,11.68,2,.16,dark)
    train.box(x,-1.38,1.95,11.94,.21,.11,cyan,0)
    for(let j=0;j<5;j++){
      const a=x+2.23*(j-2)
      train.box(a,.24,2,1.83,1.36,.13,0xffb351,0)
      train.box(a+.2,.04,2.13,.46,.73,.1,0x6c4033)
    }
  }
  const cars=build(train)
  cars.scale.set(1.16,1.38,1)
  if(!modern){works.box(-14,58,16,124,2,5,dark)
  works.box(-14,57.6,18.54,124,.27,.1,steel)
  for(const x of [-62,-35,-8])works.box(x,29,16,3.2,58,3.2,dark)
  works.box(46,60,16,6,10,8,steel)
  works.box(46,60,20.1,4,.45,.3,red,0)
  }
  build(works)
  const drone=new Batch()
  drone.box(0,0,0,8,2.2,4,dark)
  drone.box(0,1,0,4,1.3,3,steel)
  drone.box(0,-1.25,0,3,.67,2.5,cyan,0)
  for(const s of [-1,1]){
    drone.box(s*4,0,-1,3,1.25,6,steel)
    drone.box(s*4,0,2,2,.34,.22,red,0)
    drone.box(s*3,1.22,0,.31,1,.4,red,0)
  }
  const patrol=build(drone)
  const cone=new T.Mesh(new T.CylinderGeometry(.58,7,29,12,1,true),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying float fall;void main(){fall=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float fall;void main(){gl_FragColor=vec4(.07,.76,1.,.75*fall*fall);}`
  }))
  cone.layers.set(2);root.add(cone)
  return (t,amount)=>{
    root.visible=modern||amount>0
    if(!root.visible)return
    wheel.rotation.z=t*.089
    if(modern)cars.position.set(-96+t*15%399,43.8,103)
    else cars.position.set(-87+59*Math.cos(t*.21),61.72,16)
    patrol.position.set((modern?148:95)+Math.sin(t*.29)*6,54+Math.cos(t*.68)*2,30)
    patrol.rotation.y=-.54
    cone.rotation.z=-.75+.12*Math.cos(t*.79)
    cone.position.set(0,-14.5,0).applyQuaternion(cone.quaternion).add(patrol.position)
  }
}
