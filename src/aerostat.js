import {B} from './world.js'
import {along} from './landscape.js'
import {building,crane} from './buildings.js'
import {hash} from './core.js'
const {abs,round,min,max,hypot}=Math
export function aerostat(g){
  const {w,box,put,post,wire,crate,prop,disc,ladder,loot,mission}=g
  const {trim,steel,grate,signal,lamp,hazard,yellow,cyan,teal,white}=B
  w.voidY=34
  // The columns disappear into the cloud layer. Service shells and braces can
  // be cut independently; each pod has multiple routes to an anchored core.
  const pods=[
    [114,202,78,36,26],[61,151,87,25,26],[123,127,93,31,28],
    [193,168,75,26,29],[195,80,103,31,33],[101,51,112,32,24],
    [36,72,69,17,21],[208,221,62,17,16],[137,166,57,23,12],
    [44,217,99,17,17],[147,30,122,13,13],[229,119,86,14,13]]
  for(const [x,z,y,a,b] of pods){
    for(let i=-a;i<=a;i++)for(let k=-b;k<=b;k++){
      const d=min(a-abs(i),b-abs(k),a+b-abs(i)-abs(k)-round(min(a,b)*.39))
      if(d<0)continue
      const j=y-3-min(10,round(d*.67))
      box(x+i,j,z+k,x+i,y-2,z+k,d<2?steel:trim)
      const stripe=abs(i)===5||abs(k)===4
      put(x+i,y-1,z+k,d===0?hazard:d===2?trim:stripe?yellow:abs(k)<4?grate:steel)
      if(d===1&&abs(i)>6&&abs(k)>6)put(x+i,y,z+k,(abs(i+k)%7===0)?lamp:trim)
    }
    for(const s of [-1,1]){
      const X=x+s*round(a*.45)
      box(X-1,1,z-1,X+1,y-4,z+1,trim)
      for(let j=0;j<19;j++)disc(X,z,y-8-j,j<12?7:5,j===16?B.rune:j%4?steel:cyan)
      for(const k of [-1,1])post(x+s*(a-6),z+k*(b-6),y,4,trim,signal)
    }
    crate(x+7,z-8,y)
    post(x-6,z+6,y,4,trim,B.rune)
  }

  function bridge(points,b=2,c=grate){
    along(points,(x,z,h,j,k)=>{
      const across=abs(points[k][0]-points[k-1][0])>abs(points[k][1]-points[k-1][1])
      for(let a=-b;a<=b;a++){
        const X=x+(across?0:a),Z=z+(across?a:0)
        box(X,h,Z,X,h+3,Z,0)
        box(X,h-2,Z,X,h-1,Z,abs(a)===b?(j%7?trim:yellow):c)
        if(abs(a)===b&&j%9===4)put(X,h,Z,signal)
      }
    })
  }
  bridge([[109,195,78],[109,181,78],[109,149,93],[109,127,93]],4)
  bridge([[86,202,78],[61,186,82],[61,169,87],[61,150,87]])
  bridge([[61,151,87],[76,151,87],[100,127,93],[128,127,93]],3)
  bridge([[123,127,93],[123,104,93],[101,71,112],[101,46,112]],3)
  bridge([[123,127,93],[147,127,93],[177,94,103],[199,80,103]],4)
  bridge([[138,202,78],[164,202,78],[187,174,75],[193,168,75]],3)
  bridge([[193,168,75],[193,144,75],[193,106,103],[193,80,103]],3)
  bridge([[101,51,112],[131,51,112],[164,67,103],[195,67,103]],3)
  bridge([[57,138,87],[40,111,72],[36,72,69]])
  bridge([[36,72,69],[61,51,87],[91,51,112]])
  bridge([[208,221,62],[208,206,67],[208,196,75],[211,184,75]])
  bridge([[137,166,57],[159,166,57],[184,166,75]])
  bridge([[137,166,57],[127,181,68],[127,193,78]])
  bridge([[44,217,99],[61,217,99],[84,200,78]])
  bridge([[147,30,122],[130,30,122],[117,47,112]])
  bridge([[229,119,86],[229,97,90],[214,80,103]])
  bridge([[229,119,86],[229,142,86],[207,161,75]])
  // Lower maintenance deck. A suspended pipe traces the underside of the line.
  bridge([[137,166,57],[102,166,57],[61,166,68]],2,steel)
  ladder(61,166,68,19);ladder(138,160,57,36)
  for(let i=0;i<3;i++)along([[120+i,197,67],[120+i,150,67],[150+i,120,72],[183+i,85,82]],(x,z,y)=>{
    box(x,y-2,z,x,y,z+1,i===1?B.rust:steel)
    if(z%13===0)box(x,y,z,x,75,z,trim)
  })
  const halls=[
    [94,215,78,8,6,2,'GATE'],[136,212,78,7,7,1,'FREIGHT'],[51,139,87,7,6,2,'A-01'],
    [66,162,87,6,5,1,'TOOLS'],[136,112,93,9,6,3,'CORE'],[132,142,93,7,6,1,'PRESS'],
    [183,156,75,7,6,1,'PUMP'],[199,184,75,7,5,2,'GAS'],[177,66,103,7,6,2,'LAB'],
    [206,99,103,7,7,1,'FAN'],[86,41,112,7,5,3,'CONTROL'],[115,61,112,7,5,1,'HQ'],
    [35,63,69,6,5,1,'S1'],[45,222,99,6,5,1,'S2'],[210,228,62,6,4,1,'S3']]
  for(const v of halls)building(g,...v,'plant',v[0]%2?cyan:yellow)
  for(const [x,z,y,h] of [[210,65,103,42],[185,94,103,33],[49,163,87,24],[120,111,93,41],[186,181,75,29],[100,64,112,34]]){
    for(let j=0;j<h;j++){
      const a=round(5+2*(1-Math.sin(j/h*3.14)))
      disc(x,z,y+j,a,j%9===0?white:j>h-4?cyan:steel,a-1)
    }
    disc(x,z,y+h-1,7,grate)
    prop('smoke',x,z,y+h)
    box(x,y+14,z+4,x,y+14,z+6,trim)
    w.machines.push({kind:'fan',x,y:y+14,z:z+7.2,r:5})
    ladder(x+3,z+8,y,h)
  }
  for(const [x,z,y] of [[124,135,93],[57,160,87],[190,161,75],[118,208,78]]){
    box(x-2,y,z-2,x+2,y+2,z+2,trim);put(x,y+2,z+2,B.charge)
    w.machines.push({kind:'arm',x,y:y+3,z})
  }
  crane(g,85,193,78,25,22,-1);crane(g,148,129,93,26,20)
  for(let x=53;x<=206;x++){
    box(x,122,137,x,123,139,trim)
    put(x,124,138,x%9?grate:B.rune)
    if([55,103,143,204].includes(x))box(x,69,137,x+1,122,138,yellow)
  }
  w.machines.push({kind:'cart',x:54,y:125,z:138,end:150})
  for(const [x,z,y] of [[104,213,78],[70,141,87],[136,169,57],[216,87,103],[127,50,112]]){
    post(x,z,y,6,yellow);post(x+6,z,y,6,yellow);wire(x,z,y+6,x+6,z,y+6,true)
    put(x+1,y,z, B.charge)
  }
  for(const [x,z,y] of [[114,204,78],[61,151,87],[123,127,93],[195,80,103],[101,43,112]]){
    box(x-2,y,z-2,x+2,y+5,z+2,0);box(x-2,y-1,z-2,x+2,y-1,z+2,steel)
  }
  // Cantilevered transfer cabin. Its one insulated busbar carries the load.
  box(114,78,191,114,86,191,steel)
  put(114,79,191,B.charge);put(114,80,191,hazard)
  box(114,85,190,126,86,198,steel)
  box(114,87,190,126,91,198,cyan)
  box(115,87,191,125,90,197,0)
  box(116,88,198,124,89,198,B.glass)
  box(114,87,192,114,89,194,0)
  box(114,92,190,126,92,198,grate)
  put(122,90,194,lamp);crate(123,191,87)
  g.sign(120,198,90,'LIFT',yellow,6)
  put(112,77,193,B.spring)
  // Two open lift landings, also connected by stairs and the service ladder.
  box(129,57,163,132,100,166,0)
  box(129,56,163,132,56,166,grate)
  box(129,57,162,132,92,162,yellow)
  box(129,92,151,132,92,162,grate)
  w.lift={x:131,z:165,low:57,high:93}
  mission([[114,204,78],[61,151,87],[123,127,93],[195,80,103],[101,43,112]],
    [[111,188,78],[91,201,78,'drone'],[67,151,87],[61,144,87,'heavy'],[112,127,93],[130,127,93,'heavy'],[140,126,93,'drone'],[181,80,103],[199,83,103,'heavy'],[137,168,57],[187,166,75],[208,221,62],[95,51,112,'heavy'],[106,55,112],[124,92,102,'drone'],[190,133,85,'drone']],
    [['upgrade',137,165,57],['upgrade',45,222,99],['supply',61,156,87],['shield',195,172,75],['heal',192,80,103],['charge',36,76,69]],
    [['南码头',114,201],['装配岛',61,151],['主炉',123,127],['风塔',195,80],['气站',193,168],['调度',99,47],['下层',137,166]],
    [['装配',61,156,87],['泵房',183,157,75,2.9],['冷却',195,80,103,.85,.36],['仓库',136,214,78,-.5],['主炉',123,127,93,0,.45],['东桥',193,135,null,0,.52],['控制',86,41,112,3],['下层',137,166,57,1.57],['桥下',112,166,57,-1.5],['塔岛',54,217,99,1.7],
    ['货运',208,221,62,-.7],['东哨',229,119,86,-1.6],['高地',147,30,122,3],['维修',36,74,69,2.8],['东站',194,168,75,-1.3],['吊装',86,202,78,-.15,.55],['北桥',145,58,null,1.98],['通廊',109,158,null,0,.3],['生产',135,142,93,2.9],['调度',101,43,112,2.5],['东廊',166,200,null,.4],['南岸',115,222,78,0,.26]])
}
