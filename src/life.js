import * as T from 'three'
import {Batch} from './mesh.js'
import {hash,rand,TAU} from './core.js'
import {liftHeight} from './motion.js'

function surface(v,cloud){
  const w=v.world,r=w.region,u=v.pal.common
  const y=cloud?35:w.sea.height
  const mat=new T.ShaderMaterial({
    uniforms:{field:u.field,style:u.style,weather:u.weather,reflected:u.reflected,reflection:u.reflection,mirror:u.mirrorMatrix},
    transparent:!cloud,depthWrite:cloud,side:T.DoubleSide,
    vertexShader:`varying vec3 p;
      void main(){vec4 a=modelMatrix*vec4(position,1.);p=a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}`,
    fragmentShader:`uniform sampler2D field,reflected;uniform vec4 style,weather;uniform mat4 mirror;uniform float reflection;
    varying vec3 p;
    void main(){
      if(reflection<0.)discard;
      vec2 st=floor(p.xz*12.)/12.;
      float t=style.w*(.33+.67*weather.z);
      vec2 n=texture2D(field,st*.012-vec2(.005,.003)*t).rg;
      float ripple=texture2D(field,st*vec2(.085,.31)-vec2(.021,.19)*t).r;
      float h=length(cameraPosition-p);
      ${cloud?`
      float body=smoothstep(.2,.81,n.r+.33*ripple);
      vec3 color=mix(vec3(.39,.49,.69),vec3(.99,.92,.83),floor(body*9.)/9.);
      gl_FragColor=vec4(mix(color,vec3(.68,.74,.83),smoothstep(64.,345.,h)),1.);`:`
      vec3 c=${r===2?'vec3(.014,.146,.22)':'vec3(.08,.48,.43)'}*(.61+n.r);
      c+=smoothstep(.69,.86,ripple)*vec3(.26,.48,.5);
      if(reflection>0.&&abs(p.y-${y}.)<.2){
        vec4 a=mirror*vec4(p,1.);
        vec2 uv=.5+.5*a.xy/a.w+vec2(.014,.07)*(ripple-.5);
        c=mix(c,texture2D(reflected,uv).rgb,.35*reflection);
      }
      gl_FragColor=vec4(c,.77);`}
    }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(cloud?1050:r===2?420:w.W,cloud?1050:w.D),mat)
  mesh.rotation.x=-Math.PI/2;mesh.position.set(r===2?395:w.W/2,y,w.D/2);v.scene.add(mesh)
  if(w.sea?.upper){
    const [x,z,a,h]=w.sea.upper,pool=new T.Mesh(new T.CircleGeometry(a,20),mat)
    pool.rotation.x=-Math.PI/2;pool.position.set(x,h,z);v.scene.add(pool)
  }
}
export function life(view){
  const w=view.world,pal=view.pal,R=rand(143),jobs=[]
  if(w.voidY||w.sea)surface(view,!!w.voidY)
  if(w.voidY){
    const b=new Batch()
    for(let j=0;j<21;j++){
      const a=TAU*j/21,d=213+R()*110,x=128+d*Math.cos(a),z=128+d*Math.sin(a),y=53+R()*74
      const span=27+R()*37,deck=18+R()*21
      b.box(x,y,z,span,4,deck,0x405076)
      b.box(x,y-3,z,span*.95,2,deck*.87,0xc7833a)
      b.box(x,y-8,z,span*.7,9,deck*.76,0x364360)
      for(const side of [-1,1]){
        const tx=x+side*span*.32
        b.box(tx,y-11,z,8,12,9,0x293653).box(tx,y-17,z,6,1.6,6,0x56dbfa)
        for(let k=-2;k<=2;k++)b.box(x+k*span*.18,y+2,z+side*deck*.49,2,1.2,1,0xffca65)
      }
      for(let k=-1;k<=1;k++){
        const h=10+R()*34,t=x+k*span*.29,u=z+R()*9-4,width=k?6:11
        b.box(t,y+h*.5,u,width,h,9,0x374368)
        b.box(t,y+h-2,u,width+1,2,10,0xff9858)
        for(let row=6;row<h-3;row+=5)b.box(t,y+row,u,width+.3,1,9.3,0x769bbe)
        if(k===0)b.box(t,y+h+5,u,1,11,1,0x283955).box(t,y+h+11,u,1.4,1.3,1.4,0xff4a35)
      }
      if(j%3===0){
        b.box(x+span*.43,y+14,z+5,2,25,2,0xd48835)
        b.box(x+span*.55,y+26,z+5,31,2,2,0xe29a42)
        b.box(x+span*.55+13,y+19,z+5,.6,14,.6,0x202c43)
      }
    }
    view.scene.add(b.mesh(view.horizon))
    const m=new Batch().box(0,-.24,0,4,.48,4,0xffb732).mesh(pal.plain)
    view.scene.add(m)
    jobs.push(t=>{m.visible=!!w.get(129,58,162);m.position.set(131,liftHeight(t,w.lift),165)})
  }
  for(const o of w.machines){
    const {kind,x,y,z,r,end}=o,b=new Batch(),iron=0x354159,amber=0xffad20
    if(kind==='cart'){
      b.box(0,.54,0,4,1.1,2.8,iron).box(0,1.67,0,4.5,1.44,3,amber)
      for(const i of [-1,1])b.box(i,.38,0,.91,.82,3.11,0x181a2c)
      b.box(0,2.52,0,3.8,.7,2.3,0x5a4152)
    }else if(kind==='fan'||kind==='wheel'){
      b.box(0,0,0,2.3,2.3,2,amber)
      for(let i=0;i<10;i++){
        const a=TAU*i/10,c=Math.cos(a),s=Math.sin(a)
        for(let j=1;j<=r;j++)b.box(j*c,j*s,0,1.1,1.2,1.2,j===r?amber:iron)
        if(kind==='wheel')for(let j=0;j<6;j++){
          const t=a+TAU*j/60
          b.box(r*Math.cos(t),r*Math.sin(t),0,1.2,1.26,2,j===0?amber:iron)
        }
      }
    }else if(kind==='arm'){
      b.box(0,2,0,1.5,4,1.5,amber).box(3,4,0,7,1.6,1.5,iron)
      b.box(6,2.9,0,1,3,1,amber).box(6,1,0,.61,.98,.62,0x70efff)
    }else if(kind==='falls'){
      for(let i=-9;i<=9;i++){
        const h=y-end
        b.box(i,-h*.5,.4+R(),1.04,h,.53,i%3?0x50acae:0x97e9db)
      }
    }
    const m=b.mesh(pal.plain)
    m.position.set(x+.5,y,z+.5);view.scene.add(m)
    jobs.push((t,q)=>{
      const seconds=t*(kind==='cart'?.31:.19)
      if(kind==='wheel'||kind==='fan'){
        m.visible=!!w.get(x,y,Math.floor(z)-2)
        m.rotation.z=t*(kind==='wheel'?.29:1.7)
      }
      if(kind==='arm'){
        m.visible=!!w.get(x,y-1,z)
        m.rotation.y=Math.sin(seconds*4)*1.4
      }
      if(kind==='cart'){
        m.position.x=x+end*(.5-.5*Math.cos(seconds))
        m.visible=!!w.get(Math.floor(m.position.x),y-1,z)
      }
      if(!q||Math.hypot(view.cam.position.x-x,view.cam.position.z-z)>125)return
      const count=kind==='falls'?125:kind==='forge'?12:kind==='ore'?23:0
      for(let j=0;j<count*q;j++){
        const f=(hash(j,y,x)+seconds*(kind==='ore'?.18:2))%1
        if(kind==='falls')view.putCube(x+(hash(j,4,9)-.5)*19,y-f*(y-end),z+2+f*f*1.7,.18,1.6,.18,0xb8fff6)
        if(kind==='forge')view.putCube(x+Math.sin(j)*3,y+f*5,z+f,.078,.15,.08,0xff9850)
        if(kind==='ore')view.putCube(x+f*end,y+.31,z+.5,.99,.68,1.1,0x793729)
      }
    })
  }
  if(w.region===4||w.region===0)jobs.push((t,q)=>{
    for(let j=0;j<32*q;j++){
      const x=view.cam.position.x+32*hash(j,4,6)-16,z=view.cam.position.z+32*hash(5,j,1)-16
      const y=w.surface(x,z,view.cam.position.y+4),p=t+j
      if(y<3||Math.abs(y-view.cam.position.y)>6)continue
      if(w.region===4){
        view.putCube(x+Math.sin(p),y+1.4+Math.sin(p*1.7),z+Math.cos(p),.055,.06,.07,0xcfff43)
        if(j%6===1)for(const a of [-1,1])view.putCube(x+a*.087,y+2+.058*Math.sin(p*17),z+Math.cos(p),.115,.06,.21,0x49c8ff)
      }
    }
    if(w.region===0)for(const [x,z] of [[188,205],[161,127],[98,223],[214,236]]){
      for(let i=0;i<44*q;i++){
        const a=t*4+i*.8,f=(i/44+t*.68)%1
        view.putCube(x+Math.cos(a)*f*2,w.top(x,z)+f*6,z+Math.sin(a)*f*2,.13,.065,.21,0xe49758)
      }
    }
  })
  if([0,4,6].includes(w.region))jobs.push((t,q)=>{
    for(let j=0;j<8*q;j++){
      const a=t*.105+j*.052
      const x=w.W*.52+Math.cos(a)*79+Math.sin(j*74)*7
      const z=w.D*.47+Math.sin(a)*87+Math.cos(j*23)*6
      const y=(w.region===6?101:88)+j*.85+Math.sin(a*4)*7
      if(w.top(x,z)>y-3)continue
      const flap=Math.sin(t*6+j)*.21
      view.putCube(x,y,z,.33,.17,.63,0x1d2736)
      for(const d of [-1,1]){
        view.putCube(x+d*.38,y+flap,z,.53,.11,.32,0x273647)
        view.putCube(x+d*.84,y+2.1*flap,z+.15,.48,.08,.22,0x172330)
      }
    }
  })
  return (time,amount)=>{for(const tick of jobs)tick(time,amount/100)}
}
