import {B} from './world.js'
import {building,boat,crane} from './buildings.js'
import {noise,ridge,ramp,along} from './landscape.js'
import {hash} from './core.js'
const {abs,sin,max,round,min}=Math
export function harbour(g){
  const {w,put,box,pad,road,tunnel,prop,wire,crate,post,disc,ladder,sign,ground,floorAt,mission,loot}=g
  const {steel,carbon,asphalt,trim,teal,signal,rune,lamp,grate}=B
  const coast=z=>z<93?229+13*sin(z*.07):z<172?207:z<224?221:195
  ground((x,z)=>{
    const cliff=max(ramp(67,0,x),ramp(214,256,z)*ramp(154,82,x))
    const d=coast(z)-x
    if(d<0)return [13+noise(x,z,18)*2,B.basalt,B.slate]
    return [25+cliff*(22+ridge(x,z,3)*15)+max(0,72-z)*.055+noise(x,z,23)*1.4,asphalt,carbon]
  })
  w.water=25;w.sea={height:17,coast:0x124866}
  const avenue=(p,b=4)=>road(p,b,asphalt,carbon,3)
  avenue([[130,245,26],[128,205,25],[128,157,25],[128,93,25],[128,46,26],[128,19,28]],7)
  avenue([[34,213,36],[66,206,25],[108,191,25],[128,191,25],[164,203,25],[208,208,25]])
  avenue([[26,132,39],[57,132,27],[94,134,25],[126,134,25],[168,134,25],[197,134,25]],5)
  avenue([[29,60,41],[48,78,32],[97,78,25],[128,78,25],[188,78,25],[211,87,25]])
  avenue([[78,237,32],[80,188,25],[80,114,25],[79,57,27],[57,35,31]])
  avenue([[173,238,26],[174,186,25],[178,133,25],[174,82,25],[176,31,28]])
  avenue([[29,223,41],[42,176,33],[43,105,34],[29,60,41]],3)
  avenue([[40,167,34],[78,163,25],[114,164,25],[128,164,25],[177,164,25],[195,164,25]],3)
  for(const [x,z,a,b,h] of [[123,33,26,15,28],[192,115,12,19,25],[198,187,21,14,24],[196,216,21,13,24],[129,138,17,10,25]])pad(x,z,h,a,b,asphalt,steel,3)
  // Old residential alleys give way to stacked mixed-use blocks on the rail side.
  const blocks=[
   [22,91,41,7,9,7,'LUX'],[57,93,30,8,7,5,'NOVA'],[61,119,26,10,7,3,'RAMEN'],
   [27,152,39,8,9,5,''],[60,146,27,10,8,2,'24H'],[55,187,30,9,8,4,'HOTEL'],
   [28,190,40,7,6,2,''],[48,231,37,9,7,5,''],[72,218,28,8,5,2,'INN'],
   [91,178,25,6,7,4,'NO.8'],[107,175,25,6,8,7,'PIXEL'],[98,150,25,11,7,3,'MART'],
   [99,119,25,12,7,6,'CLUB'],[98,90,25,10,6,5,'Koi'],[94,52,28,10,14,9,'KITE'],
   [72,20,31,8,10,14,''],[32,33,40,12,10,11,''],[44,57,35,8,9,3,'BIKE'],
   [106,209,25,9,7,2,'TEA'],[102,234,28,10,8,6,''],[150,222,25,9,10,8,''],
   [156,182,25,10,9,5,'ION'],[158,150,25,9,7,2,'BAR'],[157,116,25,10,6,7,'NORTH'],
   [151,91,25,9,6,4,'MALL'],[155,57,27,8,11,12,'BAY'],[159,19,28,9,8,8,''],
   [194,38,29,9,9,10,'DOCK'],[218,65,28,8,7,5,''],[195,92,25,8,5,3,'FERRY'],
   [192,153,25,9,7,1,'P03'],[190,237,25,8,6,2,'P05']]
  for(const [x,z,y,a,b] of blocks)pad(x,z,y,a+1,b+1,asphalt,steel,3)
  for(const v of blocks){
    const [x,z,y,a,b,l]=v,c=[B.teal,B.rust,B.blue,B.signal,B.panel][(x+z)%5]
    building(g,...v,x>=190&&z>=150?'plant':'city',c)
    if(l>2){
      ladder(x+a-1,z+b+1,y,l*5+1)
      for(let j=0;j<l;j++){
        const h=y+j*5+2
        put(x-a,h,z+2,B.rune)
        if(j%3===1)sign(x,z+b,h,['K12','NEON','H-4','MOON'][x%4],j%2?B.cyan:B.roof,a)
      }
    }
  }
  // Subway below the storm drains, four stair entrances in different blocks.
  tunnel([[49,126,14],[80,126,14],[117,126,14],[162,126,14],[194,126,14]],4,steel,rune)
  tunnel([[115,54,14],[115,112,14],[115,163,14],[115,216,14]],3,B.slab)
  for(const [x,z,s] of [[116,181,1],[83,108,1],[179,112,1],[116,91,-1]]){
    tunnel([[x,z+s*14,14],[x,z===108||z===112?126:z+s*18,14]],2,steel)
    for(let j=0;j<=11;j++){
      const k=z+s*j
      box(x-1,25-j,k,x+1,27,k,0);box(x-1,13,k,x+1,24-j,k,steel)
      for(const i of [-2,2])put(x+i,25,k,j%4?trim:rune)
    }
    post(x-2,z,25,3,steel,rune);sign(x-2,z,28,'METRO',teal,4)

  }
  box(95,14,120,142,19,132,0)
  for(let x=95;x<=142;x++){
    put(x,13,123,yellowLine(x));put(x,13,129,yellowLine(x))
    if(x%8===1)for(const z of [121,131]){
      box(x,14,z,x,19,z,trim);put(x,18,z,lamp)
      prop('kiosk',x+2,z,14)
    }
  }
  function yellowLine(x){return x%5?B.yellow:B.trim}
  // Sky station: feet at 40, trains run on the central raised pair of rails.
  for(let x=0;x<256;x++){
    box(x,38,99,x,39,107,steel)
    for(const z of [102,104])put(x,40,z,trim)
    if(!(x%17)){
      for(const z of [100,106])box(x,min(24,w.surface(x,z,37)-1),z,x,38,z,trim)
      box(x,37,99,x,37,107,B.cyan);put(x,38,107,rune)
    }
  }
  for(const x of [69,182]){
    for(let j=0;j<15;j++){
      box(x-1,24,84+j,x+1,25+j,84+j,steel)
      put(x+1,25+j,84+j,B.yellow)
    }
    for(const k of [97,109])box(x-5,39,k-2,x+5,39,k+2,grate)
    for(const k of [96,110])for(const i of [-4,4])post(x+i,k,40,4,trim,rune)
  }
  for(const [x,X,z,y] of [[99,157,118,45],[105,154,177,40],[58,99,148,35],[57,99,92,40]]){
    box(x,y-1,z-2,X,y-1,z+2,steel)
    for(const k of [z-2,z+2])box(x,y,k,X,y,k,B.glass)
    box(x,y,z-1,X,y+2,z+1,0)
    for(let i=x;i<=X;i+=6)put(i,y-1,z,lamp)
  }
  // Rain market follows the tram avenue. Gaps align with building entrances.
  for(const [x,z,l] of [[118,174,2],[139,162,3],[114,148,2],[142,126,2],[68,157,2],[169,182,2],[185,74,3]]){
    for(let j=0;j<l;j++){
      const X=x+j*5,c=[B.roof,B.teal,B.yellow][(x+j)%3],h=floorAt(X,z)
      if(h>30)continue
      box(X-2,h+3,z-1,X+2,h+3,z+2,c)
      for(const i of [-2,2])box(X+i,h,z,X+i,h+3,z,trim)
      box(X-1,h,z,X+1,h,z,B.plank)
      put(X,h+2,z,lamp);prop('kiosk',X+1,z-1,h)
      sign(X,z+2,h+3,['TEA','UDON','OPEN','WOK'][(x+j)%4],c,4)
    }
  }
  for(const z of [198,169,142,81,64]){
    for(const x of [118,138])post(x,z,25,6,trim,rune)
    wire(118,z,31,138,z,31,true,1.8)
  }
  for(let z=27;z<232;z+=5)for(const x of [124,132])if(g.at(x,24,z)===asphalt)box(x,24,z,x,24,z+1,B.slab)
  for(const [x,z,y,c] of [[188,176,24,B.blue],[201,181,24,B.rust],[182,193,24,teal],[211,194,24,signal],[201,223,24,B.yellow],[192,215,24,steel],[202,181,28,teal]]){
    box(x,y,z,x+10,y+3,z+4,c)
    for(let j=0;j<=10;j+=2)box(x+j,y,z+4,x+j,y+3,z+4,trim)
    box(x+1,y,z+1,x+10,y+2,z+3,0)
    put(x+1,y+1,z+1,lamp)
  }

  boat(g,234,154,17,29,true);crane(g,204,163,24,28,31);crane(g,214,212,24,19,19)
  // Tide gauges, pilings and the mooring lights mark the edge of the working port.
  for(const z of [99,107,121,133,151,164,170]){
    box(207,10,z,208,25,z+1,trim);put(207,26,z,rune)
    for(let j=17;j<24;j+=2)put(208,j,z,B.yellow)
  }
  // The pier bears the gangway. Two tide stairs lead back up from the basin.
  for(let x=206;x<=228;x++){
    const h=24-min(6,Math.floor((x-206)/3))
    box(x,h,141,x,h,143,grate)
    if((x-206)%3===0&&x<228)box(x-1,h,141,x,h,143,steel)
    if((x-206)%5===0){put(x,h+1,141,teal);put(x,h+2,141,rune)}
  }
  for(const z of [113,158]){
    for(let i=0;i<15;i++)box(207+i,9,z,207+i,max(11,24-i),z+2,steel)
    post(208,z+2,24,4,trim,lamp)
  }
  box(228,19,141,228,19,143,0)
  for(const [x,z,c] of [[231,166,teal],[236,167,B.rust],[236,174,signal],[231,135,B.blue]]){
    box(x-1,19,z-3,x+1,21,z+3,c)
    for(const i of [-2,2])box(x-1,22,z+i,x+1,22,z+i,trim)
  }
  loot('upgrade',233,172,19)
  for(const [x,z] of [[121,33],[135,33],[105,138],[148,133],[89,163],[203,198],[78,85]])crate(x,z,floorAt(x,z))
  loot('upgrade',108,127,14);loot('upgrade',91,178,45)
  mission([[128,188,25],[95,134,25],[172,106,40],[200,190,24],[128,31,28]],
    [[125,164,25],[102,165,25],[177,169,25,'heavy'],[84,143,25],[98,133,25],[113,148,25,'drone'],[112,126,14],[130,128,14,'heavy'],[98,106,40],[151,106,40,'heavy'],[177,106,40],[190,190,24],[202,195,24],[128,85,25,'drone'],[127,41,28,'heavy'],[113,181,25],[142,117,45,'drone']],
    [['heal',113,131,14],['shield',177,106,40],['charge',158,150,25],['supply',204,188,24],['crystal',112,177,40]],
    [['日轮',128,29],['列车站',69,101],['夜市',127,163],['内港',211,181],['西里',45,153],['地铁',116,126]],
    [['夜市',128,160,25,1],['西里',42,175,33,.57],['楼顶',91,178,45,1.58],['内港',205,189,24,.65],['街口',128,134,25,0,.14],['地铁',112,126,14,1.57],['公寓',98,151,25,-.7],['空廊',126,177,40,0],['电站',128,32,28,0,.62],['货柜',202,183,24,1.57],['码头',191,174,null,1.27],['餐街',126,176,25,-.67],['街巷',80,157,25,.1],['南城',130,245,26,0,.32],['高架',162,106,40,-1.57],['东站',182,98,40,2.6],['北街',128,57,null,.12,.39],['商场',151,92,25,2.9],['旧城',29,60,41,2.1],['旅店',55,187,30,-.55],['仓库',192,153,25,3.1],['下穿',115,151,14],['货轮',234,142,19,2.88,.16]])
}
