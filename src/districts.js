import {CORE,W,D,H,FLOOR as F,B,index} from './world.js'
import {hash,point} from './core.js'

export const districts=[
  ['拱岩谷','砂海驿站','断崖哨塔'],['露天采坑','货运编组站','熔炉台'],
  ['潮汐码头','夜航栈桥','电力中枢'],[],['树冠神坛','苔庭','雨帘廊'],
  ['冷凝塔','输送平台','机组大厅'],['北灯港','松林冰湾','双塔船闸']
]

// The old coordinate square stays in place. East and south meet in a third
// district, with two independent ways back to the original combat routes.
export function extendArena(w){
  const {data,region:r,layout}=w
  const put=(x,y,z,t)=>{data[index(x,y,z)]=t}
  function box(x,y,z,X,Y,Z,t){
    for(let j=y;j<=Y;j++)for(let k=z;k<=Z;k++)data.fill(t,index(x,j,k),index(X,j,k)+1)
  }
  if(r===3){
    for(let z=0;z<D;z++)for(let x=0;x<W;x++){
      if(x<CORE&&z<CORE&&(layout!==2||x<CORE-1&&z<CORE-1))continue
      put(x,0,z,B.rock)
      for(let y=1;y<F-1;y++)put(x,y,z,B.dirt)
      put(x,F-1,z,!x||!z||x===W-1||z===D-1?B.hazard:x%16===0&&z%16===0?B.teal:x%8===0||z%8===0?B.slab:B.pale)
    }
    return
  }
  const base=[B.sand,B.dirt,B.basalt,0,B.lawn,B.carbon,B.snow][r]
  const floor=[B.light,B.slab,B.asphalt,0,B.moss,B.grate,B.plank][r]
  const trim=[B.red,B.rust,B.blue,0,B.jade,B.yellow,B.teal][r]
  const beam=[B.wood,B.steel,B.carbon,0,B.bark,B.trim,B.spruce][r]
  const core=[B.lamp,B.charge,B.ice,0,B.rune,B.signal,B.lamp][r]
  const column=(x,z,h,t)=>box(x,F,z,x,F+h-1,z,t)
  const noise=(x,z)=>hash(x,w.seed+r*9,z)
  function ground(x,z,h,t){
    put(x,0,z,B.rock)
    for(let j=1;j<h-1;j++)put(x,j,z,j<F-3?B.rock+2:r===0?j%4===1?B.mesa:B.red:r===4?B.dirt:B.slab)
    put(x,h-1,z,t)
  }
  const streets=[30,60,102,135,156,178]
  for(let z=0;z<D;z++)for(let x=0;x<W;x++){
    if(x<CORE&&z<CORE)continue
    const rim=Math.min(x,z,W-1-x,D-1-z)
    const route=streets.some(a=>Math.abs(x-a)<4||Math.abs(z-a)<4)||Math.abs(x-64)<=4
    let top=F,t=route?floor:base
    if(r===0){
      const cliff=Math.sin(.16*x+.054*z)+Math.sin(.22*z-.074*x)+noise(x,z)*.32
      if(!route&&cliff>.15){top+=Math.floor(cliff*4)*2;t=cliff>1?B.light:B.mesa}
      if(rim<6)top+=Math.floor((6-rim)*2.7)
    }
    if(r===1&&!route&&x>131&&z<113){
      const rings=Math.max(Math.abs(x-155),Math.abs(z-76)*.74)
      top-=Math.max(0,6-Math.floor(rings/4))
      t=top===F?B.brown:noise(x,z)>.92?B.ore:B.mesa
    }
    if(r===2&&!route){
      if((x>127&&x%24<8)||(z>127&&z%29<11)){top-=3;t=B.ice}
      else if((x+z)%8===0)t=B.trim
    }
    if(r===4&&!route){
      top+=Math.floor(1.5+1.4*Math.cos(x*.22)*Math.sin(z*.25));t=noise(x,z)>.68?B.moss:B.lawn
    }
    if(r===5&&!route&&Math.min(x%24,z%26)<5){top-=4;t=B.steel}
    if(r===6&&(x>128&&Math.abs(x-146)<7||z>128&&Math.abs(z-167)<7))t=route?B.plank:B.frozen
    if(rim<3&&r!==0){top+=2+Math.floor(noise(x,z)*3);t=trim}
    ground(x,z,top,t)
  }

  function clear(x,z,X,Z,material=floor){
    box(x,F-3,z,X,F-2,Z,B.slab)
    box(x,F-1,z,X,F-1,Z,material)
    box(x,F,z,X,H-1,Z,0)
    // Retain continuous foundations under elevated or sunken districts.
    for(let a=x;a<=X;a++)for(let b=z;b<=Z;b++){
      for(let h=F-4;h>0&&!w.get(a,h,b);h--)put(a,h,b,B.slab)
    }
  }
  function arch(x,z,width=5,h=7){
    for(const d of [-width,width]){
      box(x+d-1,F,z,x+d+1,F+h,z+1,beam)
      box(x+d-1,F+1,z-1,x+d+1,F+2,z-1,trim)
      put(x+d,F+h-1,z-1,core)
      box(x+d,F+h,z-1,x+d,F+h+1,z+2,trim)
    }
    box(x-width,F+h-1,z,x+width,F+h,z+1,trim)
    box(x-width+1,F+h,z,x+width-1,F+h,z,beam)
    for(let i=-2;i<=2;i++)put(x+i,F+h-1,z+2,core)
  }
  function pine(x,z,h){
    const y=w.surface(x,z,H-1)
    box(x,y,z,x,y+h,z,r===4?B.bark:B.spruce)
    for(let j=0;j<4;j++){
      const a=h-4+j,b=4-j
      box(x-b,y+a,z-b,x+b,y+a,z+b,r===4?j%2?B.leaf:B.crown:j%2?B.snow:B.spruce)
    }
    if(r===4)for(let i=-2;i<=2;i++){
      const len=1+Math.floor(noise(x+i,z)*4)
      box(x+i,y+h-4-len,z+3,x+i,y+h-4,z+3,B.ivy)
    }
  }
  function hall(x,z){
    clear(x-10,z-9,x+10,z+9)
    if(r===0){
      for(let j=0;j<8;j++){
        const y=F+j*2,width=j<5?3:8-j
        for(const d of [-1,1])box(x+d*6-width,y,z-4,x+d*6+width,y+1,z+4,j%3?B.red:B.light)
      }
      box(x-7,F+10,z-3,x+7,F+12,z+3,B.mesa)
      box(x-7,F+13,z-2,x+7,F+13,z+2,B.light)
    }else if(r===1){
      box(x-8,F,z-6,x-6,F+14,z-4,B.rust)
      box(x-8,F+13,z-6,x+8,F+14,z-5,B.yellow)
      box(x+5,F+5,z-5,x+5,F+12,z-5,B.steel)
      box(x+3,F+3,z-6,x+7,F+5,z-4,B.hazard)
      for(let j=-2;j<=2;j++)box(x+j*4-1,F,z+2,x+j*4+1,F+(j*j)%3+1,z+5,j%2?B.crate:B.rust)
    }else if(r===2){
      for(const d of [-1,1]){
        const X=x+d*7,h=d<0?12:18
        box(X-2,F,z-5,X+2,F+h,z+5,B.carbon)
        for(let y=2;y<h;y+=3)box(X-2,F+y,z-5,X+2,F+y,z+5,y%2?B.glass:B.panel)
        box(X-2,F+1,z+6,X-2,F+h-1,z+6,d<0?B.ice:B.signal)
      }
      box(x-5,F+7,z-2,x+5,F+7,z+1,B.steel)
      box(x-5,F+8,z+1,x+5,F+8,z+1,B.glass)
      arch(x,z+5,5,5)
    }else if(r===4){
      for(let j=0;j<4;j++)box(x-8+j,F+j,z-7+j,x+8-j,F+j,z+7-j,j%2?B.jade:B.limestone)
      for(const d of [-4,4])for(const k of [-3,3]){
        box(x+d-1,F+4,z+k-1,x+d+1,F+10,z+k+1,B.slate)
        box(x+d,F+5,z+k+2,x+d,F+9,z+k+2,B.rune)
      }
      box(x-6,F+11,z-5,x+6,F+11,z+5,B.moss)
      pine(x,z,9)
    }else if(r===5){
      for(const d of [-6,6]){
        for(let j=0;j<16;j++){
          const v=j===0||j>13?3:2
          box(x+d-v,F+j,z-v,x+d+v,F+j,z+v,j%5===0?B.yellow:B.steel)
        }
        w.decor.push({kind:'smoke',x:x+d+.5,z:z+.5,y:F+16})
      }
      box(x-6,F+9,z,x+6,F+9,z+2,B.hazard)
      clear(x-1,z+3,x+1,z+12)
      for(let j=1;j<=10;j++)box(x-1,F,z+j+2,x+1,F+10-j,z+j+2,B.grate)
    }else{
      for(const d of [-6,6]){
        box(x+d-3,F,z-6,x+d+3,F+6,z+5,beam)
        for(let j=0;j<5;j++)box(x+d-4+j,F+7+j,z-7,x+d+4-j,F+7+j,z+6,j%2?B.roof:B.snow)
        box(x+d-2,F+3,z+6,x+d+2,F+4,z+6,B.glass)
        put(x+d,F+4,z+6,B.lamp)
      }
      box(x-4,F+5,z-2,x+4,F+5,z+2,B.plank)
    }
  }
  for(const p of [[154,43],[170,84],[32,157],[103,162],[166,167]])hall(...p)
  if(r===4||r===6)for(let j=0;j<66;j++){
    const x=8+Math.floor(noise(j,21)*174),z=8+Math.floor(noise(15,j)*174)
    if(x<134&&z<134||streets.some(a=>Math.abs(a-x)<=4||Math.abs(a-z)<=4)||Math.abs(x-64)<=5)continue
    if(w.surface(x,z,H-1)<F+3)pine(x,z,7+j%7)
  }
  // A continuous loop, with cover offset to either side of the centre line.
  for(const z of [60,102])clear(128,z-3,177,z+3)
  for(const x of [64,135])clear(x-3,128,x+3,178)
  clear(59,133,179,137)
  clear(133,56,138,138)
  for(const [x,z] of [[64,144],[64,174],[135,95],[135,143],[154,111]]){
    clear(x-7,z-2,x+7,z+3)
    arch(x,z)
  }
  for(const [x,z] of [[147,57],[162,103],[130,69],[141,85],[72,132],[95,138],[116,132],[62,162],[138,158]]){
    clear(x-2,z-1,x+2,z+1)
    box(x-1,F,z,x+1,F+1,z,beam)
    put(x,F+2,z,trim)
  }
  if(r===4)understory(w)
  if(layout!==2){
    // Original mission, geometry and coordinate frame. Keep overhead rock
    // and any builds above it. Layout 0 is reserved for edited boundaries.
    if(layout===1)box(63,F,116,65,F+3,127,0)
    return
  }
  // Cut passages through the former boundary. Keep the authored centre and its
  // destructible mechanisms intact, including the factory's suspended cabin.
  for(const z of [60,102])clear(109,z-3,130,z+3)
  clear(61,117,67,130)
  clear(60,110,68,118)
  if(r===6){
    // Two old snow-laden branches extend over the cut. Prune them at the edge.
    box(117,F+11,96,123,H-1,98,0)
    box(68,F+11,120,71,H-1,127,0)
  }
  if(r<=2){
    clear(88,58,111,62)
    clear(63,107,66,116)
    if(r===1){
      // Ore washery: a high viaduct above a sunken service yard.
      clear(17,64,38,91,B.dirt)
      for(let j=0;j<4;j++){
        box(20+j,F-j-1,67+j,35-j,F-j-1,86-j,0)
        box(20+j,F-j-2,67+j,35-j,F-j-2,86-j,B.brown)
      }
      for(const z of [66,76,87]){
        for(const x of [25,31])box(x,F-5,z,x+1,F+4,z+1,B.steel)
        box(25,F+5,z,32,F+5,z+1,B.yellow)
      }
      box(27,F+6,63,30,F+6,91,B.grate)
      for(let j=0;j<7;j++)box(30+j,F,89,30+j,F+6-j,91,B.slab)
      // The mine starts on the rim of a stepped open cut with a cargo tram.
      clear(39,81,80,107,B.dirt)
      for(let x=41;x<=77;x++)for(let z=83;z<=99;z++){
        const d=Math.max(Math.abs(x-52),Math.abs(z-91))
        if(d>9)continue
        const depth=Math.min(6,10-d)
        box(x,F-depth,z,x,F-1,z,0)
        put(x,F-depth-1,z,d%3?B.mesa:B.ore)
      }
      for(const x of [40,57,74]){
        box(x,F-8,86,x+1,F+9,87,B.rust)
        box(x-1,F+8,85,x+2,F+9,88,B.yellow)
      }
      box(39,F+9,86,77,F+9,87,B.steel)
      for(let x=39;x<=77;x+=2)put(x,F+10,87,B.hazard)
      for(const x of [45,54,67]){
        box(x,F+6,86,x+4,F+8,88,B.rust)
        box(x,F+7,89,x+4,F+7,89,B.yellow)
      }
      for(const x of [62,66])box(x,F-1,81,x,F-1,106,B.trim)
      for(let z=82;z<105;z+=3)box(61,F-1,z,67,F-1,z,B.plank)
      for(const z of [88,96])box(70,F,z,75,F+2,z+2,B.crate)
    }
    if(r===2){
      // Flood barriers break up the old western line of sight.
      clear(16,65,39,96,B.carbon)
      clear(40,85,40,89,B.carbon)
      for(let x=19;x<39;x+=6){
        const z=x%4===1?77:85
        box(x,F,69,x+1,F+3,z,B.blue)
        box(x,F,z+5,x+1,F+2,94,B.steel)
        box(x,F+2,z+1,x+1,F+2,z+1,B.signal)
        for(let j=0;j<4;j++)box(x,F,68-j,x+1,F+3-j,68-j,B.slab)
      }
      // Port quays, cross streets and two tidal channels in the starting area.
      clear(44,68,84,107,B.asphalt)
      for(const x of [53,72]){
        box(x,F-3,69,x+3,F-1,106,0)
        box(x,F-4,69,x+3,F-4,106,B.blue)
        for(let z=69;z<=106;z++){
          if(z%11<4)box(x,F-1,z,x+3,F-1,z,B.grate)
          else if(z%7===0)box(x,F-3,z,x+3,F-3,z,B.ice)
        }
      }
      for(const x of [48,80])for(const z of [74,88,101]){
        const h=8+(x+z)%10
        box(x-3,F,z-4,x+3,F+h,z+3,B.carbon)
        for(let k=1;k<h;k+=3)box(x-3,F+k,z-4,x+3,F+k,z+3,k%2?B.panel:B.glass)
        const a=x===48?x+4:x-4
        box(a,F+1,z+2,a,F+h-1,z+2,x===48?B.signal:B.ice)
        box(x-3,F+4,z+4,x+3,F+4,z+4,B.trim)
      }
      for(const z of [76,90,101])for(const x of [58,70]){
        column(x,z,3,B.steel);put(x,F+3,z,B.lamp)
        box(x-1,F,z-3,x+1,F+1,z-1,B.panel)
      }
      for(const x of [51,77]){
        box(x,F,79,x,F+8,79,B.steel)
        box(x-5,F+8,78,x+5,F+8,80,B.steel)
        box(x-5,F+9,80,x+5,F+9,80,B.glass)
      }
    }
  }
  // The third objective now draws play into the expansion. Old missions retain
  // all their original target coordinates and their exact previous terrain.
  const [tx,tz]=[[156,60],[156,102],[118,135],[],[64,156],[135,78],[135,164]][r]
  clear(tx-4,tz-4,tx+4,tz+4)
  if(r===5){
    // Stay accessible from below for the recycler, with stairs on both ends.
    clear(tx-4,tz-10,tx+4,tz+10)
    box(tx-4,F+6,tz-4,tx+4,F+6,tz+4,B.grate)
    for(const d of [-1,1]){
      for(const k of [-3,3])column(tx+k,tz+3*d,6,B.yellow)
      for(let j=1;j<=6;j++)box(tx-1,F,tz+(4+j)*d,tx+1,F+6-j,tz+(4+j)*d,B.steel)
      box(tx+d*4,F+7,tz-3,tx+d*4,F+7,tz+3,B.hazard)
    }
  }
  Object.assign(w.targets[2],point(tx+.5,F+(r===5?7:0),tz+.5))
  for(const [x,z] of [[tx+3,tz-2],[tx-3,tz+2],[64,131],[86,135],[135,123],[143,60],[150,102]]){
    const y=w.surface(x,z,H-1)
    w.spawns.push({...point(x+.5,y,z+.5),kind:x===tx+3?'heavy':x===135?'drone':'walker'})
    w.loot.push({...point(x+.5,y,z+.5),kind:x===tx-3?'upgrade':x%2?'supply':'heal'})
  }
  for(const a of [...w.spawns,...w.loot]){
    if(w.collides(a.x,a.y,a.z,.21,.51)||!w.get(Math.floor(a.x),a.y-1,Math.floor(a.z)))a.y=w.surface(a.x,a.z,H-1)
  }
}

