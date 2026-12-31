import {B} from './world.js'
import {along,ramp,ridge,noise} from './landscape.js'
import {hash} from './core.js'
const {hypot,cos,sin,abs,round,min,max,floor}=Math
export function emerald(g){
  const {w,at,ground,box,put,road,pad,path,tunnel,post,prop,wire,crate,disc,ladder,loot,mission,floorAt,R,roads}=g
  const {moss,ivy,rune,jade,bark,lawn,slate,crown,gold,limestone}=B
  const channel=z=>148+32*sin(z*.032)+13*sin(z*.064)
  const stone=(x,y,z)=>hash(x,y,z)<.16?ivy:hash(z,x,y)<.29?slate:moss
  ground((x,z)=>{
    const n=ridge(x,z,15),d=abs(x-channel(z))+n*6
    const gorge=hypot((x-144)*.81,z-118)
    const inlet=hypot(x-188,(z-68)*1.6)
    const delta=min(d-8-4*sin(z*.081),gorge-32,inlet-17)
    const cliff=ramp(85,68,z)*.86+ramp(59,3,min(x,z,319-x,319-z))
    const ridgeH=14*ramp(12,73,d)+max(0,18*n)+cliff*(28+n*20)
    const drop=ramp(81,74,z)*24
    const h=20+drop+max(-7,min(1,(gorge-18)/2))+ramp(-3,10,delta)*(7+n*5+ridgeH)
    return [min(114,h),delta<1?slate:n<-.31?moss:lawn,stone,2]
  })
  w.water=23;w.sea={height:23,coast:0x188b7b}
  const trail=p=>road(p,3,moss,slate,4)
  trail([[169,304,33],[158,270,28],[148,243,29],[147,211,27],[130,196,27],[111,177,28],[92,140,33],[77,122,37],[79,91,43],[105,66,57],[146,44,61]])
  trail([[163,269,29],[185,251,31],[211,224,32],[234,196,36],[235,159,41],[218,135,39],[203,111,37],[214,83,47],[243,62,64]])
  trail([[74,260,34],[102,242,32],[128,217,28],[147,211,27],[171,205,28]])
  trail([[98,158,31],[67,166,38],[48,189,45],[63,216,39],[102,242,32]])
  trail([[218,134,39],[251,113,54],[276,138,55],[267,172,48],[238,195,36]])
  trail([[144,42,61],[167,38,59],[189,54,55],[216,73,53]])
  trail([[174,204,28],[202,191,31],[234,196,36]])
  // Catch basin. The river undercuts the cliff at the lip of the upper reservoir.
  for(let x=158;x<=204;x++)for(let z=56;z<108;z++){
    const d=hypot(x-182,(z-71)*.72)
    if(z<83&&d<16)g.grade(x,z,47,slate)
    else if(z>=83&&abs(x-181)<10)g.grade(x,z,19,slate)
  }
  box(171,22,106,189,65,116,0)
  w.sea.upper=[182,70,16,49]
  w.machines.push({kind:'falls',x:181,y:49,z:83,end:23})
  tunnel([[180,92,23],[181,78,23],[184,59,23],[161,58,23],[131,82,24],[119,113,23]],3,slate,rune)
  box(156,23,52,175,32,67,0)
  for(const x of [157,173])for(const z of [53,66])post(x,z,23,8,jade,rune)
  disc(165,59,23,4,jade);disc(165,59,24,2,gold);put(165,25,59,rune)
  loot('upgrade',165,60,25)
  function pillar(x,z,y,h,r=1){
    for(let j=0;j<h;j++)disc(x,z,y+j,j===0||j===h-1?r+1:r,j%6===5?gold:stone(x,y+j,z))
    put(x,y+h-3,z+r,rune)
    if(h>8)prop('creeper',x,z+r,y+h,4)
  }
  function temple(x,z,y,n,a){
    pad(x,z,y,a+4,a+6,moss,slate,6)
    for(let j=0;j<n;j++){
      const b=a-j*2,h=y+j*5
      box(x-b,h,z-b,x+b,h+4,z+b,moss)
      box(x-b+1,h,z-b+1,x+b-1,h+3,z+b-1,0)
      for(let i=-b;i<=b;i++){
        for(const s of [-1,1]){
          for(let k=0;k<4;k++)put(x+i,h+k,z+s*b,abs(i)%5===0?jade:stone(x+i,h+k,z))
          put(x+i,h+4,z+s*b,i%3?slate:gold)
          put(x+s*b,h+3,z+i,i%4?ivy:rune)
        }
      }
      box(x-2,h,z-b,x+2,h+3,z+b,0);box(x-b,h,z-1,x+b,h+2,z+1,0)
      for(const i of [-1,1])for(const k of [-1,1]){
        pillar(x+i*(b-3),z+k*(b-3),h,4)
        put(x+i*3,h+2,z+b,rune)
      }
      // Exterior wraparound flights with side landings.
      for(let k=0;k<5;k++)for(const s of [-1,1]){
        box(x+s*(b-2)-1,h,z+b+4-k,x+s*(b-2)+1,h+k,z+b+4-k,limestone)
      }
      ladder(x+b-1,z+2,h,5)
      if(j===0){
        box(x+4,h,z-3,x+7,h+1,z-3,B.bark);put(x+7,h+2,z-3,B.crown)
        for(let i=0;i<6;i++)prop('fern',x-5+i,z-6,h,.8)
      }
    }
    const t=y+n*5
    for(let j=0;j<5;j++)disc(x,z,t+j,6-j,j===4?rune:jade)
    loot('upgrade',x,z+3,t+4)
  }
  temple(141,226,29,3,13);temple(68,130,37,2,10);temple(238,175,41,3,12)
  temple(141,46,61,2,11)
  // The old causeway has lost its parapets in the middle.
  function span(x,X,z,y){
    box(x,y-2,z-2,X,y-1,z+2,slate)
    for(let i=x;i<=X;i++){
      put(i,y-1,z,hash(i,y,z)<.2?gold:moss)
      if(i%13===0)for(const s of [-2,2]){
        const h=w.surface(i,z+s,y-3)
        if(h<y-3)box(i,h,z+s,i,y-2,z+s,ivy)
        if(i%26===0)post(i,z+s,y,2,jade,rune)
      }
    }
  }
  span(82,214,128,38)
  for(let k=0;k<9;k++){
    box(86,29,137-k,89,29+k,137-k,moss)
    box(203,29,137-k,206,29+k,137-k,moss)
  }
  for(const x of [102,118,157,172,193])pillar(x,125,38,x===157?3:8)
  for(const x of [128,154])for(const z of [105,116])pillar(x,z,17,5)
  for(const [x,z] of [[48,182],[67,227],[116,273],[251,214],[262,123],[107,78],[199,266],[209,108]]){
    const y=floorAt(x,z)
    for(let i=-1;i<=1;i++)pillar(x+5*i,z,y-3,5+floor(R()*9))
    prop('fern',x,z+2,floorAt(x,z+2))
  }
  function banyan(x,z,h,r){
    const y=floorAt(x,z),top=y+h
    if(y+h+7>=125)return
    for(let j=-2;j<=h;j++)disc(x,z,y+j,j<3?r+1:r,bark)
    for(let k=0;k<5;k++){
      const a=k*1.256+R()*.48,X=x+round(cos(a)*h*.32),Z=z+round(sin(a)*h*.32)
      const Y=top-floor(R()*5)
      along([[x,z,y+floor(h*.49)],[X,Z,Y]],(i,k,j)=>box(i-1,j-1,k-1,i+1,j+1,k+1,bark))
      if(r>1)along([[x,z,y+6],[X,Z,y-1]],(i,k,j)=>box(i,j-2,k,i,j+1,k,bark))
      for(let j=-2;j<=2;j++)disc(X,Z,Y+j,Math.max(1,r+3-abs(j)),j===2&&R()<.45?B.leaf:crown)
      prop('creeper',X+2,Z,Y-1,4+R()*8)
      if(r>1)box(X-2,Y-9,Z,X-2,Y,Z,B.vine)
    }
  }
  for(let j=0;j<10800;j++){
    const x=10+floor(R()*300),z=10+floor(R()*300),y=floorAt(x,z)
    if(![lawn,ivy,moss].includes(at(x,y-1,z))||roads[x+z*320]||y<=23)continue
    const n=noise(x,z,28,58)
    if(j<2600&&n>-.47&&R()<.18){
      if(![-6,0,6].some(i=>[-6,0,6].some(k=>roads[x+i+320*(z+k)])))banyan(x,z,10+floor(R()*14),R()<.29?2:1)
    }else{
      const p=R()
      prop(p<.045?'fungus':p<.08?'flower':p<.17?'fern':'frond',x,z,y,.43+R()*1.32)
    }
  }
  for(const [x,z] of [[111,193],[147,162],[187,154],[209,127]]){
    box(x-1,w.surface(x,z,40)-1,z-1,x+1,57,z+1,bark)
    for(let j=0;j<5;j++)disc(x,z,58+j,8-j,j===4?B.leaf:crown)
    box(x-4,51,z-4,x+4,51,z+4,B.plank)
    ladder(x,z+3,w.surface(x,z+3,42),52-w.surface(x,z+3,42))
  }
  g.path([[111,193,52],[147,162,52],[187,154,52],[209,127,52]],1,B.plank)
  for(const [x,z] of [[111,193],[147,162],[187,154],[209,127]])box(x+2,52,z-1,x+3,56,z+4,0)
  loot('upgrade',148,164,52)
  // Wet shoulders and small pockets of understory along broken paving.
  for(let z=3;z<317;z++)for(let x=3;x<317;x++){
    const k=x+z*320,y=floorAt(x,z)
    if(y<23||![lawn,ivy,moss].includes(at(x,y-1,z)))continue
    const edge=roads[k]&&(!roads[k+1]||!roads[k-1]||!roads[k+320]||!roads[k-320])
    const grove=noise(x,z,6,101)>.36
    const t=hash(x,43,z)
    if(edge&&t<.56)prop(t<.09?'flower':t<.32?'fern':'frond',x,z,y,.51+t*1.48)
    else if(grove&&!roads[k]&&t<.12)prop('frond',x,z,y,1.12+7*t)
  }
  for(const [x,z] of [[145,252],[73,169],[256,143],[180,212],[211,89]])crate(x,z,floorAt(x,z))
  mission([[149,251,29],[141,226,29],[68,130,37],[238,175,41],[141,46,61]],
    [[147,239,29],[130,226,29,'heavy'],[137,233,29],[115,179,28],[73,130,37],[68,139,37,'heavy'],[98,128,38],[144,128,38,'drone'],[206,128,38],[225,172,41,'heavy'],[239,183,41],[187,154,52,'drone'],[166,65,23],[171,38,59],[141,50,61],[91,98,44,'drone'],[209,223,32]],
    [['shield',146,229,29],['supply',108,128,38],['heal',173,62,23],['charge',233,178,41],['supply',143,53,61]],
    [['南坛',141,226],['母树',147,162],['石梁',143,128],['源泉',181,83],['西殿',68,130],['东殿',238,175],['日台',141,46]],
    [['石梁',135,128,38,.65],['祭坛',165,65,23,0,.24],['水帘',181,90,23,0,.56],['西殿',68,135,37,-.3],['南坛',141,232,29,0,.2],['古井',119,111,23,1],['东殿',234,175,41,1.5],['林缘',74,260,34,1.6],['谷口',158,270,28,-.5],['日台',141,53,61,3.1],
    ['崖壁',267,172,48,-1.7],['林冠',149,162,52,1.5],['残柱',107,128,38,-1.57],['南坡',211,224,32,-.75],['西岭',48,189,45,1.3],['湿地',111,177,28,.8],['峡口',251,113,54,-1.9],['北坡',214,83,47,-1.3],['石窟',181,78,23,2.9],['树海',102,242,32,.85],['上游',167,38,59,2.7],['老林',234,196,36,0,.34]],-.35)
}
