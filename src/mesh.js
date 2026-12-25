import * as T from 'three'
import {B, W, D, H, CHUNK, BLOCKS, LUMINOUS, index, ci, inside} from './world.js'
import {hash, rand, point, clamp, mix, TAU} from './core.js'
import {tint,blend,texture,surface,css,atlas,GRID,TILE} from './textures.js'

export const skies=[
  {top:0x236dca,mid:0x44bdf4,horizon:0xffe4ae,fog:0xffcd9b,sun:0xffffdd,
    cloud:0xfff9dd,cloudDark:0xd1ebf1,shadow:[.72,.72,.88],shade:[1,1,1],
    far:[0xd69a86,0xd37b65,0xb06157],f:.008,light:[1,.99,.99]},
  {top:0x443b98,mid:0xf07971,horizon:0xffcd68,fog:0xff9959,sun:0xfff7b0,
    cloud:0xffbc80,cloudDark:0xc76270,shadow:[.62,.49,.72],shade:[1,.85,.76],
    far:[0xc05863,0xae4e60,0x743956],f:.012,light:[1,.89,.73]},
  {top:0x0a0e38,mid:0x1b3875,horizon:0x4b92aa,fog:0x445080,sun:0xa3efff,
    cloud:0x334676,cloudDark:0x29375f,shadow:[.46,.54,.75],shade:[.64,.79,.94],
    far:[0x3f537c,0x2b3d65,0x1a254c],f:.011,light:[.58,.78,1.04]}
]
const color3=c=>new T.Vector3((c>>16)/255,((c>>8)&255)/255,(c&255)/255)
skies.push({...skies[0],fog:0xffe1ae,f:.006})
skies.push({top:0x1287b3,mid:0x5ddcd3,horizon:0xffeda1,fog:0x91e3ca,sun:0xffffda,
  cloud:0xfff3c9,cloudDark:0xa3ded2,shadow:[.51,.75,.82],shade:[1,1,1],
  far:[0x78c4a7,0x4f9c88,0x3d877b],f:.0142,light:[1,.99,.91]})
skies.push({top:0x254999,mid:0x678cde,horizon:0xffdcab,fog:0xc2ceeb,sun:0xfff4db,
  cloud:0xffe9d0,cloudDark:0xe6bdbd,shadow:[.48,.64,.88],shade:[1,1,1],
  far:[0xaab6db,0x7b85b7,0x555d8f],f:.011,light:[1.03,.96,.96]})
skies.push({top:0x185586,mid:0x5ca9d7,horizon:0xffe3c2,fog:0xcad9ef,sun:0xfffbe5,
  cloud:0xeaf7ff,cloudDark:0xbdd6e5,shadow:[.59,.7,.87],shade:[1,1,1],
  far:[0xb4cbe3,0x8eaad1,0x6184a8],f:.012,light:[1.02,1,1.01]})
const faceDefs=[
  [[1,0,0],[0,0,-1],[0,1,0]],
  [[-1,0,0],[0,0,1],[0,1,0]],
  [[0,1,0],[1,0,0],[0,0,-1]],
  [[0,-1,0],[1,0,0],[0,0,1]],
  [[0,0,1],[1,0,0],[0,1,0]],
  [[0,0,-1],[-1,0,0],[0,1,0]]
]
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
export const FACES=faceDefs.map(([n,u,v],i)=>({
  n,u,v,verts:corners.map(([a,b])=>({
    pos:n.map((val,j)=>(1+val+a*u[j]+b*v[j])*.5),
    oa:n.map((val,j)=>val+a*u[j]),
    ob:n.map((val,j)=>val+b*v[j]),
    oc:n.map((val,j)=>val+a*u[j]+b*v[j]),
  }))
}))

