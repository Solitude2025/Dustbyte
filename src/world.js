import {point,plus} from './core.js'
import {grid,Volume,EditBits} from './volume.js'
import {dimensions,createArena} from './arenas.js'
import {generate} from './terrain.js'

import {extendArena} from './districts.js'
export const CORE=128, W=192, H=48, D=192, CHUNK=16, FLOOR=11, LAYER=W*D
export const ci=(x,z)=>(x>>4)+(z>>4)*(W>>4)
export const index=(x,y,z)=>x+W*z+LAYER*y
export const coords=(i)=>point(i%W,Math.floor(i/LAYER),(Math.floor(i/W)%D))
export const inside=(x,y,z)=>x>=0&&z>=0&&x<W&&z<D&&y>=0&&y<H
// Each solid is one editable voxel. The world edge and the first layer are the only fixed bounds.
export const B={rock:1,sand:2,dirt:3,red:4,mesa:5,light:6,brown:7,
  wall:8,white:9,rust:10,cyan:11,steel:12,trim:13,glass:14,wood:15,
  crate:16,hazard:17,charge:18,cactus:19,leaf:20,brick:21,slab:22,
  lamp:23,asphalt:24,yellow:25,signal:26,blue:27,ore:28,plank:29,
  carpet:30,grate:31,basalt:32,grass:33,pale:34,carbon:35,panel:36,
  teal:37,coral:38,amethyst:39,ice:40,supply:41,vine:42,
  moss:43,gold:44,jade:45,rune:46,ivy:47,lawn:48,petal:49,slate:50,crown:51,limestone:52,bark:53,spring:54,
  snow:55,frozen:56,roof:57,spruce:58}
export const BLOCKS=[
  null,
  ['基岩',0x332c43,Infinity],['流沙',0xf7bc71,28],['砂土',0xc37b4e,39],
  ['赤岩',0xc9603c,80],['砂岩',0xe88447,55],['浅砂岩',0xf6ad60,48],['页岩',0xa24636,85],
  ['土坯墙',0xf3be81,58],['白漆',0xffedbf,51],['锈铁',0xd5572e,78],
  ['蓝漆',0x298590,86],['合金',0x425368,106],['碳钢',0x283143,125],
  ['晶窗',0x64cee3,18],['原木',0x935431,50],['货箱',0xb66c36,44],
  ['警示条',0xfda934,85],['能量罐',0xec4938,21],['仙人掌',0x49915b,23],
  ['树冠',0x76ad4d,16],['红砖',0xb7513c,56],['混凝土',0xb2a08b,69],
  ['灯箱',0xffe78a,22],['沥青',0x76605b,45],['橙漆',0xffad22,49],
  ['警报灯',0xff404b,20],['靛蓝',0x405183,62],['能量矿',0x55e6e9,68],
  ['木板',0xcd8851,33],['旗布',0xf44a2d,11],['格栅',0x5a6072,70],
  ['玄武岩',0x4c435c,106],['草皮',0x999d42,24],['石灰墙',0xf9dbaa,42],
  ['复合板',0x344655,98],['光能板',0x246281,70],['青漆',0x1bafb1,58],
  ['珊瑚岩',0xeb7751,53],['紫晶',0x946ece,57],['冰晶',0xb1ecff,38],
  ['物资箱',0x45856d,30],['藤蔓',0x557840,15],
  ['苔石砖',0x608077,58],['金饰',0xffbd3f,88],['翡翠',0x168e7a,74],['辉纹石',0x54ffde,35],
  ['藤墙',0x829777,48],['草坪',0x76b851,24],['花簇',0xff6085,13],['青石砖',0x425762,78],
  ['密叶',0x278858,17],['石砖',0xcac78f,52],['榕木',0x674132,56],['弹跳板',0x45ebdb,64],
  ['积雪',0xebf8ff,21],['河冰',0x63badc,40],['陶瓦',0xb74838,42],['松针',0x277468,22]
]
export const MATERIALS=[B.plank,B.wall,B.steel,B.glass,B.lamp,B.charge,B.brick,B.cyan,
  B.sand,B.dirt,B.red,B.mesa,B.brown,B.slab,B.grate,B.trim,B.yellow,B.white,B.rust,
  B.crate,B.wood,B.hazard,B.cactus,B.leaf,B.asphalt,B.signal,B.ore,B.carpet,B.blue,
  B.basalt,B.grass,B.pale,B.carbon,B.panel,B.teal,B.coral,B.amethyst,B.ice,
  B.moss,B.gold,B.jade,B.rune,B.ivy,B.lawn,B.petal,B.slate,B.crown,B.limestone,B.bark,B.spring,
  B.snow,B.frozen,B.roof,B.spruce]
