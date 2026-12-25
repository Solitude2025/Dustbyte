import * as T from 'three'
import {Batch} from './mesh.js'
import {B, BLOCKS, W, H, D, ci} from './world.js'
import {hash,rand,TAU,clamp,mix,point} from './core.js'
import {css,tint,blend,surface,texture} from './textures.js'

const ink=0x222638,metal=0x4d5969,bone=0xffecd1,orange=0xff612a,red=0xe53942,teal=0x35efe3,yellow=0xffd763
function rod(b,x,y,z,X,Y,Z,width,color){
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(X-x),Math.abs(Y-y),Math.abs(Z-z))/width))
  for(let j=0;j<n;j++){
    const t=(j+.5)/n
    b.box(mix(x,X,t),mix(y,Y,t),mix(z,Z,t),width*1.03,width*1.03,width*1.03,color)
  }
}
function ribbon(g,x,y,z,X,Y,Z,w,c){
  g.quad([x,y-w,z,X,Y-w,Z,X,Y+w,Z,x,y+w,z],c)
  g.quad([x-w,y,z,X-w,Y,Z,X+w,Y,Z,x+w,y,z],c)
  g.quad([x,y,z-w,X,Y,Z-w,X,Y,Z+w,x,y,z+w],c)
}
export function decorationMesh(world,cx,cz,pal){
  const b=new Batch(),flat=new Batch(),root=new T.Group()
  function sign(o){
    const {x,y,z,text,tone,width,axis}=o
    const X=axis?-1:0,Z=axis?0:-1
    const tx=Math.floor(x+X*.2),ty=Math.floor(y),tz=Math.floor(z+Z*.2)
    if(!world.get(tx,ty,tz)||world.get(tx,ty,tz)!==world.original[tx+tz*W+ty*W*D])return
    const col=BLOCKS[tone][1]
    const panelW=Math.round(width*12),panelH=text==='07'?24:18
    if(!o.pixels){
      const ctx=surface(panelW,panelH,true)
      ctx.fillStyle=css(ink);ctx.fillRect(0,0,panelW,panelH)
      ctx.fillStyle=css(tint(col,.92));ctx.fillRect(1,1,panelW-2,panelH-2)
      ctx.fillStyle=css(tone===B.yellow||tone===B.white?ink:bone)
      ctx.fillRect(2,2,panelW-4,1);ctx.fillRect(2,panelH-3,panelW-4,1)
      ctx.font=(text==='07'?18:12)+'px Pixel,monospace'
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,panelW/2,panelH/2,panelW-5)
      o.pixels=ctx.getImageData(0,0,panelW,panelH).data
    }
    const data=o.pixels,k=1/12
    const h=panelH*k
    for(let j=0;j<panelH;j++)for(let i=0;i<panelW;){
      const idx=4*(j*panelW+i)
      const color=(data[idx]<<16)|(data[idx+1]<<8)|data[idx+2]
      let m=i+1
      while(m<panelW&&data[4*(j*panelW+m)]===data[idx]&&data[4*(j*panelW+m)+1]===data[idx+1])m++
      const left=i*k-width/2,right=m*k-width/2,Y=y+h*.5-(j+1)*k
      flat.quad(axis?[x,Y,z-left,x,Y,z-right,x,Y+k,z-right,x,Y+k,z-left]:[x+left,Y,z,x+right,Y,z,x+right,Y+k,z,x+left,Y+k,z],color)
      i=m
    }
  }
  for(const o of world.decorByChunk.get(cx+cz*(W>>4))||[]){
    const {x,y,z,kind,scale:s=1}=o
    const a=Math.floor(x),k=Math.floor(z),floor=Math.floor(y-.02)
    const tile=world.get(a,floor,k)
    const rnd=rand((x*8127+z*5913)|0)
    if(kind==='sign'){sign(o);continue}
    if(kind==='wire'){
      const {X,Y,Z,flags,sag}=o
      if(!tile||!world.get(Math.floor(X),Math.floor(Y),Math.floor(Z)))continue
      const n=flags?32:22
      const curve=t=>mix(y,Y,t)-4*t*(1-t)*sag
      for(let i=0;i<n;i++){
        const t=i/n,j=(i+1)/n
        ribbon(flat,mix(x,X,t),curve(t),mix(z,Z,t),mix(x,X,j),curve(j),mix(z,Z,j),.038,0x382e37)
        if(flags&&i%3===1&&i<n-2){
          const m=t+.029,c=[0xf2552b,0xffc344,0x2fb1ae,0xf0ecd6,0xf2552b][Math.floor(i/3)%5]
          const dx=mix(x,X,m),dy=curve(m),dz=mix(z,Z,m)
          for(let q=0;q<5;q++){
            const w=.45-.076*q,py=dy-q*.19
            flat.quad([dx-w,py,dz,dx+w,py,dz,dx+w,py-.195,dz+.047,dx-w,py-.195,dz+.047],tint(c,1-q*.032))
          }
        }
      }
      continue
    }
    if(kind==='awning'){
      for(let j=0;j<o.length;j++){
        if(!world.get(Math.floor(x-o.facing*.2),y,z+j))continue
        const c=j%4<2?BLOCKS[o.accent][1]:bone
        b.box(x,y-.13,z+j+.5,.08,.32,1,c)
        b.box(x,y-.34,z+j+.5,.08,.14,.71,c)
      }
      continue
    }
    if(kind==='banner'){
      if(!world.get(a,Math.floor(y),k-1))continue
      b.box(x,y,z,1.8,.14,.15,metal)
      b.box(x,y-1.46,z,1.48,2.9,.06,0xe63434)
      b.box(x,y-1.45,z+.04,1.05,2.75,.05,0xb0242a)
      b.box(x,y-1.22,z+.09,.81,.17,.04,bone)
      b.box(x,y-1.01,z+.09,.17,.71,.04,bone)
      for(const i of [-1,1])b.box(x+i*.47,y-2.98,z,.47,.39,.07,0xe63434)
      continue
    }
    if(!tile&&kind!=='ladder')continue
    if(kind==='stone'||kind==='tuft'||kind==='windmill'||kind==='flower'){
      if(world.get(a,Math.floor(y+.01),k))continue
    }
    if(kind==='stone'){
      b.box(x,y+.04*s,z,(.14+rnd()*.17)*s,.09*s,.19*s,[0xb47754,0xd38f55,0xc9794c,0xe49b59][Math.floor(rnd()*4)],1,false)
      if(rnd()>.6)b.box(x+.2*s,y+.021*s,z-.17*s,.102*s,.065*s,.11*s,0xd0814d)
    }else if(kind==='tuft'){
      const c=world.region===4?(rnd()>.51?0x9fcc43:0x389949):(rnd()>.51?0xb49736:0x909436)
      for(let j=-2;j<=2;j++){
        const tipZ=z+(rnd()-.5)*s*.35,tipY=y+(.21+rnd()*.31)*s
        const dx=x+j*s*.04,tip=x+j*s*.15
        const col=tint(c,.71+rnd()*.5)
        const px=mix(dx,tip,.55),py=mix(y,tipY,.68)
        flat.quad([dx-.04*s,y,z,dx+.04*s,y,z,px+.04*s,py,tipZ,px-.04*s,py,tipZ],col)
        flat.quad([px-.04*s,py,tipZ,px+.04*s,py,tipZ,tip+.03*s,tipY,tipZ,tip-.03*s,tipY,tipZ],tint(col,1.23))
      }
    }else if(kind==='flower'){
      b.box(x,y+.08,z,.39,.21,.35,0xe94431);b.box(x+.04,y+.22,z,.17,.12,.2,0xffb72e)
    }else if(kind==='windmill'){
      for(const i of [-1,1])rod(b,x+i*1.3*s,y,z,x+i*.18*s,y+6*s,z,.24*s,0x905533)
      for(let i=1;i<6;i++)b.box(x,y+i*s,z,(2.62-i*.35)*s,.18*s,.18*s,0x784830)
      b.box(x,y+6*s,z,.93*s,.85*s,1.37*s,metal)
      const a=y+6*s,Z=z+.82*s
      b.box(x,a,Z,.61*s,.61*s,.31*s,orange)
      const blades=new Batch()
      for(let j=0;j<8;j++){
        const t=j*TAU/8+.1,c=Math.cos(t)*s,d=Math.sin(t)*s
        const vert=(l,w)=>[l*c+d*w,l*d-c*w,0]
        blades.quad([...vert(.4,-.1),...vert(.4,.16),...vert(2.6,.51),...vert(2.6,-.29)],j%2?0xd65937:bone)
        blades.quad([...vert(2.1,-.24),...vert(2.1,.4),...vert(2.4,.47),...vert(2.4,-.28)].map((v,k)=>k%3===2?v+.023:v),j%2?bone:orange)
      }
      const rotor=blades.mesh(pal.decals)
      rotor.position.set(x,a,Z);rotor.userData.rpm=.37/s
      root.add(rotor)
    }else if(kind==='aerial'){
      b.box(x,y+.91,z,.097,1.6,.097,0x342737)
      b.box(x,y+1.76,z,.27,.31,.27,0xff4433)
    }else if(kind==='ladder'){
      if(world.get(a,y+o.height-1,k-1)!==B.grate)continue
      for(const i of [-1,1])b.box(x+i*.58,y+o.height/2,z,.11,o.height,.12,0x414757)
      for(let i=0;i<o.height;i+=.52)b.box(x,y+i+.23,z,1.18,.094,.1,0xe9a440)
    }
  }
  if(b.pos.length)root.add(b.mesh(pal.plain))
  if(flat.pos.length)root.add(flat.mesh(pal.decals))
  return root
}