// Colors are shaded in the display palette to keep pixel edges and unlit decals crisp.
export const WORLD_VERTEX=`
  attribute vec3 pigment;
  varying vec3 vTint;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDist;
  void main(){
    vec4 world=modelMatrix * vec4(position,1.);
    vWorld=world.xyz;
    vTint=pigment;
    vUv=uv;
    vec4 vpos=viewMatrix*world;
    vDist=length(vpos.xyz);
    gl_Position=projectionMatrix*vpos;
  }
`
export const WORLD_FRAG=`
  varying vec3 vTint;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vDist;
  uniform sampler2D art;
  uniform vec3 mist;
  uniform float density;
  uniform vec3 lampAt;
  uniform float lamp;
  uniform vec3 flareAt;
  uniform float flare;
  uniform float scan;
  uniform float opacity;
  void main(){
    vec4 texel=texture2D(art,vUv);
    if(texel.a<.25)discard;
    vec3 base=texel.rgb*vTint;
    if(lamp>0.0){
      float d=length(vWorld-lampAt);
      base+=texel.rgb*vec3(.85,.77,.58)*lamp*clamp(1.-d*.082,0.,1.);
    }
    if(flare>0.0){
      float d=length(vWorld-flareAt);
      base+=texel.rgb*vec3(1.,.58,.22)*flare*clamp(1.-d*.135,0.,1.);
    }
    if(scan>=0.){
      float d=abs(vDist-scan);
      vec3 g=abs(fract(vWorld+.5)-.5);
      float grid=1.-smoothstep(.015,.047,min(max(g.x,g.z),min(max(g.x,g.y),max(g.y,g.z))));
      float band=1.-smoothstep(.08,2.2,d);
      float trail=1.-smoothstep(1.,12.,d);
      base=mix(base,vec3(.23,.94,1.),.45*band+.48*trail*grid);
      base+=vec3(.08,.48,.55)*(1.-smoothstep(.05,.3,d));
    }
    float m=max(0.,vDist-9.)*density;
    float fog=1.-exp(-m*m-.072*m);
    gl_FragColor=vec4(mix(base,mist,clamp(fog,0.,.96)),texel.a*opacity);
  }
`
export function makePalette(region){
  const sky=skies[region],tex=atlas()
  const blank=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
  blank.needsUpdate=true
  const common={
    mist:{value:color3(sky.fog)},density:{value:sky.f},
    lampAt:{value:new T.Vector3()},lamp:{value:0},
    flareAt:{value:new T.Vector3()},flare:{value:0},scan:{value:-1}
  }
  function make(map=blank,opts={}){
    return new T.ShaderMaterial({uniforms:{...common,art:{value:map},opacity:{value:1}},
      vertexShader:WORLD_VERTEX,fragmentShader:WORLD_FRAG,...opts})
  }
  const ground=make(tex),plain=make(),decals=make(blank,{side:T.DoubleSide})
  const glass=make(tex,{transparent:true,depthWrite:false})
  return {common,make,ground,glass,plain,decals,sky,blank,tex}
}

