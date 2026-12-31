import {B} from './world.js'
import {hash} from './core.js'

// Walk-through buildings. Structural parts are editable blocks. Small fittings
// are drawn in the supporting chunk and disappear if the support is removed.
export function building(g,x,z,y,a,b,floors,name='',style='timber',accent=B.rust){
  const {w,put,box,ladder,prop,sign,loot}=g
  const warm=style==='timber',adobe=style==='adobe',city=style==='city'
  const industrial=!city&&!adobe&&!warm
  const wall=warm?[B.plank,B.wall,B.brick,B.wood][(x+z)%4]:adobe?B.wall:city?B.carbon:B.steel
  const beam=warm?B.bark:adobe?B.brown:B.trim,deck=warm||adobe?B.plank:B.slab
  const X=x-a,U=x+a,Z=z-b,V=z+b,top=y+5*floors
  const line=(j,t)=>{
    box(X,j,Z,U,j,Z,t);box(X,j,V,U,j,V,t)
    box(X,j,Z,X,j,V,t);box(U,j,Z,U,j,V,t)
  }
  box(X,y,Z,U,top,V,0)
  box(X,y-1,Z,U,y-1,V,deck)
  for(let l=0;l<floors;l++){
    const k=y+l*5
    for(let d=0;d<4;d++)line(k+d,d===3?beam:wall)
    box(X,k+4,Z,U,k+4,V,deck)
    for(const K of [Z,V])for(let i=X;i<=U;i++){
      const bay=Math.abs(i-x)
      if(i===X||i===U||bay===2||bay%5===2)box(i,k,K,i,k+3,K,beam)
      else if(bay>2||l>0&&bay<=1){
        box(i,k+1,K,i,k+2,K,city&&hash(i,k,K)<.55?B.cyan:B.glass)
        if((i-X)%3===1)put(i,k+2,K,warm||adobe?B.lamp:accent)
        if(warm)g.obj('sill',i+.5,k+1,K+(K===V?.99:.01))
      }
    }
    for(const I of [X,U])for(let j=Z+1;j<V;j++){
      const bay=j-Z
      if(bay%4===0)box(I,k,j,I,k+3,j,beam)
      else if(bay%4!==3)box(I,k+1,j,I,k+2,j,bay%4===1&&warm?B.lamp:B.glass)
    }
    if(l===0){
      for(const K of [V,Z])box(x-1,k,K,x+1,k+2,K,0)
      if(industrial||city)box(X,k,z-1,X,k+2,z+1,0)
    }
    // Stairs switch banks at each landing. Keep two clear cells above each tread.
    if(l<floors-1||!warm){
      const s=l%2?-1:1,right=U-1-(l%2)*2
      for(let j=0;j<5;j++){
        const K=z+2*s-j*s
        box(right-1,k,K,right,k+j,K,deck)
        box(right-1,k+j+1,K,right,k+j+3,K,0)
      }
    }
    if(!industrial){
      box(X+2,k,z-1,X+2,k,z+1,B.wood)
      const lodging=l>0||name==='INN'||name==='HOTEL'
      prop(city&&l===0?'terminal':'table',X+4,z,k,.89)
      if(lodging)prop('bunk',X+2,Z+4,k,.94)
      if(warm||adobe){
        prop('shelf',x-3,V-1,k,.92)
        if(!l&&['INN','TEA','BAKERY'].includes(name)){
          prop('chandelier',x,z,k+5,.92)
          prop('counter',U-3,V-2,k,.88)
        }
      }
      if(city){
        if(!l||l%3===0)prop('terminal',X+4,V-2,k)
        if(l%3===2)prop('shelf',x-3,V-1,k)
        if(l>0&&a>=7&&b>=6){
          // Screens separate sleeping alcoves from the two-way stair hall.
          box(X+1,k,Z+5,x-3,k+2,Z+5,l%2?B.teal:B.cyan)
          box(X+2,k+1,Z+5,x-4,k+1,Z+5,B.glass)
        }
      }
      if(warm){
        box(X+1,k,Z+1,X+2,k+3,Z+1,B.brick)
        put(X+2,k,Z+2,B.lamp);prop('hearth',X+2,Z+2,k+1);prop('barrel',X+1,V-2,k)
        prop('barrel',X+2,V-2,k)
      }else if(city)prop('kiosk',X+2,V-2,k)
      if(l>0||name==='INN')box(X+1,k+1,z+2,X+3,k+1,z+2,B.plank)
    }else{
      if(name==='CANTEEN'||name==='SHIFT B'){
        prop(name==='CANTEEN'?'table':'bunk',X+3,z-2,k,.9)
        prop(name==='CANTEEN'?'counter':'bunk',X+3,z+2,k)
      }else{
        prop('terminal',X+3,z-2,k)
        prop('compressor',U-4,Z+2,k,.95)
        prop('shelf',x-2,V-1,k)
      }
      for(const j of [Z+1,V-2]){
        box(X+1,k,j,X+3,k+1,j+1,B.crate)
        put(X+1,k+2,j,B.supply)
      }
      box(U-3,k,V-2,U-1,k+1,V-1,B.cyan);put(U-2,k+2,V-1,B.lamp)
    }
    put(x,k+3,z,B.lamp);put(x,k+4,z,B.trim)
    if(l===0&&name==='INN')put(x,k+2,z,B.gold)
    if(l&&l%2&&a>5){
      box(x-3,k-1,V+1,x+3,k-1,V+2,deck)
      box(x-3,k,V+2,x+3,k,V+2,beam)
      box(x,k,V,x,k+2,V,0)
    }
  }
  if(warm){
    // Gables, rafter ends, alternating slate and ceramic eaves and snow cornices.
    const tile=(x+z)%3?B.roof:B.slate
    for(let i=-a-1;i<=a+1;i++){
      const h=top+Math.floor((a+1-Math.abs(i))*(a>7?.64:.87))
      for(const K of [Z,V])box(x+i,top,K,x+i,h,K,Math.abs(i)%3?wall:beam)
      box(x+i,h,Z-1,x+i,h,V+1,tile)
      for(let j=Z-1;j<=V+1;j++){
        put(x+i,h+1,j,B.snow)
        if(hash(i,x,j)<.13&&Math.abs(i)>a-2)put(x+i,h+2,j,B.snow)
      }
      if(Math.abs(i)>a-3)prop('icicle',x+i,V+1,h+1)
    }
    box(X+1,y,Z+1,X+1,top+5,Z+1,B.brick)
    prop('smoke',X+1,Z+1,top+6)
    if(a>5)box(x,top,V,x,top+1,V,B.lamp)
    ladder(x-2,V+1,y,5*floors+1+Math.floor((a-1)*(a>7?.64:.87)))
    if((x+z)%3===0)loot('supply',x,z,top+Math.floor((a+1)*(a>7?.64:.87))+2)
  }else{
    for(let j=X;j<=U;j++)if(j!==U-1&&j!==U-2){put(j,top,V,accent);put(j,top,Z,beam)}
    for(const i of [X,U])box(i,top,Z,i,top,V,beam)
    box(X+1,top,Z+1,X+3,top+1,Z+2,B.grate)
    if(city){
      for(let j=y+4;j<top;j+=10){
        box(X+1,j,V+1,X+2,j+4,V+1,accent);put(X+1,j+1,V+1,B.rune)
        prop('vent',U,z+1,j+1)
      }
      box(X,top+1,Z,X,top+6,Z,B.trim);put(X,top+7,Z,B.signal)
    }
    if((x+z)%2)loot('shield',x,z,top)
  }
  if(name&&warm)sign(x,V,y+3,name,accent,Math.min(a*1.5,Math.max(4,name.length*.94)))
  if(adobe||city||industrial){
    box(x-3,y+3,V+1,x+3,y+3,V+2,accent)
    for(const i of [x-3,x+3])box(i,y,V+2,i,y+2,V+2,beam)
    if(name)sign(x,V+2,y+3,name,accent,5)
  }
}
export function crane(g,x,z,y,h,len,axis=1){
  const {box,put}=g
  for(const a of [-1,1])for(const b of [-1,1])box(x+a,y,z+b,x+a,y+h,z+b,B.yellow)
  for(let j=0;j<h;j+=4)box(x-1,y+j,z-1,x+1,y+j,z+1,B.steel)
  box(x-2,y+h-3,z-2,x+2,y+h-1,z+2,B.glass)
  for(let j=-5;j<=len;j++){
    const X=x+j*axis
    box(X,y+h,z-1,X,y+h,z+1,B.yellow)
    put(X,y+h+2,z,B.yellow);put(X,y+h+1,z,j%2?B.steel:B.hazard)
    if(j<-2)box(X,y+h-3,z-1,X,y+h,z+1,B.trim)
  }
  box(x+axis*len,y+5,z,x+axis*len,y+h,z,B.trim)
  put(x+axis*len,y+4,z,B.hazard)
  put(x,y+h+3,z,B.signal)
}
export function boat(g,x,z,y,length,steel=false){
  const {box,put,wire}=g
  const r=steel?6:3
  for(let j=-length;j<=length;j++){
    const a=Math.min(r,1+length-Math.abs(j))
    box(x-a,y,z+j,x+a,y+1,z+j,steel?B.rust:B.wood)
    for(const i of [-a,a])put(x+i,y+2,z+j,steel?B.white:B.roof)
  }
  box(x-r+1,y+2,z,x+r-1,y+4,z+4,B.wall)
  box(x-r+1,y+3,z,x+r-1,y+3,z,B.glass)
  box(x-r,y+5,z-1,x+r,y+5,z+5,steel?B.steel:B.snow)
  box(x,y+2,z-2,x,y+12,z-2,B.bark)
  box(x,y+11,z-2,x+3,y+12,z-2,B.carpet)
  wire(x,z-2,y+12,x,z-length,y+1)
}
