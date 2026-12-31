// World dimensions belong to the instance. A legacy editor and a trial can coexist.
export function grid(W,H,D=W){
  const LAYER=W*D
  return {W,H,D,LAYER,
    index:(x,y,z)=>x+z*W+y*LAYER,
    coords:i=>({x:i%W,y:Math.floor(i/LAYER),z:Math.floor(i/W)%D}),
    inside:(x,y,z)=>x>=0&&x<W&&z>=0&&z<D&&y>=0&&y<H,
    ci:(x,z)=>(x>>4)+(z>>4)*(W>>4)}
}

// Generation writes a temporary linear buffer. Uniform 16³ pages become one
// integer. Non-uniform pages are shared with the reset image until edited.
export class Volume{
  constructor(w,data,base){
    this.w=w
    if(base){this.base=base;this.blocks=base.slice();return}
    const {W,H,D,LAYER}=w
    this.blocks=[]
    for(let y=0;y<H;y+=16)for(let z=0;z<D;z+=16)for(let x=0;x<W;x+=16){
      const start=w.index(x,y,z),first=data[start]
      let block=null
      for(let j=0;j<16;j++)for(let k=0;k<16;k++){
        const i=start+j*LAYER+k*W
        if(!block)for(let a=i;a<i+16;a++)if(data[a]!==first){
          block=new Uint8Array(4096).fill(first);break
        }
        if(block)block.set(data.subarray(i,i+16),j*256+k*16)
      }
      this.blocks.push(block??first)
    }
    this.base=this.blocks.slice()
  }
  page(x,y,z){return (x>>4)+((z>>4)+(y>>4)*(this.w.D>>4))*(this.w.W>>4)}
  read(x,y,z,base=false){
    const b=(base?this.base:this.blocks)[this.page(x,y,z)]
    return typeof b==='number'?b:b[(x&15)+((z&15)<<4)+((y&15)<<8)]
  }
  at(i,base=false){
    const {W,D,LAYER,H}=this.w
    if(i<0||i>=LAYER*H)return 0
    return this.read(i%W,Math.floor(i/LAYER),Math.floor(i/W)%D,base)
  }
  put(x,y,z,t){
    this.buffer=null
    const j=this.page(x,y,z)
    let b=this.blocks[j]
    if(b===this.base[j])this.blocks[j]=b=typeof b==='number'?new Uint8Array(4096).fill(b):b.slice()
    b[(x&15)+((z&15)<<4)+((y&15)<<8)]=t
  }
  // Fill page-local rows without allocating one Set entry per changed voxel.
  fill(start,end,t,changed){
    const {W,D,LAYER}=this.w
    this.buffer=null
    for(let i=start;i<end;){
      const x=i%W,z=Math.floor(i/W)%D,y=Math.floor(i/LAYER)
      const j=this.page(x,y,z),a=((y&15)<<8)+((z&15)<<4)+(x&15)
      const count=Math.min(16-(x&15),end-i),base=this.base[j]
      if(this.blocks[j]===base)this.blocks[j]=typeof base==='number'?new Uint8Array(4096).fill(base):base.slice()
      this.blocks[j].fill(t,a,a+count)
      for(let k=0;k<count;k++){
        if((typeof base==='number'?base:base[a+k])!==t)changed.add(i+k)
        else changed.delete(i+k)
      }
      i+=count
    }
  }
  snapshot(base){
    const {W,H,D,LAYER}=this.w
    const out=new Uint8Array(LAYER*H)
    for(let y=0;y<H;y++)for(let z=0;z<D;z++)for(let x=0;x<W;x+=16){
      const p=(base?this.base:this.blocks)[this.page(x,y,z)]
      const i=x+z*W+y*LAYER,a=((y&15)<<8)+((z&15)<<4)
      if(typeof p==='number')out.fill(p,i,i+16)
      else out.set(p.subarray(a,a+16),i)
    }
    return out
  }
}

// Sorted bitmap for large imported worlds. Its size depends only on the map.
export class EditBits{
  constructor(length,source){
    this.bits=new Uint32Array(Math.ceil(length/32))
    this.size=0
    for(const i of source)this.add(i)
  }
  has(i){return !!(this.bits[i>>>5]&(1<<(i&31)))}
  add(i){if(!this.has(i)){this.bits[i>>>5]|=1<<(i&31);this.size++}}
  delete(i){if(this.has(i)){this.bits[i>>>5]&=~(1<<(i&31));this.size--}}
  clear(){this.bits.fill(0);this.size=0}
  *[Symbol.iterator](){
    for(let k=0;k<this.bits.length;k++){
      let b=this.bits[k]
      while(b){
        yield k*32+31-Math.clz32(b&-b)
        b&=b-1
      }
    }
  }
}