export class Batch {
  constructor(){
    this.pos=[];this.col=[];this.uv=[];this.ids=[]
  }
  quad(coords,c,uv=null,flip=false){
    const start=this.pos.length/3
    this.pos.push(...coords)
    if(typeof c==='number'){
      for(let j=0;j<4;j++)this.col.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255)
    }else this.col.push(...c)
    if(!uv)this.uv.push(0,0,1,0,1,1,0,1)
    else this.uv.push(...uv)
    if(flip)this.ids.push(start+1,start+2,start+3,start+1,start+3,start)
    else this.ids.push(start,start+1,start+2,start,start+2,start+3)
  }
  box(x,y,z,w,h,l,c,shade=1,back=true){
    const r=(c>>16)/255,g=(c>>8&255)/255,b=(c&255)/255
    for(let i=0;i<6;i++){
      if(!back&&i===3)continue
      const pts=[],cols=[]
      const f=1+([-.09,-.26,.105,-.45,0,-.18][i])*shade
      for(const {pos} of FACES[i].verts){
        pts.push(x+w*(pos[0]-.5),y+h*(pos[1]-.5),z+l*(pos[2]-.5))
        cols.push(r*f,g*f,b*mix(1,f,.76))
      }
      this.quad(pts,cols)
    }
    return this
  }
  build(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('pigment',new T.Float32BufferAttribute(this.col,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.ids)
    if(this.ids.length)g.computeBoundingSphere()
    return g
  }
  mesh(mat){return new T.Mesh(this.build(),mat)}
}
const lampTable=[
  [0,0,0], [1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],
  [1,1,0],[1,-1,0],[-1,1,0],[-1,-1,0],[0,1,1],[0,1,-1],[0,-1,1],[0,-1,-1],
  [1,0,1],[1,0,-1],[-1,0,1],[-1,0,-1]
]
export const uvs=Array.from({length:GRID*GRID},(_,id)=>{
  const u=(id%GRID)/GRID,v=1-((id/GRID)|0)/GRID,d=1/GRID,p=.16/(GRID*TILE)
  return [u+p,v-d+p,u+d-p,v-d+p,u+d-p,v-p,u+p,v-p]
})
// Opaque terrain dominates rebuilds. Use one reusable staging area and
// transfer only the live prefix to the final geometry. The returned arrays
// are independent, including when a later chunk needs a bigger staging area.
class FaceBuffer {
  constructor(){this.size=0;this.count=0;this.grow(2048)}
  grow(capacity){
    const expand=(old,stride,Type=Float32Array)=>{
      const v=new Type(capacity*stride)
      if(old)v.set(old)
      return v
    }
    this.pos=expand(this.pos,12)
    this.col=expand(this.col,12)
    this.uv=expand(this.uv,8)
    this.idx=expand(this.idx,6,Uint32Array)
    this.size=capacity
  }
  face(x,y,z,r,g,b,verts,texture,ao0,ao1,ao2,ao3){
    if(this.count===this.size)this.grow(this.size*2)
    const id=this.count++,pos=this.pos,col=this.col,idx=this.idx
    for(let j=0;j<4;j++){
      const k=id*12+j*3,v=verts[j].pos
      const ao=j===0?ao0:j===1?ao1:j===2?ao2:ao3
      const shade=1-.117*ao
      pos[k]=x+v[0];pos[k+1]=y+v[1];pos[k+2]=z+v[2]
      col[k]=r*shade;col[k+1]=g*shade;col[k+2]=b*(1-.086*ao)
    }
    const base=id*4,i=id*6
    this.uv.set(texture,id*8)
    if(ao0+ao2<ao1+ao3){
      idx[i]=idx[i+3]=base+1;idx[i+1]=base+2
      idx[i+2]=idx[i+4]=base+3;idx[i+5]=base
    }else{
      idx[i]=idx[i+3]=base;idx[i+1]=base+1
      idx[i+2]=idx[i+4]=base+2;idx[i+5]=base+3
    }
  }
  finish(){
    const g=new T.BufferGeometry(),n=this.count
    g.setAttribute('position',new T.BufferAttribute(this.pos.slice(0,n*12),3))
    g.setAttribute('pigment',new T.BufferAttribute(this.col.slice(0,n*12),3))
    g.setAttribute('uv',new T.BufferAttribute(this.uv.slice(0,n*8),2))
    const ids=this.idx.subarray(0,n*6)
    g.setIndex(new T.BufferAttribute(n*4>=65536?new Uint32Array(ids):new Uint16Array(ids),1))
    if(n)g.computeBoundingSphere()
    return g
  }
}
const opaque=new FaceBuffer()
export function terrainMesh(world,cx,cz,windowBatch=null){
  const sky=skies[world.region],night=world.region===2
  opaque.count=0
  const {data,damage,roof}=world
  const dx=cx*CHUNK,dz=cz*CHUNK
  const solid=(x,y,z)=>inside(x,y,z)&&data[index(x,y,z)]?1:0
  const corner=(x,y,z,{oa,ob,oc})=>{
    const a=solid(x+oa[0],y+oa[1],z+oa[2]),b=solid(x+ob[0],y+ob[1],z+ob[2])
    return a&&b?3:a+b+solid(x+oc[0],y+oc[1],z+oc[2])
  }
  const facet=[.775,1.005,1.055,.52,.91,.69]
  for(let z=dz;z<dz+CHUNK;z++) for(let x=dx;x<dx+CHUNK;x++) {
    const end=roof[x+z*W]
    for(let y=0;y<end;y++){
      const idx=index(x,y,z),tile=data[idx]
      if(!tile)continue
      // Skip enclosed voxels before considering per-face lighting.
      if(y>0&&y+1<end&&x>0&&x<W-1&&z>0&&z<D-1&&data[idx-1]&&data[idx+1]&&data[idx-W]&&data[idx+W]&&data[idx-W*D]&&data[idx+W*D]
        &&data[idx-1]!==B.glass&&data[idx+1]!==B.glass&&data[idx-W]!==B.glass&&data[idx+W]!==B.glass&&data[idx-W*D]!==B.glass&&data[idx+W*D]!==B.glass)continue
      const noise=(hash(x,y,z)-.5)*(tile===B.sand?.074:tile<=B.brown?.128:.05)
      const stage=damage.has(idx)?(damage.get(idx)>BLOCKS[tile][2]*.5?2:1):0
      const glow=LUMINOUS.has(tile)&&tile!==B.charge
      for(let face=0;face<6;face++){
        const {n,verts}=FACES[face],X=x+n[0],Y=y+n[1],Z=z+n[2]
        if(Y<0||(X<0||Z<0||X>=W||Z>=D)&&y===0)continue
        const next=world.get(X,Y,Z)
        if(next&&(next!==B.glass||tile===B.glass))continue
        const inset=inside(X,Y,Z)&&roof[X+W*Z]>Y
        let shadow=0
        if(!glow){
          for(let a=1;a<=9;a++){
            const tx=X-a,tz=Z+Math.round(a*.55),ty=Y+Math.floor(a*.86)
            if(tx<0||tz>=D)break
            if(roof[tx+tz*W]<=ty)continue
            if(solid(tx,ty,tz)){shadow=.95-a*.028;break}
          }
        }
        const light=(glow?1.18:facet[face]+noise)*(inset&&!glow?(night?.45:.63):1)
        const sun=sky.light
        let r=glow?1.18:light*mix(1,sky.shadow[0],shadow)*sun[0]
        let g=glow?1.18:light*mix(1,sky.shadow[1],shadow)*sun[1]
        let b=glow?1.14:mix(1,light,.76)*mix(1,sky.shadow[2],shadow)*sun[2]
        if(inset||night){
          let power=0
          for(const off of lampTable){
            const i=X+off[0]*2,j=Y+off[1]*2,k=Z+off[2]*2
            if(!inside(i,j,k))continue
            const t=data[index(i,j,k)]
            if(t===B.lamp||t===B.signal||t===B.ore||t===B.rune){power=.41;break}
          }
          if(power){r+=power;g+=power*.78;b+=power*.34}
        }
        const tileUV=uvs[(tile-1)*6+(face===2?1:0)+stage*2]
        if(tile===B.glass&&windowBatch){
          const coords=[],cols=[],shades=[]
          for(const v of verts){
            const ao=corner(x,y,z,v),s=1-.117*ao
            shades.push(s)
            coords.push(x+v.pos[0],y+v.pos[1],z+v.pos[2])
            cols.push(r*s,g*s,b*(1-.086*ao))
          }
          windowBatch.quad(coords,cols,tileUV,shades[0]+shades[2]>shades[1]+shades[3])
        }else if(glow)opaque.face(x,y,z,r,g,b,verts,tileUV,0,0,0,0)
        else opaque.face(x,y,z,r,g,b,verts,tileUV,corner(x,y,z,verts[0]),corner(x,y,z,verts[1]),
          corner(x,y,z,verts[2]),corner(x,y,z,verts[3]))
      }
    }
  }
  return opaque.finish()
}

