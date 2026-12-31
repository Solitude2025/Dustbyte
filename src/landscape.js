import {B} from './world.js'
import {clamp,hash,mix,point,rand} from './core.js'

const {floor,round,min,max,hypot,abs}=Math
export const ease=t=>(t=clamp(t,0,1),t*t*(3-2*t))
export const ramp=(a,b,x)=>ease((x-a)/(b-a))
export function noise(x,z,scale,seed=0){
  const a=floor(x/scale),b=floor(z/scale),u=ease(x/scale-a),v=ease(z/scale-b)
  return 2*mix(mix(hash(a,seed,b),hash(a+1,seed,b),u),mix(hash(a,seed,b+1),hash(a+1,seed,b+1),u),v)-1
}
export function ridge(x,z,s){
  const n=k=>noise(x,z,k,s)
  return .57*n(35)+.26*n(16)+.12*n(7)+.05*n(3)
}
// All waypoints use [x,z,walking elevation]. The cross section grades into
// local terrain beyond the carriageway. Bridges/tunnels never flatten terrain.
export function along(points,fn){
  for(let k=1;k<points.length;k++){
    const [x,z,y]=points[k-1],[u,v,h]=points[k]
    const n=max(1,abs(x-u),abs(z-v),abs(h-y))
    for(let j=k===1?0:1;j<=n;j++)fn(round(mix(x,u,j/n)),round(mix(z,v,j/n)),round(mix(y,h,j/n)),j,k)
  }
}
export function landscape(w){
  const {W,D,H,LAYER,index,data,seed,region:r}=w,R=rand(seed+r*555)
  const at=(x,y,z)=>w.get(x,y,z)
  function put(x,y,z,t){if(x>=0&&x<W&&z>=0&&z<D&&y>0&&y<H)data[index(x,y,z)]=t}
  function box(x,y,z,X,Y,Z,t){
    const a=max(0,x),b=min(W-1,X)
    if(a>b)return
    for(let j=max(1,y);j<=min(H-1,Y);j++)for(let k=max(0,z);k<=min(D-1,Z);k++){
      const i=index(a,j,k);data.fill(t,i,i+b-a+1)
    }
  }
  const obj=(kind,x,y,z,extra={})=>w.decor.push({kind,x,y,z,...extra})
  const prop=(kind,x,z,y,scale=1)=>obj(kind,x+.5,y,z+.5,{scale})
  const floorAt=(x,z)=>w.surface(x,z)
  const roads=new Uint8Array(LAYER)
  data.fill(B.rock,0,LAYER)
  function ground(fn){
    for(let z=0;z<D;z++)for(let x=0;x<W;x++){
      const [h,t,sub,coat=2]=fn(x,z),y=clamp(round(h),2,H-1)
      for(let j=1,i=x+z*W+LAYER;j<y;j++,i+=LAYER)
        data[i]=j>=y-coat?t:typeof sub==='function'?sub(x,j,z):sub
    }
  }
  function grade(x,z,y,t,sub=B.slate){
    if(x<0||x>=W||z<0||z>=D)return
    let a=floorAt(x,z)
    while(a>y)put(x,--a,z,0)
    while(a<y)put(x,a++,z,sub)
    put(x,y-1,z,t)
  }
  function pad(x,z,y,a,b,t,sub=B.slate,blend=0){
    const d=blend
    for(let i=x-a-d;i<=x+a+d;i++)for(let k=z-b-d;k<=z+b+d;k++){
      const gap=hypot(max(0,abs(i-x)-a),max(0,abs(k-z)-b))
      if(gap>0){
        if(gap>=d||roads[i+k*W])continue
        const h=floorAt(i,k)
        grade(i,k,round(mix(y,h,ease(gap/d))),at(i,h-1,k),sub)
      }else{
        grade(i,k,y,t,sub);roads[i+k*W]=1
      }
    }
  }
  function road(points,width,t,sub=B.slate,verge=3){
    const samples=new Map()
    along(points,(x,z,y)=>{
      for(let i=x-width-verge;i<=x+width+verge;i++)for(let k=z-width-verge;k<=z+width+verge;k++){
        if(i<0||k<0||i>=W||k>=D)continue
        const d=hypot(i-x,k-z),id=i+k*W
        if(d>width+verge||d>=(samples.get(id)?.d??Infinity))continue
        samples.set(id,{i,k,y,d})
      }
    })
    for(const [id,{i,k,y,d}] of samples){
      if(d>width){
        if(roads[id])continue
        const h=floorAt(i,k)
        grade(i,k,round(mix(y,h,ease((d-width)/verge))),at(i,h-1,k),sub)
      }else{
        grade(i,k,y,t,sub);roads[id]=1
      }
    }
  }
  function path(points,wide,mat,depth=1){
    along(points,(x,z,y)=>box(x-wide,y-depth,z-wide,x+wide,y-1,z+wide,mat))
  }
  function tunnel(points,width,mat,light=B.lamp){
    const cells=new Map()
    along(points,(x,z,y)=>{
      for(let i=-width;i<=width;i++)for(let k=-width;k<=width;k++){
        const d=i*i+k*k,id=x+i+(z+k)*W
        if(d<(cells.get(id)?.d??Infinity))cells.set(id,{x:x+i,z:z+k,y,d})
      }
    })
    for(const {x,z,y,d} of cells.values()){
      const h=d<width*width?4:3
      box(x,y,z,x,y+h-1,z,0)
      put(x,y-1,z,mat)
      if((x+z)%8===0&&d===0&&at(x,y+h,z))put(x,y+h,z,light)
    }
  }
  function post(x,z,y,h,mat=B.wood,cap=B.lamp){
    box(x,y,z,x,y+h-1,z,mat);put(x,y+h,z,cap)
  }
  function ladder(x,z,y,height){
    box(x,y,z-1,x,y+height-1,z-1,B.grate)
    box(x,y,z,x,y+height+1,z,0)
    obj('ladder',x+.5,y,z+.05,{height})
  }
  function sign(x,z,y,text,tone=B.yellow,width=5){
    obj('sign',x+.5,y+.5,z+1.025,{text,width,tone,axis:false})
  }
  function wire(x,z,y,X,Z,Y,flags=false,sag=1){
    obj('wire',x+.5,y+.5,z+.5,{X:X+.5,Y:Y+.5,Z:Z+.5,flags,sag})
  }
  function crate(x,z,y,t=B.crate){
    box(x,y,z,x+1,y+1,z+1,t);put(x+1,y+2,z+1,B.supply)
  }
  function dock(x,z,y,a,b,t=B.plank){
    box(x-a,y-1,z-b,x+a,y-1,z+b,t)
    for(const i of [x-a+1,x+a-1])for(const k of [z-b+1,z+b-1])
      box(i,max(1,w.surface(i,k,y-2)-1),k,i,y-1,k,B.wood)
  }
  function disc(x,z,y,r,t,inner=0){
    for(let i=-r;i<=r;i++)for(let k=-r;k<=r;k++)if(hypot(i,k)<r+.45&&hypot(i,k)>=inner)put(x+i,y,z+k,t)
  }
  function pine(x,z,y,h){
    box(x,y-1,z,x,y+h,z,B.bark)
    for(let j=3;j<=h;j++){
      const a=max(1,round((h-j)*.24+(j%3===1?.75:0)))
      for(let i=-a;i<=a;i++)for(let k=-a;k<=a;k++){
        const d=hypot(i,k)
        if(d>a+.1||d===0||d>a-.16&&d>1&&hash(i,j+x,k)<.3)continue
        put(x+i,y+j,z+k,B.spruce)
        if(hash(x+i,j,z+k)<.83)put(x+i,y+j+1,z+k,B.snow)
      }
    }
    put(x,y+h+1,z,B.snow)
  }
  function loot(kind,x,z,y=floorAt(x,z)){w.loot.push({kind,x:x+.5,y,z:z+.5})}
  function mission(sites,guards,caches,marks,views,yaw=0){
    w.yaw=yaw;w.landmarks=marks;w.views=views
    const pos=([x,z,y=floorAt(x,z)])=>point(x+.5,y,z+.5)
    w.start=pos(sites[0]);w.exit=pos(sites[4])
    sites.slice(1,4).forEach((p,i)=>w.targets.push({...pos(p),hp:390,max:390,label:'ABC'[i]}))
    for(const [x,z,y,kind='walker'] of guards)w.spawns.push({...pos([x,z,y]),kind})
    for(const a of caches)loot(...a)
  }
  return {w,R,at,put,box,ground,grade,pad,road,path,tunnel,post,ladder,sign,wire,crate,dock,disc,pine,obj,prop,loot,mission,floorAt,roads}
}
