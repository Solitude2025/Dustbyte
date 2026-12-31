import {B} from './world.js'
import {building} from './buildings.js'
import {ridge,noise,ramp} from './landscape.js'
import {hash} from './core.js'
const {abs,min,max,sin,cos,round,hypot,floor}=Math
const wash=z=>157+36*sin((z-100)/50)+12*sin(z/23)
const base=z=>19+round((297-z)*.043)
export function frontier(g){
  const {ground,box,put,pad,grade,road,tunnel,prop,floorAt,post,sign,wire,crate,disc,ladder,mission,roads,R,loot,w}=g
  const {red,mesa,sand,dirt,wood,brown,light,plank}=B
  const bands=[brown,red,red,mesa,mesa,light,mesa,red,red,brown,brown,red,light]
  function strata(x,y,z){return bands[Math.floor((y+4+3*sin(.038*x+.018*z)+2*sin(z*.05))*.51)%bands.length]}
  ground((x,z)=>{
    const n=ridge(x,z,7),d=abs(x-wash(z))+12*n
    const fork=abs(x-74-21*cos(z/38))+9*n
    const bench=19*ramp(23,48,d)+22*ramp(62,74,d+14*n)+19*ramp(91,98,d)
    const rim=ramp(41,-5,min(x,z,319-x,319-z))
    const h=base(z)+bench*(.27+.73*ramp(4,22,fork))+rim*24+max(0,n)*26*ramp(21,49,d)
    const rock=d>29&&fork>11&&noise(x,z,18,51)<.23
    const y=min(116,h+3*n+sin(z*.33+x*.13)*1.32)
    return [y,rock?strata(x,y,z):sand,strata,rock?1:2]
  })
  const track=(p,b=3)=>road(p,b,dirt,mesa,6)
  const bed=Array.from({length:35},(_,i)=>{const z=7+i*9;return [round(wash(z)),z,base(z)]})
  road(bed,5,sand,mesa,6)
  track([[187,279,21],[171,251,21],[175,223,22],[160,200,24],[161,180,27],[164,159,30],[158,137,31],[156,119,27]])
  track([[171,251,21],[142,242,26],[116,221,33],[102,203,39],[95,176,43],[89,150,49],[72,134,53],[56,102,62],[66,65,54]])
  track([[100,201,39],[128,193,31],[160,200,24],[192,199,23],[221,187,27],[249,171,42],[275,148,53],[288,108,65]])
  track([[138,232,28],[141,211,29],[132,188,31],[136,160,36],[118,141,41],[98,130,44],[87,107,39],[92,80,36]])
  track([[150,100,27],[130,84,28],[113,74,29],[117,42,32],[126,22,39]])
  track([[171,118,31],[202,120,46],[241,109,53],[252,89,57],[248,62,64],[215,42,62]])
  track([[229,244,29],[242,223,32],[246,191,37],[249,171,42],[244,143,49],[241,109,53]],2)
  track([[95,176,43],[64,180,38],[51,209,42],[72,251,35],[89,276,42]],2)
  // Dust runners cut a low contraband route through the ridge behind the inn.
  tunnel([[100,202,39],[93,201,40],[88,197,41],[82,197,39]],2,dirt)
  tunnel([[95,203,40],[91,211,42],[92,217,40],[96,222,36]],1,plank)
  for(const [x,z,h] of [[88,197,41],[94,201,40],[98,202,39]]){
    for(const s of [-2,2])box(x,h,z+s,x,h+2,z+s,wood)
    box(x,h+3,z-2,x,h+3,z+2,wood);put(x,h+3,z,B.lamp)
  }
  box(89,41,190,94,44,195,0)
  box(88,41,194,91,44,195,B.brick)
  put(89,41,196,B.charge);put(92,44,191,B.lamp)
  loot('upgrade',92,191,41)
  // Before the railway closed, the west spur ran through the two sandstone fins.
  tunnel([[139,245,25],[126,243,26],[92,236,29],[64,219,32],[59,190,34],[64,176,37]],3,dirt)
  tunnel([[146,141,30],[133,134,30],[105,123,29],[72,110,30],[64,94,34],[81,79,36]],2,plank)
  tunnel([[214,225,23],[228,211,25],[235,185,26],[223,163,28],[193,160,26]],3,sand)
  for(const [x,z,h,a] of [[39,88,29,7],[83,223,21,6],[257,263,33,8],[207,80,35,8],[175,53,28,5],[121,168,15,5],[280,191,20,6],[30,264,25,6],[96,46,25,4],[155,270,12,4]]){
    const y=floorAt(x,z)
    for(let j=-8;j<h&&j+y<122;j++){
      const r=round(a*(1-.5*j/h)+sin(j*.8)*.66)
      disc(x+round(2*sin(j*.15)),z,y+j,r,strata(x,y+j,z))
    }
  }
  function arch(x,z,y,span,h){
    for(let j=-span;j<=span;j++)for(let k=-4;k<=4;k++){
      const f=j/span
      const low=y+round(h*Math.sqrt(max(0,1-(f*1.24)**2)))+floor(noise(j,k,3)*1.5)
      const high=y+h+6-round(f*f*7+abs(k)*.7)
      for(let i=low===y||abs(f)>.79?y-7:low;i<high;i++)put(x+j,i,z+k,strata(x+j,i,z))
    }
  }
  arch(193,246,22,24,23);arch(143,98,26,21,19);arch(64,191,36,14,14)
  const town=[
    [143,216,29,7,5,2,'SALOON'],[159,213,26,5,5,1,'GUNS'],[119,204,34,6,5,1,'MAIL'],
    [142,180,31,7,6,2,'BANK'],[167,190,25,5,5,1,'INN'],[117,173,38,5,6,1,''],
    [105,154,44,7,5,1,'MINE'],[91,139,49,6,5,2,'FORT'],[63,121,55,7,5,1,''],
    [59,66,56,5,5,1,''],[242,157,44,9,6,1,'DEPOT'],[261,133,51,6,5,1,''],
    [235,101,55,6,5,2,''],[128,61,30,5,5,1,'WELL'],[67,239,34,5,5,1,''],
    [230,258,29,7,6,1,''],[269,226,48,5,4,1,''],[195,44,58,7,6,1,'']]
  for(const [x,z,y,a,b] of town)pad(x,z,y,a+2,b+2,sand,red,5)
  for(const v of town)building(g,...v,'adobe',v[0]%2?B.rust:B.cyan)
  // An elevated timber truss, walkable maintenance strip and uncoupled wagons.
  for(let x=73;x<=264;x++){
    const z=117,y=47
    box(x,y,z-3,x,y+6,z+3,0)
    box(x,y-2,z-3,x,y-1,z+3,x%3?wood:plank)
    for(const k of [-1,1])put(x,y,z+k,B.steel)
    if(x%11===0)for(const k of [-3,3]){
      box(x,g.w.surface(x,z+k,y-3)-1,z+k,x,y,z+k,wood)
      for(let j=1;j<6;j++)put(x+j,y-2-j,z+k,wood)
    }
    if(x%23===0)post(x,z+3,y,3)
  }
  for(const x of [106,121,205,215,229]){
    box(x,48,115,x+8,50,119,B.rust)
    box(x+1,49,116,x+7,50,118,0);box(x+4,49,115,x+5,50,119,0)
    for(const i of [x+1,x+7])for(const z of [115,119])put(i,47,z,B.trim)
    put(x+6,49,117,B.supply)
  }
  for(let i=0;i<18;i++)box(179+i,28,120,179+i,29+i,122,wood)
  for(let i=0;i<10;i++)box(88-i,37,118,88-i,37+i,121,plank)
  for(const [x,z] of [[151,202],[110,181],[230,149],[73,145],[196,276],[211,71]]){
    const y=floorAt(x,z)
    if(x%2)prop('windmill',x,z,y,1.7)
    else{
      for(const i of [-2,2])for(const j of [-2,2])box(x+i,y-5,z+j,x+i,y+10,z+j,wood)
      for(let j=0;j<7;j++)disc(x,z,y+10+j,4,j%5?B.cyan:B.trim)
      disc(x,z,y+17,3,red);ladder(x,z+5,y,17)
    }
  }
  for(const [x,z,X,Z] of [[139,203,159,203],[154,186,165,186],[87,152,98,151],[232,172,252,175]]){
    const y=floorAt(x,z),Y=floorAt(X,Z)
    post(x,z,y,6);post(X,Z,Y,6);wire(x,z,y+6,X,Z,Y+6,true,2)
  }
  for(const [x,z] of [[89,181],[122,223],[176,222],[212,176],[166,87],[218,113],[132,172],[53,203],[232,202],[135,251]]){
    const y=floorAt(x,z)
    crate(x,z,y);put(x+2,y,z,B.charge)
    prop('barrel',x-1,z,y)
  }
  for(let j=0;j<4900;j++){
    const x=4+floor(R()*311),z=5+floor(R()*309),y=floorAt(x,z)
    if(roads[x+z*320]||atRock(x,z,y)||abs(x-wash(z))<6)continue
    if(R()<.061&&noise(x,z,19,4)>0){
      const h=2+floor(R()*5)
      box(x,y,z,x,y+h,z,B.cactus)
      if(h>3){put(x+1,y+2,z,B.cactus);put(x+1,y+3,z,B.cactus)}
    }else prop(R()<.55?'stone':'tuft',x,z,y,R()+.4)
  }
  function atRock(x,z,y){return ![sand,dirt,mesa,red,light].includes(g.at(x,y-1,z))}
  loot('upgrade',92,236,29);loot('upgrade',225,168,28)
  pad(135,193,31,3,2,dirt,red,3)
  pad(87,146,49,2,2,dirt,red,2)
  box(194,47,115,200,47,119,plank)
  track([[66,224,33],[81,261,37],[89,276,42]],2)
  mission([[102,203,39],[135,193,31],[87,146,49],[197,117,48],[117,42,32]],
    [[157,187,26],[139,195,30,'heavy'],[156,119,27],[99,168,44],[108,117,47,'drone'],[142,217,29],[93,143,49],[186,117,47],[220,117,48,'heavy'],[207,119,47,'drone'],[108,123,29],[127,84,28],[104,63,31],[174,159,27],[197,244,23],[191,199,23,'heavy']],
    [['supply',143,215,29],['charge',115,117,48],['heal',89,150,49],['shield',183,117,48],['supply',130,84,28]],
    [['盐风镇',143,210],['西哨',85,141],['双峰桥',171,117],['矿场',239,157],['断拱',190,246],['北井',120,51],['红石洞',70,211]],
    [['酒馆',143,217,29,-.8],['驿道',160,200,24,2.4],['镇北',141,194,28],['风车',147,200,26,2,.36],['哨所',91,139,49,3],['仓内',242,158,44],['东山',275,148,53,-1.7],['石拱',191,256,null,0,.39],['西洞',92,236,29,-1],['驿站',128,60,30,3],
    ['矿轨',116,117,47,1.5],['桥下',153,123,null,0,.53],['铁路',191,117,47,-1.57],['北拱',145,108,null,0,.41],['东矿道',235,185,26,-.5],['峡口',117,42,32,2.6],['北崖',248,62,64,2.4],['西岗',56,102,62,1.7],['旧矿井',105,123,29,1.2],['废营',64,180,36,2.8],['南岸',229,244,29,-1.57],['荒坡',89,276,42,.9],['走私道',94,201,40,-1.17]],1.13)
}
