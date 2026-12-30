import {defaults} from './lighting-options.js'
import {REBUILD} from './progression.js'
export const PI = Math.PI, TAU = 2*PI
export const clamp = (a,lo,hi)=>Math.max(lo,Math.min(hi,a))
export const approach = (a,b,d)=>a<b?Math.min(a+d,b):Math.max(a-d,b)
export const mix = (a,b,t)=>a+(b-a)*t
export const damp = (a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt))
export const dist = (p,q)=>Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)
export const flat = (p,q)=>Math.hypot(q.x-p.x,q.z-p.z)
export const point = (x=0,y=0,z=0)=>({x,y,z})
export const plus = (p,d,n=1)=>point(p.x+d.x*n,p.y+d.y*n,p.z+d.z*n)
export function normalized(x,y,z){
  const a = Math.hypot(x,y,z)||1
  return point(x/a,y/a,z/a)
}
export const direction = (yaw,pitch)=>point(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
export const toward = (p,q)=>normalized(q.x-p.x,q.y-p.y,q.z-p.z)
export const wrap = (v)=>Math.atan2(Math.sin(v),Math.cos(v))
export function rand(seed) {
  let a=seed>>>0
  const next=()=>{
    a=(a+0x6d2b79f5)>>>0
    let t=Math.imul(a^(a>>>15),1|a)
    t=(t+Math.imul(t^(t>>>7),61|t))^t
    return ((t^(t>>>14))>>>0)/4294967296
  }
  next.state=()=>a
  return next
}
export function hash(x,y,z) {
  let a=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1442695041)|0
  a=Math.imul(a^(a>>>13),1274126177)
  return ((a^(a>>>16))>>>0)/4294967296
}
// Slab intersection. Directions are normalized so the returned parameter is a distance.
export function castBox(o,d,x,y,z,w,h,l,limit=Infinity) {
  let lo=0,hi=limit
  for(let i=0;i<3;i++){
    const u=i===0?o.x-x:i===1?o.y-y:o.z-z
    const v=i===0?d.x:i===1?d.y:d.z
    const k=i===0?w:i===1?h:l
    if (Math.abs(v)<1e-9) {if(Math.abs(u)>k)return Infinity;continue}
    const n=(-k-u)/v,f=(k-u)/v
    lo=Math.max(lo,Math.min(n,f));hi=Math.min(hi,Math.max(n,f))
    if(lo>hi) return Infinity
  }
  return lo
}
export const MODES = [
  {name:'信标突袭',desc:'摧毁三座信标，再前往北侧停机坪撤离。',icon:'beacon'},
  {name:'无尽生存',desc:'守卫逐波增强。每 '+REBUILD+' 波重构，随机迎战一名首领。',icon:'wave'},
  {name:'自由沙盒',desc:'自由飞行，无限建造与弹药，可随时召唤机械守卫。',icon:'cube'}
]
export const LEVELS=['休闲','标准','极限']
export const REGIONS=['赤岩峡谷','落日矿场','月光盆地','空白场地','翡翠遗城','空中工厂','霜桥水城']
export const ARENAS=[0,1,2,4,5,6]
export const BUILD_MAPS=[...ARENAS,3]
export const BRUSHES=['单块','平台 3×3','墙壁 5×3','柱子 1×5']
export const SAVED_EDITS=32768
const keyNames={
  ShiftLeft:'左 Shift',ShiftRight:'右 Shift',Space:'空格',ControlLeft:'左 Ctrl',ControlRight:'右 Ctrl',
  AltLeft:'左 Alt',AltRight:'右 Alt',Tab:'Tab',CapsLock:'大写锁定',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
  Backspace:'退格',Escape:'Esc',Enter:'回车',BracketRight:']',BracketLeft:'[',Backquote:'~',Slash:'/',Backslash:'\\',
  Minus:'-',Equal:'=',Comma:',',Period:'.',Semicolon:';',Quote:'’'
}
export const keyName=(code,settings)=>{const k=settings?.bindings?.[code]||code;return keyNames[k]||({BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Minus:'-',Equal:'='})[k]||k.replace(/^Key|^Digit/,'')}
export const movementLabel=(s,sep='')=>['KeyW','KeyA','KeyS','KeyD'].map(k=>keyName(k,s)).join(sep)
export const SETTINGS={
  ...defaults,
  volume:60, music:20, sens:50, fov:74, detail:1, shake:1, invert:false, radar:true,
  compass:true, fps:false, numbers:true, hints:true, cross:0, touch:false, bindings:{},
  blade:0,immersive:true,rawMouse:true,fragments:2,fluid:true
}
export const ACTIONS=[
  ['前进','KeyW'],['后退','KeyS'],['左移','KeyA'],['右移','KeyD'],
  ['跳跃 / 二段跳','Space'],['持续疾跑','ShiftLeft'],['下蹲 / 滑铲','KeyC'],['闪避','KeyQ'],
  ['换能 / 切换材料','KeyR'],['快速投雷','KeyG'],['修复','KeyH'],['近战破拆','KeyJ'],['检视装备','KeyF'],['切换刀型','KeyO'],
  ['建造 / 返回','KeyB'],['地图','KeyM'],['强化','KeyU'],['飞行 / 下降用下蹲','KeyV'],
  ['召唤守卫','KeyT'],['标记位置','KeyZ'],['上次装备','KeyX'],['照明','KeyL'],
  ['建材选择','KeyE'],['沙盒笔刷','KeyY'],['蓝图取点 / 取消','KeyN'],['沙盒蓝图库','KeyK'],
  ['瞄准 / 回收','KeyI'],['分解器','Digit7'],['构筑器','Digit8']
]
export const STRIKES=[
  {duration:.34,impact:.111,damage:98},
  {duration:.79,impact:.30,damage:224}
]
export const BLADES=[
  {name:'赤焰 · 爪子刀',color:0xff4938,edge:0xffc448,move:'环指回旋'},
  {name:'幻蝶 · 蝴蝶刀',color:0xaa52ff,edge:0xff83dd,move:'翻柄开合'},
  {name:'极光 · 激光剑',color:0x00daef,edge:0x9cffff,move:'拔剑聚能'},
  {name:'双星 · 双刀',color:0x1af09d,edge:0xcaff56,move:'交叉反握'}
]
// Display order is independent of saved weapon IDs.
export const HOTBAR=[0,1,6,7,2,3,4,5]
export const GEAR=[
  {name:'脉冲步枪',id:'pulse',mag:30,stock:180,fire:.103,reload:1.38,damage:24,terrain:33,spread:.01,zoom:1.52,shade:0x6bfffb,icon:'pulse'},
  {name:'裂隙霰射器',id:'burst',mag:8,stock:48,fire:.59,reload:1.65,damage:17,terrain:39,spread:.106,pellets:10,zoom:1.25,shade:0xffbf56,icon:'burst'},
  {name:'离子长弓',id:'rail',mag:6,stock:36,fire:.77,reload:1.86,damage:145,terrain:176,spread:0,zoom:3.45,shade:0x89efff,icon:'rail'},
  {name:'熔核发射器',id:'nova',mag:4,stock:20,fire:.75,reload:2.1,damage:156,terrain:110,spread:0,zoom:1.27,shade:0xff7745,icon:'nova'},
  {name:'分解器',id:'dig',fire:.135,damage:39,terrain:999,range:6.5,zoom:1,shade:0xf9ce55,icon:'dig'},
  {name:'构筑器',id:'build',fire:.18,zoom:1,shade:0x45f7a1,icon:'cube'},
  {name:'战术刀',id:'blade',fire:STRIKES[0].duration,damage:STRIKES[0].damage,terrain:180,range:3.85,zoom:1,shade:0x56ffff,icon:'blade'},
  {name:'脉冲手雷',id:'grenade',speed:18,fuse:1.65,fire:.85,damage:147,zoom:1,shade:0xffb32b,icon:'orb'}
]
export const TRAITS=[
  {name:'过载电容',desc:'伤害倍率',icon:'bolt'},
  {name:'复合护盾',desc:'护盾上限',icon:'shield'},
  {name:'回收模组',desc:'换能耗时',icon:'ammo'},
  {name:'矢量推进',desc:'闪避冷却',icon:'jump'}
]
export const BODY=.32, HEIGHT=1.78, EYE=1.57, LOW=.94, STEP=1/90
export const eq=(a,b)=>Math.abs(a-b)<1e-5

