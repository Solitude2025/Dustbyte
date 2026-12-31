import {STEP,GEAR,BRUSHES,HEIGHT,LOW,SAVED_EDITS} from './core.js'
import {W,D,H,BLOCKS,LAYER} from './world.js'
import {REBUILD,MAX_RANK,armor,population} from './progression.js'
import {validMission} from './mission.js'

// Imported snapshots are data only. Verify shapes and bounds before the live
// session or any persistent slot is replaced.
function requireValid(ok){if(!ok)throw Error('存档格式不正确或与当前版本不兼容')}
const num=(n,min=-1e9,max=1e9)=>Number.isFinite(n)&&n>=min&&n<=max
const int=(n,min=0,max=1e9)=>Number.isInteger(n)&&num(n,min,max)
const list=(v,max)=>Array.isArray(v)&&v.length<=max

function conforms(a,b){
  if(!a||typeof a!=='object')return false
  for(const [k,v] of Object.entries(b)){
    if(typeof v==='number'&&!num(a[k]))return false
    if(typeof v==='boolean'&&typeof a[k]!=='boolean')return false
    if(Array.isArray(v)&&(!Array.isArray(a[k])||a[k].length!==v.length))return false
  }
  return true
}
export function checkBlueprint(b){
  requireValid(b&&[b.w,b.d,b.h].every(n=>int(n,1,24))&&b.w*b.h*b.d<=4096)
  requireValid(list(b.cells,b.w*b.h*b.d)&&b.cells.length>0)
  const seen=new Set()
  for(const cell of b.cells){
    requireValid(list(cell,4)&&cell.length===4)
    const [x,y,z,t]=cell
    requireValid(int(x,0,b.w-1)&&int(y,0,b.h-1)&&int(z,0,b.d-1)&&int(t,2,BLOCKS.length-1))
    const i=x+24*z+576*y
    requireValid(!seen.has(i))
    seen.add(i)
  }
  return {w:b.w,h:b.h,d:b.d,cells:b.cells}
}
function checkEditor(editor,w){
  const {LAYER,H}=w
  const {angle,blueprint:b,stamping,history,redo}=editor
  requireValid(int(angle,0,3)&&typeof stamping==='boolean'&&(!stamping||b))
  if(editor.chain!==undefined)requireValid(typeof editor.chain==='boolean')
  if(editor.mission!==undefined)requireValid(validMission(editor.mission,w))
  if(b!==null)checkBlueprint(b)
  for(const stack of [history,redo]){
    requireValid(list(stack,80))
    let total=0
    for(const patch of stack){
      requireValid(list(patch,SAVED_EDITS)&&patch.length>0&&(total+=patch.length)<=SAVED_EDITS)
      for(const cell of patch){
        requireValid(list(cell,3)&&cell.length===3)
        const [i,t,hp]=cell
        requireValid(int(i,LAYER,LAYER*H-1)&&int(t,0,BLOCKS.length-1)&&t!==1&&num(hp,0,256))
      }
    }
  }
}
export function checkSnapshot(data,game){
  const {W,D,H,LAYER}=game.w
  const vec=(p,pad=0)=>p&&num(p.x,-pad,W+pad)&&num(p.y,-pad,H+pad+12)&&num(p.z,-pad,D+pad)
  const motion=p=>vec(p,1)&&[p.vx,p.vy,p.vz].every(v=>num(v,-250,250))
  const {world,p,units,orbs,loot,targets,wave,stats}=data
  requireValid(data.trial===undefined&&!game.trial)
  if(data.rng!==undefined)requireValid(int(data.rng,0,4294967295))
  if(data.collapseAt!==undefined)requireValid(num(data.collapseAt,0,data.time+.1))
  if(data.pendingCuts!==undefined)requireValid(list(data.pendingCuts,LAYER*H)&&data.pendingCuts.every(i=>int(i,LAYER,LAYER*H-1)))
  if(data.editor!==undefined){requireValid(game.sandbox);checkEditor(data.editor,game.w)}
  requireValid(int(data.seed,0,4294967295)&&num(data.time,0)&&int(data.serial)&&int(data.summon)&&int(data.respawns,0,5))
  requireValid(typeof data.activeStart==='boolean'&&typeof data.extraction==='boolean')
  requireValid(!data.waypoint||vec(data.waypoint,3))
  requireValid(world&&list(world.runs,LAYER*H*3)&&list(world.damage,LAYER*H)&&world.damage.every(t=>list(t,2)&&t.length===2&&int(t[0],LAYER,LAYER*H-1)&&num(t[1],0,2048)))
  requireValid(conforms(p,game.p)&&motion(p)&&int(p.slot,0,7)&&int(p.prev,0,7)&&int(p.brush,0,BRUSHES.length-1)&&int(p.material,0,game.available.length-1))
  requireValid(num(p.x,.3,W-.3)&&num(p.z,.3,D-.3)&&num(p.y,.95,H+8))
  requireValid([HEIGHT,LOW].includes(p.h)&&num(p.eye,.6,2)&&num(p.pitch,-1.58,1.58))
  requireValid(num(p.boost,0,12))
  requireValid(num(p.hp,.001,100)&&num(p.shield,0,armor(p.mods[1])+1e-6)&&int(p.blocks,0,999)&&int(p.shards)&&num(p.reload,0,3))
  requireValid(int(p.heal,0,5)&&int(p.balls,0,9)&&num(p.stamina,0,100)&&num(p.zoom,0,1)&&(!p.fly||game.sandbox))
  for(const carry of [p.dashCarry,p.reloadCarry])if(carry!==undefined)requireValid(num(carry,0,STEP))
  if(p.reload>0)requireValid(p.slot<4&&p.reloadTotal>=p.reload)
  requireValid(p.ammo.every((a,k)=>int(a,0,GEAR[k].mag||0))&&p.stock.every(v=>int(v,0,500))&&p.mods.every(v=>int(v,0,MAX_RANK)))
  requireValid(conforms(stats,game.stats)&&conforms(wave,game.wave)&&int(wave.number,0,10000000)&&int(wave.remaining,0,4000))
  if(wave.reserve!==undefined)requireValid(int(wave.reserve,0,population(wave.number)))
  if(wave.rebuild!==undefined)requireValid(typeof wave.rebuild==='boolean')
  if(wave.champion!==undefined)requireValid(int(wave.champion,0,2)&&wave.rebuild)
  if(wave.legacy!==undefined)requireValid(typeof wave.legacy==='boolean')
  if(wave.rebuild)requireValid(game.mode===1&&wave.number>0&&wave.number%(wave.legacy?50:REBUILD)===0&&wave.incoming>6&&wave.incoming<=12&&!units.length&&!wave.reserve)
  requireValid(Object.keys(game.stats).every(k=>int(stats[k])))
  requireValid(list(units,128)&&list(loot,2500)&&list(orbs,500)&&list(targets,3)&&list(data.queue,8000))
  if(wave.boss)requireValid(game.mode===1&&wave.number>0&&wave.number%REBUILD===0&&wave.incoming<0&&units.length===1&&units[0].titan!==undefined)
  const ids=new Set()
  for(const o of [...units,...orbs,...loot]){
    requireValid(int(o.id,0,data.serial-1)&&!ids.has(o.id));ids.add(o.id)
  }
  for(const e of units){
    requireValid(['walker','heavy','drone'].includes(e.kind)&&motion(e)&&vec(e.home,2)&&vec(e.goal,5)&&e.drone===(e.kind==='drone'))
    requireValid(list(e.route,512)&&e.route.every(p=>vec(p,2)))
    for(const k of ['phase','yaw','step','walk','flash','alert','shot','warm','stun','plan','sight','roam','hurt','melee','toggle','hp','max'])requireValid(num(e[k]))
    requireValid(e.hp>=0&&e.hp<=e.max)
    if(e.titan!==undefined){
      if(e.blinkReady!==undefined)requireValid(num(e.blinkReady,0,data.time+8.01))
      requireValid(wave.boss&&e.kind==='heavy'&&int(e.titan,0,2)&&int(e.skill,0,1)&&int(e.cycle))
      requireValid(['entry','windup','hunt','cast','recover'].includes(e.state)&&num(e.duration,.1,5)&&num(e.timer,0,e.duration))
      requireValid(typeof e.impact==='boolean'&&typeof e.rage==='boolean'&&num(e.angle)&&num(e.blocked,0))
      requireValid(list(e.targets,3)&&e.targets.every(t=>vec(t,3))&&(!['windup','cast'].includes(e.state)||e.targets.length>0))
    }
    if(e.blocked!==undefined)requireValid(num(e.blocked,0))
  }
  for(const l of loot)requireValid(['supply','shield','heart','shoes','heal','charge','crystal','upgrade'].includes(l.kind)&&vec(l,3)&&num(l.vy,-50,50)&&num(l.age)&&int(l.qty,0,500))
  for(const q of orbs){
    if(q.tint!==undefined)requireValid(int(q.tint,0,0xffffff))
    requireValid(['enemy','ball','nova'].includes(q.kind)&&vec(q,40)&&(!q.source||vec(q.source,8)))
    requireValid([q.vx,q.vy,q.vz].every(t=>num(t,-150,150))&&num(q.ttl,-1,10)&&num(q.damage,0,50000)&&num(q.age))
  }
  for(const q of data.queue)requireValid(vec(q.at,4)&&num(q.r,.1,5)&&num(q.damage,0,2000)&&num(q.t))
  requireValid(targets.length===game.targets.length)
  targets.forEach((b,i)=>{
    const a=game.targets[i]
    requireValid(vec(b)&&b.label===a.label&&b.x===a.x&&b.y===a.y&&b.z===a.z&&b.max===a.max&&num(b.hp,0,390)&&num(b.flash,-1,2))
  })
  requireValid(data.extraction===(game.mode===0&&targets.every(t=>t.hp===0)))
}

