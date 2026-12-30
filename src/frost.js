import {CORE as W,CORE as D,H,FLOOR as F,B} from './world.js'
import {point,hash} from './core.js'

// The lower ice roads meet five metres below the village. Bridges, vaults,
// rooftops and stairways use the ordinary voxel collision and support rules.
export function frost({w,put,rect,obj,post,top,spawn,drop,ri}){
  const I=F-5
  const fill=(x,z,X,Z,t,y=F-1)=>rect(x,y,z,X,y,Z,t)
  const path=(x,z,X,Z)=>{
    for(let i=x;i<=X;i++)for(let k=z;k<=Z;k++){
      const edge=(X-x>Z-z)?(k===z||k===Z):(i===x||i===X)
      put(i,F-1,k,edge?B.limestone:hash(i,7,k)<.12?B.slab:B.slate)
    }
  }
  function litPost(x,z,y=F,h=3){
    post(x,z,h,B.wood,y)
    put(x,y,z,B.slate)
    put(x,y+h,z,B.lamp)
    put(x,y+h+1,z,B.snow)
  }
  function stairs(x,z,dx,dz,base,count,r=2,t=B.plank){
    for(let s=0;s<count;s++){
      const y=base+s
      for(let a=-r;a<=r;a++){
        const i=x+dx*s+a*dz,k=z+dz*s+a*dx
        rect(i,y+1,k,i,y+3,k,0)
        rect(i,base-1,k,i,y,k,Math.abs(a)===r?B.wood:t)
        if(Math.abs(a)===r&&s%3===1)put(i,y,k,B.lamp)
      }
    }
  }
  function pine(x,z,h){
    const y=top(x,z)
    if(y>=H-h-1)return
    rect(x,y,z,x,y+h-1,z,B.bark)
    for(let j=0;j<3;j++){
      const r=j===0?1:j===1?2:h>9?3:2
      const Y=y+h-2-j*2
      for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){
        if(Math.abs(u)+Math.abs(v)>r+1)continue
        const i=x+u,k=z+v
        put(i,Y,k,B.spruce)
        if(Math.abs(u)+Math.abs(v)<=r||hash(i,j,k)>.53)put(i,Y+1,k,B.snow)
      }
    }
    put(x,y+h,z,B.snow)
  }
  for(let x=0;x<W;x++)for(let z=0;z<D;z++){
    put(x,0,z,B.rock)
    const edge=Math.min(x,z,W-1-x,D-1-z)
    const snowbank=edge<10?Math.max(0,Math.floor((10-edge)*1.3+Math.sin(x*.43)+Math.cos(z*.29)+hash(x,4,z)*3)):0
    for(let y=1;y<F+snowbank;y++){
      put(x,y,z,y===F+snowbank-1?B.snow:y>=F+snowbank-3?B.limestone:hash(x,y,z)<.025?B.ore:y<4?B.basalt:B.slate)
    }
  }
  path(60,11,68,119);path(14,64,112,72);path(19,21,108,27)
  path(15,98,109,104);path(44,17,48,115);path(100,29,106,109)
  path(21,24,27,71);path(41,41,107,47)

  // Ice at the bottom is breakable. The lamps on the stone walls outline
  // the passage even after a bridge has been destroyed.
  function canal(x,z,n,swap=false){
    for(let j=0;j<n;j++)for(let u=-7;u<=7;u++){
      const a=x+(swap?u:j),b=z+(swap?j:u)
      if(Math.abs(u)===7){
        if(w.get(a,I-1,b)===B.frozen)continue
        rect(a,I,b,a,F-1,b,B.slate)
        put(a,F-1,b,B.limestone)
        if(j%8===2)put(a,I+1,b,B.lamp)
      }else{
        rect(a,I,b,a,F-1,b,0)
        put(a,I-1,b,B.frozen)
      }
    }
  }
  canal(9,84,110)
  canal(82,8,112,true)
  // Under the west market the ice road branches into two covered galleries.
  rect(21,I,42,27,F-1,78,0)
  fill(21,42,27,78,B.frozen,I-1)
  rect(16,I,36,33,F-1,54,0)
  fill(16,36,33,54,B.slate,I-1)
  fill(22,36,26,54,B.plank,I-1)
  rect(28,I,42,42,F-1,46,0)
  fill(28,42,42,46,B.slate,I-1)
  for(const z of [56,63,70]){
    fill(20,z,28,z+5,B.slate)
    for(const x of [21,27])for(const k of [z,z+5]){
      post(x,k,F-I-1,B.wood,I);put(x,I+2,k,B.lamp)
    }
  }
  fill(20,55,28,76,B.slate)
  for(let z=58;z<77;z+=4)put(24,F-1,z,B.ice)
  stairs(38,44,1,0,I,5,2,B.limestone)
  stairs(24,36,0,-1,I,5,2,B.limestone)
  for(const x of [34,52,96,112]){
    stairs(x,77,0,-1,I,5)
    stairs(x,91,0,1,I,5)
  }
  for(const z of [15,34,56,100,111]){
    stairs(75,z,-1,0,I,5)
    stairs(89,z,1,0,I,5)
  }
  function bridge(x,z,swap=false,main=false){
    const radius=main?4:3
    for(let j=-7;j<=7;j++)for(let u=-radius;u<=radius;u++){
      const X=x+(swap?u:j),Z=z+(swap?j:u)
      const side=Math.abs(u)===radius
      const y=F-1+(main&&Math.abs(j)<5?1:0)
      const bow=Math.max(0,Math.abs(j)-3)
      rect(X,y-bow,Z,X,y,Z,side?B.brick:B.plank)
      if(side){
        put(X,y+1,Z,B.wood)
        if(j%6===0)litPost(X,Z,y+1,2)
        else if(Math.abs(j)===3)put(X,y+1,Z,B.snow)
      }
    }
  }
  for(const x of [18,45,64,103])bridge(x,84,true,x===64)
  for(const z of [24,44,68,101])bridge(82,z,false,z===44)
  for(const [x,z] of [[14,84],[45,80],[57,84],[105,88],[82,37],[82,53],[78,68],[86,75],[82,95],[24,73]]){
    if(w.get(x,I-1,z)===B.frozen&&top(x,z)<F)fill(x,z,x+1,z+1,B.spring,I-1)
  }

  function house(x,z,r,d,t,storeys=2,sign=''){
    const ceil=F+5*storeys,facade=z+d
    fill(x-r,z-d,x+r,facade,B.plank)
    for(let j=0;j<storeys;j++){
      const y=F+5*j
      for(let a=-r;a<=r;a++)for(let b=-d;b<=d;b++){
        const X=x+a,Z=z+b,ax=Math.abs(a),az=Math.abs(b)
        if(ax===r||az===d){
          const beam=ax===r&&az===d||az===d&&ax===2||ax===r&&az===2
          const glass=az===d?ax===r-1||ax===r-2:az===d-1||az===d-2
          rect(X,y,Z,X,y+3,Z,beam?B.wood:t)
          if(!beam&&glass){
            put(X,y+1,Z,B.glass)
            put(X,y+2,Z,(a+b+j)%4===0?B.lamp:B.glass)
          }
          if(!j&&(az===d&&ax<2||ax===r&&az<1))rect(X,y,Z,X,y+2,Z,0)
        }
        put(X,y+4,Z,ax===r||az===d?B.wood:B.plank)
      }
      put(x,y+4,z,B.lamp)
    }
    if(storeys>1){
      stairs(x-r+2,z+2,0,-1,F,5,1)
      rect(x-r+1,F+4,z-2,x-r+3,F+4,z+2,0)
      fill(x-r+1,z-2,x-r+3,z-2,B.plank,F+4)
      rect(x-1,F+5,facade,x+1,F+7,facade,0)
      fill(x-r,facade+1,x+r,facade+2,B.plank,F+4)
      for(const i of [-r,r])post(x+i,facade+2,7,B.wood)
      fill(x-r,facade+2,x+r,facade+2,B.wood,F+5)
      for(let i=-r;i<=r;i+=2)put(x+i,F+6,facade+2,i%3===0?B.lamp:B.wood)
    }
    for(let i=-r-1;i<=r+1;i++){
      const h=Math.floor((r+1-Math.abs(i))*.72)
      const y=ceil+h
      for(let q=-d-1;q<=d+1;q++){
        if(Math.abs(q)===d&&h>0)rect(x+i,ceil,z+q,x+i,y-1,z+q,t)
        put(x+i,y-1,z+q,B.wood)
        put(x+i,y,z+q,B.roof)
        if(hash(i,x,q)>.51&&Math.abs(i)>1||i===0)put(x+i,y+1,z+q,B.snow)
      }
    }
    const chimney=ceil+Math.floor(r*.72)+3
    rect(x+2,ceil,z-d+2,x+2,chimney,z-d+2,B.brick)
    put(x+2,chimney,z-d+2,B.signal)
    obj('smoke',x+2.5,chimney+.5,z-d+2.5)
    for(const i of [-2,2])put(x+i,F+3,facade,B.lamp)
    if(sign)obj('sign',x+.5,F+3.85,facade+1.04,{text:sign,width:5,tone:B.blue})
    if(r>=5)obj('banner',x+r+.5,F+4.45,facade+1.04)
  }
  for(const h of [
    [52,99,5,5,B.coral,2,'邮局'],[72,102,3,5,B.cyan,2,'旅店'],
    [34,104,6,6,B.blue,2,'客栈'],[17,101,5,5,B.brick,1],
    [97,105,4,5,B.coral,2], [112,98,4,5,B.teal,1],
    [35,64,5,5,B.teal,2,'冰市'], [53,57,4,5,B.coral,1],
    [33,23,5,6,B.brick,2], [52,28,5,5,B.yellow,2,'北站'],
    [71,25,3,4,B.teal,1], [103,23,6,5,B.brick,2],
    [16,59,4,5,B.cyan,1],[95,68,4,5,B.coral,1],
    [113,67,4,5,B.blue,2],[40,14,4,4,B.teal,1]
  ])house(...h)

  // A walk-through clocktower. The dial, hands and copper roof can all fall.
  const cx=64,cz=54
  for(let j=0;j<19;j++){
    const y=F+j
    for(let i=-5;i<=5;i++)for(let k=-5;k<=5;k++){
      const a=Math.abs(i),b=Math.abs(k)
      if(a<5&&b<5)continue
      if(j<5&&Math.min(a,b)<(j===4?2:3))continue
      const t=j===5||j===8||j===18?B.wood:a>3&&b>3?B.brick:B.pale
      put(cx+i,y,cz+k,t)
    }
  }
  fill(58,48,70,60,B.slate,F+6)
  for(let i=-5;i<=5;i++)for(let k=-5;k<=5;k++){
    const r=Math.hypot(i,k),t=r>4.75?null:r>3.65?B.trim:r>3.08?B.gold:B.white
    if(!t)continue
    const face=(i===0&&k>=0&&k<4||k===0&&i>=-2&&i<=0)?B.trim:
      (i===0||k===0)&&r===3?B.lamp:t
    put(64+i,F+13+k,59,face)
    put(64-i,F+13+k,49,face)
    put(69,F+13+k,54+i,face)
    put(59,F+13+k,54-i,face)
  }
  for(let j=0;j<=6;j++){
    const r=6-j
    fill(64-r,54-r,64+r,54+r,j%2?B.snow:B.roof,F+19+j)
  }
  post(64,54,3,B.gold,F+26)
  put(64,F+29,54,B.lamp)
  for(const i of [58,70]){
    for(const z of [48,60]){
      post(i,z,4,B.wood,F+7)
      put(i,F+10,z,B.lamp)
    }
    rect(i,F+7,49,i,F+7,59,B.wood)
  }
  rect(59,F+7,60,69,F+7,60,B.wood)
  fill(60,61,61,62,B.spring)
  fill(67,61,68,62,B.spring)
  // Balcony overlooking the square and a rooftop link to the west block.
  fill(47,54,58,56,B.plank,F+6)
  fill(47,54,58,54,B.wood,F+7)
  stairs(48,63,0,-1,F,7,1)
  for(const x of [48,54,57])put(x,F+7,54,B.lamp)
  for(const i of [-1,1])obj('banner',cx+4.5*i+.5,F+5.4,60.06)
  obj('sign',64.5,F+5.72,60.06,{width:6,text:'霜桥　广场',tone:B.yellow})

  // Two market stalls and the east station with a pair of exterior staircases.
  function stall(x,z,t){
    for(const a of [-3,3])for(const b of [-2,2])post(x+a,z+b,4,B.bark)
    for(let u=-4;u<=4;u++){
      rect(x+u,F+4,z-3,x+u,F+4,z+3,u%2?t:B.white)
      put(x+u,F+3,z+3,u%2?t:B.white)
    }
    rect(x-2,F,z+2,x+2,F,z+2,B.plank)
    put(x,F+1,z+2,B.supply)
    put(x,F+3,z,B.lamp)
  }
  stall(52,71,B.carpet);stall(71,71,B.teal)
  stall(18,23,B.yellow);stall(40,101,B.teal)
  for(let x=95;x<=111;x++)for(let z=42;z<=54;z++){
    const outer=x===95||x===111||z===42||z===54
    if(outer){
      const beam=x%4===3&&z%4===2
      rect(x,F,z,x,F+4,z,beam?B.wood:B.brick)
      if(!beam&&((x%4)===1||z%4===0))rect(x,F+2,z,x,F+3,z,B.glass)
      if(Math.abs(z-48)<=1||Math.abs(x-103)<=1)rect(x,F,z,x,F+3,z,0)
    }
    put(x,F+5,z,outer?B.slate:B.plank)
  }
  for(let x=95;x<=111;x+=4)for(const z of [42,54]){
    if(x===103)continue
    litPost(x,z,F+6,1)
  }
  stairs(103,60,0,-1,F,6)
  stairs(103,36,0,1,F,6)
  fill(92,47,93,49,B.spring)
  fill(113,47,114,49,B.spring)
  for(const i of [-1,1]){
    obj('sign',103.5+5*i,F+4,55.05,{width:4,text:'东仓',tone:B.cyan})
    put(103+5*i,F+5,48,B.lamp)
  }

  // Snow-covered firs frame the entry. Keep the centre line clear to the dial.
  for(const [x,z,h] of [
    [57,110,10],[71,113,12],[48,112,9],[82,119,11],[43,95,9],[105,93,10],
    [15,110,9],[22,93,11],[17,73,8],[14,32,12],[43,32,10],[54,39,13],
    [101,33,9],[108,33,7],[116,56,11],[109,75,10],[95,16,11],[71,15,9],
    [31,54,9],[47,47,7],[70,40,11],[56,49,11],[75,116,8],[39,72,9]
  ])pine(x,z,h)
  for(let j=0;j<16;j++){
    for(const [x,z] of [[ri(2,8),j*7+10],[ri(119,125),j*7+10],[j*7+10,ri(2,7)],[j*7+10,ri(121,125)]])
      if(top(x,z)<F+15)pine(x,z,ri(7,13))
  }
  for(const [x,z] of [[59,103],[69,103],[59,96],[69,96],[59,75],[69,75],[45,70],[35,74],[70,37],[95,38],[46,33],[59,18],[69,18],[17,37],[32,37]]){
    litPost(x,z,top(x,z),3)
  }
  for(const z of [96,103]){
    obj('wire',59.5,F+3.82,z+.5,{X:69.5,Y:F+3.82,Z:z+.5,flags:true,sag:.55})
  }
  for(const [x,z] of [[39,94],[48,94],[58,106],[70,107],[53,76],[71,77],[27,50],[31,40],[53,47],[73,38],[99,60],[106,51],[92,32],[63,21]]){
    const y=top(x,z)
    put(x,y,z,B.crate);put(x+1,y,z,B.crate)
    put(x,y+1,z,B.supply);put(x+2,y,z,B.charge)
  }
  for(const [x,z,y,label] of [[64,68,F,'A'],[24,44,I,'B'],[103,48,F+6,'C']]){
    fill(x-2,z-2,x+2,z+2,B.teal,y-1)
    for(const a of [-2,2])for(const b of [-2,2])put(x+a,y-1,z+b,B.gold)
    w.targets.push({x:x+.5,y,z:z+.5,label,hp:390,max:390})
  }
  w.start=point(64.5,F,113.5)
  w.exit=point(64.5,F,15.5)
  fill(58,10,70,20,B.slate)
  for(const o of [-1,1]){
    fill(64+o*3,12,64+o*3,18,B.yellow)
    fill(58,15+o*5,70,15+o*5,B.teal)
  }
  fill(62,15,66,15,B.yellow)
  for(const [x,z,kind] of [
    [60,109,'shield'],[68,104,'supply'],[57,93,'charge'],[51,84,'upgrade'],
    [32,85,'heal'],[24,64,'upgrade'],[22,41,'supply'],[36,46,'charge'],
    [67,73,'heal'],[60,65,'charge'],[64,54,'upgrade'],[44,52,'heal'],
    [60,42,'supply'],[78,57,'shield'],[83,29,'supply'],[82,74,'charge'],
    [103,44,'shield'],[97,47,'supply'],[107,59,'charge'],[67,23,'heal']
  ]){
    const y=w.surface(x,z,z===64&&x===24?I:x===103?F+6:F)
    drop(kind,x,y,z)
  }
  for(const [kind,x,z,y=F] of [
    ['walker',62,100],['walker',67,95],['drone',64,87,F+1],['walker',66,84,I],
    ['walker',58,72],['heavy',69,69],['drone',61,63],['walker',47,67],
    ['drone',37,84,I],['walker',24,61,I],['walker',26,49,I],['heavy',20,42,I],['walker',38,44,I+1],
    ['walker',64,50],['heavy',64,32],['walker',80,49,I],['drone',84,59,I],
    ['drone',99,52,F+6],['walker',107,45,F+6],['heavy',99,46,F+6],['walker',100,59],
    ['walker',107,31],['walker',63,23],['drone',67,17]
  ]){
    const Y=w.surface(x,z,y)
    spawn(kind,x,Y,z)
  }
}

