import * as T from 'three'
import {options} from './lighting-options.js'
import {rand,point,dist,clamp,TAU} from './core.js'
import {B,BLOCKS} from './world.js'
import {tint} from './textures.js'

// Bounded secondary simulation. This uses its own clock, random stream and
// contacts with the live voxel field. It never consumes mission random numbers.
const rock={name:'grit',bounce:.23,friction:.63,life:3.8,gravity:24}
const alloy={name:'clank',bounce:.42,friction:.76,life:4.7,gravity:24}
const wood={name:'splinter',bounce:.30,friction:.68,life:3.7,gravity:21}
const brittle={name:'tinkle',bounce:.38,friction:.8,life:2.65,gravity:22}
const soil={name:'grit',bounce:.10,friction:.43,life:2.55,gravity:24}
const leaves={name:'',bounce:.07,friction:.31,life:2.8,gravity:8}
const drop={name:'',bounce:0,friction:0,life:1.7,gravity:25}
const spark={name:'',bounce:.43,friction:.78,life:.44,gravity:17}
const brass={...alloy,name:'case',life:2.2}
const material=BLOCKS.map(()=>rock)
for(const t of [B.glass,B.frozen,B.amethyst,B.ice,B.lamp,B.ore,B.jade])material[t]=brittle
for(const t of [B.plank,B.crate,B.wood,B.bark,B.supply])material[t]=wood
for(const t of [B.steel,B.trim,B.rust,B.carbon,B.grate,B.signal,B.hazard,B.panel,B.charge,B.spring,B.teal,B.cyan,B.yellow])material[t]=alloy
for(const t of [B.sand,B.dirt,B.grass,B.snow,B.lawn,B.light])material[t]=soil
for(const t of [B.leaf,B.spruce,B.petal,B.crown,B.cactus,B.carpet,B.vine])material[t]=leaves
export const finishOf=t=>material[t]?.name
const vy=new T.Vector3(0,1,0)
const spin=new T.Quaternion(),axis=new T.Vector3(),rot=new T.Matrix4(),temp=new T.Vector3()
const settleRotation=new T.Quaternion(),orient=new T.Vector3()
const axes=['x','z','y'],other={x:['z','y'],y:['x','z'],z:['x','y']}
const budget=[0,170,520],maxMarks=[0,55,175],boxLimit=[0,480,1250]
const tick=1/100
function assemble(boxes){
  const lo=new T.Vector3(Infinity,Infinity,Infinity),hi=new T.Vector3(-Infinity,-Infinity,-Infinity)
  for(const [x,y,z,w,h,d] of boxes){
    lo.min(temp.set(x-w/2,y-h/2,z-d/2))
    hi.max(temp.set(x+w/2,y+h/2,z+d/2))
  }
  const mid=lo.clone().lerp(hi,.5)
  return {mid,half:hi.clone().sub(mid),boxes:boxes.map(([x,y,z,w,h,d,c])=>({
    local:new T.Vector3(x-mid.x,y-mid.y,z-mid.z),size:new T.Vector3(w,h,d),c
  }))}
}
function extents(a){
  // Half extents of the rotating shell, recomputed at the fixed physics rate.
  const m=rot.makeRotationFromQuaternion(a.q).elements,h=a.half,r=a.r
  r.x=Math.abs(m[0])*h.x+Math.abs(m[4])*h.y+Math.abs(m[8])*h.z
  r.y=Math.abs(m[1])*h.x+Math.abs(m[5])*h.y+Math.abs(m[9])*h.z
  r.z=Math.abs(m[2])*h.x+Math.abs(m[6])*h.y+Math.abs(m[10])*h.z
  a.base=r.y
  if(a.shape){
    let depth=0
    // Find the lowest actual corner, excluding air between shoulder plates,
    // feet, sensor mast and rotor. The shell alone can hover over the floor.
    for(const {local:l,size:s} of a.shape.boxes){
      const lower=(Math.abs(m[1])*s.x+Math.abs(m[5])*s.y+Math.abs(m[9])*s.z)*.5
      depth=Math.max(depth,lower-l.x*m[1]-l.y*m[5]-l.z*m[9])
    }
    a.base=depth*a.scale
  }
}
function settle(a){
  // Align the closest broad face with the contact plane. Preserve yaw and
  // approach the resting pose over several steps instead of snapping.
  const m=rot.makeRotationFromQuaternion(a.q).elements
  let k=1
  if(Math.abs(m[5])>Math.abs(m[k]))k=5
  if(Math.abs(m[9])>Math.abs(m[k]))k=9
  const up=Math.abs(m[k])
  orient.set(m[k-1],m[k],m[k+1]).multiplyScalar(Math.sign(m[k]))
  settleRotation.setFromUnitVectors(orient,vy).multiply(a.q)
  a.q.slerp(settleRotation,.22).normalize()
  extents(a)
  return up>.9999
}
const noSound=()=>{}
export class Fragments{
  constructor(world,models,settings,sound=noSound){
    this.world=world;this.settings=settings;this.sound=sound
    this.active=[];this.marks=[];this.acc=0;this.frame=0;this.queued=[];this.pieces=[]
    this.rnd=rand(world.seed*939+703)
    this.shapes={}
    for(const [kind,pieces] of Object.entries(models.parts)){
      this.shapes[kind]=Object.entries(pieces).map(([name,boxes])=>({name,...assemble(boxes)}))
    }
    this.clear()
  }
  clear(){
    this.active.length=this.marks.length=this.queued.length=this.pieces.length=0
    this.acc=0;this.boxes=0;this.frame=0;this.sounds=0
  }
  get level(){return this.settings.fragments??2}
  get flow(){return this.settings.fluid===false?0:options(this.settings).blood??3}
  get liquid(){return this.flow>0}
  casing(at,dir){
    this.spawn(at,dir,new T.Vector3(.042,.045,.113),brass,{spin:33,c:0xffc65f})
  }
  spawn(at,v,size,mat,opts={}){
    const level=this.level,important=!!opts.shape
    if(!level)return
    const count=opts.shape?.boxes.length||1
    // Keep space for articulated models in the middle of a large blast.
    const max=budget[level]-(important?0:level===2?30:12)
    const boxMax=boxLimit[level]-(important?0:level===2?190:85)
    if(this.active.length>=max||this.boxes+count>boxMax){
      while(this.active.length>=max||this.boxes+count>boxMax){
        // Recycle settled chips first so a new hit stays visible during a chain reaction.
        let index=this.active.findIndex(a=>a.tile&&a.sleep)
        if(index<0)index=this.active.findIndex(a=>a.tile&&a.age>.18)
        if(index<0&&!important)return
        if(index<0)index=this.active.findIndex(a=>!a.shape||a.sleep)
        const old=this.active.splice(Math.max(index,0),1)[0]
        if(!old)return
        this.boxes-=old.count
      }
    }
    const R=this.rnd
    const q=new T.Quaternion().setFromAxisAngle(vy,opts.yaw||0)
    const half=opts.shape?opts.shape.half.clone().multiplyScalar(opts.scale):size.clone().multiplyScalar(.5)
    const speed=opts.spin??(mat===leaves?6:11)
    const omega=new T.Vector3((R()-.5)*speed*2,(R()-.5)*speed*2,(R()-.5)*speed*2)
    const a={pos:new T.Vector3().copy(at),v,omega,q,r:new T.Vector3(),half,size,count,mat,
      age:0,life:(opts.life||mat.life)*(.84+R()*.32),sleep:false,bounces:0,scale:1,...opts}
    extents(a)
    this.active.push(a);this.boxes+=count
    return a
  }
  enqueue(e,eye){
    if(!this.level||dist(e.at,eye)>48)return
    if(e.kind==='spray'){
      if(this.liquid)this.burst(e.at,this.level===1?4:e.critical?16:10,e.critical?4.7:3.5,true,e.dir)
      return
    }
    if(e.kind==='wreck')return this.wreck(e)
    if(e.kind==='rupture')return this.rupture(e.at)
    if(e.blast&&this.queued.length>460)return
    this.queued.push(e)
  }
  chips(e,amount){
    const {at,t,normal:n,blast,dig}=e,R=this.rnd,m=material[t]||rock
    const force=blast?6.8*(e.energy??1)*(m===alloy?.69:m===rock?.87:m===brittle?1.24:1):dig?2.35:3.9
    const offset=R()*TAU
    for(let i=0;i<amount;i++){
      const big=!blast&&i<(amount>=8?8:4)
      // For a single broken block, separate the original octants with a
      // small gap. Tiny splinters originate on the struck surface.
      const a=offset+i*2.39996
      const x=big?((i&1)?.25:-.25):Math.cos(a)*R()*.34
      const z=big?((i&2)?.25:-.25):Math.sin(a)*R()*.34
      const y=big?((i&4)?.25:-.25):(R()-.5)*.71
      const size=(big?.22+R()*.17:blast?.18+R()*.21:.075+R()*.12)
      const s=new T.Vector3(size,size*(.58+R()*.42),size*(.67+R()*.33))
      if(m===wood){s.x*=1.22;s.y*=.47;s.z*=.6}
      if(m===brittle||m===leaves){s.z*=.19;s.y*=.9}
      if(m===soil)s.multiplyScalar(.74)
      if(m===alloy)s.y*=.63
      if(dig)s.multiplyScalar(.84)
      const p=point(at.x+x,at.y+y,at.z+z)
      if(!big&&e.contact){
        p.x=e.contact.x+x*.33+n.x*.09
        p.y=e.contact.y+y*.33+n.y*.09
        p.z=e.contact.z+z*.33+n.z*.09
      }
      const f=force*(.65+R()*.78)
      const v=new T.Vector3((n.x*.65+x*1.78)*f,1.65+R()*2.45+(n.y*.58+y*1.1)*f,(n.z*.65+z*1.78)*f)
      if(m===leaves)v.multiplyScalar(.55)
      if(!this.spawn(p,v,s,m,{tile:t,mapX:x>0?.5:0,mapY:y>0?.5:0,light:.87+R()*.22}))break
    }
  }
  burst(at,n,power,liquid=false,dir=point()){
    const R=this.rnd
    if(liquid)n=Math.ceil(n*[0,.24,.64,1,1.34][this.flow])
    for(let j=0;j<n;j++){
      const f=power*(.36+.86*R()),a=R()*TAU,d=.6+R()*.4
      const v=new T.Vector3((Math.sin(a)*d+dir.x*.7)*f,(R()*1.49-.24+dir.y*.36)*f,(Math.cos(a)*d+dir.z*.7)*f)
      const size=liquid?.045+R()*.084:.025+R()*.049
      const c=liquid?[0xf51e38,0x9b1429,0xfe4335,0xc90c25][j%4]:[0xffc438,0xfff9b8,0xff7829][j%3]
      const pos=point(at.x+(R()-.5)*.24,at.y+(R()-.5)*.23,at.z+(R()-.5)*.24)
      if(!this.spawn(pos,v,new T.Vector3(size,size,size),liquid?drop:spark,{c,spin:5,life:liquid&&this.flow===1?.23:liquid?drop.life:spark.life}))break
    }
  }
  wreck(e){
    const {type,at,hit,dir,yaw,walk}=e
    const R=this.rnd,scale=type==='heavy'?1.29:1
    const pivot=new T.Vector3(at.x,at.y-(type==='drone'?.42:scale),at.z)
    const push=e.blast?6.4:e.critical?4.4:3.2
    for(const shape of this.shapes[type]){
      const arm=shape.name.endsWith('Arm'),leg=shape.name.endsWith('Leg'),head=shape.name==='head'
      const side=shape.name.startsWith('left')?-1:1
      const local=shape.mid.clone()
      if(leg){
        const stride=Math.sin(walk)*-side
        local.y+=Math.max(0,stride)*.147;local.z+=stride*.22
      }
      const pos=local.multiplyScalar(scale).applyAxisAngle(vy,yaw).add(pivot)
      const delta=pos.clone().sub(at)
      const v=delta.clone().multiplyScalar(arm||leg?4.6:3.1)
      v.x+=dir.x*push+(R()-.5)*1.7+e.vx*.5
      v.y+=3.6+R()*1.5+dir.y*push*.55+clamp(e.vy*.32,-2,2)+(head&&e.critical?1.9:0)
      v.z+=dir.z*push+(R()-.5)*1.7+e.vz*.5
      v.multiplyScalar(1/Math.sqrt(scale))
      if(leg){
        v.y=Math.max(v.y,2.95+R()*1.45)
        v.x+=side*Math.cos(yaw)*1.42;v.z-=side*Math.sin(yaw)*1.42
      }
      this.spawn(pos,v,null,alloy,{shape,yaw,scale,life:6.7,spin:arm||leg?9:6.4})
    }
    this.sound('rupture',at)
    if(this.liquid)this.burst(hit,this.level===2?34:12,5.4,true,dir)
    this.burst(at,this.level===2?24:9,8.2)
    for(let i=0;i<(this.level===2?16:6);i++){
      const s=.055+R()*.125
      const v=new T.Vector3((R()-.5)*8+dir.x*3,1+R()*6,(R()-.5)*8+dir.z*3)
      this.spawn(at,v,new T.Vector3(s,s*.6,s*.88),alloy,{c:[0x293146,0x888999,type==='heavy'?0xd462ed:0xde2f39,0xffb743][i%4]})
    }
  }
  rupture(at){
    for(let i=0;i<16;i++){
      const a=i*TAU/8
      const pos=point(at.x+.75*Math.cos(a),at.y+(i<8?-.62:.62),at.z+.75*Math.sin(a))
      this.chips({at:pos,t:[B.steel,B.signal,B.yellow,B.rust][i%4],normal:point(Math.cos(a),.32,Math.sin(a)),blast:true},2)
    }
    this.burst(at,22,8)
  }
  blast(at,r){
    if(!this.level)return
    for(const a of this.active){
      if(a.mat===spark||a.mat===drop)continue
      const d=dist(at,a.pos)
      if(d>r*1.65)continue
      const power=(1-d/(r*1.65))*(a.shape?9:14)
      const dir=temp.copy(a.pos).sub(at)
      dir.y=Math.max(.44,dir.y+.49)
      a.v.addScaledVector(dir.normalize(),power).clampLength(0,21)
      a.omega.set(dir.z*power,(this.rnd()-.5)*power,-dir.x*power)
      a.sleep=false
      a.age=Math.min(a.age,a.life-1.5)
    }
  }
  separate(){
    // Use a small collision core for solid robot pieces. Chips and liquid
    // interact with the terrain only, so chain reactions have bounded cost.
    const pieces=this.pieces
    pieces.length=0
    for(const a of this.active)if(a.shape)pieces.push(a)
    for(let i=0;i<pieces.length;i++){
      const a=pieces[i]
      for(let j=0;j<i;j++){
        const b=pieces[j]
        if(a.sleep&&b.sleep||a.age<.055||b.age<.055)continue
        const d2=a.pos.distanceToSquared(b.pos)
        const limit=(a.half.length()+b.half.length())*.54
        if(!d2||d2>limit*limit)continue
        const d=Math.sqrt(d2),normal=axis.copy(a.pos).sub(b.pos).divideScalar(d)
        const closing=temp.copy(b.v).sub(a.v).dot(normal)
        if(closing<.12)continue
        const impulse=Math.min(5,closing*.65+(limit-d)*.92)
        a.v.addScaledVector(normal,impulse)
        b.v.addScaledVector(normal,-impulse)
        a.sleep=b.sleep=false
        a.omega.x+=normal.z*impulse;b.omega.z-=normal.x*impulse
      }
    }
  }
  impact(at,c,count,cells){
    if(!this.level||!cells?.length)return
    this.sound('grit',at)
    const step=Math.max(1,Math.ceil(cells.length/(this.level===2?10:4)))
    for(let j=0;j<cells.length;j+=step){
      const p=cells[j]
      const o=point(p.x,p.y+.07,p.z)
      if(this.world.get(Math.floor(o.x),Math.floor(o.y),Math.floor(o.z)))continue
      this.chips({at:o,t:p.t,normal:point((this.rnd()-.5)*.8,.36,(this.rnd()-.5)*.8),blast:true},count>6?2:4)
    }
  }
  splat(a,key,sign,block){
    if(this.flow<2)return
    const R=this.rnd,origin=a.pos.clone()
    const [u,v]=other[key],normal=sign<0?1:-1
    origin[key]=block+(normal>0?1:0)+normal*.006
    const t=this.world
    for(let j=0;j<4;j++){
      const p=origin.clone()
      p[u]+=(R()-.5)*(j?.41:.06);p[v]+=(R()-.5)*(j?.41:.06)
      const check=p.clone();check[key]=block
      check.floor()
      const tile=t.get(check.x,check.y,check.z)
      if(!tile||t.get(Math.floor(p.x),Math.floor(p.y),Math.floor(p.z)))continue
      const radius=(j?.053:.16)*(.62+R()*.88)
      const size=new T.Vector3(radius,radius,radius)
      size[key]=.006
      const life=[0,0,3,11,36][this.flow]*(.87+R()*.25)
      const near=this.marks.find(m=>m.axis===key&&m.check.equals(check)&&m.pos.distanceToSquared(p)<.0064)
      if(near){near.life=life;continue}
      for(const d of [u,v])p[d]=clamp(p[d],check[d]+radius*.51,check[d]+1-radius*.51)
      const drip=this.flow===4&&key!=='y'&&!j?Math.min(.38,p.y-check.y-radius*.52):0
      this.marks.push({pos:p,size,life,tile,check,axis:key,drip,c:tint(a.c,.57+R()*.33)})
    }
    if(this.marks.length>maxMarks[this.level])this.marks.splice(0,this.marks.length-maxMarks[this.level])
  }
  // Resolve the first solid voxel across the leading face on each axis.
  // Substeps limit travel even when a stall bundles several animation frames.
  move(a,key,h){
    const p=a.pos,r=a.r,v=a.v,w=this.world
    const change=v[key]*h
    if(!change)return
    p[key]+=change
    const s=Math.sign(change),extent=key==='y'&&s<0?a.base:r[key]
    const k=Math.floor(p[key]+extent*s)
    const [u,z]=other[key]
    const lo=Math.floor(p[u]-r[u]+.0001),hi=Math.floor(p[u]+r[u]-.0001)
    const start=Math.floor(p[z]-(z==='y'?a.base:r[z])+.0001),end=Math.floor(p[z]+r[z]-.0001)
    for(let j=lo;j<=hi;j++)for(let i=start;i<=end;i++){
      const x=key==='x'?k:j,y=key==='y'?k:i,b=key==='z'?k:key==='x'?j:i
      if(!w.solid(x,y,b))continue
      const face=k+(s<0?1:0)
      // A shard inside a newly placed block may leave, never teleport it
      // through an adjacent wall when rotating or editing.
      if((p[key]-face)*s>Math.abs(change)+.01)continue
      p[key]=face-s*(extent+.001)
      if(a.mat===drop){
        this.splat(a,key,s,k)
        a.age=a.life
        return
      }
      const impact=Math.abs(v[key])
      const ice=w.get(x,y,b)===B.frozen
      const grip=ice?.974:a.mat.friction
      v[key]=impact>1.15?-v[key]*a.mat.bounce:0
      v[u]*=grip;v[z]*=grip
      a.omega.multiplyScalar(.66)
      if(impact>2.4){
        a.omega[z]+=clamp(v[u]*.5,-3,3)
        a.omega[u]-=clamp(v[z]*.5,-3,3)
      }
      if(v[key]!==0)a.bounces++
      if(impact>3.3&&a.bounces<=2&&this.sounds<3&&a.mat.name){
        this.sound(a.mat.name,p);this.sounds++
      }
      if(key==='y'&&s<0&&v.y===0&&Math.abs(v.x)+Math.abs(v.z)<.29){
        a.omega.set(0,0,0)
        a.sleep=settle(a);a.v.set(0,0,0)
        p.y=face+a.base+.001
        a.rev=w.rev
      }
      return
    }
  }
  advance(a,h){
    const m=a.mat,p=a.pos
    a.age+=h
    if(a.age>=a.life||m===drop&&!this.liquid)return false
    if(a.sleep){
      if(a.rev===this.world.rev)return true
      a.rev=this.world.rev
      if(this.world.collides(p.x,p.y-a.base-.02,p.z,Math.min(a.r.x,a.r.z),.025))return true
      a.sleep=false
    }
    if(m===leaves){
      a.v.x+=Math.sin(a.age*11+p.z)*h*5
      a.v.multiplyScalar(1-h*1.35)
    }
    a.v.y=Math.max(-27,a.v.y-m.gravity*h)
    const speed=a.omega.length()
    if(speed>.04){
      axis.copy(a.omega).divideScalar(speed)
      spin.setFromAxisAngle(axis,speed*h)
      a.q.premultiply(spin).normalize()
      extents(a)
    }
    for(const key of axes){
      this.move(a,key,h)
      if(a.age>=a.life)return false
    }
    return p.y>-.5
  }
  // Effect budgets are independent of block damage, AI and undo history.
  update(dt){
    const level=this.level
    if(!level){this.clear();return}
    if(this.flow<2)this.marks.length=0
    this.sounds=0
    let groups=0
    const stride=Math.max(1,Math.ceil(this.queued.length/(level===2?38:14)))
    for(const e of this.queued){
      if(e.blast&&groups++%stride!==0)continue
      const n=e.blast?(level===2?3:1):level===2?16:6
      this.chips(e,e.blast&&level===2?n+(material[e.t]===brittle?2:material[e.t]===soil?-1:0):n)
      if(!e.blast&&material[e.t]===alloy)this.burst(e.contact||e.at,7,5)
    }
    this.queued.length=0
    while(this.active.length>budget[level]||this.boxes>boxLimit[level]){
      const index=this.active.findIndex(a=>!a.shape)
      this.boxes-=this.active.splice(Math.max(0,index),1)[0].count
    }
    if(!this.active.length&&!this.marks.length){this.boxes=0;return}
    this.acc+=Math.min(dt,.12)
    while(this.acc+1e-9>=tick){
      this.acc-=tick
      this.frame++
      let n=0
      this.boxes=0
      for(const a of this.active)if(this.advance(a,tick)){
        this.active[n++]=a;this.boxes+=a.count
      }
      this.active.length=n
      if(n>1)this.separate()
    }
    const w=this.world
    let i=0
    for(const mark of this.marks){
      const {x,y,z}=mark.check
      const p=mark.pos
      if(mark.drip>0){
        const d=Math.min(mark.drip,dt*.13)
        p.y-=d*.5;mark.size.y+=d;mark.drip-=d
      }
      if((mark.life-=dt)>0&&w.get(x,y,z)===mark.tile&&!w.get(Math.floor(p.x),Math.floor(p.y),Math.floor(p.z)))this.marks[i++]=mark
    }
    this.marks.length=i
  }
}

