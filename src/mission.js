import {BODY,HEIGHT,flat,point} from './core.js'
import {W,H,D,FLOOR,B} from './world.js'

export const ROLES=['出生点','信标 A','信标 B','信标 C','撤离点']
export const BADGES=['S','A','B','C','H']
export const FORCES=['无守卫','巡逻队','重装队']
export const badgeColor=i=>i===0?'#83d6ff':i===4?'#6affcc':'#ffcf52'
export const cloneSite=({x,y,z})=>point(x,y,z)

export function initialMission(w){
  const sites=w.region===3
    ?[[64,107],[64,59],[32,49],[96,49],[64,17]].map(([x,z])=>point(x+.5,FLOOR,z+.5))
    :[w.start,...w.targets,w.exit].map(cloneSite)
  return {sites,guards:1}
}
export function validMission(m,{W:width=W,H:height=H,D:depth=D}={}){
  return m&&[0,1,2].includes(m.guards)&&Array.isArray(m.sites)&&m.sites.length===5&&m.sites.every(
    p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isInteger(p.x-.5)&&Number.isInteger(p.z-.5)&&Number.isInteger(p.y)&&
      p.x>=.5&&p.z>=.5&&p.x<width&&p.z<depth&&p.y>=1&&p.y<=height)
}
export function siteError(w,sites,i,at=sites[i]){
  const {x,y,z}=at,beacon=i>0&&i<4
  if(w.voidY&&y<=w.voidY)return "请选择云层上方的落脚点"
  const tile=w.get(Math.floor(x),y-1,Math.floor(z))
  if(!tile)return '下方已挖空，请重新选点'
  if(tile===B.spring)return '请选择弹跳板以外的落脚点'
  if(beacon&&tile===B.rock)return '请将信标放在可破坏的方块上'
  if(w.collides(x,y,z,beacon?1:BODY,beacon?3.62:HEIGHT))
    return beacon?'需要 3×3 格空地和 4 格净高':'需要 2 格净高'
  const near=sites.findIndex((p,k)=>k!==i&&flat(at,p)<6)
  if(near>=0)return '距离'+ROLES[near]+'太近，至少相隔 6 格'
  return ''
}
export function moveSite(sim,i,x,z,fromPlayer=false){
  if(!sim.sandbox||!Number.isInteger(i)||!ROLES[i])return '请选择要移动的点位'
  if(!Number.isFinite(x)||!Number.isFinite(z)||x<0||z<0||x>=sim.w.W||z>=sim.w.D)return '请在地图范围内选点'
  x=Math.floor(x)+.5;z=Math.floor(z)+.5
  const y=fromPlayer?sim.w.surface(x,z,sim.p.y):sim.w.top(x,z)
  const at=point(x,y,z),sites=sim.mission.sites
  const error=siteError(sim.w,sites,i,at)
  if(!error)sites[i]=at
  return error
}
export function missionIssue(sim){
  if(!sim.sandbox||!validMission(sim.mission,sim.w))return '试战布局无效'
  for(let i=0;i<5;i++){
    const error=siteError(sim.w,sim.mission.sites,i)
    if(error)return ROLES[i]+'　'+error
  }
  return ''
}

// Only the disposable copy receives actors and pickups. Candidate positions
// are snapped to walkable floors to account for tunnels and raised platforms.
export function deployMission(g,mission){
  const {sites,guards}=mission
  const w=g.w
  w.start=cloneSite(sites[0]);w.exit=cloneSite(sites[4])
  g.targets=sites.slice(1,4).map((p,k)=>({...cloneSite(p),label:BADGES[k+1],hp:390,max:390,flash:0}))
  g.customGuards=guards
  Object.assign(g.p,w.start)
  const focus=g.targets[0]
  g.p.yaw=Math.atan2(focus.x-g.p.x,g.p.z-focus.z)
  const place=(p,offset,guard)=>{
    for(let j=0;j<16;j++){
      const a=offset+j*2.4,r=(guard?4.3:2.6)+j*.29
      const spot=g.freeSpot(point(p.x+Math.cos(a)*r,p.y,p.z+Math.sin(a)*r),.46,guard?2.62:1,2)
      if(!spot||guard&&flat(g.p,spot)<7||g.units.some(e=>flat(e,spot)<1.7)||
        g.loot.some(l=>flat(l,spot)<1.1)||flat(spot,w.exit)<1.2)continue
      return spot
    }
  }
  for(let i=0;i<3;i++){
    const b=g.targets[i],kinds=guards===0?[]:guards===1?['walker',i===1?'heavy':'drone']:['walker','heavy','walker','drone','heavy']
    kinds.forEach((kind,j)=>{
      const spot=place(b,1.88*j+i,true)
      if(spot)g.addUnit(kind,spot)
    })
    for(const [j,kind] of ['supply',['heal','charge','shield'][i]].entries()){
      const spot=place(b,j*3+i+.76,false)
      if(spot)g.drop(kind,spot,1,true)
    }
  }
}