export const LUMINOUS= new Set([B.lamp,B.signal,B.ore,B.charge,B.ice,B.rune,B.spring])
// A small cache shares only immutable pages; live edits, targets and saves never alias.
const generated=new Map()
const metadata=['start','exit','yaw','decor','spawns','targets','loot','machines','landmarks','views','sea','water','lift','voidY']
const clone=x=>JSON.parse(JSON.stringify(x))
export class World{
  constructor(region=0,seed=7421,layout=dimensions[region]?3:2) {
    const modern=layout===3
    Object.assign(this,modern?grid(...dimensions[region]):grid(192,48))
    const {W,D,H,LAYER,ci,index}=this
    this.views=[];this.landmarks=[];this.machines=[]
    this.modern=modern
    this.layout=layout
    this.region=region
    this.seed=seed
    const cacheKey=region+'-'+seed,cached=modern&&generated.get(cacheKey)
    if(!cached)this.data=new Uint8Array(LAYER*H)
    this.roof=new Uint8Array(LAYER)
    this.decor=[]
    this.spawns=[]
    this.loot=[]
    this.targets=[]
    this.dirty=new Set()
    this.cutChunks=new Set()
    this.damage=new Map()
    this.touched=new Set()
    this.changed=new Set()
    this.rev=0
    this.records=modern?null:new Uint32Array(this.data.length)
    this.attachments=new Map()
    this.scanId=0
    this.changes=null
    if(cached){
      Object.assign(this,clone(cached.meta))
      this.terrain=cached.terrain.slice();this.roof.set(cached.roof)
    }else if(modern)createArena(this)
    else {generate(this);extendArena(this)}
    this.ladders=this.decor.filter(o=>o.kind==='ladder')
    this.decorByChunk=new Map()
    this.dirtyDecor=new Set()
    for(const o of this.decor){
      const {kind,x,y,z}=o,id=ci(Math.floor(x),Math.floor(z))
      if(!this.decorByChunk.has(id))this.decorByChunk.set(id,[])
      this.decorByChunk.get(id).push(o)
      // Cross-chunk wire ends, signs and plants must track the exact voxels
      // supporting them. Ordinary cuts leave the decorations untouched.
      const watch=(a,b,c)=>{
        const anchor=index(Math.floor(a),Math.floor(b),Math.floor(c))
        const group=this.attachments.get(anchor)||new Set()
        group.add(id)
        this.attachments.set(anchor,group)
      }
      if(kind==='wire'){
        watch(x,y-.02,z);watch(o.X,o.Y,o.Z)
      }else if(kind==='sign')watch(x-(o.axis?.2:0),y,z-(o.axis?0:.2))
      else if(kind==='ladder')watch(x,y+o.height-1,z-1)
      else if(kind==='banner')watch(x,y,z-1)
      else if(kind==='awning')for(let j=0;j<o.length;j++)watch(x-o.facing*.2,y,z+j)
      else{
        watch(x,y-.02,z)
        watch(x,y+.01,z)
      }
    }
    if(modern){
      this.volume=new Volume(this,this.data,cached?.base)
      // Only exported diagnostics need contiguous snapshots.
      Object.defineProperties(this,{
        data:{get:()=>this.volume.buffer??=this.volume.snapshot(false)},
        original:{get:()=>this.volume.untouched??=this.volume.snapshot(true)}
      })
    }else this.original=this.data.slice()
    if(!cached){
      for(let z=0;z<D;z++)for(let x=0;x<W;x++)this.updateRoof(x,z)
      if(modern){
        const meta=clone(Object.fromEntries(metadata.map(k=>[k,this[k]])))
        if(generated.size>=2)generated.delete(generated.keys().next().value)
        generated.set(cacheKey,{meta,base:this.volume.base,terrain:this.terrain.slice(),roof:this.roof.slice()})
      }
    }
    this.dirty.clear()
    this.cutChunks.clear()
  }
  cell(i){return this.volume?this.volume.at(i):this.data[i]}
  initial(i){return this.volume?this.volume.at(i,true):this.original[i]}
  get(x,y,z){
    if(!this.inside(x,y,z))return 0
    return this.volume?this.volume.read(x,y,z):this.data[this.index(x,y,z)]
  }
  solid(x,y,z){return x<0||z<0||x>=this.W||z>=this.D||y<0||this.get(x,y,z)!==0}
  updateRoof(x,z){
    let y=this.H-1
    while(y>0&&!this.get(x,y,z)) --y
    this.roof[x+this.W*z]=y+1
  }
  top(x,z){return this.roof[Math.floor(x)+Math.floor(z)*this.W]||1}
  ladder(p){
    for(const a of this.ladders){
      if(Math.abs(a.x-p.x)>.79||p.z-a.z<-.12||p.z-a.z>.77||p.y>a.y+a.height+.07||p.y<a.y-.35)continue
      if(this.get(Math.floor(a.x),a.y+a.height-1,Math.floor(a.z)-1)===B.grate)return a
    }
    return null
  }
  beginEdit(){
    this.changes??=new Map()
  }
  record(i){
    if(this.changes&&!this.changes.has(i))this.changes.set(i,[i,this.cell(i),this.damage.get(i)||0])
  }
  endEdit(){
    if(!this.changes)return []
    const result=Array.from(this.changes.values()).filter(([i,t,hp])=>this.cell(i)!==t||(this.damage.get(i)||0)!==hp)
    this.changes=null
    return result
  }
  applyEdit(list){
    this.beginEdit()
    for(const [i,t,hp] of list){
      const {x,y,z}=this.coords(i)
      this.record(i);this.set(x,y,z,t)
      this.damage.delete(i)
      if(hp>0)this.damage.set(i,hp)
      this.invalidate(x,z)
    }
    this.touched.clear()
    return this.endEdit()
  }
  surface(x,z,y=this.H-1){
    const {H}=this
    let k=Math.min(H-1,Math.floor(y))
    x=Math.floor(x);z=Math.floor(z)
    while(k>0&&!this.get(x,k,z))k--
    return k+1
  }
  invalidate(x,z,range=1){
    const {W,D}=this
    const xa=Math.max(0,x-range)>>4, xb=Math.min(W-1,x+range)>>4
    const za=Math.max(0,z-range)>>4, zb=Math.min(D-1,z+range)>>4
    for(let a=xa;a<=xb;a++) for(let b=za;b<=zb;b++) this.dirty.add(a+b*(W>>4))
  }
  set(x,y,z,t,remember=true) {
    const {W,D,ci,inside,index}=this
    if(!inside(x,y,z)||y===0) return false
    const i=index(x,y,z),old=this.cell(i)
    if(old===t) return false
    this.record(i)
    if(this.volume)this.volume.put(x,y,z,t)
    else this.data[i]=t
    this.damage.delete(i)
    if(remember){
      if(this.initial(i)===t) this.changed.delete(i)
      else this.changed.add(i)
      if(!t) this.touched.add(i)
    }
    this.cutChunks.add(ci(x,z))
    if(this.terrain&&!t)this.terrain[x+z*W]=Math.min(y,this.terrain[x+z*W])
    this.rev++
    const decor=this.attachments.get(i)
    if(decor)for(const chunk of decor)this.dirtyDecor.add(chunk)
    const col=x+W*z
    // Radar sees only the top and the shading of the four adjacent columns.
    const dirty=this.radarChanges
    if(dirty&&y>=this.roof[col]-1){
      dirty.x0=Math.min(dirty.x0,x-1);dirty.z0=Math.min(dirty.z0,z-1)
      dirty.x1=Math.max(dirty.x1,x+1);dirty.z1=Math.max(dirty.z1,z+1)
    }
    if(t&&this.roof[col]<=y) this.roof[col]=y+1
    if(!t&&this.roof[col]===y+1) this.updateRoof(x,z)
    this.invalidate(x,z,LUMINOUS.has(t)||LUMINOUS.has(old)?3:1)
    this.invalidate(Math.min(x+5,W-1),Math.max(z-3,0),5)
    return true
  }
  hit(x,y,z,force){
    const {index}=this
    const t=this.get(x,y,z)
    if(!t||y===0)return 0
    const i=index(x,y,z),hp=BLOCKS[t][2],d=(this.damage.get(i)||0)+force
    if(this.track)this.beginEdit()
    this.record(i)
    if(d>=hp){this.set(x,y,z,0);return t}
    const old=this.damage.get(i)||0
    this.damage.set(i,d)
    // A partly damaged cell only needs a redraw when its crack stage changes.
    if(old===0||old<=hp*.5&&d>hp*.5){
      this.invalidate(x,z);this.cutChunks.add(ci(x,z))
    }
    return 0
  }
  // Only revisit neighbours of fresh cuts. Even large detached sections fall.
  collapse(drop){
    if(!this.touched.size)return
    const seeds=this.touched
    this.touched=new Set()
    const {W,LAYER}=this,ADJ=[1,-1,W,-W,LAYER,-LAYER]
    if(this.scanId>=0xfffffffe){this.records?.fill(0);this.scanId=0}
    const id=this.scanId+=2,fixed=id+1,marks=this.records||Object.create(null)
    const invalid=(i,j,offset)=>!this.cell(j)||marks[j]===id||(Math.abs(offset)===1&&Math.abs(i%W-j%W)>1)||(Math.abs(offset)===W&&Math.floor(i/LAYER)!==Math.floor(j/LAYER))
    // A solid column down to bedrock is a cheap, exact support test. A thick
    // shelf can still be floating when a tunnel has been dug underneath it.
    const anchored=i=>{
      for(let j=i-LAYER;j>=LAYER;j-=LAYER)if(!this.cell(j))return false
      return true
    }
    for(const cut of seeds){
      for(const off of ADJ){
        const first=cut+off
        if(marks[first]===fixed||invalid(cut,first,off))continue
        const queue=[first]
        marks[first]=id
        let supported=false
        flood:for(let k=0;k<queue.length;k++){
          const i=queue[k]
          if(anchored(i)){
            supported=true
            break
          }
          for(const n of [-LAYER,-1,1,-W,W,LAYER]){
            const j=i+n
            if(!this.cell(j))continue
            if(marks[j]===id)continue
            if(invalid(i,j,n))continue
            if(marks[j]===fixed){supported=true;break flood}
            marks[j]=id
            queue.push(j)
          }
        }
        if(!supported){
          for(const i of queue){
            const {x,y,z}=this.coords(i),t=this.cell(i)
            this.set(x,y,z,0,false)
            if(this.initial(i)===0)this.changed.delete(i)
            else this.changed.add(i)
            drop(x,y,z,t,queue.length)
          }
        }else{
          // Adjacent searches can reuse this proof of support in the same pass.
          for(const j of queue)marks[j]=fixed
        }
      }
    }
  }
  // 3D grid DDA, including an entry normal for placing a block against a face.
  trace(o,d,max=175) {
    const {W,H,D}=this
    let x=Math.floor(o.x),y=Math.floor(o.y),z=Math.floor(o.z)
    const sx=d.x<0?-1:1,sy=d.y<0?-1:1,sz=d.z<0?-1:1
    const ax=Math.abs(1/d.x),ay=Math.abs(1/d.y),az=Math.abs(1/d.z)
    let tx=d.x?(sx>0?x+1-o.x:o.x-x)*ax:Infinity
    let ty=d.y?(sy>0?y+1-o.y:o.y-y)*ay:Infinity
    let tz=d.z?(sz>0?z+1-o.z:o.z-z)*az:Infinity
    let nx=0,ny=0,nz=0,t=0
    while(t<=max){
      if(x<0||z<0||x>=W||z>=D||y<0||(y>=H&&sy>0))return null
      const tile=this.get(x,y,z)
      if(tile) return {x,y,z,tile,nx,ny,nz,t,at:plus(o,d,t)}
      nx=ny=nz=0
      if(tx<ty&&tx<tz){x+=sx;t=tx;tx+=ax;nx=-sx}
      else if(ty<tz){y+=sy;t=ty;ty+=ay;ny=-sy}
      else{z+=sz;t=tz;tz+=az;nz=-sz}
    }
    return null
  }
  collides(x,y,z,r,h){
    for(let j=Math.floor(y+1e-5);j<=Math.floor(y+h-1e-5);j++)
      for(let k=Math.floor(z-r+1e-5);k<=Math.floor(z+r-1e-5);k++)
        for(let i=Math.floor(x-r+1e-5);i<=Math.floor(x+r-1e-5);i++)
          if(this.solid(i,j,k))return true
    return false
  }
  reconstruct(baseline){
    const {W,D}=this
    // A nearly levelled arena is cheaper to restore as a contiguous buffer.
    // Keep the world identity, decorations and the renderer's per-frame budget.
    if(this.changed.size+this.damage.size>8192){
      this.radarChanges=null
      if(this.volume){this.volume.blocks=this.volume.base.slice();this.volume.buffer=null}
      else this.data.set(this.original)
      this.damage.clear();this.touched.clear();this.changed.clear()
      for(let z=0;z<D;z++)for(let x=0;x<W;x++)this.updateRoof(x,z)
      for(let j=0;j<W*D/(CHUNK*CHUNK);j++){
        this.dirty.add(j);this.cutChunks.add(j)
        if(this.decorByChunk.has(j))this.dirtyDecor.add(j)
      }
      if(baseline)this.restore(baseline)
      this.rev++
      return
    }
    // Touch only edited cells. Normal invalidation updates nearby lighting,
    // hanging signs, roof heights and map caches; untouched chunks stay live.
    for(const i of this.damage.keys()){
      const {x,z}=this.coords(i)
      this.invalidate(x,z)
    }
    this.damage.clear()
    for(const i of this.changed){
      const {x,y,z}=this.coords(i)
      this.set(x,y,z,this.initial(i),false)
    }
    this.changed.clear()
    this.touched.clear()
    if(baseline)this.restore(baseline)
    this.rev++
  }
  serialize(){
    // Contiguous patches pack even large craters into a small local save.
    const ids=this.changed instanceof EditBits?this.changed:Array.from(this.changed).sort((a,b)=>a-b),runs=[]
    let prev=-3,last=-1
    for(const i of ids){
      const t=this.cell(i)
      if(i===prev+1&&last===t)runs[runs.length-1]++
      else runs.push(i,t,1)
      prev=i;last=t
    }
    return {runs,damage:[...this.damage]}
  }
  restore({runs,damage}){
    const {LAYER,H}=this
    if(runs.length%3!==0||runs.length>LAYER*H*3)throw Error('bad world')
    let end=0,count=0
    for(let k=0;k<runs.length;k+=3){
      const i=runs[k],v=runs[k+1],n=runs[k+2]
      if(![i,v,n].every(Number.isInteger)||i<end||i<LAYER||v<0||v===B.rock||v>=BLOCKS.length||n<1||i+n>LAYER*H)throw Error('bad block')
      end=i+n;count+=n
    }
    // Validate the entire payload before touching the world, including later runs.
    const bulk=this.volume&&count>65536
    if(bulk)this.changed=new EditBits(LAYER*H,this.changed)
    for(let k=0;k<runs.length;k+=3){
      const i=runs[k],v=runs[k+1]
      end=i+runs[k+2]
      if(bulk){this.volume.fill(i,end,v,this.changed);continue}
      for(let j=i;j<end;j++){
        const {x,y,z}=this.coords(j)
        this.set(x,y,z,v)
      }
    }
    if(bulk){
      this.radarChanges=null
      const {W,D}=this
      for(let z=0;z<D;z++)for(let x=0;x<W;x++){
        let y=1
        while(y<H&&this.volume.read(x,y,z))y++
        this.terrain[x+z*W]=Math.min(this.terrain[x+z*W],y)
        this.updateRoof(x,z)
      }
      for(let j=0;j<LAYER/(CHUNK*CHUNK);j++){
        this.dirty.add(j);this.cutChunks.add(j)
        if(this.decorByChunk.has(j))this.dirtyDecor.add(j)
      }
      this.rev++
    }
    this.damage=new Map(damage)
    this.touched.clear()
  }
}