// Rebuild plants with the chunk that owns their root. No edits to save data.
export function understory(w){
  for(let z=2;z<D-2;z++)for(let x=2;x<W-2;x++){
    const k=hash(x,42,z)
    const gate=z>94&&z<=112&&Math.abs(x-64)>2&&Math.abs(x-64)<10
    if(gate?k<.44:k<.966)continue
    for(let y=H-2;y>=F-3;y--){
      const tile=w.get(x,y-1,z)
      if(!tile||w.get(x,y,z))continue
      if(tile===B.crown||tile===B.leaf||tile===B.ivy){
        w.decor.push({kind:'frond',x:x+.5,y,z:z+.5,scale:.81+k*.58})
        continue
      }
      if((gate&&y===F)||tile===B.lawn||tile===B.moss){
        const s=gate?.86+hash(x,7,z)*1.26:.43+hash(x,13,z)*.83
        w.decor.push({kind:'frond',x:x+.5,y,z:z+.5,scale:s})
      }
    }
  }
  for(let x=2;x<W-2;x++)for(let z=2;z<D-2;z++){
    const gate=x>=54&&x<=74&&z>=94&&z<=110
    if(hash(x,72,z)<(gate?.46:.94))continue
    for(let y=F+4;y<H-1;y++){
      const t=w.get(x,y,z)
      if(!(t===B.ivy||t===B.crown||t===B.leaf||t===B.moss||gate&&t===B.jade)||w.get(x,y-1,z))continue
      let span=0
      while(y-span>F+2&&span<7&&!w.get(x,y-1-span,z))span++
      if(span>=2)w.decor.push({kind:'creeper',x:x+.45,y:y+1,z:z+.48,scale:span*(.4+.6*hash(z,x,1))})
      break
    }
  }
}
