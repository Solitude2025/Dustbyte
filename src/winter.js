import {building,crane,boat} from './buildings.js'
import {B} from './world.js'
import {hash,mix} from './core.js'
import {ridge,ramp,noise} from './landscape.js'
const {abs,min,max,round,hypot,sin}=Math
const river=z=>160+22*sin((z-141)/36)+5*sin(z/17)
const ice=z=>24+round(max(0,118-z)*.18)
const bank=z=>10+2*sin(z/9)+32*ramp(220,293,z)
const houses=[
 [106,170,30,8,6,2,'INN'],[129,178,30,6,5,1,'BAKERY'],[91,149,32,6,7,2,'POST'],
 [98,193,31,7,5,1,''],[76,176,37,5,7,2,''],[65,142,42,7,5,1,''],
 [84,113,41,6,6,2,''],[110,126,34,7,5,1,'BANK'],[131,116,31,5,5,2,''],
 [109,216,31,7,6,2,'CUSTOMS'],[149,229,28,8,5,1,'DOCK'],[128,247,27,6,7,1,'FISH'],
 [89,249,35,8,5,2,''],[66,225,40,5,5,1,''],[47,195,49,6,5,1,''],
 [198,149,30,6,6,2,'TEA'],[216,174,33,7,5,1,''],[222,141,36,6,5,2,''],
 [204,112,36,7,5,2,''],[183,92,40,6,6,1,''],[255,138,46,6,6,2,''],
 [239,195,37,6,5,1,'MILL'],[219,221,30,9,6,1,'LUMBER'],[253,249,35,5,6,1,''],
 [278,206,51,5,4,1,''],[58,81,54,6,6,1,''],[119,72,41,5,4,1,''],
 [214,59,56,6,5,1,''],[268,86,64,5,5,1,''],[55,276,54,6,4,1,'']
]
export function winter(g){
  const {w,at,ground,put,box,grade,pad,road,tunnel,disc,post,prop,wire,crate,dock,mission,floorAt,roads,ladder,loot}=g
  const {snow,slate,plank,wood,frozen,ice:blue}=B
  ground((x,z)=>{
    const d=abs(x-river(z))-bank(z)+noise(x,z,8)*1.8,h=ice(z)
    const flank=abs(x-155),n=ridge(x,z,8)
    const edge=max(ramp(87,1,z),ramp(91,156,flank),.8*ramp(255,325,z))
    const peaks=26+53*abs(ridge(x,z,21))+(1-n)*18
    const base=6+max(0,d-34)*.16+edge*peaks+max(0,133-z)*.08+8*n
    const rise=base*ramp(-2,15,d)
    if(d<0)return [h,frozen,blue,2]
    const rock=rise>27+16*n&&noise(x,z,11)>.21
    return [min(131,h+rise),rock?slate:snow,slate,rock?1:2]
  })
  // A secondary branch cuts into the west bank below the cloth market.
  for(let x=67;x<=167;x++)for(let z=134;z<=165;z++){
    const d=abs(z-150-6*sin(x/14))+.17*max(0,96-x)
    if(d<5)grade(x,z,24,frozen)
    else if(d<9)grade(x,z,round(mix(24,floorAt(x,z),ramp(5,9,d))),snow)
  }
  const walk=(p,b=3)=>road(p,b,slate,B.basalt,5)
  walk([[54,282,51],[89,265,35],[109,243,30],[123,227,28],[135,207,30],[144,186,30],[144,162,30]])
  walk([[42,185,50],[68,187,39],[92,182,32],[115,188,30],[144,186,30],[162,184,30]])
  walk([[55,96,50],[82,101,46],[105,108,39],[119,118,32],[120,143,30],[142,141,30]])
  walk([[25,143,65],[50,129,50],[73,131,42],[100,138,34],[120,143,30]])
  walk([[67,187,39],[59,206,43],[72,237,39],[109,243,30]],2)
  walk([[94,182,32],[84,163,32],[84,151,30],[81,129,41]],2)
  walk([[115,188,30],[117,162,30]],2)
  walk([[103,108,39],[98,84,45],[101,67,51],[90,42,56]])
  walk([[46,54,71],[72,76,52],[98,84,45],[123,88,36]])
  walk([[148,88,36],[171,101,38],[197,99,40],[226,81,51],[243,61,60],[262,46,67]])
  walk([[164,136,30],[191,135,31],[213,126,36],[238,124,41],[274,114,52],[293,88,69]])
  walk([[191,135,31],[189,111,37],[197,99,40]])
  walk([[190,184,30],[205,185,31],[228,184,35],[248,169,41],[273,161,49],[292,148,63]])
  walk([[206,185,31],[210,158,32],[213,126,36]])
  walk([[204,185,31],[205,207,29],[214,234,28],[237,237,32],[263,225,41],[290,197,59]])
  walk([[267,281,50],[238,261,36],[214,234,28]],2)
  walk([[246,170,41],[251,207,39],[237,237,32]],2)
  pad(127,139,30,17,8,slate,slate,4)
  pad(101,53,53,24,21,slate,slate,7)
  pad(123,222,29,13,9,plank,slate,5)
  for(const [x,z,y,a,b] of houses)pad(x,z,y,a+2,b+2,snow,slate,6)
  // Each crossing has a clear navigation channel; only piers meet the river.
  function bridge(x,z,y,len,axis,type){
    const p=(i,j,k,t)=>put(x+(axis?k:i),y+j,z+(axis?i:k),t)
    const mat=type===0?B.limestone:type===1?wood:slate
    const b=type===2?2:3
    for(let i=-len;i<=len;i++){
      const rise=type===2?0:round(2*(1-(i/len)**2))
      for(let k=-b;k<=b;k++){
        p(i,rise-1,k,type===1?plank:mat)
        if(abs(k)===b&&abs(i)<len-1){
          p(i,rise,k,mat)
          if(i%7===0){p(i,rise+1,k,wood);p(i,rise+2,k,B.lamp);p(i,rise+3,k,snow)}
        }
        if(abs(i)>len-3)for(let j=-7;j<rise-1;j++)p(i,j,k,mat)
        if(abs(i)===len-6&&abs(k)>=b-1)for(let j=-12;j<rise-1;j++)p(i,j,k,mat)
        if(abs(k)===b&&type!==2)for(let j=0;j<round(3*(i/len)**2);j++)p(i,rise-2-j,k,mat)
      }
    }
  }
  bridge(175,184,30,17,false,0);bridge(153,136,30,16,false,1)
  bridge(135,88,36,16,false,2);bridge(118,155,30,11,true,1);bridge(144,145,30,12,true,2)
  tunnel([[172,201,24],[153,201,24],[129,200,24],[114,203,24],[101,195,24],[97,174,24],[97,154,24]],2,slate)
  tunnel([[126,200,24],[126,215,22],[126,228,22],[141,247,24]],2,plank)
  tunnel([[163,143,24],[180,141,24],[195,128,24],[203,109,27],[184,87,29],[139,76,32]],2,blue,blue)
  tunnel([[101,94,42],[101,76,42],[101,57,42],[121,50,42],[139,45,39]],2,slate)
  box(96,42,50,106,48,59,0)
  for(let j=0;j<11;j++){box(98,42+j,57-j,100,56,57-j,0);box(98,41,57-j,100,41+j,57-j,slate)}
  loot('upgrade',103,53,42);loot('upgrade',126,220,22);loot('crystal',194,129,24)
  // Two alternatives for the approach were surveyed before dressing the town.
  for(const h of houses)building(g,...h)
  // The clock is mounted on a stair tower above a vaulted public arcade.
  for(let j=0;j<30;j++){
    const a=j<6?6:j===6||j===24?6:5
    for(let i=-a;i<=a;i++)for(const s of [-1,1]){
      const t=abs(i)===a?B.basalt:j%6===5?B.gold:abs(i)===2&&j%6>0?B.lamp:slate
      if(j>=5||abs(i)>2){put(127+i,30+j,133+a*s,t);put(127+a*s,30+j,133+i,t)}
    }
  }
  for(let j=0;j<12;j++)disc(127,133,60+j,max(0,6-round(j*.53)),j===11?B.gold:j%4===3?snow:B.roof)
  for(const s of [-1,1])for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)if(hypot(i,j)<4.45){
    const t=hypot(i,j)>3.5?B.gold:(!i&&j>=0||j===0&&i<0)?B.trim:B.lamp
    put(127+i,51+j,133+s*6,t);put(127+s*6,51+j,133+i,t)
  }
  box(123,59,129,131,59,137,slate);ladder(124,131,30,30)
  box(123,60,130,126,63,134,0);loot('upgrade',125,134,60)
  disc(113,141,30,4,B.limestone,3)
  disc(113,141,30,2,frozen)
  post(113,141,31,3,blue,B.gold)
  // Gate court with crenellated parapets, towers and a stair along the curtain.
  for(let i=-21;i<=21;i++)for(const s of [-1,1]){
    const top=61+(i%3===0?0:1)
    if(abs(i)>2||s<0)box(101+i,53,53+18*s,101+i,top,53+18*s,slate)
    else box(101+i,59,71,101+i,top,71,slate)
    if(abs(i)<=18)box(101+s*21,53,53+i,101+s*21,top,53+i,slate)
    if(abs(i)<20)box(101+i,60,53+s*16,101+i,60,53+s*17,B.plank)
  }
  for(let i=0;i<8;i++)box(84+i,53,67,84+i,53+i,68,slate)
  for(const x of [80,122])for(const z of [35,71]){
    for(let y=53;y<71;y++)disc(x,z,y,5,y%6?B.basalt:slate,y===69?0:4)
    for(let j=0;j<9;j++)disc(x,z,71+j,6-round(.65*j),j%3?snow:B.roof)
    const d=z>50?-1:1
    box(x-1,53,min(z,z+5*d),x+1,56,max(z,z+5*d),0)
    ladder(x-1,z,53,17);put(x+2,55,z+4,B.lamp)
  }
  for(const x of [95,107])post(x,72,53,12,B.wood,B.gold)
  wire(95,72,65,107,72,65,true,2)
  building(g,86,46,53,5,5,1,'KEEP')
  for(const [x,z] of [[95,64],[111,64],[106,45],[88,58]])post(x,z,53,4,B.basalt,B.lamp)
  for(const [x,z] of [[114,40],[114,53],[91,61]])crate(x,z,53)
  for(let j=0;j<4;j++){
    box(83,54,57+j*2,83,59,57+j*2,B.roof)
    put(83,57,57+j*2,B.gold)
  }
  post(103,52,42,2,B.wood);crate(96,51,42)
  // Market awnings, work benches and lanterns face the thoroughfare.
  for(const [x,z,c] of [[134,163,B.roof],[134,168,B.teal],[152,176,B.roof],[105,182,B.blue],[118,135,B.roof],[136,138,B.teal],[197,170,B.blue]]){
    const h=floorAt(x,z)
    if(h>38)continue
    for(const i of [-2,2])box(x+i,h-2,z,x+i,h+2,z,wood)
    box(x-2,h,z,x+2,h,z,plank)
    for(let i=-2;i<=2;i++)box(x+i,h+3,z-1,x+i,h+3,z+1,i%2?B.white:c)
    put(x,h+2,z,B.lamp);prop('barrel',x+1,z,h+1)
  }
  for(const [x,z,X,Z] of [[140,175,148,175],[141,191,147,191],[107,141,121,141],[191,158,205,158],[108,234,124,234],[216,184,230,184],[66,178,66,194]]){
    const y=floorAt(x,z),Y=floorAt(X,Z)
    post(x,z,y,5);post(X,Z,Y,5);wire(x,z,y+5,X,Z,Y+5,true,1.3)
  }
  for(const [x,z,a,b] of [[143,252,3,19],[150,246,7,2],[198,253,3,21],[175,262,20,2],[119,266,12,2]]){
    dock(x,z,26,a,b)
    for(const s of [-1,1])post(x+s*a,z+b,26,2)
    crate(x-1,z,26)
  }
  boat(g,165,244,24,10);boat(g,184,280,24,14);boat(g,124,279,24,8)
  crane(g,151,243,26,12,11)
  for(const [x,z] of [[235,205],[67,235],[95,256]])prop('windmill',x,z,floorAt(x,z),1.5)
  for(let j=0;j<6;j++)box(219+j%3,28+Math.floor(j/3),228,219+j%3,30+Math.floor(j/3),234,wood)
  // Tree stands follow contour and moisture. Clearings stay clear beside paths.
  for(let n=0;n<7600;n++){
    const x=5+Math.floor(g.R()*310),z=5+Math.floor(g.R()*310)
    const y=floorAt(x,z),t=at(x,y-1,z)
    if(t===frozen&&z>240&&g.R()<.15&&abs(x-river(z))>bank(z)-10)disc(x,z,y,1,snow)
    if(t!==snow||y>=88||roads[x+320*z])continue
    if(g.R()<.46)prop(g.R()<.75?'tuft':'stone',x,z,y,.4+g.R())
    const cluster=noise(x,z,19,57)
    if(cluster<-.35||g.R()>.21+cluster*.15)continue
    let free=true
    for(let i=-4;i<=4;i+=2)for(let k=-4;k<=4;k+=2)if(roads[x+i+(z+k)*320]||floorAt(x+i,z+k)>y+5)free=false
    if(free)g.pine(x,z,y,6+Math.floor(g.R()*10))
  }
  for(const [x,z] of [[91,139],[204,162],[75,182],[259,145],[218,180],[49,201],[130,253]]){
    const y=floorAt(x,z)
    for(let i=0;i<9;i++){
      const h=floorAt(x+i,z)
      if(abs(h-y)>2||at(x+i,h-1,z)!==snow)continue
      put(x+i,h,z,i%4?plank:wood)
      if(!(i%4))put(x+i,h+1,z,snow)
    }
  }
  for(let j=0;j<17;j++)prop('track',106+(j%2),177+j,floorAt(106+(j%2),177+j))
  for(const [x,z] of [[103,180],[126,186],[195,157],[87,184],[221,209],[111,225]])prop('sled',x,z,floorAt(x,z))
  // Ice ramps on both banks lead to the culvert, not dead-end ice shelves.
  for(const [x,z,s] of [[165,206,-1],[185,194,1],[141,103,1],[151,130,-1],[178,218,1]]){
    const y=ice(z)
    for(let j=0;j<=9;j++)for(let k=-2;k<=2;k++)grade(x+s*j,z+k,y+round(j*.67),j<3?frozen:plank)
  }
  mission([[144,187,30],[121,171,30],[211,159,32],[109,62,53],[98,38,53]],
    [[142,168,30],[133,181,30],[190,184,30,'heavy'],[211,162,32],[105,64,53],[99,80,46,'drone'],
    [147,201,24],[155,184,30,'drone'],[119,143,30],[144,136,31,'heavy'],[101,58,42],[106,168,30],
    [123,224,29],[225,184,35,'heavy'],[184,140,24],[81,106,45,'drone'],[100,108,39,'heavy'],[200,102,39]],
    [['heal',144,181,30],['supply',189,184,30],['charge',90,50,53],['shield',106,170,30],['supply',210,158,32]],
    [['钟楼',127,135],['霜堡',102,51],['木材港',219,221],['灯市',123,176],['磨坊',239,195],['南埠',123,229]],
    [['码头',123,225,29,2.4],['东岸',197,184,30,-1.5],['冰河',175,204,24],['西支渠',118,155,24,-1.57],['钟楼广场',128,146,30,0,.8],['引水洞',155,201,24,-1.57],
     ['酒馆',106,172,30,-1],['山口',98,84,45,.24,.46],['冰洞',194,129,24,-.7],['内城',106,61,53,2.7,.36],
     ['磨坊',237,186,36,2.8],['木材仓',219,222,30],['石桥',175,184,32,1.6],['山居',75,131,42,-.9],['地窖',103,55,42,-1.1,.2],
     ['港口',143,257,26,1.4],['猎屋',278,207,51,3],['雪原',263,225,41,-1.9],['城楼',87,69,61,2.4],['市场',141,174,30,-.75],['林村',246,170,41,2.8],['西郊',68,186,39,-1.5]])
}
