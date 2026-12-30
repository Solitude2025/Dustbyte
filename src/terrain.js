import {rand,hash,point,clamp,TAU,PI} from './core.js'
import {B,CORE as W,CORE as D,H,FLOOR as F,inside,index} from './world.js'
import {grove} from './grove.js'
import {factory} from './factory.js'
import {frost} from './frost.js'

// The arena is built directly in the collision grid. Only small accents use decorative meshes.
export function generate(w) {
  const {data,region,seed}=w,R=rand(seed),ri=(a,b)=>Math.floor(R()*(b+1-a))+a
  const put=(x,y,z,t)=>{if(x<W&&z<D&&inside(x,y,z))data[index(x,y,z)]=t}
  const rect=(x,y,z,xx,yy,zz,t)=>{
    for(let j=y;j<=yy;j++)for(let k=z;k<=zz;k++) for(let i=x;i<=xx;i++)put(i,j,k,t)
  }
  const obj=(kind,x,y,z,extra={})=>w.decor.push({kind,x,y,z,...extra})
  const drop=(kind,x,y,z)=>w.loot.push({kind,x:x+.5,y,z:z+.5})
  const spawn=(kind,x,y,z)=>w.spawns.push({kind,x:x+.5,y,z:z+.5})
  const post=(x,z,h,t=B.wood,y=F)=>rect(x,y,z,x,y+h-1,z,t)
  const top=(x,z)=>{
    let y=H-1
    while(!w.get(x,y,z)&&y>0)--y
    return y+1
  }
  if(region===4)return grove({w,put,rect,obj,spawn,drop,top,post,R,ri})
  if(region===6)return frost({w,put,rect,obj,spawn,drop,top,post,R,ri})
  if(region===5)return factory({w,put,rect,obj,spawn,drop,top,post,R,ri})
  if(region===3){
    rect(0,0,0,W-1,0,D-1,B.rock)
    rect(0,1,0,W-1,F-2,D-1,B.dirt)
    for(let x=0;x<W;x++)for(let z=0;z<D;z++){
      const edge=x===0||z===0||x===W-1||z===D-1
      const line=x%8===0||z%8===0
      const mark=x%16===0&&z%16===0
      put(x,F-1,z,edge?B.hazard:mark?B.teal:line?B.slab:B.pale)
    }
    w.start=point(64.5,F,68.5)
    w.exit=w.start
    return
  }
  // A strata pattern stays coherent across the whole valley.
  function strata(x,y,z,cap=false) {
    const a=y+Math.floor(1.12*Math.sin(x*.098+z*.043)+.6*Math.sin(z*.23))
    if(cap)return region===2?B.ice:(hash(x,4,z)>.9?B.sand:B.light)
    if(a%12===5||a%12===6)return region===2?B.amethyst:B.light
    if(a%12===2)return B.brown
    return (a%12<4||a%12>8)?B.red:B.mesa
  }
  const mesa=(cx,cz,rx,rz,h,r=1)=>{
    const s=ri(0,200)
    for(let x=Math.max(0,Math.floor(cx-rx-3));x<=Math.min(W-1,cx+rx+3);x++){
      for(let z=Math.max(0,Math.floor(cz-rz-3));z<=Math.min(D-1,cz+rz+3);z++){
        const d=(Math.abs((x-cx)/rx)**3+Math.abs((z-cz)/rz)**3)**(1/3)
        const a=d+.038*Math.sin(x*.93+z*.59+s)+.041*Math.cos(x*.46-z*.73)+.038*hash(x,s,z)
        if(a>1.17) continue
        const dh=(a<.62?h:a<.76?Math.floor(h*.83):a<.9?Math.floor(h*.54):a<1.04?Math.floor(h*.28):Math.floor(h*.1))*r
        const yy=F+Math.max(0,Math.floor(dh+(a>.63?Math.sin(z*.6+x*.28)*.96:0)))
        for(let y=F;y<yy;y++)if(!w.get(x,y,z)||y===yy-1)put(x,y,z,strata(x,y,z,y===yy-1))
      }
    }
  }
  for(let z=0;z<D;z++)for(let x=0;x<W;x++){
    put(x,0,z,B.rock)
    for(let y=1;y<F;y++){
      const m=y>=F-1?B.sand:y>=F-3?B.dirt:y<3?B.basalt:(hash(x,y,z)>.95?B.ore:B.brown)
      put(x,y,z,m)
    }
  }
  for(let i=0;i<13;i++){
    const z=i*11-4
    mesa(ri(1,8),z,ri(8,15),ri(10,17),ri(12,27))
    mesa(ri(120,127),z,ri(9,17),ri(10,15),ri(9,27))
    mesa(z,ri(0,4),ri(7,15),ri(7,13),ri(10,26))
    mesa(z,ri(123,128),ri(9,16),ri(7,10),ri(9,19))
  }
  for(const a of [[27,92,13,14,14],[23,72,8,12,20],[31,69,11,12,15],
      [37,65,5,8,19],[18,44,12,13,10],[31,22,11,10,13],[50,19,9,9,19],
      [78,22,9,11,12],[101,36,9,8,15],[91,43,6,7,12],[100,73,10,14,18],
      [105,97,10,12,14],[92,104,9,10,9],[66,5,12,10,8]])mesa(...a)
  if(region===1){
    mesa(41,35,7,5,7)
    mesa(78,49,7,6,10)
    mesa(58,64,5,4,7)
  }
  if(region===2){
    mesa(87,34,8,5,11)
    mesa(53,50,7,5,10)
    mesa(38,51,6,5,12)
  }
  // Roads and trails.
  for(let z=13;z<114;z++) for(let x=13;x<116;x++){
    if(w.get(x,F,z))continue
    const path=Math.min(Math.abs(x-64-(z<64?Math.sin((z-64)*.125)*3:0)),Math.abs(z-60)+.4,Math.abs(z-87)+1.7)
    if(path<4.8&&R()>.32+path*.083)put(x,F-1,z,B.light)
    else if (hash(x,F,z)>.962)put(x,F-1,z,B.dirt)
  }
  // Tunnels under the outpost. Steps at both ends allow walking out after dropping in.
  function tunnel(x,z,xx,zz){
    rect(x,F-6,z,xx,F-3,zz,0)
    rect(x,F-7,z,xx,F-7,zz,B.slab)
    const vertical=zz-z>xx-x
    for(let a=(vertical?z:x)+3;a+1<(vertical?zz:xx);a+=7){
      const i=vertical?x:a,k=vertical?a:z,l=vertical?xx:a,n=vertical?a:zz
      post(i,k,4,B.wood,F-6)
      post(l,n,4,B.wood,F-6)
      rect(i,F-3,k,l,F-3,n,B.wood)
      put((l+i)>>1,F-3,(k+n)>>1,B.lamp)
      obj('motes',i+.5,F-5,k+.5)
    }
  }
  function slope(x,z,dx,dz){
    for(let d=0;d<9;d++)for(let i=-1;i<2;i++){
      const X=x+dx*d+dz*i,Z=z+dz*d+dx*i,Y=F-Math.min(d+1,6)
      rect(X,Y,Z,X,F+2,Z,0)
      if(Y>F-6)put(X,Y-2,Z,B.wood)
      put(X,Y-1,Z,B.plank)
    }
  }
  tunnel(42,46,46,93);tunnel(42,46,87,50);tunnel(83,46,87,93);tunnel(42,89,87,93)
  tunnel(62,28,66,49);tunnel(62,46,66,90)
  slope(52,91,-1,0);slope(77,91,1,0);slope(44,38,0,1);slope(85,38,0,1)
  slope(64,20,0,1)
  tunnel(57,70,66,74);slope(59,79,0,-1)
  drop('supply',44,F-6,67);drop('heal',85,F-6,65);drop('charge',49,F-6,48)
  drop('upgrade',64,F-6,58);drop('shield',64,F-6,33)

  function stairs(x,y,z,dx,dz,n,mat=B.plank){
    for(let i=0;i<n;i++) for(let k=0;k<2;k++){
      const a=x+i*dx+k*dz,b=z+i*dz+k*dx
      rect(a,y,b,a,y+i,b,mat)
    }
  }
  function house(x,z,a,b,h,t,accent,opts={}){
    const X=x+a-1,Z=z+b-1,Y=F+h-1,c=(X+x)>>1,m=(Z+z)>>1
    rect(x,F,z,X,Y,Z,t);rect(x+1,F,z+1,X-1,Y-1,Z-1,0)
    rect(x,F-1,z,X,F-1,Z,B.plank)
    rect(x,Y-1,z,X,Y-1,Z,accent)
    rect(x+1,Y-1,z+1,X-1,Y-1,Z-1,0)
    rect(x-1,Y,z-1,X+1,Y,Z+1,opts.roof||B.trim)
    rect(x,Y,z,X,Y,Z,B.plank)
    for(const zz of [z,Z]){
      rect(c-1,F,zz,c+1,F+2,zz,0)
      rect(c-1,F+3,zz,c+1,F+3,zz,B.wood)
      for(const i of [x+2,X-3]){
        if(i>=c-2&&i<=c+1)continue
        rect(i,F+1,zz,i+1,F+2,zz,opts.glass?B.glass:0)
        rect(i,F,zz,i+1,F,zz,accent)
      }
    }
    for(const i of [x,X]){
      for(const k of [z+2,Z-3])rect(i,F+1,k,i,F+2,k+1,opts.glass?B.glass:0)
      if(b>7)rect(i,F,m-1,i,F+2,m+1,0)
      for(const k of [z,Z])post(i,k,h-1,opts.post||B.wood)
    }
    put(c,Y,m,B.lamp)
    rect(x+1,F,z+1,x+2,F,z+1,B.crate)
    if(opts.porch){
      const facing=opts.porch,start=facing>0?X:x
      for(let k=z;k<=Z;k++){
        const col=(k%4)<2?accent:B.white
        for(let i=1;i<=3;i++)put(start+facing*i,F+4,k,col)
      }
      for(let k=z;k<=Z;k+=5){
        post(start+facing*3,k,4,B.wood)
        put(start+facing*2,F+3,k,B.lamp)
      }
      obj('awning',start+facing*3+(facing>0?1:0),F+4,z,{length:b,facing,accent})
    }
    if(opts.sign) obj('sign',c+.5,F+3.57,Z+1.02,{text:opts.sign,tone:accent,width:Math.min(6,a-2),axis:0})
    if(opts.sideSign)obj('sign',X+1.02,F+h-1.4,m+.5,{text:opts.sideSign,tone:accent,width:5,axis:1})
    if(opts.parapet)for(let i=x;i<=X;i++){
      if(i%5===0)continue
      for(const k of [z,Z])put(i,Y+1,k,t)
    }
    if(opts.chimney)post(x+2,z+2,3,accent,Y+1)
    drop('supply',c,F,m)
    return Y+1
  }
  function barricade(x,z,n,axis=0,t=B.slab){
    for(let k=0;k<n;k++){
      put(x+k*axis,F,z+k*(1-axis),t)
      if(k<=1||k===n-1)put(x+k*axis,F+1,z+k*(1-axis),k===n-1?B.hazard:t)
    }
  }
  function crates(x,z,h=1){
    rect(x,F,z,x+1,F+h-1,z+1,B.crate)
    put(x+2,F,z+1,B.crate)
    if(h>1)put(x,F+h,z,B.supply)
  }
  function pole(x,z,h){
    post(x,z,h)
    rect(x-1,F+h-2,z,x+1,F+h-2,z,B.wood)
    put(x-1,F+h-1,z,B.trim);put(x+1,F+h-1,z,B.trim)
    obj('post',x+.5,F+h-.1,z+.5)
  }
  function wire(x,y,z,X,Y,Z,flags=false,sag=1){
    obj('wire',x+.5,F+y-.1,z+.5,{X:X+.5,Y:F+Y-.1,Z:Z+.5,flags,sag})
  }
  function tank(x,z,h,t=B.rust){
    for(let a of [-2,2])for(let b of [-2,2])post(x+a,z+b,h,B.wood)
    rect(x-3,F+h,z-3,x+3,F+h,z+3,B.trim)
    for(let i=-3;i<=3;i++)for(let k=-3;k<=3;k++)if(i*i+k*k<12){
      for(let j=1;j<=5;j++)put(x+i,F+h+j,z+k,j===1||j===5?B.trim:j===3?B.white:t)
      put(x+i,F+h+6,z+k,B.rust)
      if((i*i+k*k)<5)put(x+i,F+h+7,z+k,B.rust)
    }
    obj('sign',x+.5,F+h+3.5,z+4.02,{text:'H₂O',width:2.8,tone:B.white,axis:0})
    // The front ladder has an editable steel landing wide enough to step onto.
    if(top(x-3,z+4)<=F){
      put(x-3,F+h,z+3,B.grate)
      obj('ladder',x-2.5,F,z+4.02,{height:h+1})
    }
    put(x,F+h+8,z,B.trim);put(x,F+h+9,z,B.signal)
  }
  function antenna(x,z,h,y=F){
    post(x,z,h,B.trim,y)
    for(let i=2;i<h-1;i+=4)put(x,y+i,z,B.white)
    rect(x-1,y+h-3,z,x+1,y+h-3,z,B.rust)
    put(x,y+h,z,B.signal)
    obj('aerial',x+.5,y+h+.5,z+.5)
  }
  function gate(x,z,width,h,t){
    const l=x-width,r=x+width
    for(const i of [l,r]){
      rect(i-1,F,z-1,i+1,F+h,z+1,t)
      rect(i-1,F+1,z-1,i+1,F+1,z+1,B.rust)
      rect(i-1,F+h,z-1,i+1,F+h,z+1,B.trim)
      put(i,F+h+1,z,B.lamp)
    }
    rect(l,F+h-1,z-1,r,F+h-1,z+1,B.wood)
    for(let i=l+2;i<r-1;i++) {
      put(i,F+h,z,i%5?B.plank:0)
      put(i,F+h,z+1,i%3?B.hazard:B.trim)
    }
    obj('sign',x+.5,F+h,z+2.03,{text:'➤  03  ➤',width:4.8,tone:B.yellow,axis:0})
  }
  function beacon(x,z,label){
    rect(x-3,F,z-3,x+3,H-1,z+3,0)
    rect(x-2,F-1,z-2,x+2,F-1,z+2,B.steel)
    for(let a of [-2,2])for(let b of [-2,2]){put(x+a,F,z+b,B.hazard);put(x+a,F+1,z+b,B.signal)}
    w.targets.push({x:x+.5,y:F,z:z+.5,label,hp:390,max:390})
  }
  function truss(x,z,h,width,dir){
    const X=x+width*dir,Z=z+width*(1-dir)
    for(const [a,b] of [[x,z],[X,Z]]){
      post(a,b,h,B.steel)
      put(a,F,b,B.hazard);put(a,F+h,b,B.lamp)
    }
    for(let y=2;y<h;y+=5){
      rect(x,F+y,z,X,F+y,Z,B.rust)
      rect(x,F+y+1,z,X,F+y+1,Z,B.rust)
      for(let j=0;j<=width;j++){
        const a=x+j*dir,b=z+j*(1-dir)
        put(a,F+y+j,b,B.steel)
        put(a,F+y+width-j,b,B.steel)
      }
    }
  }
  function miningYard(){
    // Freight gantry, suspended ore container, and a pair of timber catwalks.
    for(const x of [49,76])truss(x,57,12,4,0)
    rect(48,F+11,56,77,F+11,62,B.steel)
    rect(48,F+12,58,77,F+12,60,B.plank)
    for(let x=48;x<=77;x++){
      put(x,F+12,56,B.hazard);put(x,F+12,62,B.hazard)
      if(x%4===0){
        put(x,F+13,56,B.yellow);put(x,F+13,62,B.yellow)
      }
    }
    rect(47,F+13,56,52,F+16,60,B.yellow)
    rect(48,F+14,56,51,F+15,60,B.glass)
    rect(48,F+14,57,51,F+15,59,0)
    rect(47,F+17,56,52,F+17,60,B.trim)
    put(50,F+18,59,B.signal)
    rect(65,F+10,57,69,F+10,61,B.yellow)
    for(const a of [66,68])for(const b of [58,60])post(a,b,4,B.trim,F+6)
    rect(65,F+4,57,69,F+6,61,B.rust)
    for(const a of [65,69])for(const b of [57,61])post(a,b,3,B.yellow,F+4)
    rect(66,F+5,61,68,F+5,61,B.hazard)
    rect(43,F+6,67,55,F+6,70,B.plank)
    rect(45,F+6,64,47,F+6,79,B.plank)
    rect(44,F+6,56,48,F+6,66,B.wood)
    rect(47,F+6,56,48,F+6,62,B.plank)
    stairs(48,F+7,67,0,-1,5)
    for(let i=64;i<=77;i+=5)post(45,i,6,B.wood)
    drop('upgrade',54,F+13,59)
    // Red freight spurs and storage cars, built from destructible parts.
    for(let z=38;z<109;z++){
      for(const x of [62,66])put(x,F-1,z,B.steel)
      if(z%3===1)rect(61,F-1,z,67,F-1,z,B.wood)
    }
    for(const [x,z,t] of [[65,86,B.rust],[59,69,B.yellow],[66,46,B.cyan]]){
      rect(x,F,z,x+2,F,z+5,B.steel)
      rect(x,F+1,z,x+2,F+2,z+5,t)
      rect(x+1,F+2,z+1,x+1,F+2,z+4,B.basalt)
      for(const a of [x,x+2])for(const b of [z+1,z+4]){
        put(a,F,b,B.grate);put(a,F+1,b,B.hazard)
      }
    }
    for(let i=0;i<9;i++){
      const x=94+i*2,z=33-i
      const y=top(x,z)
      if(y>F)put(x,y-1,z,B.ore)
    }
    for(const [x,z] of [[29,87],[94,79],[78,90]]){
      const y=top(x,z)
      rect(x,y,z,x+2,y+9,z+2,B.brick)
      for(let i=1;i<10;i+=4)rect(x,y+i,z,x+2,y+i,z+2,B.white)
      rect(x,y+10,z,x+2,y+10,z+2,B.trim)
      put(x+1,y+11,z+1,B.signal)
      obj('smoke',x+1.5,y+11.8,z+1.5)
    }
  }
  function lunarSite(){
    // An elevated crystal ring bridges the north and south districts.
    for(let i=-17;i<=17;i++)for(let k=-17;k<=17;k++){
      const d=Math.hypot(i,k),x=64+i,z=61+k
      if(d>=13.7&&d<=17.4){
        put(x,F+7,z,d>16.7||d<14.5?B.teal:B.panel)
        if((Math.abs(i)+Math.abs(k))%8===0)put(x,F+7,z,B.ice)
      }
    }
    for(let i=0;i<8;i++){
      const a=TAU*i/8+PI/8
      const x=64+Math.round(Math.cos(a)*15.3),z=61+Math.round(Math.sin(a)*15.3)
      rect(x-1,F,z-1,x+1,F+6,z+1,B.blue)
      rect(x-1,F+2,z-1,x+1,F+2,z+1,B.ice)
      put(x,F+8,z,B.teal);put(x,F+9,z,B.lamp)
    }
    stairs(68,F,84,0,-1,8,B.blue);stairs(68,F,37,0,1,8,B.blue)
    for(const [x,z,h] of [[57,84,5],[74,94,8],[23,62,8],[37,79,11],[56,96,4],[73,37,5],[96,52,7],[87,75,9],[76,26,10],[34,34,8]]){
      const y=top(x,z)
      for(let j=0;j<h;j++){
        const r=j<h*.67?1:0
        rect(x-r,y+j,z-r,x+r,y+j,z+r,j%4===1?B.ice:B.amethyst)
        if(j%3===0)put(x+r,y+j,z+r,B.ore)
      }
      put(x,y+h,z,B.ice)
      for(const k of [-1,1]){
        const Y=top(x+k*2,z+1)
        post(x+k*2,z+1,Math.ceil(h*.44),B.ore,Y)
        put(x+k*2,Y+Math.ceil(h*.44),z+1,B.ice)
      }
    }
    for(let k=16;k<106;k+=3)for(const i of [60,68]){
      if([B.sand,B.light,B.dirt].includes(w.get(i,F-1,k)))put(i,F-1,k,B.ore)
    }
    for(let i=0;i<=7;i++){
      const x=50+i*4,z=83
      if(!w.get(x,F,z))put(x,F-1,z,B.lamp)
    }
    drop('upgrade',63,F+8,76)
    for(const [x,z] of [[54,77],[51,54],[76,69]])spawn('drone',x,top(x,z),z)
  }
  // Southern outpost, visible from the landing spot.
  house(42,72,11,12,7,B.wall,B.cyan,{porch:1,sign:'DEPOT',sideSign:'03',parapet:true})
  house(74,74,11,12,6,B.pale,B.rust,{porch:-1,sign:'BAR',chimney:true,glass:true})
  house(34,98,13,9,6,B.pale,B.teal,{sign:'OASIS',glass:true})
  house(80,100,10,9,6,B.wall,B.blue,{chimney:true})
  tank(84,68,7,B.teal)
  stairs(47,F,85,0,1,5)
  stairs(80,F,91,0,-1,6)
  antenna(45,76,7,F+7)
  // Teal prefab on the near left and a rocky cut on the right frame the first view.
  rect(48,F,95,54,F+3,101,B.cyan)
  rect(48,F+4,95,54,F+4,101,B.trim)
  rect(48,F+1,95,54,F+1,101,B.teal)
  for(let z=95;z<=101;z+=3)post(54,z,4,B.trim)
  obj('sign',55.02,F+2.7,98.5,{text:'07',tone:B.cyan,width:3.4,axis:1})
  mesa(77,101,6,8,6)
  mesa(38,91,6,5,6)
  pole(57,91,8);pole(73,91,8);pole(57,67,7);pole(73,67,7)
  wire(57,8,91,73,8,91,true,1.15)
  wire(56,8,91,56,7,67,false,1.75);wire(58,8,91,58,7,67,false,2.1)
  wire(72,8,91,72,7,67,false,1.8);wire(74,8,91,74,7,67,false,1.1)
  wire(56,8,91,45,14,76,false,1.2);wire(74,8,91,84,12,68,false,1.9)
  gate(64,68,7,6,B.wall)
  obj('banner',56.5,F+6.1,70.08,{height:3.35,variant:0})
  obj('banner',72.5,F+6.1,70.08,{height:3.35,variant:0})
  crates(57,87,2);crates(68,80,1)
  crates(56,96,1);crates(75,93,2)
  barricade(61,84,3,1,B.wall);barricade(65,72,4,1,B.rust)
  put(60,F,88,B.charge);put(69,F,81,B.charge)
  barricade(57,74,5,0,B.wood)
  post(57,71,3,B.wood);rect(58,F+1,71,60,F+1,71,B.wood)
  obj('sign',59.5,F+1.45,72.04,{text:'MINE',tone:B.yellow,width:2.69,axis:0})
  put(55,F,99,B.supply);put(72,F,93,B.charge)
  rect(66,F,62,69,F+1,63,B.rust)
  stairs(58,F,62,1,0,6)
  // Eastern / western yards and bridgeheads.
  house(33,43,12,11,7,B.wall,B.rust,{sign:'MINE',porch:1,parapet:true})
  house(79,53,11,9,6,B.wall,B.cyan,{sign:'FUEL',porch:-1})
  house(52,34,10,10,6,B.pale,B.cyan,{porch:1,sign:'RADIO'})
  house(94,80,8,9,5,B.pale,B.yellow,{sign:'P-4'})
  tank(32,35,5)
  antenna(81,55,10,F+6);antenna(54,36,6,F+6)
  stairs(34,F,60,0,-1,7)
  stairs(83,F,46,0,1,6)
  stairs(53,F,49,0,-1,6)
  crates(47,55,2);crates(79,64);crates(37,40,2)
  crates(92,60,1);crates(72,42,2);crates(90,89,1)
  barricade(49,68,4,0);barricade(82,74,4,1);barricade(52,56,5,1)
  barricade(67,48,6,1,B.wall);barricade(93,49,6,0,B.brick)
  for(const [x,z] of [[49,58],[87,62],[70,39],[39,55],[91,91],[65,36],[70,20],[96,50],[42,97],[68,111]])put(x,F,z,B.charge)
  // Use the night and sunset layouts for different routes and lines of sight.
  if(region===1){
    gate(64,52,7,6,B.brick)
    house(93,18,9,9,6,B.wall,B.rust,{sign:'ORE'})
    rect(69,F+5,42,82,F+5,44,B.plank)
    stairs(72,F,50,0,-1,6)
  }else if(region===2){
    rect(47,F+6,47,80,F+6,49,B.steel)
    for(let i=48;i<80;i+=4)put(i,F+7,49,B.ice)
    stairs(73,F,56,0,-1,7)
    tank(34,82,5,B.blue)
  }
  beacon(63,57,'A');beacon(25,53,'B');beacon(102,54,'C')
  // An open pad for the final escape.
  for(let x=57;x<=71;x++)for(let z=10;z<=19;z++){
    rect(x,F,z,x,H-1,z,0)
    const edge=x===57||x===71||z===10||z===19
    const line=((x===61||x===67)&&Math.abs(z-15)<4)||(z===15&&Math.abs(x-64)<3)
    put(x,F-1,z,edge?B.yellow:line?B.white:B.steel)
  }
  w.exit=point(64.5,F,15.5)
  for(const x of [57,71])for(const z of [10,19]){put(x,F,z,B.hazard);put(x,F+1,z,B.lamp)}
  gate(64,33,7,6,B.cyan)
  wire(57,7,33,57,7,67,false,1.4)
  wire(71,7,33,73,7,67,false,1.4)
  for(let i=0;i<7;i++){
    const x=[41,54,21,91,106,45,77][i],z=[108,101,58,72,92,33,35][i]
    obj('windmill',x+.5,top(x,z),z+.5,{scale:.7+R()*.4})
  }
  // Local vegetation, signs and pebbles are anchored to their editable support block.
  function cactus(x,z,h,left=true){
    const y=top(x,z)
    if(y>H-6)return
    post(x,z,h,B.cactus,y)
    if(h>2){
      const a=left?1:-1
      put(x+a,y+1,z,B.cactus);put(x+a,y+2,z,B.cactus)
      if(h>3){put(x-a,y+2,z,B.cactus);put(x-a,y+3,z,B.cactus)}
    }
    obj('flower',x+.5,y+h,z+.5)
  }
  function palm(x,z,h){
    const y=top(x,z)
    post(x,z,h,B.wood,y)
    for(let k=-3;k<=3;k++){
      const a=+(Math.abs(k)>2)
      if(a){
        put(x+k,y+h,z,B.leaf)
        put(x,y+h,z+k,B.leaf)
      }
      put(x+k,y+h-a,z,B.leaf)
      put(x,y+h-a,z+k,B.leaf)
    }
    for(const k of [-1,1])for(const a of [-1,1])put(x+k,y+h,z+a,B.leaf)
    put(x,y+h+1,z,B.leaf)
  }
  for(const p of [[71,95,4],[53,91,3],[40,67,4],[51,62,3],[69,100,2],[105,60,3],[22,58,4],[76,85,3],[26,99,5],[37,105,3],[89,95,4]])cactus(...p)
  for(const p of [[87,82,7],[55,66,7],[93,53,8],[47,44,6],[37,87,8],[52,109,6],[26,37,7],[103,90,7]])palm(...p)
  for(let i=0;i<170;i++){
    const x=ri(3,124),z=ri(3,124),y=top(x,z)
    if((x>38&&x<91&&z>29&&z<113)||w.targets.some(p=>Math.hypot(x+.5-p.x,z+.5-p.z)<4.5))continue
    if(w.get(x,y-1,z)>B.brown||y<F||Math.abs(x-64)<7&&z<27)continue
    if(R()<.32)cactus(x,z,ri(2,4),R()<.5)
  }
  for(let i=0;i<1450;i++){
    const x=ri(2,125),z=ri(2,125),y=top(x,z)
    if(y<F||(w.get(x,y-1,z)>B.brown&&w.get(x,y-1,z)!==B.ice)||x===64&&z>93)continue
    const plant=R()<.4&&Math.abs(x-64)>3
    obj(plant?'tuft':'stone',x+R()*.7+.15,y,z+R()*.7+.15,{scale:.35+R()*.95})
  }
  for(const [x,z] of [[59,98],[69,96],[68,98],[66,94],[59,92],[61,95],[68,91],[57,99],[71,92]])obj('tuft',x+.45,F,z+.3,{scale:1.15})
  if(region===1)miningYard()
  if(region===2)lunarSite()
  w.start=point(64.5,F,104.5)
  for(const [kind,x,z] of [['walker',61,89],['drone',68,85],['walker',67,75],
    ['heavy',61,61],['drone',65,53],['walker',55,60],['walker',47,65],
    ['walker',83,66],['drone',33,60],['walker',23,50],['heavy',27,57],
    ['drone',96,59],['walker',104,51],['heavy',99,51],['walker',64,37],
    ['drone',65,22],['walker',58,27],['walker',70,27]]){
    const y=top(x,z)
    const floor=w.surface(x,z,F-1)
    spawn(kind,x,(y>F+6&&floor===F&&!w.collides(x+.5,F,z+.5,.42,kind==='drone'?3.8:2.6)&&
      (x===61||x===55||x===67||x===68||x===83))?F:y,z)
  }
  for(const [kind,x,z] of [['shield',70,91],['heal',56,81],['charge',67,70],
    ['supply',62,63],['upgrade',48,80],['heal',31,55],['supply',36,58],
    ['shield',75,58],['upgrade',84,73],['heal',93,57],['supply',102,59],
    ['charge',55,43],['heal',66,31],['supply',58,18],['upgrade',68,50],
    ['shield',23,78],['charge',59,108]])drop(kind,x,top(x,z),z)
}

