import {CORE as W,CORE as D,H,FLOOR as F,B} from './world.js'
import {hash,point} from './core.js'

// A separate, hand-planned map. Three approaches lead through the pyramid,
// along the ravine floor and across the suspended timber spans.
export function grove({w,put,rect,obj,spawn,drop,top,post,R,ri}){
  const rndStone=(x,y,z)=>[B.slate,B.moss,B.ivy,B.moss,B.limestone][Math.floor(hash(x,y,z)*5)]
  function brick(x,y,z,X,Y,Z){
    for(let i=x;i<=X;i++)for(let j=y;j<=Y;j++)for(let k=z;k<=Z;k++)put(i,j,k,rndStone(i,j,k))
  }
  function path(x,z,X,Z,y=F){
    for(let i=x;i<=X;i++)for(let k=z;k<=Z;k++){
      const t=R()<.74?B.limestone:R()<.62?B.moss:B.lawn
      put(i,y-1,k,t)
    }
  }
  function steps(x,y,z,dx,dz,n,wide=2,t=B.limestone){
    for(let m=0;m<n;m++)for(let a=-wide;a<=wide;a++){
      const i=x+m*dx+a*dz,k=z+m*dz+a*dx
      const Y=y+m
      rect(i,Math.max(1,Y-4),k,i,Y,k,Math.abs(a)===wide?B.jade:t)
      if(Math.abs(a)===wide&&m%4===3)put(i,Y,k,B.gold)
      rect(i,Y+1,k,i,Y+4,k,0)
    }
  }
  function pillar(x,y,z,h,size=1){
    const half=size-1
    for(let j=0;j<h;j++){
      const col=j===0||j===h-1?B.slate:j===1||j===h-2?B.gold:j%3===0?B.jade:B.moss
      rect(x-half,y+j,z-half,x+half,y+j,z+half,col)
      if(j===3)for(const i of [-1,1])put(x,y+j,z+half*i,B.rune)
    }
    put(x,y+h,z,B.rune)
    if(size===2)rect(x-1,y+h-1,z-1,x+1,y+h-1,z+1,B.jade)
  }
  function arch(x,y,z,span=6,h=7){
    const l=x-span,r=x+span
    for(const i of [l,r]){
      pillar(i,y,z,h,2)
      rect(i-1,y+h,z-1,i+1,y+h,z+1,B.slate)
      put(i,y+h+1,z,B.rune)
      rect(i-1,y+2,z+2,i+1,y+2,z+2,B.jade)
      put(i,y+3,z+2,B.gold)
    }
    for(const s of [-1,1])for(let j=0;j<3;j++){
      const a=x+s*(span-j-1)
      rect(a,y+h-3+j,z-1,a,y+h-2+j,z+1,B.slate)
    }
    rect(l,y+h-1,z-1,r,y+h,z+1,B.jade)
    rect(l+1,y+h,z+1,r-1,y+h,z+1,B.gold)
    rect(l+1,y+h+1,z-1,r-1,y+h+1,z+1,B.moss)
    for(let a=-2;a<=2;a++)for(let k=-1;k<=1;k++){
      const H=2-Math.abs(a)
      rect(x+a,y+h+2,z+k,x+a,y+h+2+H,z+k,B.ivy)
    }
    put(x,y+h+3,z+1,B.rune)
    put(x,y+h+1,z+1,B.gold);put(x,y+h-1,z+1,B.gold)
    put(x,y+h,z+1,B.rune)
    for(const i of [l-1,l+1,l+2,r-2,r+1]){
      const len=ri(1,4)
      post(i,z+2,len,B.vine,y+h+1-len)
      put(i,y+h+1,z+2,B.crown)
    }
  }
  function tree(x,z,h,wide=false,bloom=false){
    const y=top(x,z)
    h=Math.min(h,H-y-5)
    if(h<3)return
    const c=bloom?B.petal:B.crown,r=wide?4:3
    const end=y+h
    const trunk=wide?1:0
    rect(x-trunk,y,z-trunk,x+trunk,end,z+trunk,B.bark)
    if(wide)for(let j=1;j<=3;j++)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const i=x+a*(j+1),k=z+b*(j+1)
      post(i,k,4-j,B.bark,y)
    }
    for(const [a,b,g] of [[0,0,1],[1,1,0],[-1,-1,-1],[1,-1,-2],[-1,1,-2]]){
      const d=ri(1,r),X=x+a*d,Z=z+b*d,v=end+g
      for(let j=0;j<d;j++){
        const Y=v-d+j
        put(x+a*j,Y,z+b*j,B.bark);put(x+a*(j+1),Y,z+b*j,B.bark)
        put(x+a*(j+1),Y,z+b*(j+1),B.bark)
        put(x+a*(j+1),Y+1,z+b*(j+1),B.bark)
      }
      const size=wide?ri(2,4):ri(1,3)
      for(let i=-size;i<=size;i++)for(let k=-size;k<=size;k++){
        if(Math.abs(i)+Math.abs(k)>size*1.6)continue
        const high=1+Math.floor((size-Math.hypot(i,k))*.6)
        const color=R()>.19?c:bloom?B.crown:B.leaf
        rect(X+i,v,Z+k,X+i,v+high,Z+k,color)
        if(R()>.955&&Math.abs(i)+Math.abs(k)>=size){
          for(let j=1;j<=ri(1,4);j++)if(!w.get(X+i,v-j,Z+k))put(X+i,v-j,Z+k,B.vine)
        }
      }
    }
  }
  for(let z=0;z<D;z++)for(let x=0;x<W;x++){
    put(x,0,z,B.rock)
    const d=Math.min(x,z,W-1-x,D-1-z)
    const field=Math.sin(x*.25)+Math.cos(z*.23)+.83*Math.sin(.36*z+x*.12)
    const high=d>12?0:Math.max(0,Math.floor(2*(10.5-d)+field*2.2))
    for(let j=1;j<F+high;j++){
      const t=j===F+high-1?B.lawn:j>F+high-4?B.dirt:j<=2?B.basalt:hash(x,j,z)<.083?B.ore:j>F?B.moss:B.slate
      put(x,j,z,t)
    }
  }
  for(const [x,z,a,b,h] of [[20,85,9,15,8],[37,70,6,8,9],[101,84,13,7,6],[83,102,6,7,5],
    [40,108,8,8,5],[90,31,9,5,7],[40,30,7,10,5],[109,59,9,9,6],[50,16,8,6,5]]){
    for(let i=x-a;i<=x+a;i++)for(let k=z-b;k<=z+b;k++){
      const height=Math.floor(h*(1-(Math.abs(i-x)/a)**3-(Math.abs(k-z)/b)**3)+hash(i,3,k)*1.6)
      if(height<1)continue
      for(let j=0;j<height;j++)put(i,F+j,k,j===height-1?B.lawn:rndStone(i,j,k))
    }
  }
  // Sunken west court and the traversable lower ravine.
  rect(12,F-4,30,34,F+12,49,0)
  for(let x=8;x<120;x++){
    const dz=x<30?0:Math.round(1.8*Math.sin(x*.18))
    const y=F-5
    rect(x,y,47+dz,x,H-1,55+dz,0)
    for(let z=47+dz;z<=55+dz;z++)put(x,y-1,z,R()<.6?B.moss:B.lawn)
    put(x,y-1,51+dz,x%4===0?B.rune:B.jade)
    if(x%7===0)put(x,y,55+dz,B.rune)
  }
  path(12,30,34,46,F-4)
  for(let x=20;x<28;x++)put(x,F-5,46,B.jade)
  steps(22,F-4,30,0,-1,4)
  steps(34,F-4,39,1,0,4)
  for(const x of [28,48,81,100])steps(x,F-5,54,0,1,5)
  for(const x of [43,69,90])steps(x,F-5,48,0,-1,5)
  for(const x of [17,50,64,93,110]){
    const y=x===17?F-4:F
    rect(x-2,y-1,43,x+2,y-1,59,B.plank)
    for(const i of [x-2,x+2]){
      for(const k of [44,51,58])post(i,k,y-F+8,B.wood,F-5)
      for(const k of [44,51])obj('wire',i+.5,y+2.9,k+.5,{X:i+.5,Y:y+2.9,Z:k+7.5,sag:.8})
      for(let k=44;k<=58;k++)put(i,y-1,k,B.bark)
      for(const k of [44,51,58])put(i,y+2,k,B.rune)
    }
    if(x===17)steps(x,y,60,0,1,4)
  }
  path(61,15,67,42);path(31,23,91,27)
  path(61,87,67,118);path(26,88,100,92)
  path(48,88,52,105);path(75,88,79,105)
  path(46,60,51,88);path(87,59,93,88)
  // The pyramid has four exterior staircases, a cross-vault and two hidden stores.
  for(let j=0;j<9;j++){
    const r=16-Math.floor(j*.8)
    const y=F+j
    rect(64-r,y,73-r,64+r,y,73+r,j%3===0?B.moss:j%3===1?B.ivy:B.limestone)
    if(j%3===2)for(const a of [-r,r])for(const b of [-r,r])put(64+a,y,73+b,B.gold)
  }
  steps(64,F,94,0,-1,9,4)
  steps(64,F,52,0,1,9,3)
  steps(43,F,73,1,0,9)
  steps(85,F,73,-1,0,9)
  rect(60,F+8,81,68,F+8,86,B.limestone)
  rect(61,F+8,60,67,F+8,65,B.limestone)
  rect(51,F+8,71,55,F+8,75,B.limestone)
  rect(73,F+8,71,77,F+8,75,B.limestone)
  rect(62,F,56,66,F+3,90,0)
  rect(46,F,71,82,F+3,75,0)
  for(const x of [52,58,64,70,76])put(x,F+4,73,B.rune)
  for(const z of [60,65,69,77,81,85])put(64,F+4,z,B.rune)
  rect(53,F,64,59,F+3,70,0)
  rect(69,F,76,75,F+3,82,0)
  rect(50,F,60,52,F+2,70,0)
  rect(77,F,76,79,F+2,88,0)
  put(56,F+3,64,B.rune);put(72,F+3,82,B.rune)
  for(const [x,z] of [[56,67],[72,79],[64,73]])drop('upgrade',x,F,z)
  for(const x of [56,72])for(const z of [65,81])pillar(x,F+9,z,6,2)
  for(const x of [56,72]){
    rect(x-1,F+15,64,x+1,F+15,82,B.moss)
    rect(x,F+16,65,x,F+16,81,B.jade)
    for(const z of [67,72,79])put(x,F+17,z,B.gold)
  }
  // Archway at the entrance and a platform above the eastern orchard.
  arch(64,F,98,7,7)
  arch(64,F,32,7,8)
  arch(23,F-4,35,6,6)
  brick(96,F,27,111,F+2,43)
  path(96,27,111,43,F+3)
  steps(101,F,46,0,-1,3)
  steps(93,F,36,1,0,3)
  steps(101,F,24,0,1,3)
  arch(107,F+3,31,5,6)
  for(const [x,z,y] of [[24,39,F-4],[64,73,F+9],[103,36,F+3]]){
    for(const i of [-3,3])for(const j of [-3,3])pillar(x+i,y,z+j,2)
  }
  // A lower passage connects the flanks. It has open stairs on each side.
  rect(38,4,94,90,7,98,0)
  rect(38,3,94,90,3,98,B.moss)
  for(let j=0;j<7;j++)for(const x of [39-j,89+j])rect(x,j+4,94,x,F+3,98,0)
  steps(39,4,96,-1,0,7)
  steps(89,4,96,1,0,7)
  for(let x=42;x<=86;x+=6){
    put(x,8,96,B.rune)
    for(const z of [94,98])post(x,z,4,B.jade,4)
  }
  drop('upgrade',54,4,96);drop('shield',70,4,96)

  // Vegetation is made of the same voxels as the architecture.
  for(const [x,z,h,wide,bloom] of [
    [49,101,13,1,0],[80,98,16,1,0],[56,112,9,0,1],[73,115,10,0,0],
    [45,85,9,0,1],[87,86,9,0,1],[37,72,13,1,0],[95,77,11,0,0],
    [25,90,13,1,0],[100,91,9,0,0],[39,106,9,0,0],[104,101,12,1,1],
    [29,65,13,0,1],[40,61,12,0,0],[99,64,15,1,0],[106,59,10,0,1],
    [75,61,9,0,1],[83,57,13,1,0],[38,43,9,0,1],[17,46,12,1,0],
    [27,28,13,1,0],[41,23,12,0,0],[48,41,12,1,0],[57,23,9,0,1],
    [81,30,10,0,0],[88,40,14,0,1],[112,41,14,0,0],[88,19,10,0,1],
    [109,24,10,0,1],[70,39,14,1,0],[28,106,14,1,0],[81,110,10,0,1]
  ])tree(x,z,h,wide,bloom)
  for(let i=0;i<46;i++){
    const x=ri(3,124),z=ri(3,124)
    if((x>14&&x<114&&z>12&&z<115)||x>51&&x<76&&z<19)continue
    tree(x,z,ri(5,12),R()<.31,R()<.15)
  }
  for(const [x,z,h] of [[53,93,5],[75,91,4],[39,88,7],[33,92,3],[88,71,6],[99,76,5],
    [78,40,5],[81,39,3],[56,42,5],[54,42,3],[60,102,3],[70,102,3],[77,106,4],[43,98,6],
    [49,112,5],[90,103,7],[26,62,4],[47,33,6],[77,23,5],[97,57,6],[101,105,4]])pillar(x,top(x,z),z,h)
  for(const [x,z] of [[57,103],[72,103],[47,87],[82,84],[93,86],[47,60],[72,36],[28,37],[98,40],[68,24]]){
    const y=top(x,z)
    put(x,y,z,B.crate);put(x+1,y,z,B.crate)
    put(x,y+1,z,B.supply);put(x+2,y,z,B.charge)
  }
  for(const [x,z] of [[53,85],[75,85],[44,51],[81,51],[63,48],[41,90],[89,65],[90,35]]){
    const y=w.surface(x,z,F-1)
    rect(x,y-1,z,x+1,y-1,z+1,B.spring)
  }
  for(let j=0;j<1400;j++){
    const x=ri(2,125),z=ri(2,125),y=top(x,z)
    if(w.get(x,y-1,z)!==B.lawn)continue
    const plant=R()<.72
    obj(plant?'tuft':'flower',x+.25+R()*.49,y,z+.22+R()*.55,{scale:.4+R()*.86})
    if(R()<.043&&(x<52||x>76))put(x,y,z,R()<.83?B.crown:B.petal)
  }
  for(const [x,z] of [[59,104],[66,107],[70,102],[57,99],[68,94],[69,91],[61,95],[66,96]])obj('tuft',x+.3,F,z+.45,{scale:.95})
  // Beacon coordinates are at walkable floor height, independent of the old canyon.
  for(const [x,z,y,label] of [[64,73,F+9,'A'],[24,39,F-4,'B'],[103,36,F+3,'C']]){
    rect(x-2,y-1,z-2,x+2,y-1,z+2,B.jade)
    rect(x-2,y,z-2,x+2,y+6,z+2,0)
    for(const i of [-2,2])for(const j of [-2,2])put(x+i,y-1,z+j,B.gold)
    w.targets.push({x:x+.5,y,z:z+.5,label,hp:390,max:390})
  }
  w.start=point(64.5,F,112.5)
  w.exit=point(64.5,F,15.5)
  rect(57,F-1,10,71,F-1,20,B.slate)
  rect(57,F,10,71,F+11,20,0)
  for(const x of [57,71])for(const z of [10,20])pillar(x,F,z,3)
  for(const i of [-1,1]){
    rect(64+i*3,F-1,13,64+i*3,F-1,17,B.gold)
    rect(57,F-1,15+i*5,71,F-1,15+i*5,B.jade)
  }
  rect(62,F-1,15,66,F-1,15,B.gold)
  for(const [kind,x,z] of [['heal',52,108],['charge',76,110],['shield',68,96],['heal',37,93],
    ['supply',47,88],['upgrade',94,88],['heal',39,57],['shield',92,62],['charge',45,28],
    ['heal',83,36],['upgrade',110,38],['supply',98,37],['supply',27,40],['shield',69,81],
    ['shield',62,64],['heal',56,26],['charge',66,20],['shield',30,33],['supply',78,24]]){
    drop(kind,x,top(x,z),z)
  }
  for(const [kind,x,z] of [['walker',61,97],['drone',69,95],['walker',66,89],
    ['walker',48,86],['drone',81,86],['heavy',60,75],['walker',69,68],['drone',55,67],
    ['walker',22,43],['heavy',29,39],['drone',18,43],['walker',42,40],['walker',51,48],
    ['walker',96,35],['heavy',105,40],['drone',95,40],['walker',97,28],['drone',64,27],
    ['walker',61,24],['heavy',69,17],['walker',82,62]]){
    let y=w.surface(x,z,F+10)
    if(x===61&&z===97)y=F
    if(w.collides(x+.5,y,z+.5,.46,kind==='drone'?3.6:2.65))y=top(x,z)
    spawn(kind,x,y,z)
  }
}

