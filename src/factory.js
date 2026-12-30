import {CORE as W,CORE as D,B,FLOOR as F} from './world.js'
import {hash,point} from './core.js'

// Skyworks. Every skybridge has a ground-level detour and every elevated
// mission objective has its own staircase independent of the bridge network.
export function factory({w,put,rect,obj,spawn,drop,top,post,ri}){
  const {slab,trim,steel,grate,hazard,lamp,glass,signal,charge,white,teal,rust,yellow,cyan}=B
  const stripe=(x,z,X,Z,t,y=F-1)=>rect(x,y,z,X,y,Z,t)
  const wall=(x,z,X,Z,h,t,y=F)=>rect(x,y,z,X,y+h-1,Z,t)
  const sign=(x,y,z,text,tone=yellow,width=5)=>obj('sign',x+.5,y+.5,z+1.024,{text,tone,width,axis:false})
  const light=(x,z,y=F,h=4)=>{
    post(x,z,h,trim,y);put(x,y+1,z,yellow);put(x,y+h,z,lamp)
  }
  function ramp(x,z,dx,dz,n=7,y=F,width=1){
    for(let a=0;a<n;a++)for(let j=-width;j<=width;j++){
      const X=x+a*dx+j*dz,Z=z+a*dz+j*dx,Y=y+a
      rect(X,y,Z,X,Y,Z,steel)
      put(X,Y,Z,Math.abs(j)===width?yellow:grate)
      rect(X,Y+1,Z,X,Y+4,Z,0)
    }
  }
  function cargo(x,z,length,across,t){
    const endX=across?length-1:3,endZ=across?3:length-1
    for(let k=0;k<=endZ;k++)for(let i=0;i<=endX;i++)for(let j=0;j<=3;j++){
      const edge=!k||k===endZ||!i||i===endX
      if(!edge&&j>0&&j<3)continue
      const ribs=across?i:k,side=across?k:i
      let type=(!ribs||ribs===length-1)&&(!side||side===3)?trim:
        !j||j===3?steel:ribs%3===0?white:t
      if(ribs===length-1&&side>=1&&side<=2&&(j===1||j===2))type=grate
      put(x+i,F+j,z+k,type)
    }
  }
  function stack(x,z,r,h,c,base=F){
    for(let j=0;j<h;j++){
      const band=j===h-1||j%7===0
      const t=band?trim:j%7===1?white:j%7===2?c:steel
      for(let i=-r;i<=r;i++)for(let k=-r;k<=r;k++){
        const m=Math.hypot(i,k)
        if(m>r+.4||m<r-.74&&j>1)continue
        put(x+i,base+j,z+k,(j===h-2&&Math.abs(k)+Math.abs(i)===r)?lamp:t)
      }
    }
    put(x,base+h,z,signal)
    stripe(x-r,z,x+r,z,trim,base+h-1)
    obj('smoke',x+.5,base+h+.8,z+.5)
  }
  function tower(x,z,accent,h=13){
    for(const i of [-3,3])for(const k of [-3,3]){
      post(x+i,z+k,h,trim,F)
      for(let j=1;j<h;j+=5)put(x+i,F+j,z+k,accent)
    }
    for(let y=6;y<=h;y+=h-6){
      stripe(x-4,z-4,x+4,z+4,steel,F+y)
      for(const i of [-4,4])stripe(x+i,z-4,x+i,z+4,accent,F+y)
      for(const k of [-4,4])stripe(x-4,z+k,x+4,z+k,accent,F+y)
    }
    for(let j=1;j<=4;j++)for(let d=-3;d<=3;d++)for(const a of [-3,3]){
      const t=j===1||j===4?white:Math.abs(d)===3?accent:glass
      put(x+a,F+h+j,z+d,t);put(x+d,F+h+j,z+a,t)
    }
    stripe(x-4,z-4,x+4,z+4,trim,F+h+5)
    post(x-2,z,6,grate,F+h+6);put(x-2,F+h+12,z,signal)
    sign(x,F+h+1,z+3,'S-'+(x<64?'2':'7'),accent,4)
  }
  function alley(x,z){
    for(let k=z;k<z+5;k++)for(let i=x;i<x+5;i++)put(i,F-1,k,grate)
    stripe(x+1,z+1,x+3,z+3,B.spring)
  }
  // A shallow concrete apron on top of excavatable rock. Service strips
  // continue below the upper walkways so people can navigate after a collapse.
  for(let x=0;x<W;x++)for(let z=0;z<D;z++){
    put(x,0,z,B.rock)
    for(let j=1;j<F-1;j++)put(x,j,z,j<4?B.basalt:hash(x,j,z)>.958?B.ore:B.slate)
    const rim=Math.min(x,z,127-x,127-z),road=Math.abs(x-64)<=7||Math.abs(z-58)<=6
    const t=rim<2?hazard:road?B.asphalt:(x%16===0||z%16===0)?steel:slab
    put(x,F-1,z,t)
    if(rim===1)post(x,z,2,trim,F)
    if(rim===2&&(x%11===0||z%11===0))post(x,z,1,yellow,F)
    if(x===57||x===71||z===52||z===64)put(x,F-1,z,yellow)
    if(x===64&&z%6<3&&z>17)put(x,F-1,z,white)
    if(z===58&&x%6<3)put(x,F-1,z,white)
  }
  for(const x of [8,119]){
    for(const z of [13,36,56,78,104]){
      stack(x,z,ri(2,4),ri(13,26),z%3===0?yellow:rust)
      for(const side of [-1,1])light(x,z+side*6,F,6)
    }
  }
  for(const z of [5,122])for(const x of [24,43,84,103]){
    stack(x,z,3,ri(12,25),teal)
    cargo(x-9,z===5?6:118,6,true,cyan)
  }
  for(const x of [15,111]){
    for(let k=12;k<116;k+=12){
      post(x,k,8,steel)
      put(x,F+6,k,hazard)
      put(x,F+8,k,signal)
    }
    stripe(x,12,x,108,cyan,F+5)
    stripe(x+1,12,x+1,108,rust,F+5)
  }
  // Three parallel conveyor segments. The middle cabin is physically
  // separated by expansion gaps and rests on one marked, fully editable leg.
  for(const d of [-1,1]){
    const x=64+18*d
    tower(x,89,d<0?rust:teal)
    const l=d<0?42:72,r=d<0?56:86
    stripe(l,86,r,90,steel,F+6)
    for(const z of [86,90])stripe(l,z,r,z,hazard,F+6)
    for(let a=l;a<=r;a+=4)put(a,F+7,86,lamp)
    ramp(x,101,0,-1,7)
    stripe(x-1,91,x+1,95,grate,F+6)
    alley(x+5*d-2,92)
    for(const j of [-1,1])post(x+4*j,93,1,signal,F+7)
  }
  post(64,88,6,steel,F)
  put(64,F+1,88,charge);put(64,F,88,hazard);put(64,F+4,88,yellow)
  for(let j=0;j<2;j++)stripe(64-j,87-j,64+j,89+j,trim,F+4+j)
  stripe(58,85,70,91,steel,F+6)
  for(const z of [85,91])stripe(58,z,70,z,hazard,F+6)
  for(let y=F+7;y<=F+11;y++){
    for(let i=59;i<=69;i++)for(let k=86;k<=90;k++){
      const side=i===59||i===69
      if((k===86||k===90||side)&&!(side&&k===88&&y<=F+9)){
        const t=side?teal:y===F+7?white:y>=F+10?yellow:i%5===0?trim:glass
        put(i,y,k,t)
      }
    }
  }
  stripe(58,85,70,91,trim,F+12)
  for(const x of [59,69]){
    put(x,F+13,90,signal);put(x,F+6,91,lamp)
  }
  post(66,87,5,grate,F+13);put(66,F+18,87,signal)
  sign(64,F+10,90,'S K Y   0 5',yellow,8)
  for(let k=85;k<92;k++)if(k%2)put(61,F+12,k,teal)
  for(const [x,z] of [[48,105],[76,109],[26,81],[93,85],[23,35],[92,26],[78,69],[35,77],[14,71],[77,31],[41,30]]){
    cargo(x,z,8,true,(x+z)%2?rust:cyan)
  }
  cargo(31,89,8,false,rust);cargo(94,97,10,false,yellow)
  for(const x of [56,72]){
    for(const z of [104,91,78,48,34])light(x,z)
    for(const z of [94,76,30]){
      put(x,F,z,B.crate);put(x+(x<64?1:-1),F,z,B.crate)
      put(x,F+1,z,B.supply)
    }
  }

  // Central assembly platform and two industrial yards.
  for(const [x,z,hue,label] of [[64,58,yellow,'A'],[25,49,teal,'B'],[103,56,rust,'C']]){
    const y=F+7
    stripe(x-8,z-8,x+8,z+8,steel,y-1)
    stripe(x-6,z-6,x+6,z+6,slab,y-1)
    stripe(x-2,z-2,x+2,z+2,grate,y-1)
    for(const d of [-1,1]){
      stripe(x-8,z+8*d,x+8,z+8*d,hue,y-1)
      stripe(x+8*d,z-8,x+8*d,z+8,hue,y-1)
      for(const j of [-1,1]){
        const i=x+d*6,k=z+j*6
        wall(i-1,k-1,i+1,k+1,6,steel)
        stripe(i-1,k-1,i+1,k+1,hazard,F+1)
        post(i,k,4,trim,y)
        put(i,y+2,k,hue);put(i,y+4,k,lamp)
        put(x+d*3,y,z+j*3,trim)
        put(x+d*3,y+1,z+j*3,hue)
      }
    }
    ramp(x,z+15,0,-1,7,F,2)
    ramp(x,z-15,0,1,7,F,2)
    for(const a of [-1,1]){
      if(x===25&&a<0||x===103&&a>0)continue
      ramp(x+15*a,z,-a,0,7,F,1)
    }
    for(const i of [-4,4]){
      light(x+i,z+8,y,2)
      put(x+i,F,z,B.crate);put(x+i,F+1,z,B.supply)
    }
    // Clear headroom for the signal array.
    rect(x-2,y,z-2,x+2,y+6,z+2,0)
    w.targets.push({x:x+.5,y,z:z+.5,label,hp:390,max:390})
  }
  // Walkways along each flank, with side ladders and spring launchers.
  for(const d of [-1,1]){
    const x=64+18*d
    for(let k=41;k<=84;k++){
      stripe(x-2,k,x+2,k,grate,F+6)
      for(const j of [-2,2])put(x+j,F+6,k,k%3===0?lamp:cyan)
      if(k%11===0){
        for(const j of [-2,2]){
          post(x+j,k,6,steel,F)
          put(x+j,F+2,k,hazard)
          put(x+j,F+7,k,trim)
        }
      }
    }
    const out=64+35*d
    for(const z of [44,62]){
      const a=Math.min(out,x),c=Math.max(out,x)
      stripe(a,z-1,c,z+1,steel,F+6)
      stripe(a,z,c,z,grate,F+6)
      stripe(a,z+1,c,z+1,teal,F+6)
      put(out,F+7,z+1,signal)
    }
    for(const z of [75,53]){
      alley(x+d*6-2,z-2)
      // The climber can approach off centre. Leave shoulder room around
      // the ladder and two continuous lanes along the outside of the deck.
      stripe(x-1,z+1,x+1,z+1,0,F+6)
      stripe(x-1,z+2,x+1,z+2,hazard,F+6)
      put(x,F+6,z,grate)
      obj('ladder',x+.5,F,z+1.04,{height:7})
    }
    ramp(x,34,0,1,7)
    put(x,F+6,40,hazard)
    stripe(x-2,40,x+2,41,grate,F+6)
  }
  // Elevated cranes at the edge of the central yard.
  for(const [x,z,d] of [[34,27,1],[94,76,-1]]){
    for(const a of [-2,2])for(const b of [-2,2]){
      post(x+a,z+b,22,yellow,F)
      for(let j=3;j<21;j+=4){
        put(x+a,F+j,z+b,trim)
        stripe(x-2,z+b,x+2,z+b,steel,F+j)
        stripe(x+a,z-2,x+a,z+2,steel,F+j)
      }
    }
    stripe(x-3,z-3,x+3,z+3,steel,F+21)
    wall(x-2,z-2,x+2,z+2,3,glass,F+22)
    const i=x-5*d,j=x+22*d,a=Math.min(i,j),b=Math.max(i,j)
    stripe(a,z-1,b,z+1,hazard,F+25)
    stripe(a,z,b,z,yellow,F+27)
    for(let m=a;m<=b;m+=2)put(m,F+26,z,yellow)
    post(x,z,4,trim,F+28);put(x,F+32,z,signal)
    for(const side of [-1,1])post(j,z+side,12,grate,F+13)
    wall(j-2,z-2,j+2,z+2,4,B.crate,F+10)
    stripe(j-2,z-2,j+2,z+2,hazard,F+13)
    for(const q of [-1,1])obj('wire',x+.5,F+30.5,z+.5,{X:(q===-1?i:j)+.5,Y:F+27.5,Z:z+.5,sag:.05})
  }
  for(const [x,z,r,h,col] of [[29,112,4,12,cyan],[98,112,4,18,yellow],[34,66,4,15,rust],
    [96,38,5,13,cyan],[78,20,3,11,teal],[48,16,4,18,rust],[22,23,5,13,rust],[103,19,5,16,cyan]])stack(x,z,r,h,col)
  for(const x of [54,74]){
    tower(x,23,x>64?rust:teal,12)
    light(x,14,F,6)
  }
  // Landing zone marked by a bright H, with floor access from north and south.
  stripe(57,10,71,20,steel)
  for(const d of [-1,1]){
    stripe(64+d*3,12,64+d*3,18,white)
    stripe(57,15+d*5,71,15+d*5,yellow)
    for(const j of [-1,1])light(64+d*7,15+5*j,F,2)
  }
  stripe(61,15,67,15,white)
  w.start=point(64.5,F,111.5)
  w.exit=point(64.5,F,15.5)
  for(const [x,z] of [[60,103],[69,101],[53,66],[50,57],[89,72],[43,48],[53,38],[72,51],[100,35],[12,38],[81,94],[26,70]]){
    const y=top(x,z)
    put(x,y,z,B.crate);put(x+1,y,z,B.crate)
    put(x,y+1,z,B.supply)
    put(x+2,y,z,charge)
  }
  for(const [kind,x,z,y=F] of [['heal',68,86],['shield',53,99],['charge',75,80],['upgrade',58,62,F+7],['shield',43,97],
    ['supply',64,88,F+7],['upgrade',46,75,F+7],['upgrade',82,75,F+7],['charge',46,50,F+7],
    ['supply',54,57],['heal',53,53],['heal',73,61],['supply',73,55],['charge',26,46,F+7],
    ['upgrade',103,60,F+7],['shield',66,37],['supply',62,30],['heal',67,19],['upgrade',36,78],['upgrade',91,92]]){
    const pos=w.collides(x+.5,y,z+.5,.22,.6)?top(x,z):y
    drop(kind,x,pos,z)
  }
  for(const [kind,x,z,y=F] of [['walker',60,95],['drone',68,88],['walker',70,82],['walker',46,88,F+7],
    ['heavy',64,67,F+6],['drone',70,58,F+7],['walker',60,58,F+7],['walker',67,54,F+7],
    ['heavy',22,48,F+7],['walker',29,51,F+7],['walker',46,52,F+7],['drone',37,50],
    ['drone',91,56],['heavy',99,57,F+7],['walker',107,53,F+7],['walker',82,66,F+7],
    ['walker',84,37],['walker',62,39],['drone',65,30],['heavy',70,21],['walker',61,16]]){
    spawn(kind,x,y,z)
  }
}

