import * as T from 'three'
import {options} from './lighting-options.js'
import {mask} from './combat-fx.js'
import {BladeRig} from './blades.js'
import {reloadRig} from './gauntlet.js'
import {mount,lightKit} from './kit.js'
import {Batch} from './mesh.js'
import {tint,blend} from './textures.js'
import {mix,clamp,rand,TAU,damp,PI} from './core.js'

// Separate, low-resolution camera pass for the hands and original arcade equipment.
// All pieces are constructed in a small integer grid, with hand-placed decals.
const black=0x141825,deep=0x1e2333,coal=0x30384a,steel=0x4a5669,edge=0x788696,
  ice=0xb5cdcf,white=0xfff5d9,amber=0xffb32b,orange=0xf67a22,shade=0x9c3520,
  aqua=0x50f8f7,glow=0xbafffc,blue=0x13869d,red=0xff4437,
  leather=0x754336,glove=0x3c2b32,cloth=0x1c404c

// A cluster of stepped jets in barrel coordinates. The base stays anchored
// while the hot core and individual tongues stretch and collapse.
function muzzleJet(color,R){
  const b=new Batch()
  for(let ray=0;ray<12;ray++){
    const a=ray*2.4,reach=ray===0?0:4.6+R()*7.7
    const length=ray===0?21:4.5+R()*11,steps=ray===0?8:5
    for(let j=0;j<steps;j++){
      const t=(j+.5)/steps,r=reach*t
      const w=(ray===0?4.8:1.35+R()*1.8)*(1.14-.85*t)
      b.box(Math.cos(a)*r,Math.sin(a)*r,-t*length,w,w,length/steps*1.17,
        j<2||ray===0&&j<6?0xfff9ce:color,.55)
    }
  }
  return b.mesh(new T.ShaderMaterial({...mask,transparent:true,depthWrite:false,
    uniforms:{pulse:{value:0},angle:{value:0}},
    vertexShader:`
      attribute vec3 pigment;
      uniform float pulse,angle;
      varying vec3 heat;
      void main(){
        vec3 p=position;
        float t=clamp(-p.z/21.,0.,1.);
        float flicker=sin(floor(p.z*.32)+angle+9.*pulse);
        p.xy*=.86+.22*flicker*t;
        p.z*=.58+.52*pulse+.12*flicker;
        heat=pigment*(1.14-.26*t);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 heat;
      uniform float pulse;
      void main(){gl_FragColor=vec4(heat,smoothstep(0.,.46,pulse)*.88);}
    `}))
}