function horizonMap(region){
  const p=skies[region],night=region===2
  const w=2048,h=512,zero=340,R=rand(29+region)
  const ctx=surface(w,h)
  // Stepped sky gradient and broad pixel cumulus silhouettes.
  for(let i=0;i<h;i++){
    const a=clamp((zero-i)/300,0,1)
    const col=a<.46?blend(p.horizon,p.mid,Math.pow(a/.46,.75)):blend(p.mid,p.top,(a-.46)/.54)
    ctx.fillStyle=css(col);ctx.fillRect(0,i,w,1)
  }
  function fill(x,y,b,h,c){ctx.fillStyle=css(c);ctx.fillRect(Math.round(x),Math.round(y),Math.round(b),Math.round(h))}
  function disc(x,y,r,c){
    for(let j=-r;j<=r;j++){
      const a=Math.round(Math.sqrt(r*r-j*j))
      fill(x-a,y+j,a*2,1,c)
    }
  }
  if(night){
    for(let i=0;i<1000;i++){
      const x=Math.floor(R()*w),y=Math.floor(R()*310)
      fill(x,y,1,1,R()>.33?0xb4d8fa:0x83acce)
      if(R()<.037){fill(x-1,y,3,1,0x83acce);fill(x,y-1,1,3,0xb6e2ff)}
    }
  }
  const sunX=region===1?1164:928,sunY=region===1?242:190,sunR=region===1?32:18
  for(let j=5;j>0;j--){
    ctx.globalAlpha=(6-j)*.027
    disc(sunX,sunY,sunR+j*7,p.sun)
  }
  ctx.globalAlpha=1
  disc(sunX,sunY,sunR,p.sun)
  if(night){
    disc(sunX-8,sunY+1,5,0x94d7f4);disc(sunX+6,sunY+9,4,0x94d7f4)
    disc(sunX+7,sunY-7,2,0x94d7f4)
  }
  function cloud(x,y,k){
    const a=R()*37+28,units=10+Math.floor(8*R())
    const shapes=[]
    for(let j=0;j<units;j++){
      const at=R(),left=x+(at-.5)*a*k*3.1,scale=1-Math.pow(at*2-1,2)
      const wid=(R()*24+14)*k,high=Math.max(2,(R()*.7+.38)*scale*32*k)
      shapes.push([left,y-high,wid,high])
    }
    for(const [l,t,m,n] of shapes)fill(l,t,m,n,p.cloudDark)
    for(const [l,t,m,n] of shapes)fill(l,t-4*k,m-3*k,n*.91,p.cloud)
    fill(x-a*k*1.7,y-3*k,a*3.7*k,4*k,p.cloudDark)
    fill(x-a*k*1.3,y+4*k,a*k*.9,2*k,p.cloud)
    fill(x+a*k*.7,y+4*k,a*k*.6,2*k,p.cloudDark)
  }
  for(let i=0;i<31;i++){
    const x=R()*w,y=98+R()*192
    if(x>728&&x<1300)continue
    cloud(x,y,.48+R()*.99)
  }
  cloud(798,218,.74);cloud(940,244,.64);cloud(1121,181,.95);cloud(1277,240,1.29)
  cloud(888,138,1.05);cloud(1018,269,.48);cloud(1216,122,.55)
  for(let j=0;j<3;j++){
    for(let i=0;i<w+56;i+=2){
      const high=3+Math.round((Math.sin(i*.033+j)+Math.cos(i*.0123+j))*7)
      const y=zero-35+j*15-high-R()*4
      fill(i,y,2,h-y,p.far[j])
    }
    for(let k=0;k<38;k++){
      const x=R()*w,a=R()*70+11,b=R()*67+23,y=zero-12+j*14
      const col=p.far[j]
      if(region===6){
        const r=a+31,peak=b*1.15+24-j*18
        for(let q=-Math.round(r);q<=r;q+=3){
          const h=peak*(1-Math.abs(q)/r)+Math.sin(q*.21)*4+hash(q,k,j)*6
          const shade=q<0?col:tint(col,.88)
          fill(x+q,y-h,3,h+16,shade)
          if(h>peak*.73+Math.cos(q*.21)*4)fill(x+q,y-h,3,h-peak*.68+hash(q,k,j)*8,q<0?0xf6fbff:0xd7e3f4)
        }
        continue
      }
      if(region===5){
        const height=b*1.45,width=Math.max(8,a*.54)
        fill(x,y-height,width,height+33,col)
        fill(x+width*.2,y-height-7,width*.56,7,col)
        if(k%2===0)fill(x+width*.4,y-height-27,2,24,col)
        for(let q=5;q<height;q+=7)for(let i=3;i<width-2;i+=5){
          if(hash(q,i,k)>.4)fill(x+i,y-q,3,3,tint(col,1.23,9,6,0))
        }
        continue
      }
      fill(x-a*.5,y-b*.44,a,b,col)
      fill(x-a*.33,y-b*.7,a*.63,b*.42,col)
      fill(x-a*.27,y-b,a*.5,b*.52,col)
      if(R()<.5)fill(x-a*.34,y-b*1.04,a*.59,b*.14,col)
      for(let l=0;l<13;l++){
        const Z=hash(k,l,j)
        const high=.41+Z*.54
        fill(x-a*.27+a*.48*hash(k,l*5,j),y-b*high,2+Z*3,b*.36,tint(col,.93+Z*.146))
      }
      fill(x-a*.29,y-b*.84,a*.543,2,tint(col,1.05))
    }
  }
  return texture(ctx.canvas,true)
}
export function createSky(region) {
  const tex=horizonMap(region)
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,
    uniforms:{sky:{value:tex},zenith:{value:color3(skies[region].top)}},
    vertexShader:`
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    }`,
    fragmentShader:`
    varying vec3 ray;
    uniform sampler2D sky;
    uniform vec3 zenith;
    void main(){
      vec3 a=normalize(ray);
      float u=atan(a.x,-a.z)*.1591549431+.5;
      float v=asin(a.y)*.63661977+.3359375;
      vec3 c=texture2D(sky,vec2(u,v)).rgb;
      gl_FragColor=vec4(mix(c,zenith,smoothstep(.93,1.04,v)),1.);
    }`
  })
  const mesh=new T.Mesh(new T.BoxGeometry(4,4,4),material)
  mesh.frustumCulled=false;mesh.renderOrder=-1000
  return mesh
}