function object3(geo,mat){
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=true
  return mesh
}
const C={dark:0x201e30,slate:0x373b51,plate:0x6d747d,white:0xffe8bd,red:0xcb3339,hot:0xff572c}
export function createModels(pal){
  const geometries={}
  const parts={}
  function save(key,b){geometries[key]=b.build()}
  for(const kind of ['walker','heavy','drone']){
    const heavy=kind==='heavy',drone=kind==='drone'
    const main=heavy?0x883f94:drone?0xf44931:C.red,light=heavy?0xe575ff:C.hot
    const body=new Batch(),leg=new Batch(),head=new Batch()
    // Record the exact boxes used by the animated model. At destruction the
    // same paint and dimensions split into independently rotating pieces.
    const pieces=parts[kind]={}
    const record=(name,...box)=>(pieces[name]??=[]).push(box)
    const block=(...p)=>{
      record(Math.abs(p[0])<.39?'body':p[0]<0?'leftArm':'rightArm',...p)
      body.box(...p)
    }
    const mask=(...p)=>{
      record(drone&&Math.abs(p[0])>.5?(p[0]<0?'leftRotor':'rightRotor'):'head',...p)
      head.box(...p)
    }
    if(!drone){
      block(0,.83,0,.52,.25,.46,C.dark)
      block(0,.71,0,.46,.21,.46,C.plate)
      block(0,1.13,0,.74,.56,.53,main)
      block(0,1.12,.259,.61,.36,.13,light)
      block(0,1.12,.325,.33,.24,.08,C.dark)
      block(0,1.12,.37,.16,.11,.025,yellow,0)
      block(0,1.18,-.34,.61,.58,.23,metal)
      for(const i of [-1,1]){
        block(i*.32,1.28,-.26,.17,.63,.28,C.plate)
        block(i*.49,1.12,0,.24,.38,.36,C.slate)
        block(i*.513,1.29,0,.34,.26,.52,main)
        block(i*.513,1.34,.24,.245,.073,.047,bone)
        block(i*.492,.96,.194,.26,.27,.38,C.plate)
        block(i*.49,.983,.4,.22,.22,.156,C.dark)
        block(i*.49,1.02,.5,.122,.12,.062,light)
        if(heavy){
          block(i*.54,1.57,-.26,.47,.44,.76,main)
          block(i*.54,1.6,.166,.32,.27,.28,ink)
          block(i*.54,1.6,.326,.15,.15,.05,light)
        }
      }
      const foot=(...box)=>{
        leg.box(...box)
        for(const side of [-1,1])record(side<0?'leftLeg':'rightLeg',side*.211,...box.slice(1))
      }
      foot(0,.46,0,.245,.48,.26,ink)
      foot(0,.326,.017,.303,.285,.32,main)
      foot(0,.133,.06,.342,.237,.47,C.slate)
      foot(0,.107,.299,.32,.074,.032,metal)
    }
    const y=drone?.42:1.64
    mask(0,y,0,.73,.52,.63,C.dark)
    mask(0,y+.196,-.019,.81,.23,.67,main)
    mask(0,y+.042,-.03,.84,.12,.68,light)
    mask(0,y-.026,.31,.73,.223,.094,0x23172c)
    mask(0,y-.031,.369,.558,.132,.038,0xff342c,0)
    mask(0,y-.031,.39,.397,.061,.031,0xfff2a5,0)
    mask(0,y-.207,.26,.443,.109,.163,main)
    for(let i of [-1,1]){
      mask(i*.412,y-.043,0,.14,.344,.34,metal)
      mask(i*.44,y,.05,.129,.221,.336,main)
      mask(i*.19,y+.169,.317,.152,.087,.044,C.white)
      if(drone){
        mask(i*.652,y+.13,0,.4,.139,.34,ink)
        mask(i*.926,y+.18,0,.32,.239,.58,main)
        mask(i*.926,y+.32,0,.85,.056,.64,metal)
        mask(i*.926,y+.017,0,.194,.154,.29,0xffaf38,0)
        mask(i*.926,y-.094,0,.122,.14,.159,0xffed6c,0)
      }
    }
    mask(.31,y+.424,-.126,.043,.28,.043,ink)
    mask(.31,y+.576,-.126,.099,.1,.099,yellow)
    if(drone)mask(0,y-.322,0,.397,.167,.413,ink)
    save(kind+'Body',body); save(kind+'Head',head);save(kind+'Leg',leg)
  }
  // The destructible objective is a single, unambiguous target.
  {
    const b=new Batch()
    b.box(0,.21,0,2.4,.42,2.4,ink)
    b.box(0,.51,0,1.92,.28,1.92,metal)
    b.box(0,1.71,0,1.42,2.16,1.42,0xa32c42)
    for(const i of [-1,1]){
      b.box(0,1.73,i*.76,1.31,1.9,.19,red)
      b.box(i*.76,1.73,0,.19,1.9,1.31,red)
      for(const j of [-1,1]){
        b.box(i*.8,1.67,j*.8,.32,2.32,.32,ink)
        b.box(i*.8,2.5,j*.8,.41,.46,.41,orange)
      }
      for(let k=0;k<4;k++){
        b.box(0,1+k*.47,i*.86,.97,.25,.1,0xffcb67,0)
        b.box(i*.86,1+k*.47,0,.1,.25,.97,0xffcb67,0)
      }
    }
    b.box(0,2.89,0,2,.33,2,metal)
    b.box(0,3.21,0,1.4,.37,1.4,red)
    b.box(0,3.5,0,.87,.241,.87,0xffe3ac)
    save('beacon',b)
  }
  for(const kind of ['heal','shield','supply','charge','upgrade','crystal']){
    const b=new Batch(),c=({heal:0x37d68a,shield:0x4cc8ff,supply:0xfcc53f,charge:0xff6145,upgrade:0xc46bfc,crystal:teal})[kind]
    if(kind==='crystal'||kind==='upgrade'){
      for(let i=-2;i<=2;i++){
        const w=(3-Math.abs(i))*.144
        b.box(0,.324+i*.127,0,w,.127,w,i===0?0xfffce6:c)
      }
    }else{
      b.box(0,.25,0,.79,.52,.54,ink)
      b.box(0,.293,0,.84,.41,.57,c)
      b.box(0,.526,0,.7,.082,.44,metal)
      b.box(0,.61,0,.34,.092,.17,ink)
      for(const i of [-1,1]){
        const z=i*.293
        if(kind==='heal'||kind==='shield'){
          b.box(0,.28,z,.27,.093,.046,bone)
          b.box(0,.28,z,.093,.27,.046,bone)
        }else for(let j=-1;j<=1;j++)b.box(j*.156,.306,z,.09,.26,.046,ink)
      }
    }
    save(kind,b)
  }
  const orb=new Batch()
  orb.box(0,0,0,.3,.3,.3,orange,0)
  orb.box(0,0,0,.21,.21,.42,yellow,0)
  orb.box(0,0,0,.36,.16,.23,0xfff6be,0);save('orb',orb)
  return {
    geometries,parts,
    robot(kind){
      const root=new T.Group(),size=kind==='heavy'?1.29:1
      const mat=pal.plain
      root.scale.setScalar(size)
      const head=object3(geometries[kind+'Head'],mat)
      root.add(head)
      const legs=[]
      if(kind!=='drone'){
        root.add(object3(geometries[kind+'Body'],mat))
        for(const i of [-1,1]){
          const leg=object3(geometries[kind+'Leg'],mat)
          leg.position.x=i*.211;root.add(leg);legs.push(leg)
        }
      }
      return {root,head,legs}
    },
    model(name){return object3(geometries[name],pal.plain)},
    dispose(){Object.values(geometries).forEach(g=>g.dispose())}
  }
}

