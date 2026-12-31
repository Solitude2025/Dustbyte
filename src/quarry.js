import {B} from './world.js'
import {building,crane} from './buildings.js'
import {along,ridge,noise,ramp} from './landscape.js'
const {sin,cos,abs,round,min,max,atan2,hypot,PI,floor}=Math
export function quarry(g){
  const {w,ground,put,box,post,prop,pad,road,tunnel,disc,wire,crate,ladder,loot,floorAt,mission,R}=g
  const {trim,steel,hazard,grate,rust,signal,yellow,basalt}=B
  const rx=125,rz=142
  const bowl=(a,d,y)=>[round(rx+d*1.06*cos(a)),round(rz+d*.89*sin(a)),y]
  const ore=(x,y,z)=>y%13<=1?B.brown:y%11===4?B.light:y%8===1?B.red:B.mesa
  ground((x,z)=>{
    const a=atan2(z-rz,x-rx),n=ridge(x,z,18)
    const d=hypot((x-rx)/1.06,(z-rz)/.89)+4*sin(a*3)+n*7
    const rim=ramp(38,0,min(x,z,287-x,287-z))
    const h=16+min(6,max(0,floor((d-10)/15)))*9+round(ramp(97,119,d)*(3*n+rim*(29+n*27)))
    return [h,d>105?B.dirt:d<18?basalt:B.brown,ore,1]
  })
  const spiral=Array.from({length:115},(_,j)=>bowl(1.52+j*.088,19+j*.81,16+round(j*54/114)))
  road(spiral,4,B.asphalt,B.brown,4)
  const haul=p=>road(p,4,B.asphalt,B.red,5)
  haul([[127,142,16],spiral[0]])
  haul([[166,240,70],[140,248,70],[92,242,70],[47,225,70],[25,201,70],[16,146,70],[25,87,70],[66,49,70],[121,35,70],[170,43,70],[208,67,70],[239,92,70],[248,147,70],[230,208,70],[194,233,70],[166,240,70]])
  haul([spiral.at(-1),[139,32,70]])
  haul([[236,83,70],[259,69,77],[275,46,84]])
  haul([[167,245,70],[197,266,73],[246,253,78]])
  const plants=[
    [76,228,72,10,6,2,'SHIFT B'],[111,256,70,8,6,1,'COAL'],[154,259,70,6,6,2,'CANTEEN'],
    [210,243,72,9,5,1,'RIG 7'],[251,204,70,8,9,1,'SILO'],[266,154,72,9,6,2,'POWER'],
    [229,126,70,10,8,2,'SMELTER'],[220,87,70,8,6,1,'ORE'],[237,53,78,9,5,1,''],
    [161,29,70,7,6,2,'OPS'],[95,39,70,6,5,1,''],[39,66,71,7,6,2,'LAB'],[33,134,70,7,6,1,'']]
  for(const [x,z,y,a,b] of plants)pad(x,z,y,a+3,b+3,B.slab,B.brown,6)
  for(const h of plants)building(g,...h,'plant',h[0]%2?B.yellow:B.cyan)
  // Return haul tunnel, caches and a stair cut along the west seam.
  tunnel([[125,149,16],[96,170,19],[67,157,27],[41,148,35],[31,124,44],[32,99,57],[33,76,70]],3,grate)
  tunnel([[134,137,16],[159,117,20],[185,111,31],[217,147,40],[222,176,53],[217,212,70]],3,steel)
  box(175,29,92,187,34,107,0);box(180,29,103,184,34,113,0)
  box(180,29,104,184,33,104,B.brick);put(182,30,105,B.charge);put(178,32,92,B.lamp)
  loot('upgrade',180,99,29)
  for(const [x,z,h] of [[217,110,43],[227,106,59],[238,107,34],[259,173,27]]){
    pad(x,z,70,4,4,B.trim)
    for(let j=0;j<h;j++)disc(x,z,70+j,j<7?4:3,j>h-4||j%11===0?B.white:rust)
    disc(x,z,70+h,3,trim);put(x,70+h,z,signal)
    prop('smoke',x,z,71+h)
  }
  for(const x of [218,229,240]){
    box(x-4,70,139,x+4,80,145,steel)
    box(x-3,71,145,x+3,75,145,B.lamp)
    box(x-3,71,146,x+3,72,146,B.signal)
    for(let i=-3;i<=3;i+=2)box(x+i,70,146,x+i,76,146,trim)
    w.machines.push({kind:'forge',x,y:73,z:147})
  }
  crane(g,38,175,70,34,40)
  crane(g,194,61,70,21,28,-1)
  // Ore conveyor and parallel service catwalk. Gantries transfer the load to benches.
  for(let x=21;x<=249;x++){
    box(x,68,149,x,69,157,steel)
    box(x,70,151,x,70,153,x%6?trim:hazard)
    put(x,70,149,grate)
    if(!(x%17)){
      for(const z of [149,157])box(x,w.surface(x,z,67)-1,z,x,74,z,yellow)
      box(x,75,149,x,75,157,trim);put(x,74,154,B.lamp)
      if(x%34===0)ladder(x,158,w.surface(x,158,67),70-w.surface(x,158,67))
    }
  }
  w.machines.push({kind:'cart',x:31,y:71,z:152,end:205})
  w.machines.push({kind:'ore',x:43,y:71,z:152,end:190})
  // Bucket wheel excavator on crawler treads. A service arm reaches the next bench.
  pad(122,134,16,10,6,basalt)
  for(const z of [130,138])box(112,16,z,133,18,z+2,trim)
  box(113,19,131,132,21,139,yellow)
  box(114,22,131,120,26,136,steel);box(114,24,131,120,25,136,B.glass)
  for(let j=0;j<32;j++){
    const y=21+round(j*.53)
    box(123+j,y,134,123+j,y+1,137,yellow)
    put(123+j,y+2,135,j%3?trim:hazard)
  }
  w.machines.push({kind:'wheel',x:154,y:38,z:139,r:10})
  for(const [x,z] of spiral.filter((_,i)=>i%6===0)){
    const y=floorAt(x,z)
    post(x,z,y,3,steel,signal)
    if(y<66&&R()<.6)crate(x+1,z+1,floorAt(x+1,z+1))
  }
  for(const [x,z] of [[48,222],[137,240],[203,223],[257,136],[176,42],[74,45],[33,92]]){
    const h=floorAt(x,z)
    post(x,z,h,6,yellow);post(x+11,z,h,6,yellow);wire(x,z,h+6,x+11,z,h+6,true)
    box(x+3,h-1,z+2,x+8,h+1,z+5,rust);box(x+7,h+2,z+2,x+8,h+3,z+5,B.glass)
    put(x+2,h,z+2,B.charge)
  }
  for(let i=0;i<900;i++){
    const x=floor(R()*284+2),z=floor(R()*284+2),y=floorAt(x,z)
    if(g.at(x,y-1,z)===B.brown)prop('stone',x,z,y,R()*1.6+.6)
  }
  pad(138,239,70,4,4,steel);pad(123,146,16,4,3,basalt)
  pad(248,134,70,4,4,steel);pad(128,36,70,5,4,B.slab)
  // Connect the floor and both mouths even when the underlying seam steps up.
  road([[122,145,16],[126,157,16],spiral[0]],2,B.asphalt,basalt,1)
  // Replacement ramps straddle the drainage cut and the laboratory apron.
  function steps(x,z,y,X,Z,Y){
    along([[x,z,y],[X,Z,Y]],(a,b,h)=>{
      box(a-1,h,b-1,a+1,h+4,b+1,0)
      box(a-1,h-2,b-1,a+1,h-1,b+1,grate)
    })
  }
  steps(121,161,16,99,156,22)
  steps(28,144,57,29,111,62)
  steps(174,231,70,164,210,49)
  steps(164,210,49,143,207,49)
  // Loading pads at changes of grade. Each has a blastable equipment bay.
  for(const j of [21,36,47,63,79,101]){
    const [x,z,h]=spiral[j]
    const a=atan2(z-rz,x-rx)
    const X=x+round(8*cos(a)),Z=z+round(8*sin(a))
    pad(X,Z,h,4,3,steel,B.brown,2)
    crate(X-2,Z-1,h);put(X+2,h,Z,B.charge)
    post(X+3,Z+2,h,4,trim,signal)
    for(let i=0;i<3;i++)prop('barrel',X-1+i,Z+2,h)
  }
  // A shift change shortcut: cut into the high benches, trestles over the low ones.
  const incline=(x,z,y,X,Z,Y)=>{
    const n=Math.abs(Z-z)
    for(let i=0;i<=n;i++){
      const j=z+Math.sign(Z-z)*i,h=round(y+(Y-y)*i/n),a=round(x+(X-x)*i/n)
      for(let dx=-2;dx<=2;dx++){
        const px=a+dx,f=w.surface(px,j,h-2)
        if(f<h-2&&i%8===0&&Math.abs(dx)===2)box(px,f,j,px,h-2,j,yellow)
        box(px,h-2,j,px,h-1,j,Math.abs(dx)===2?yellow:grate)
        box(px,h,j,px,h+3,j,0)
      }
      if(i%12===6){
        box(a-2,h,j,a-2,h+3,j,steel);put(a-2,h+3,j,B.lamp)
        box(a+2,h,j,a+2,h+1,j,hazard)
      }
    }
  }
  // The south landing is offset from the beacon crater. The steel run survives a blast on A.
  incline(146,207,49,128,158,16)
  for(let x=139;x<=148;x++){
    box(x,46,205,x,48,209,steel)
    box(x,49,205,x,52,209,0)
  }
  incline(128,158,16,124,150,16)
  incline(117,148,16,102,91,60)
  incline(102,91,60,119,36,70)
  pad(138,208,49,3,3,steel)
  const stops=spiral.filter((_,i)=>i%13===5)
  mission([[152,243,70],[138,208,49],[123,146,16],[248,134,70],[128,36,70]],
    [[116,245,70],[160,237,70,'drone'],[124,143,16],[131,149,16,'heavy'],[223,155,70],[95,155,70,'drone'],[248,140,70],[244,129,70,'heavy'],[155,155,70],[97,170,19],[218,91,70],[109,42,70,'drone'],...stops.map(([x,z,y],i)=>[x+2,z,y,i%3?'walker':'drone'])],
    [['heal',124,145,16],['shield',52,155,70],['supply',230,127,70],['charge',228,196,70],['upgrade',168,155,70]],
    [['斗轮',129,135],['炉区',232,130],['南宿舍',93,246],['矿轨',63,153],['调度台',158,34],['试验井',183,102]],
    [['坑底',123,150,16,.4,.26],['南井',96,170,19,-1.9],['东井',185,111,31,2.5],['矿轨',136,155,70,1.6],['吊臂',27,175,null,-1.5,.55],
     ['车间',229,129,70],['食堂',154,259,70,3],['宿舍',76,227,72,-1],['西崖',25,201,70,1.2],['装配线',53,155,70,1.4],['炉口',241,155,70,-.4,.28],['北岗',128,36,70,3],['机房',266,154,72,2.9],['南环',194,233,70,-.6],
     ...stops.map(([x,z,y],i)=>['盘山道'+i,x-1,z,y,atan2(rx-x,z-rz),-.12])])
}