const matrix=new T.Matrix4(),position=new T.Vector3(),size=new T.Vector3()
const color=new T.Color(),identity=new T.Quaternion()
const zAxis=new T.Vector3(0,0,1)
const opaqueShader=`
  attribute vec3 crop;
  varying vec3 pigment;
  varying vec2 texCoord;
  varying float depth;
  varying float useTexture;
  void main(){
    vec4 pt=modelViewMatrix*instanceMatrix*vec4(position,1.);
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    float light=.78+.29*dot(n,normalize(vec3(-.55,1.,.48)));
    pigment=instanceColor*vec3(light,light,light+.04);
    depth=length(pt.xyz);
    useTexture=step(.5,crop.x);
    float id=max(0.,crop.x-1.)*6.+step(.95,normal.y);
    vec2 base=vec2(mod(id,20.),19.-floor(id/20.));
    texCoord=(base+crop.yz+.012+.476*uv)/20.;
    gl_Position=projectionMatrix*pt;
  }
`
const fragmentShader=`
  varying vec3 pigment;
  varying vec2 texCoord;
  varying float depth;
  varying float useTexture;
  uniform sampler2D art;
  uniform vec3 mist;
  uniform float density;
  void main(){
    vec4 part=texture2D(art,texCoord);
    vec3 col=mix(vec3(1.),part.rgb,useTexture)*pigment;
    float m=max(0.,depth-9.)*density;
    gl_FragColor=vec4(mix(col,mist,clamp(1.-exp(-m*m-.072*m),0.,.96)),1.);
  }
`
// Two draw calls cover rotating wreckage, textured debris, droplets and
// contact shadows. Instance arrays are retained across frames.
export class FragmentView extends Fragments{
  constructor(scene,world,models,settings,palette,sound){
    super(world,models,settings,sound)
    this.scene=scene
    const limit=1480,geo=new T.BoxGeometry()
    this.crops=new T.InstancedBufferAttribute(new Float32Array(limit*3),3)
    this.crops.setUsage(T.DynamicDrawUsage)
    geo.setAttribute('crop',this.crops)
    const brass={...alloy,name:'case',life:2.2}
const material=new T.ShaderMaterial({vertexShader:opaqueShader,fragmentShader,uniforms:{
      art:{value:palette.tex},mist:palette.common.mist,density:palette.common.density}})
    const shadow=new T.MeshBasicMaterial({transparent:true,opacity:.23,color:0x261e32,depthWrite:false})
    this.batch=new T.InstancedMesh(geo,material,limit)
    this.batch.setColorAt(0,color)
    this.batch.instanceColor.setUsage(T.DynamicDrawUsage)
    this.shadows=new T.InstancedMesh(new T.BoxGeometry(),shadow,172)
    for(const m of [this.batch,this.shadows]){
      m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(m)
    }
  }
  draw(p,q,s,c,t=0,x=0,y=0){
    const m=this.batch,k=m.count
    if(k>=m.instanceMatrix.count)return
    matrix.compose(p,q,s);m.setMatrixAt(k,matrix)
    color.setRGB((c>>16)/255,(c>>8&255)/255,(c&255)/255)
    m.setColorAt(k,color);this.crops.setXYZ(k,t,x,y)
    m.count++
  }
  update(dt){
    super.update(dt)
    const m=this.batch,sh=this.shadows,w=this.world
    sh.count=m.count=0
    for(const a of this.active){
      const {pos:p,q,shape}=a
      const fade=clamp((a.life-a.age)/(a.mat===spark?.14:.43),.01,1)
      if(shape){
        const mul=a.scale*fade
        for(const box of shape.boxes){
          position.copy(box.local).multiplyScalar(mul).applyQuaternion(q).add(p)
          this.draw(position,q,size.copy(box.size).multiplyScalar(mul),box.c)
        }
      }else if(a.mat===spark||a.mat===drop){
        const f=a.mat===spark?.023:.012
        const trail=Math.min(.36,a.v.length()*f)
        spin.setFromUnitVectors(zAxis,axis.copy(a.v).normalize())
        size.copy(a.size);size.z+=trail;size.multiplyScalar(fade)
        this.draw(p,spin,size,a.c)
      }else{
        size.copy(a.size).multiplyScalar(fade)
        if(a.tile)this.draw(p,q,size,tint(0xeeeeee,a.light),a.tile,a.mapX,a.mapY)
        else this.draw(p,q,size,a.c)
      }
      if((shape||a.half.x>.109)&&sh.count<sh.instanceMatrix.count){
        const floor=w.surface(p.x,p.z,p.y)
        const height=p.y-floor
        if(height<0||height>3.9)continue
        const shrink=fade*(1-height*.2)
        matrix.makeScale(a.r.x*1.87*shrink,.004,a.r.z*1.67*shrink).setPosition(p.x,floor+.004,p.z)
        sh.setMatrixAt(sh.count++,matrix)
      }
    }
    for(const mark of this.marks){
      this.draw(mark.pos,identity,size.copy(mark.size).multiplyScalar(Math.min(mark.life*1.9,1)),mark.c)
    }
    for(const mesh of [m,sh]){
      mesh.visible=mesh.count>0
      if(!mesh.count)continue
      for(const attr of mesh===m?[m.instanceMatrix,m.instanceColor,this.crops]:[sh.instanceMatrix]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,mesh.count*attr.itemSize);attr.needsUpdate=true
      }
    }
  }
  dispose(){
    for(const m of [this.batch,this.shadows]){
      this.scene.remove(m);m.dispose();m.material.dispose();m.geometry.dispose()
    }
  }
}