export function armModel(id,mat){
  let b=new Batch(),supportHand
  const R=rand(188+id)
  const box=(x,y,z,w,h,l,c,sh=1.14)=>{b.box(x,y,z,w,h,l,c,sh)}
  // Jagged edges and broad chamfers survive nearest-neighbor scaling.
  const shell=(x,y,z,w,h,l,c,s=.85)=>{
    box(x,y,z,w-s*2,h,l,c)
    box(x,y,z,w,h-s*2,l,c)
  }
  function casing(x,y,z,w,h,l,c,s=.74){
    shell(x,y,z,w+.23,h+.22,l-.62,black,s+.47)
    shell(x,y,z,w-.47,h-.64,l+.24,black,s)
    shell(x,y+.1,z,w+.33,h+.15,l+.32,c,s)
    box(x,y+h*.5+.15,z,w-s*2-.35,.2,l-.45,tint(c,1.18,8,6,3))
    box(x-w*.5-.06,y+h*.5-s-.18,z,.19,.44,l-.18,tint(c,1.24,12,9,4))
  }
  const side=(x,y,z,h,l,c)=>box(x,y,z,.24,h,l,c,.6)
  const back=(x,y,z,w,h,c)=>box(x,y,z,w,h,.25,c,.44)
  const stripe=(x,y,z,w,l,c)=>box(x,y,z,w,.2,l,c,.6)
  function scratches(x,y,z,w,l,h,light,dark,n=23){
    for(let i=0;i<n;i++){
      const a=R()-.5,d=R()-.5,k=R()>.41?dark:light
      if(i%2)stripe(x+a*w,y+.02,z+d*l,R()*.19+.13,R()*.6+.16,k)
      else side(x-w*.5-.15,y-h/2+a*h,z+d*l,.19+R()*.24,R()*.7+.19,k)
    }
  }
  function nut(x,y,z){
    side(x,y,z,1.14,1.16,black);side(x-.08,y+.075,z,.65,.725,edge)
    side(x-.23,y+.09,z,.2,.48,coal)
  }
  function teeth(x,y,z,n,step,w,c){
    for(let i=0;i<n;i++){
      box(x,y,z+i*step,w,.46,step*.65,c)
      stripe(x,y+.254,z+i*step+.28,w-.27,.24,edge)
    }
  }
  function barrel(x,y,z,l,width=3.4,c=coal){
    shell(x,y,z,width,width,l,c,.68)
    box(x-width/2+.15,y+.37,z,.57,.71,l-.26,steel)
    stripe(x,y+width*.5+.085,z,width*.38,l-.09,edge)
    casing(x,y,z-l*.5+.48,width+.86,width+.87,2.65,deep)
    for(let j=0;j<3;j++)shell(x,y,z-l*.5+2.4+j*.84,width+.43,width+.43,.58,black,.6)
  }
  function sight(z,y,w=5.75,high=4.38,col=orange){
    casing(0,y,z,w+1.5,1.51,4.1,coal,.36)
    for(const i of [-1,1]){
      box(i*w*.5,y+high*.49,z,.92,high,2.8,black)
      box(i*w*.5,y+high*.5,z+.22,.53,high-.4,2.67,steel)
      back(i*w*.5,y+high*.58,z+1.47,.5,.89,col)
      box(i*(w*.5-.44),y+high-.28,z,.91,1.19,2.64,coal)
    }
    box(0,y+high,z,w-.48,.92,2.8,black)
    box(0,y+high+.19,z,w-.99,.52,2.39,steel)
    stripe(0,y+high+.55,z,w-1.48,2.23,edge)
    back(0,y+.22,z+2.11,2.07,.267,aqua)
    for(const i of [-1,1])back(i*(w*.5),y+.55,z+2.13,.48,.44,glow)
    return y+high*.53
  }
  function sleeve(x,y,z,mirror=1){
    // Thick, bent gauntlet in the foreground, tapering toward the supporting fingers.
    for(let i=0;i<9;i++){
      const xx=x-mirror*i*.48,yy=y-i*.619,zz=z+i*1.04
      const w=6.46+i*.36
      shell(xx,yy,zz,w,6+i*.19,1.92,i<2?deep:i<4?0x1e727b:i===4?0x34989a:i===5?black:cloth,1.04)
      if(i>4)box(xx-1,yy+2.96+i*.083,zz,w-4,.473,1.21,i%2===0?0x347080:0x22576a)
    }
    casing(x-.1,y+1,z-1.3,6.86,5.25,4.08,deep,.92)
    box(x-2.32,y+2.76,z-1.37,1.67,.83,3.24,coal)
    box(x-1.75,y+3.34,z-1.37,1,.24,2.41,edge)
  }
  function support(z,wide,dy=0){
    sleeve(-wide*.47-3.27,-8.39+dy,z+2.9,1)
    shell(-wide*.5-1.09,-4.2+dy,z,5.13,5.57,7.36,glove,1)
    for(let i=0;i<4;i++){
      const x=-wide*.5-.58,y=-3.24+Math.sin(i*.85)*.53+dy,Z=z+(i-1.5)*1.821
      shell(x,y,Z,3.52,3.9,1.72,deep,.53)
      box(x-1.34,y+.46,Z,1.04,2.08,1.54,coal)
      box(x-1.23,y+1.51,Z,.82,.34,1.29,steel)
      box(x-.76,y+1.87,Z,1.23,.47,1.49,glove)
      box(x-.48,y+2.14,Z,1.09,.28,1.21,leather)
    }
    shell(-wide*.5-2.8,-3.87+dy,z+2.8,3.08,3.16,5.22,black,.65)
    box(-wide*.5-3.61,-2.9+dy,z+2.1,1.74,1.24,2.76,coal)
    box(-wide*.5-3.43,-2.21+dy,z+2.1,1.16,.33,2.62,steel)
  }
  function trigger(){
    shell(.43,-5.68,4.17,5.2,8.42,5.44,black,.73)
    shell(2.31,-6.51,5,6.68,6.38,7.66,coal,1.06)
    for(let i=0;i<3;i++)shell(-1.56,-4.35-i*1.33,2.71,3.13,1.24,4.43,glove,.32)
    sleeve(4.35,-9.23,8.5,-1)
  }
  function screen(x,y,z,w,h,c=aqua){
    back(x,y,z,w,h,black);back(x,y,z+.14,w-.57,h-.61,0x153441)
    for(let j=0;j<3;j++)back(x+(j-1)*(w-.81)/3,y,z+.32,(w-.99)/3-.18,h-.99,c)
  }
  function vents(x,y,z,count,c=black) {
    for(let j=0;j<count;j++){
      side(x,y,z+j*1.67,2.47,1.18,c)
      side(x-.08,y-.847,z+j*1.67,.23,.96,steel)
    }
  }
  let sightY=7.15,tip=-39
  if(id===0){
    // Amber pulse carbine with a cyan cell bank, top bridge and floating reflex frame.
    stripe(0,3.88,-19.76,4.32,7.42,deep)
    teeth(0,4.08,-26.67,8,1.16,3.71,coal)
    side(-4.43,.58,-19.85,2.51,7.19,shade)
    vents(-4.58,.54,-22.13,4)
    for(let j=0;j<2;j++)shell(0,.25,-15+j*1.08,8.48,7.49,.78,j?black:steel,.8)

    box(-4.43,-1.11,-5.95,.64,4.89,15.34,deep)
    box(-4.912,.08,-6.58,.46,3,11.75,shade)
    side(-5.14,.29,-6.48,2.46,10.81,black)
    side(-5.29,.35,-6.65,1.73,9.85,blue)
    side(-4.87,2.13,-6.93,.51,10.68,0xffc759)
    side(-4.88,2.46,-7.42,.34,8.29,amber)
    for(let j=0;j<3;j++)for(let i=0;i<4;i++)
      side(-4.965,1.86+i*.37,-11.51+j*1.52-i*.17,.39,.79,white)
    nut(-5,2.36,1.25);nut(-5,2.36,-1.14)
    scratches(0,4.52,-5.73,9.4,14.6,2.78,0xffce61,0xd95720,12)
    // Stock, spine and beveled rear display.
    casing(.12,-.64,6.84,8.83,7.63,8.31,deep,.91)
    casing(0,1.41,5.69,9.71,5.67,6.43,steel,1.04)
    casing(0,1.52,7.3,9.92,5.68,1.81,orange,1)
    shell(0,1.59,8.87,8.15,4.58,1.32,black,.57)
    screen(0,1.88,9.61,5.18,2.64)
    for(const i of [-1,1])back(i*3.39,1.76,9.69,.63,.91,edge)
    teeth(0,5.09,-11.44,12,1.37,4.89,steel)
    sightY=sight(-3.49,5.76,5.68,4.71,amber)
    // Front post is lower than the rear frame so the center remains unobstructed.
    box(0,4.55,-27.18,1.06,2.46,1.27,black)
    box(0,5.99,-27.18,.46,.69,.66,aqua)
    side(-5.18,-2.18,-1.47,.26,4.84,edge)
    side(-5.01,2.05,5.56,2.54,2.98,deep)
    for(let j=0;j<3;j++)side(-5.144,1.36+j*.67,5.56,.36,2.14,steel)
    trigger()
    const gun=b
    b=new Batch()
    support(-18.1,8.2)
    supportHand=b.mesh(mat)
    b=gun
  }else if(id===1){
    tip=-32
    for(const i of [-1,1]){
      barrel(i*2.37,.22,-21.71,18.96,4.14,steel)
      shell(i*2.37,.22,-26.27,4.86,4.8,1.33,orange)
    }
    casing(0,-2.15,-15.84,9.92,3.57,12.33,0xb34332)
    for(let j=0;j<6;j++)shell(0,-2.52,-20.97+j*1.68,10.53,3.58,.83,0x772f2b)
    casing(0,.31,-2.11,10.22,8.27,19.37,0xc94835)
    casing(0,2.78,-2.1,8.94,3.56,17.63,coal)
    casing(0,1.29,7.26,10.29,6.23,5.12,deep)
    for(let i=0;i<5;i++){
      box(-5.66,.22,-8.71+i*2.85,1.81,4.93,2.08,0x9e2932)
      box(-5.66,2.66,-8.71+i*2.85,1.89,1.13,2.19,amber)
      stripe(-5.66,3.29,-8.71+i*2.85,1.31,1.48,white)
    }
    teeth(0,4.7,-10,9,1.65,3.9,steel)
    sightY=sight(1.01,5,6.4,3.63,red)
    screen(0,.9,9.87,5,2.14,amber)
    support(-16,10.24,-1);trigger()
  }else if(id===2){
    tip=-50
    barrel(0,0,-32,35,3.28,steel)
    for(let j=0;j<4;j++)shell(0,0,-39+j*3.63,5.1,5.1,2.78,j%2?0x166d8a:deep)
    casing(0,-.23,-18.2,7.05,6.4,15.5,0xd6ded5)
    casing(0,-.31,-1.64,8.79,7.36,19.94,0x397e94)
    side(-4.69,.42,-1.52,3.03,16.22,deep)
    for(let j=0;j<7;j++)side(-4.86,.36,-8.16+j*2.2,1.94,1.34,j===6?white:aqua)
    for(const z of [-7,3.4])box(0,4,z,4.9,3.47,1.84,black)
    shell(0,6.5,-2.05,6,5.95,20.92,coal,1.31)
    for(const z of [-11.35,-8,4,6.88])shell(0,6.5,z,7,7,1.34,black,1.46)
    shell(0,6.5,7.96,7.7,7.7,2.06,ice,1.53)
    shell(0,6.5,9.24,6.8,6.8,.68,black,1.59)
    shell(0,6.5,9.83,5.6,5.62,.57,0x0b7384,1.18)
    shell(0,6.5,10.1,4.61,4.64,.35,0x123649,1)
    back(-1.28,7.52,10.32,.67,.92,aqua)
    back(.12,6.52,10.32,.42,.46,red)
    sightY=6.53
    support(-16.32,7.55);trigger()
  }else if(id===3){
    tip=-33
    shell(0,.2,-13.45,12.82,12.82,33.2,deep,3)
    for(let j=0;j<5;j++)shell(0,.2,-30+j*1.88,13.66,13.66,.91,j===1?amber:steel,3.06)
    casing(0,.33,-11.23,13.66,13.28,16.33,0xe15c28,3)
    side(-7.21,.25,-11.56,5.48,14.28,black)
    for(let j=0;j<4;j++)side(-7.39,.43,-17.2+j*3.67,4.29,2.35,j%2?orange:amber)
    casing(0,.32,3.71,13.62,13.24,13.36,coal,3.2)
    for(const z of [-2,5.22,7.35,9.42])shell(0,.32,z,14.56,14.21,1.44,black,3.36)
    sightY=sight(-2.46,7.52,6.26,4.04,red)
    support(-14.3,13.66,-2);trigger()
  }else{
    const c=id===4?amber:0x52eeab
    tip=-25
    casing(0,.27,-3.82,9,9,17.65,steel,1.29)
    shell(0,.22,-16.69,6,6,9.32,black,1.28)
    for(let i=0;i<5;i++)shell(0,.2,-19.86+i*1.46,6.39,6.39,.75,c,1.41)
    if(id===4){
      for(let j=0;j<9;j++){
        const dim=1.05+j*.63
        shell(0,.19,-28.12+j*.92,dim,dim,1.13,j%2?edge:steel,.23+j*.12)
      }
    }else{
      for(const i of [-1,1])for(const j of [-1,1]){
        box(i*3.38,j*3.43,-19.47,1.42,1.42,11.76,steel)
        box(i*3.38,j*3.43,-25.2,1.48,1.48,1.5,c)
      }
    }
    casing(0,.24,3.6,10.27,9.2,4.8,deep,1.44)
    screen(0,1.43,6.22,6.72,3.67,c)
    for(const z of [-9,-5.74,-2.48])casing(0,.25,z,9.5,9.5,1.75,c,1.28)
    box(0,5.33,-2.45,6.98,1.02,7.59,deep)
    stripe(0,5.97,-2.45,4.62,4.65,c)
    stripe(0,6.16,-2.45,3.57,3.66,black)
    stripe(0,6.28,-2.45,2.71,.74,c)
    if(id===5)stripe(0,6.3,-2.45,.74,2.7,c)
    trigger();support(-10.34,9.24,-1.48)
  }
  const root=new T.Group(),mesh=b.mesh(mat)
  root.add(mesh)
  const sockets=id===0?mount(root,'rifle'):{}
  if(supportHand)root.add(supportHand)
  const reload=supportHand?reloadRig(sockets.Magazine,supportHand):null
  const flashB=new Batch(),color=[aqua,amber,0x95f6ff,orange,amber,0x52eeab][id]
  for(let j=0;j<13;j++){
    const a=R()*TAU,rad=j<5?1:3+R()*3
    flashB.box(Math.cos(a)*rad,Math.sin(a)*rad,-R()*4,1+R()*1.7,1+R()*1.7,1+R()*10,j<5?white:color,0)
  }
  flashB.box(0,0,-3.71,4.3,4.3,7.5,0xfffbcc,0)
  const flash=flashB.mesh(mat)
  flash.position.set(0,.39,tip)
  if(sockets.Muzzle)flash.position.copy(sockets.Muzzle.position)
  root.add(flash)
  const jet=muzzleJet(color,R)
  jet.position.copy(flash.position)
  root.add(jet)
  return {root,flash,jet,sightY,tip,mesh,sockets,reload}
}
function grenadeRig(mat){
  const root=new T.Group(),body=new Batch(),hand=new Batch(),leds=[]
  for(let j=0;j<9;j++){
    const c=j===2?amber:j===3?black:j<2?steel:cloth
    hand.box(1+j*.55,-4-j*.86,1+j*.83,6+j*.27,4.8,4,c)
  }
  hand.box(2.8,-2.2,.3,4,5.9,6.8,glove)
  for(let j=0;j<4;j++){
    const y=-.36-j*1.3
    hand.box(1.9,y,3.27,4.62,1.23,1.8,black)
    hand.box(2.49,y+.08,4.21,2.67,.88,.36,steel)
    hand.box(.14,y,4.02,1.79,1,.7,coal)
  }
  hand.box(-2.87,-1.74,1.68,1.79,3.31,3.58,deep)
  hand.box(-3.04,-.33,2.12,1.43,1.18,2.64,steel)
  for(let i=-3;i<=3;i++){
    const w=7.5-(Math.abs(i)===3?2:Math.abs(i)===2?.72:0),y=i*1.04
    const c=i===2||i===-2?orange:i===0?black:deep
    body.box(0,y,0,w,1.04,w*.69,c)
    body.box(0,y,0,w*.69,1.04,w,c)
    body.box(0,y,0,w*.87,1.04,w*.87,c)
  }
  for(let j=0;j<12;j++){
    const a=TAU*j/12,x=Math.cos(a),z=Math.sin(a)
    body.box(x*3.48,.46,z*3.48,.78,2.77,.78,steel)
    body.box(x*3.67,.45,z*3.67,.81,1.42,.81,black)
    const b=new Batch()
    b.box(x*3.79,.45,z*3.79,.78,.78,.78,aqua,0)
    const led=b.mesh(mat);leds.push(led)
  }
  body.box(0,3.89,0,4.4,1.26,4.2,coal)
  body.box(.3,4.81,0,5.6,.85,2.81,amber)
  body.box(2.85,3.81,0,1.25,2.2,2.4,orange)
  body.box(-1.55,4.13,1.38,1.17,1.25,1.41,ice)
  const pin=new Batch()
  for(let j=0;j<16;j++){
    const a=j*TAU/16
    pin.box(-2.72+1.31*Math.cos(a),4.57+1.31*Math.sin(a),2.22,.53,.53,.56,j<8?white:edge)
  }
  const ring=pin.mesh(mat)
  const shell=body.mesh(mat)
  shell.add(...leds,ring);root.add(hand.mesh(mat),shell)
  return {root,shell,leds,ring}
}
export class Viewmodel {
  constructor(){
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(57,1,.6,140)
    this.mat=new T.ShaderMaterial({
      vertexShader:`
        attribute vec3 pigment;
        varying vec3 c;
        varying vec3 pos;
        varying vec2 face;
        uniform float pulse;
        uniform vec3 ambient;
        void main(){
          vec3 emission = vec3(.45,.33,.095)*pulse*clamp(-position.z/30.,0.,1.);
          c=pigment*ambient+emission;
          pos=position;
          face=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float finish;
        uniform vec3 bounce;
        varying vec3 c;
        varying vec3 pos;
        varying vec2 face;
        void main(){
          vec2 e=min(face,1.-face)/max(fwidth(face),vec2(.001));
          float bevel=1.-smoothstep(.4,1.7,min(e.x,e.y));
          vec3 cells=floor(pos*3.);
          float grain=fract(dot(cells,vec3(.83,.46,.074)));
          vec3 metal=vec3(.034,.043,.057)*bevel+.009*(grain-.5);
          float edge=1.-smoothstep(0.,.75,abs(face.y-.94)*7.);
          vec3 col=c+finish*(metal+edge*vec3(.012,.024,.031)+(c-.39)*.13);
          col+=bounce*(.24+.22*bevel+.43*clamp(-pos.z/29.,0.,1.));
          gl_FragColor=vec4(col,1.);
        }`,

      uniforms:{finish:{value:0},bounce:{value:new T.Vector3()},pulse:{value:0},ambient:{value:new T.Vector3(1,1,1)}}
    })
    this.grenade=grenadeRig(this.mat)
    this.scene.add(this.grenade.root)
    this.blades=new BladeRig(this.scene,this.mat)
    this.frames=Array.from({length:6},(_,j)=>armModel(j,this.mat))
    for(const a of this.frames)this.scene.add(a.root)
    this.echo=new T.Mesh(this.frames[0].mesh.geometry,new T.MeshBasicMaterial({...mask,color:0x53cfff,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}))
    this.scene.add(this.echo)
    this.echo.visible=false;this.random=rand(342)
    this.last=0;this.swayX=0;this.swayY=0;this.aimX=0;this.aimY=0
  }
  resize(ratio){
    this.camera.aspect=ratio
    this.camera.fov=57
    this.camera.updateProjectionMatrix()
  }
  sway(dx,dy){
    this.aimX=clamp(this.aimX+dx*.042,-1.6,1.6)
    this.aimY=clamp(this.aimY+dy*.038,-1.3,1.3)
  }
  render(renderer,light){
    const u=this.mat.uniforms,env=light.view.pal.common
    const bounce=u.bounce.value.set(0,0,0)
    for(let i=0;i<env.localCount.value;i++){
      const src=env.sources.value[i],c=env.radiance.value[i]
      const d=light.view.cam.position.distanceTo(src)
      const gain=Math.max(0,1.-d*src.w)**2*.29
      bounce.x+=gain*c.x;bounce.y+=gain*c.y;bounce.z+=gain*c.z
    }
    bounce.clampScalar(0,.38)
    lightKit(this.mat)
    if(!this.hidden){
      renderer.clearDepth()
      renderer.render(this.scene,this.camera)
    }
  }
  afterimage(source,p,fx){
    const e=this.echo
    e.geometry=source.geometry??this.frames[p.slot].mesh.geometry;e.visible=true
    e.position.copy(source.position)
    e.position.x-=(Math.cos(p.yaw)*p.vx+Math.sin(p.yaw)*p.vz)*.155
    e.position.z-=(-Math.sin(p.yaw)*p.vx+Math.cos(p.yaw)*p.vz)*.18
    e.position.y-=.8
    e.rotation.copy(source.rotation);e.scale.copy(source.scale)
    e.material.opacity=this.after*fx*.62
  }
  pose(sim,dt,clock,settings){
    const {p}=sim,k=p.slot,zoom=p.zoom,m=1-zoom,aspect=this.camera.aspect
    const v=this.frames[k],obj=v?.root
    for(const f of this.frames)f.root.visible=f===v
    this.grenade.root.visible=k===7
    if(k!==7)this.hold=0
    this.mat.uniforms.finish.value=options(settings).finish/100
    this.echo.visible=false
    this.hidden=p.slot===2&&zoom>.71
    if(this.hidden)return
    const shake=settings.shake
    const stride=p.stride*1.93
    this.aimX=damp(this.aimX,0,11,dt);this.aimY=damp(this.aimY,0,11,dt)
    this.swayX=damp(this.swayX,this.aimX,13,dt)
    this.swayY=damp(this.swayY,this.aimY,13,dt)
    const side=shake*(p.walk*Math.sin(stride)*.78-this.swayX+Math.sin(clock*1.53)*.095)
    const up=shake*(p.walk*Math.sin(stride*2)*.32+this.swayY+Math.sin(clock*2.49)*.124-p.land*5)
    this.blades.update(k===6?settings.blade??0:-1,sim,clock,aspect,side,up,options(settings).tracer*.01)
    const fx=options(settings).tracer*.01*shake
    if(p.dash>0)this.after=.19
    else this.after=Math.max(0,(this.after||0)-dt)
    if(fx&&this.after&&k===6){
      const a=this.blades.sets[settings.blade??0][0]
      this.afterimage(a.sleeve,p,fx)
    }
    if(k===7){
      const {root,shell,leds,ring}=this.grenade
      this.hold=damp(this.hold||0,sim.primed?1:0,20,dt)
      const hold=this.hold
      const u=1-sim.inspect/1.85,s=sim.inspect?Math.sin(u*PI):0
      const toss=clamp((p.ballCD-.5)/.35,0,1),swing=Math.sin(toss*PI)
      const lower=Math.max(p.swap/.215,clamp((p.ballCD-.26)/.25,0,1)*(1-swing),!sim.sandbox&&!p.balls?1-swing:0)
      root.position.set((13-8*s-5*swing)*Math.min(1,aspect/.99)+side,-10+up+5*s+6*swing-17*lower,-32-4*s-8*swing)
      root.rotation.set(.19+s*.45+swing*.86,-.32+s*1.65,-.24+s*.5+swing*.39)
      root.position.y+=hold*2.9;root.position.x+=hold*1.4
      root.rotation.z-=hold*.38;root.rotation.x+=hold*.13
      ring.position.set(-hold*2.7,hold*1.9,hold*.84)
      ring.visible=hold<.84
      shell.visible=(sim.sandbox||p.balls>0)&&p.ballCD<.5
      leds.forEach((l,j)=>l.visible=sim.primed||(j+Math.floor(clock*10))%12<9)
    }
    if(k===6||k===7){
      this.mat.uniforms.pulse.value=0
      this.mat.uniforms.ambient.value.set(1,1,1)
      return
    }
    const swap=Math.sin(Math.min(1,p.swap/.215)*PI*.5)
    const charge=p.reload>0?Math.sin(PI*Math.pow(p.reload/p.reloadTotal,1.35)):0
    const hand=p.hand>0?Math.sin(p.hand/.35*PI):0
    const low=clamp((1.58-aspect)*.55,0,.56)
    const aimX=12.82-7.62*low+(k===3?1.7:0)
    const aimY=-12.84-(k===3?1.35:0)
    const aimZ=-33.21-(k===3?3.64:0)-low*7.5
    obj.position.set(m*(aimX+side)-charge*3.4+hand*1.8,
      mix(aimY+up,-v.sightY,zoom)-swap*12-charge*4.07+p.kick*.77+hand*2.18-(p.sprint?1:0),
      mix(aimZ,-26.7-(k===3?4:0),zoom)+p.kick*2.11+charge*1.99-hand*4)
    obj.rotation.order='YXZ'
    obj.rotation.y=m*(.207+.01*side-.063*low)+charge*.57+swap*.11-hand*.12
    obj.rotation.x=m*(.049+up*.009)+p.kick*.059-charge*.18-swap*.37+hand*.17
    obj.rotation.z=m*(-.038+p.tilt*.6+side*.009)+charge*.78+hand*.41
    if(v.reload){
      // Roll the well towards the support hand and keep the feed stroke in frame.
      obj.position.x+=charge*4.4
      obj.position.y+=charge*10.1
      obj.position.z-=charge*7.4
      obj.rotation.z-=charge*1.65
      obj.rotation.x+=charge*.13
    }
    if(sim.inspect){
      const u=1-sim.inspect/1.85,s=Math.sin(u*PI)**.7
      obj.position.x-=s*9;obj.position.z-=s*6;obj.position.y+=s*6
      obj.rotation.y+=s*(.93+.26*Math.sin(u*TAU))
      obj.rotation.z+=s*Math.cos(u*TAU)*.57
    }
    if(this.after&&fx)this.afterimage(obj,p,fx)
    if(v.reload)v.reload(p.reload>0?1-p.reload/p.reloadTotal:0)
    if(p.flash>(this.previousFlash||0)){
      v.seed=this.random()*TAU
      v.reach=.82+this.random()*.38
    }
    this.previousFlash=p.flash
    const intensity=options(settings).tracer*.01
    v.flash.visible=p.flash>0&&settings.lighting===0
    v.jet.visible=p.flash>0&&intensity>0
    if(v.jet.visible){
      const pulse=clamp(p.flash/(k>=4?.045:.068),0,1)
      const spin=clock*13+(v.seed||0)
      v.jet.material.uniforms.pulse.value=pulse
      v.jet.material.uniforms.angle.value=spin
      v.jet.rotation.z=spin
      v.jet.scale.setScalar((k===1?1.31:k>=4?.61:1.1)*(.71+.38*pulse)*mix(1,.32,zoom)*intensity)
      v.jet.scale.z*=v.reach||1
    }
    v.flash.rotation.z=clock*23.3
    v.flash.scale.setScalar((k===1?1.48:k>=4?.64:.91)*(.7+p.flash*6)*mix(1,.42,zoom))
    this.mat.uniforms.pulse.value=p.flash*11*(settings.lighting===0?1:intensity)
    const shadow=sim.w.top(p.x,p.z)>p.y+p.eye+.05
    const scale=shadow&&!p.lamp?.77:1
    const night=sim.region===2&&!p.lamp
    this.mat.uniforms.ambient.value.set(scale*(night?.77:1),scale*(night?.83:1),scale*(night?1.03:1))
  }
}

