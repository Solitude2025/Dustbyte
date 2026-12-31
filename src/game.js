import {aura,boostDuration,instantRoll} from './instant.js'
import {rand,clamp,point,plus,dist,flat,normalized,direction,toward,castBox,wrap,damp,
  TAU,PI,HOTBAR,STRIKES,GEAR,TRAITS,BRUSHES,HEIGHT,EYE,LOW,BODY,STEP,ARENAS,BUILD_MAPS,SAVED_EDITS} from './core.js'
import {B,BLOCKS,MATERIALS,World} from './world.js'
import {spawnBody,moveBody,movePlayer,overlap,findRoute} from './motion.js'
import {checkSnapshot,checkBlueprint} from './validation.js'
import {initialMission,missionIssue,deployMission} from './mission.js'

import {REBUILD,guardScale,population,fieldLimit,hitScale,power,armor,offer,rankCost,reloadTime} from './progression.js'

import {TITANS,titanLift,deploy,stepTitan,isTitan,reward} from './titans.js'
export const LOOT_NAMES={heart:'爱心',shoes:'疾跑鞋',crystal:'晶片',upgrade:'能量核心',supply:'弹药补给',charge:'脉冲手雷',heal:'修复包',shield:'护盾'}
export const KINDS={
  walker:{name:'巡逻机',hp:88,speed:2.75,range:24,damage:12,rate:2.25,size:1,reach:1.98,r:.378},
  heavy:{name:'重装机',hp:208,speed:1.94,range:28,damage:21,rate:2.87,size:1.29,reach:2.59,r:.451},
  drone:{name:'蜂鸟',hp:56,speed:3.32,range:26,damage:9,rate:1.96,size:1,reach:.84,r:.403}
}
export const EYES=p=>point(p.x,p.y+Math.max(.61,p.eye-p.step-p.land),p.z)
export const emptyInput=()=>({keys:new Set(),fire:false,aim:false,ax:0,az:0,run:false,latched:false})
const diffMul=[.66,1,1.35]
import {upgradeGrid} from './legacy-grid.js'
const serialVersion=6
export function loadGame(raw) {
  let data=typeof raw==='string'?JSON.parse(raw):raw
  if(!data||![3,4,5,serialVersion].includes(data.version)||![0,1,2].includes(data.mode)||!(data.mode===2?BUILD_MAPS:ARENAS).includes(data.region)||
    ![0,1,2].includes(data.difficulty)||!Number.isFinite(data.p?.x)||!Array.isArray(data.units)||!data.world)throw Error('无效记录')
  if(!Number.isInteger(data.seed)||data.seed<0||data.seed>4294967295)throw Error('无效记录')
  // Earlier saves used a crouching height just over one block.
  if(data.p.h===1.16)data.p={...data.p,h:LOW,eye:Math.min(LOW-.035,data.p.eye)}
  if(data.version===3){
    if(data.p.ammo?.length!==6||data.p.stock?.length!==6)throw Error('旧版装备数据异常')
    data={...data,p:{...data.p,ammo:[...data.p.ammo,0,0],stock:[...data.p.stock,0,0]},
      wave:{...data.wave,legacy:!!data.wave?.rebuild}}
  }
  if(data.version<5)data=upgradeGrid(data)
  if(data.version<6)data={...data,p:{...data.p,boost:0}}
  if(![0,1,2,3].includes(data.layout)||data.layout===3&&(data.version!==6||data.region===3))throw Error('Invalid map layout')
  const sim=new Game(data)
  checkSnapshot(data,sim)
  sim.w.restore(data.world)
  if(data.rng!==undefined)sim.rand=rand(data.rng)
  if(sim.sandbox&&data.editor){
    const a=data.editor
    sim.blueprint=a.blueprint;sim.angle=a.angle;sim.stamping=a.stamping
    sim.history=a.history;sim.redo=a.redo
    if(a.mission)sim.mission=a.mission
    if(a.chain&&data.queue.length)sim.chainEdit=sim.history.at(-1)
  }
  if(data.pendingCuts)sim.w.touched=new Set(data.pendingCuts)
  if(data.collapseAt!==undefined)sim.collapseAt=data.collapseAt
  for(const key of ['p','units','targets','loot','orbs','stats','wave','time','serial','waypoint','respawns','queue','extraction','summon','activeStart'])sim[key]=data[key]
  sim.p.aim=false;sim.p.jumpBuffer=0;sim.p.dashRequest=false
  sim.p.buffer=0
  if(sim.w.collides(sim.p.x,sim.p.y,sim.p.z,BODY,sim.p.h))sim.relocate()
  // Only survival needs the new arena. Old campaigns/builds retain their coordinates.
  if(data.version<6&&sim.mode===1&&!sim.w.modern){
    const next=new Game({mode:1,region:sim.region,difficulty:sim.difficulty,seed:sim.seed})
    const p=next.p
    for(const key of ['hp','shield','stamina','heal','balls','slot','prev','ammo','stock','blocks','material','shards','mods','distance','lamp','boost'])if(key in sim.p)p[key]=sim.p[key]
    next.stats=sim.stats;next.time=sim.time;next.wave={...sim.wave}
    next.activeStart=sim.activeStart;next.rand=sim.rand
    if(sim.wave.boss){
      const boss=sim.units[0]
      deploy(next,boss.titan)
      Object.assign(next.units[0],{hp:boss.hp,max:boss.max,cycle:boss.cycle,rage:boss.rage})
    }else if(sim.wave.incoming<=0){
      next.spawnAround(sim.units.length)
      next.wave.reserve=(sim.wave.reserve||0)+sim.units.length-next.units.length
    }
    next.events=[];p.immune=3
    return next
  }
  return sim
}
export class Game {
  constructor({mode=0,difficulty=1,region=0,seed=7421,trial=false,layout}={}){
    this.trial=mode!==2&&trial===true
    if(region===3&&mode!==2&&!this.trial)region=0
    this.w=new World(region,seed,layout)
    this.mode=mode;this.difficulty=difficulty;this.region=region;this.seed=seed
    this.rand=rand(seed+713)
    this.serial=0;this.time=0;this.status='playing';this.sandbox=mode===2;this.activeStart=false
    this.w.track=this.sandbox
    this.inspect=0;this.slash=0;this.combo=0;this.heavy=false;this.pendingCut=false
    this.resetAttackInput()
    this.p={
      ...spawnBody(this.w.start),yaw:this.w.yaw||0,pitch:0,h:HEIGHT,eye:EYE,
      boost:0,hp:100,shield:50,stamina:100,immune:0,regen:0,heal:2,balls:3,ballCD:0,
      tilt:0,walk:0,land:0,foot:0,stride:0,distance:0,grace:.1,jumpBuffer:0,jumps:0,
      dash:0,dashCD:0,dashRequest:false,slide:0,latch:false,tired:false,fly:false,
      slot:0,prev:0,ammo:GEAR.map(a=>a.mag||0),stock:GEAR.map(a=>a.stock||0),
      aim:false,zoom:0,cool:0,buffer:0,kick:0,recoil:0,spread:0,swap:0,
      reload:0,reloadTotal:0,flash:0,hit:0,crit:false,lastFrag:0,streak:0,
      hurt:0,hurtAngle:0,lamp:region===2,blocks:40,material:0,shards:0,mods:[0,0,0,0],
      brush:0,hand:0
    }
    this.stats={kills:0,shots:0,hits:0,crit:0,broken:0,built:0,shards:0,revives:0}
    this.loot=[];this.units=[];this.orbs=[];this.events=[];this.queue=[]
    this.wave={number:0,incoming:mode===1?4.5:-1,remaining:0,countdown:0,last:0,boss:false}
    this.targets=mode===0?this.w.targets.map(a=>({...a,flash:0})):[]
    this.extraction=false;this.summon=0;this.waypoint=null
    this.respawns=mode===0?[5,3,1][difficulty]:0
    this.history=[];this.redo=[];this.collapseAt=0;this.editTime=0
    this.blueprint=null;this.angle=0;this.copyFrom=null;this.stamping=false
    if(this.sandbox)this.mission=initialMission(this.w)
    if(!this.sandbox&&!this.trial)for(const a of this.w.loot)this.drop(a.kind,a,1,true)
    if(mode===0&&!this.trial)for(const e of this.w.spawns)this.addUnit(e.kind,e)
    this.events.length=0
  }
  save(){
    if(this.trial)throw Error('试战只在副本中进行')
    if(this.w.changes)this.commitEdit()
    const data={version:serialVersion,layout:this.w.layout,world:this.w.serialize(),rng:this.rand.state(),pendingCuts:[...this.w.touched],collapseAt:this.collapseAt}
    if(this.sandbox){
      // Keep recent actions portable, while bounding the size of saves after large builds.
      const cap=stack=>{
        let size=0,k=stack.length
        while(k&&size+stack[k-1].length<=SAVED_EDITS)size+=stack[--k].length
        return stack.slice(k)
      }
      const history=cap(this.history)
      data.editor={blueprint:this.blueprint,angle:this.angle,stamping:this.stamping,mission:this.mission,
        history,redo:cap(this.redo),chain:this.queue.length>0&&this.chainEdit===this.history.at(-1)&&history.length>0}
    }
    for(const key of ['seed','mode','difficulty','region','p','units','targets','loot','orbs','stats','wave','time','serial','waypoint','respawns','queue','extraction','summon','activeStart'])data[key]=this[key]
    return JSON.stringify(data)
  }
  trialCopy(difficulty,mode=1){
    if(!this.sandbox)return null
    if(mode===0&&missionIssue(this))return null
    const copy=new Game({mode,region:this.region,seed:this.seed,layout:this.w.layout,trial:true,difficulty})
    copy.w.restore(this.w.serialize())
    if(mode===0){
      deployMission(copy,this.mission)
      return copy
    }
    const {x,y,z,yaw,pitch}=this.p
    // Drop a flying builder to the nearest floor. Require room to stand even
    // when testing an underground build or a map with a modified spawn.
    const floor=point(x,copy.w.surface(x,z,y),z)
    const start=floor.y<=(copy.w.voidY||0)||copy.w.collides(floor.x,floor.y,floor.z,BODY,HEIGHT)
      ?copy.freeSpot(floor)||copy.freeSpot(copy.w.start):floor
    if(!start)return null
    copy.w.start=start
    copy.blueprintWorld=copy.w.serialize()
    Object.assign(copy.p,spawnBody(start),{yaw,pitch})
    for(const item of copy.w.loot)if(!copy.w.collides(item.x,item.y,item.z,.18,.74))copy.drop(item.kind,item,1,true)
    return copy
  }
  event(kind,attrs={}){this.events.push({kind,...attrs})}
  sfx(name,at=null){this.event('sound',{name,at:at&&point(at.x,at.y,at.z)})}
  toast(msg,color='white'){this.event('toast',{msg,color})}
  banner(title,detail=''){this.event('banner',{title,detail})}
  puff(at,c,n=8,power=4,scale=.08){this.event('puff',{at,c,n,power,scale})}
  get shieldMax(){return armor(this.p.mods[1])}
  get multiplier(){return power(this.p.mods[0])}
  get waveScale(){return guardScale(this.mode===1?this.wave.number:0)}
  get count(){return this.targets.filter(t=>t.hp<=0).length}
  get available(){return MATERIALS.slice(0,this.sandbox?MATERIALS.length:8)}
  get gear(){return GEAR[this.p.slot]}
  get aimDir(){return direction(this.p.yaw,this.p.pitch+this.p.recoil*.48)}
  get eye(){return EYES(this.p)}
  get exit(){return this.w.exit}
  shard(n){
    this.p.shards+=n;this.stats.shards+=n
    const cost=Math.min(...this.p.mods.map(rankCost))
    if(this.p.shards-n<cost&&this.p.shards>=cost)this.toast('装备可强化','gold')
  }
  drop(kind,pos,qty=1,fixed=false){
    if(!fixed&&this.loot.length>=256){
      const oldest=this.loot.findIndex(o=>!o.fixed)
      if(oldest<0)return null
      this.loot.splice(oldest,1)
    }
    const item={id:this.serial++,x:pos.x,y:pos.y,z:pos.z,kind,qty,age:0,vy:fixed?0:2.6,fixed}
    this.loot.push(item)
    return item
  }
  addUnit(kind,pos,pursue=false){
    const stats=KINDS[kind],drone=kind==='drone'
    let at=point(pos.x,pos.y,pos.z)
    if(drone)at.y+=2.64
    if(this.w.collides(at.x,at.y,at.z,stats.r,stats.reach)){
      const spot=this.freeSpot(pos,stats.r,stats.reach)
      if(!spot)return null
      at=spot
    }
    const hp=Math.round(stats.hp*[.8,1,1.23][this.difficulty]*this.waveScale.hp)
    const unit={...spawnBody(at),kind,id:this.serial++,hp,max:hp,home:point(at.x,at.y,at.z),
      yaw:Math.atan2(this.p.x-at.x,this.p.z-at.z),phase:this.rand()*TAU,
      flash:0,alert:pursue?60:0,shot:1.4+this.rand()*1.9,warm:0,stun:0,
      route:[],plan:0,locked:false,sight:0,seen:false,drone,roam:0,goal:point(at.x,at.y,at.z),
      hurt:0,burst:0,melee:0,toggle:this.rand()>.5?-1:1,walk:0}
    this.units.push(unit)
    return unit
  }
  freeSpot(origin,r=BODY,h=HEIGHT,radius=10){
    const w=this.w,{W,D,H}=w
    for(let rad=0;rad<=radius;rad++){
      for(let dz=-rad;dz<=rad;dz++)for(let dx=-rad;dx<=rad;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dz))!==rad)continue
        const x=Math.floor(origin.x)+dx+.5,z=Math.floor(origin.z)+dz+.5
        if(x<1||z<1||x>=W-1||z>=D-1)continue
        let best=null,dist=Infinity
        for(let y=Math.max(1,Math.floor(origin.y)-4);y<=Math.min(H,origin.y+5);y++){
          if(y<=(w.voidY||0)||!w.get(Math.floor(x),y-1,Math.floor(z))||w.collides(x,y,z,r,h))continue
          if(this.targets.some(t=>t.hp>0&&Math.abs(x-t.x)<1.3&&Math.abs(z-t.z)<1.3))continue
          if(Math.abs(y-origin.y)<dist){best=point(x,y,z);dist=Math.abs(y-origin.y)}
        }
        if(best)return best
      }
    }
    return null
  }
  relocate(){
    const {p,w}=this
    let a=this.freeSpot(w.start)
    if(!a&&w.voidY){
      for(const site of [...w.targets,w.exit,...w.spawns]){
        a=this.freeSpot(site)
        if(a)break
      }
    }
    a??=point(w.start.x,Math.max(w.top(w.start.x,w.start.z),(w.voidY||0)+1),w.start.z)
    const focus=this.trial&&this.mode===0?(this.targets.find(t=>t.hp>0)||this.exit):null
    const yaw=focus?Math.atan2(focus.x-a.x,a.z-focus.z):this.w.yaw||0
    Object.assign(p,spawnBody(a),{h:HEIGHT,eye:EYE,yaw,pitch:0,immune:3,slide:0,dash:0,land:0,recoil:0})
  }
  revive(){
    if(this.status!=='down'||this.respawns<=0)return false
    this.respawns--;this.stats.revives++
    this.relocate()
    const p=this.p
    p.hp=100;p.shield=this.shieldMax;p.heal=Math.max(1,p.heal);p.balls=Math.max(2,p.balls)
    p.hurt=0;p.reload=0;p.buffer=0;p.stamina=100;p.cool=.25
    GEAR.forEach((g,i)=>{if(g.mag){p.ammo[i]=g.mag;p.stock[i]=Math.max(p.stock[i],g.mag*2)}})
    this.status='playing';this.banner('重新上线','短暂护盾已启动')
    return true
  }
  key(code){
    if(this.status!=='playing')return
    const p=this.p
    if(/^Digit[1-8]$/.test(code))return this.switchTo(HOTBAR[+code.at(-1)-1])
    switch(code){
      case 'Space':p.jumpBuffer=.15;break
      case 'KeyQ':p.dashRequest=true;break
      case 'KeyR':
        if(p.slot===5&&this.stamping){this.angle=(this.angle+1)%4;this.sfx('equip')}
        else if(p.slot===5)this.cycleMaterial(1)
        else this.reload()
        break
      case 'KeyG':if(!this.primed&&!this.waitingPin)this.ball();break
      case 'KeyJ':this.melee(p.slot===6);break
      case 'KeyF':
        if(!p.reload&&!this.slash&&!this.primed){this.inspect=1.85;this.sfx('inspect')}
        break
      case 'KeyH':this.heal();break
      case 'KeyB':this.switchTo(p.slot===5?p.prev:5);break
      case 'KeyX':this.switchTo(p.prev);break
      case 'KeyV':
        if(this.sandbox){p.fly=!p.fly;p.vy=0;p.slide=0;this.sfx('equip')}
        else this.toast('自由飞行仅在沙盒模式开启')
        break
      case 'KeyT':
        if(this.sandbox)this.summonUnit()
        break
      case 'KeyN':
        if(this.sandbox)this.copyCorner()
        break
      case 'KeyY':
        if(this.sandbox){
          this.copyFrom=null
          if(this.stamping){this.stamping=false;p.brush=0}
          else if(p.brush===BRUSHES.length-1&&this.blueprint)this.stamping=true
          else p.brush=(p.brush+1)%BRUSHES.length
          if(p.slot!==5)this.switchTo(5)
          this.sfx('equip')
        }
        break
      case 'KeyL':p.lamp=!p.lamp;this.sfx('equip');break
      case 'KeyZ':{
        const a=this.w.trace(this.eye,this.aimDir,110)
        if(!a)this.waypoint=null
        else this.waypoint=this.waypoint&&dist(this.waypoint,a.at)<2?null:a.at
        this.toast(this.waypoint?'已标记位置':'已清除标记');this.sfx('ping');break
      }
    }
  }
  switchTo(slot){
    const p=this.p
    if(slot===p.slot||!GEAR[slot])return
    this.copyFrom=null
    if(this.primed||this.waitingPin)this.blockFire=true
    this.inspect=this.slash=0;this.pendingCut=this.primed=this.waitingPin=false;this.heavyBuffer=0
    p.prev=p.slot;p.slot=slot;p.aim=false;p.reload=0;p.cool=Math.min(.28,Math.max(.13,p.cool))
    p.swap=.215;p.recoil=0;p.buffer=0;p.spread=0;p.flash=0
    this.sfx('equip')
  }
  cycleMaterial(delta){
    this.stamping=false;this.copyFrom=null
    const p=this.p,n=this.available.length
    p.material=(p.material+delta+n)%n
    this.sfx('equip')
  }
  setMaterial(i){
    if(!this.available[i])return
    this.stamping=false;this.copyFrom=null
    this.p.material=i
    if(this.p.slot!==5)this.switchTo(5)
    else this.sfx('equip')
  }
  quote(slot,amount=1){
    return offer(slot,this.p.mods[slot],amount,this.sandbox?Infinity:this.p.shards)
  }
  upgrade(slot,amount=1){
    if(!Number.isInteger(slot)||!TRAITS[slot]||!Number.isInteger(amount)||amount<1)return false
    const p=this.p,{next,count,cost}=this.quote(slot,amount)
    if(!count)return false
    if(slot===1)p.shield+=armor(next)-this.shieldMax
    p.mods[slot]=next
    if(!this.sandbox)p.shards-=cost
    this.sfx('upgrade')
    return true
  }
  reload(){
    const p=this.p,g=this.gear,k=p.slot
    if(!g.mag||p.reload>0||p.ammo[k]>=g.mag)return
    if(!p.stock[k]&&!this.sandbox){
      this.toast('储备耗尽，切换装备或寻找补给','gold');this.sfx('empty');return
    }
    this.inspect=0
    p.reload=p.reloadTotal=g.reload*reloadTime(p.mods[2])-(p.reloadCarry||0)
    p.reloadCarry=0
    p.aim=false;p.buffer=0;this.sfx('reload')
  }
  heal(){
    const p=this.p
    if(p.hp>=100)return this.toast('生命值已满')
    if(!this.sandbox&&!p.heal)return this.toast('没有修复包','red')
    p.hp=Math.min(100,p.hp+55)
    if(!this.sandbox)p.heal--
    this.sfx('heal');this.puff(this.eye,0x5affaa,6);this.toast('机体已修复','green')
  }
  resetAttackInput(){
    this.primed=this.fireHeld=this.aimHeld=this.blockFire=this.waitingPin=false
    this.heavyBuffer=0
  }
  grenadeLaunch(){
    const dir=this.throwDir(),{speed,fuse}=GEAR[7]
    return {start:this.eye,dir,speed,fuse}
  }
  throwDir(){
    const d=this.aimDir
    return normalized(d.x,d.y+.22,d.z)
  }
  ball(){
    const p=this.p
    if(p.ballCD>0)return
    if(!this.sandbox&&!p.balls){this.toast('手雷耗尽','gold');this.sfx('empty');return}
    this.inspect=0
    const {start,dir,speed,fuse}=this.grenadeLaunch()
    this.orb('ball',start,dir,speed,GEAR[7].damage*this.multiplier,fuse)
    p.ballCD=GEAR[7].fire;p.hand=.35
    if(!this.sandbox)p.balls--
    this.sfx('throw')
  }
  grenadeInput(input){
    const p=this.p
    if((input.fire&&!this.fireHeld)||p.buffer>0){
      p.buffer=0
      if(!this.sandbox&&!p.balls){this.toast('手雷耗尽','gold');this.sfx('empty')}
      else this.waitingPin=true
    }
    if(this.waitingPin&&!p.ballCD){
      this.primed=true;this.waitingPin=false;this.inspect=0;this.sfx('pin')
    }
    if(!input.fire)this.waitingPin=false
    if(this.primed&&!input.fire){
      this.primed=false
      this.ball()
    }
  }
  // Prediction and live orbs take the same 90 Hz steps, including wall rebounds.
  grenadeStep(q,dt){
    q.age+=dt;q.ttl-=dt;q.vy-=17*dt
    const d=normalized(q.vx,q.vy,q.vz),len=Math.hypot(q.vx,q.vy,q.vz)*dt+.05
    const h=this.trace(q,d,len)
    if(h?.type==='block'&&q.ttl>0){
      const {nx,ny,nz}=h.block
      q.x=h.at.x+nx*.062;q.y=h.at.y+ny*.062;q.z=h.at.z+nz*.062
      q.vx*=nx?-.61:.74;q.vy*=ny?-.47:.72;q.vz*=nz?-.61:.74
      return {bounce:h.at,loud:Math.abs(q.vy)>1.3||!ny}
    }
    if(h||q.ttl<=0){q.ttl=-1;return {end:h?.at||point(q.x,q.y,q.z)}}
    q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt
    if(q.x<0||q.z<0||q.x>this.w.W||q.z>this.w.D||q.y<0||q.y>this.w.H+32)q.ttl=-1
  }
  grenadePath(){
    const {start,dir,speed,fuse}=this.grenadeLaunch()
    const q={...start,vx:dir.x*speed,vy:dir.y*speed,vz:dir.z*speed,ttl:fuse,age:0}
    const path=[],bounces=[]
    for(let n=0;q.ttl>0;n++){
      const impact=this.grenadeStep(q,STEP)
      if(impact?.end){path.push(impact.end);return {path,bounces,end:impact.end}}
      if(impact?.bounce&&impact.loud)bounces.push(impact.bounce)
      if(n%3===1||impact?.loud)path.push({x:q.x,y:q.y,z:q.z,age:q.age})
    }
    return {path,bounces}
  }
  melee(blade=false,heavy=false){
    const p=this.p
    if(p.cool>(blade?0:.05)||p.hand>.04||this.primed)return
    this.inspect=0;p.reload=0
    if(blade){
      this.heavy=heavy;this.pendingCut=true;this.contactFX=false
      this.slash=p.cool=STRIKES[+heavy].duration
      this.combo^=1;this.heavyBuffer=0
      this.sfx(heavy?'drawHeavy':'slice')
    }else{
      p.hand=.26;p.cool=.26;p.kick=.7
      this.sfx('swing');this.cut(false,false)
    }
  }
  cut(blade,heavy){
    const weapon=GEAR[6],hit=this.trace(this.eye,this.aimDir,weapon.range)
    if(blade){
      this.contactFX=!!hit
      this.event('slashFX',{target:hit?.type,tile:hit?.block?.tile,at:hit?.at,dir:this.aimDir,heavy,combo:this.combo})
      if(hit?.block)this.sfx([B.steel,B.trim,B.rust,B.grate,B.panel,B.carbon].includes(hit.block.tile)?'cutSteel':'cutStone',hit.at)
      this.p.kick=heavy?1:.4;this.sfx(heavy?'cleave':'swing')
      if(heavy)this.event('shake',{amount:hit ? .038 : .012})
    }
    if(hit){
      if(hit.block)this.beginEdit()
      this.applyRay(hit,(blade?STRIKES[+heavy].damage:67)*this.multiplier,heavy?weapon.terrain*2:weapon.terrain,point(),true)
      if(blade){this.puff(hit.at,heavy?0xffcb68:0xb4ffff,heavy?23:12,heavy?6:4,.06);this.sfx('edge')}
    }
  }
  trace(o,d,limit=165,ignore=null){
    let block=this.w.trace(o,d,limit)
    let result=block?{type:'block',t:block.t,at:block.at,block}:null
    let t=block?block.t:limit
    for(const e of this.units){
      if(e.hp<=0||ignore?.has(e.id))continue
      const k=KINDS[e.kind],r=k.r,sc=k.size
      if(isTitan(e)){
        const lift=titanLift(e,this.time)
        const core=castBox(o,d,e.x,e.y+lift+3.03,e.z,.74,.64,.81,t)
        const body=castBox(o,d,e.x,e.y+lift+1.23,e.z,1.22,1.24,.83,t)
        const m=Math.min(core,body)
        if(m<=t){result={type:'unit',at:plus(o,d,m),unit:e,t:m,critical:core<=m+.065};t=m}
        continue
      }
      const head=e.drone?e.y+.43:e.y+1.63*sc
      const a=castBox(o,d,e.x,head,e.z,.507*sc,e.drone?.355:.32*sc,.413*sc,t)
      const body=e.drone?
        castBox(o,d,e.x,e.y+.52,e.z,1.1,.24,.43,t):
        castBox(o,d,e.x,e.y+.737*sc,e.z,r*1.37,.739*sc,r,t)
      const m=Math.min(a,body)
      if(m<=t){
        result={type:'unit',at:plus(o,d,m),unit:e,t:m,critical:a<=m+.055}
        t=m
      }
    }
    for(const b of this.targets){
      if(b.hp<=0)continue
      const a=castBox(o,d,b.x,b.y+1.75,b.z,1,1.75,1,t)
      if(a<=t){result={type:'beacon',at:plus(o,d,a),beacon:b,t:a};t=a}
    }
    return result
  }
  beginEdit(){
    if(!this.sandbox)return
    if(this.w.changes)this.commitEdit()
    this.w.beginEdit()
    this.editTime=this.time
  }
  commitEdit(){
    if(!this.w.changes)return
    this.collapse()
    const patch=this.w.endEdit()
    if(!patch.length)return
    // All cuts in a still-running cascade are one undo operation, even when
    // the player saves mid-blast. Preserve the first pre-impact value per cell.
    if(this.chainEdit&&this.history.at(-1)===this.chainEdit){
      this.chainIds??=new Set(this.chainEdit.map(c=>c[0]))
      for(const c of patch)if(!this.chainIds.has(c[0])){
        this.chainIds.add(c[0]);this.chainEdit.push(c)
      }
    }else{
      this.history.push(patch)
      if(this.queue.length)this.chainEdit=patch
    }
    if(this.history.length>80)this.history.shift()
    this.redo.length=0
  }
  undoEdit(redo=false){
    if(!this.sandbox)return
    if(this.queue.length)return this.toast('连锁爆炸结束后可撤销')
    this.commitEdit()
    const source=redo?this.redo:this.history,dest=redo?this.history:this.redo
    const next=source.at(-1)
    if(!next)return this.toast(redo?'没有可重做的编辑':'没有可撤销的编辑')
    for(const [i,t] of next){
      if(!t)continue
      const {x,y,z}=this.w.coords(i)
      if(!this.canPlace(x,y,z,true))return this.toast('编辑位置有角色，请先移开','gold')
    }
    const reverse=this.w.applyEdit(source.pop())
    if(reverse.length)dest.push(reverse)
    this.event('clearFall')
    this.toast((redo?'已重做':'已撤销')+'  ·  '+next.length+' 块','cyan')
    this.sfx('place')
  }
  canPlace(i,j,k,ignoreTile=false){
    const p=this.p
    return this.w.inside(i,j,k)&&j>0&&(ignoreTile||this.w.get(i,j,k)===0)&&!overlap(p,BODY,p.h,i,j,k)&&
      !this.units.some(e=>overlap(e,isTitan(e)?.95:KINDS[e.kind].r,isTitan(e)?3.82:KINDS[e.kind].reach,i,j,k))&&
      !this.targets.some(e=>e.hp>0&&overlap(e,1,3.55,i,j,k))
  }
  copyBounds(){
    const a=this.copyFrom
    if(!a)return null
    const b=this.w.trace(this.eye,this.aimDir,32)||a
    const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),z=Math.min(a.z,b.z)
    const w=Math.abs(a.x-b.x)+1,h=Math.abs(a.y-b.y)+1,d=Math.abs(a.z-b.z)+1
    return {x,y,z,w,h,d,ok:w*h*d<=4096&&Math.max(w,h,d)<=24&&y>0}
  }
  copyCorner(){
    const p=this.p
    if(p.slot!==5)this.switchTo(5)
    if(this.stamping){
      this.stamping=false;this.copyFrom=null
      this.toast('蓝图已收起','cyan')
      return
    }
    const hit=this.w.trace(this.eye,this.aimDir,32)
    if(!hit||hit.y===0)return this.toast('请对准 32 米内可复制的方块')
    if(!this.copyFrom){
      this.copyFrom=point(hit.x,hit.y,hit.z)
      this.sfx('ping')
      this.toast('已选第一角','cyan')
      return
    }
    const a=this.copyBounds()
    if(!a.ok)return this.toast('选区过大，每边最多 24 格，体积最多 4096 格','gold')
    const cells=[]
    for(let y=0;y<a.h;y++)for(let z=0;z<a.d;z++)for(let x=0;x<a.w;x++){
      const t=this.w.get(x+a.x,y+a.y,z+a.z)
      if(t&&t!==B.rock)cells.push([x,y,z,t])
    }
    if(!cells.length)return this.toast('选区内没有可复制的方块')
    this.blueprint={w:a.w,h:a.h,d:a.d,cells}
    this.stamping=true;this.copyFrom=null;this.angle=0
    this.toast('已复制 '+cells.length+' 块','cyan');this.sfx('upgrade')
  }
  selectBlueprint(plan){
    if(!this.sandbox)return false
    this.blueprint=checkBlueprint(plan)
    this.stamping=true;this.copyFrom=null;this.angle=0
    this.switchTo(5)
    this.sfx('equip')
    return true
  }
  stampTarget(i,j,k,base){
    const b=this.blueprint,a=this.angle
    const w=a%2?b.d:b.w,d=a%2?b.w:b.d
    const ox=i-Math.floor((w-1)/2),oz=k-Math.floor((d-1)/2)
    const cells=[]
    let free=true
    for(const [u,v,r,tile] of b.cells){
      const x=ox+[u,b.d-1-r,b.w-1-u,r][a],z=oz+[r,u,b.d-1-r,b.w-1-u][a],y=j+v
      if(this.w.get(x,y,z)===tile)continue
      if(!this.canPlace(x,y,z))free=false
      cells.push({x,y,z,tile})
    }
    return {x:i,y:j,z:k,free,base,cells,ok:free&&cells.length>0,stamp:true}
  }
  buildTarget(){
    if(this.copyFrom)return null
    const p=this.p,a=this.trace(this.eye,this.aimDir,this.stamping?32:this.sandbox?16:8)
    if(a?.type!=='block')return null
    const {x,y,z,nx,ny,nz}=a.block
    const i=x+nx,j=y+ny,k=z+nz
    if(this.stamping)return this.stampTarget(i,j,k,a.block)
    const free=this.canPlace(i,j,k)
    const cells=[point(i,j,k)]
    if(this.sandbox&&p.brush>0&&free){
      const axis=Math.abs(Math.cos(p.yaw))>Math.abs(Math.sin(p.yaw))
      const more=(x,y,z)=>{if(this.canPlace(x,y,z))cells.push(point(x,y,z))}
      if(p.brush===1){
        for(let d=-1;d<=1;d++)for(let v=-1;v<=1;v++)if(d||v)more(i+d,j,k+v)
      }else if(p.brush===2){
        for(let d=-2;d<=2;d++)for(let v=0;v<3;v++)if(d||v)more(i+(axis?d:0),j+v,k+(axis?0:d))
      }else if(p.brush===3){
        for(let d=1;d<5;d++)more(i,j+d,k)
      }
    }
    return {x:i,y:j,z:k,free,cells,base:a.block,ok:free&&(this.sandbox||p.blocks>0)}
  }
  build(){
    if(this.copyFrom){this.p.cool=.3;return this.copyCorner()}
    const p=this.p,a=this.buildTarget()
    if(a?.ok){
      this.beginEdit()
      for(const c of a.cells)this.w.set(c.x,c.y,c.z,c.tile||MATERIALS[p.material])
      if(!this.sandbox)p.blocks--
      this.stats.built+=a.cells.length;p.kick=.39;p.cool=a.cells.length>1?.3:.167;this.sfx('place')
      this.commitEdit()
    }else{
      p.cool=.34
      if(!this.sandbox&&!p.blocks)this.toast('材料不足，用分解器回收方块','gold')
      else if(a?.stamp)this.toast(a.cells.length?'蓝图与现有方块或角色重叠':'此处已有相同建筑','gold')
      else if(!a)this.toast('对准附近的方块表面')
    }
  }
  fire(secondary=false){
    const p=this.p,g=this.gear,k=p.slot
    if(p.cool>0||p.reload>0||p.swap>.09)return
    this.inspect=0
    p.buffer=0
    if(k===6)return this.melee(true,secondary)
    if(k===7)return
    if(k===5&&this.copyFrom&&secondary){this.copyFrom=null;p.cool=.35;this.sfx('equip');return}
    if(k===5&&!secondary){this.build();return}
    if(g.mag&&!p.ammo[k]){
      if(p.stock[k]||this.sandbox)this.reload()
      else{this.sfx('empty');p.cool=.43;this.toast('能量耗尽，切换装备','gold')}
      return
    }
    const dig=k>=4,o=this.eye,d=this.aimDir
    p.cool=dig?.142:g.fire
    p.kick=Math.min(1.48,p.kick+([.52,1.31,1.19,1.18,.66,.44][k]))
    p.flash=dig?.045:.068
    if(!dig){
      if(!this.sandbox)p.ammo[k]--
      this.stats.shots++
      p.spread=Math.min(1.7,p.spread+.38)
    }
    this.sfx(dig?'dig':g.id)
    const shake=[.019,.055,.039,.05,.008,.009][k]
    this.event('shake',{amount:shake})
    this.event('muzzle',{from:o,dir:d,color:g.shade})
    if(k===3)this.orb('nova',o,d,34,g.damage*this.multiplier,3.45)
    else{
      const hits=new Map()
      let hasHit=false
      const count=g.pellets||1
      for(let j=0;j<count;j++){
        const radius=(g.spread||0)*(p.aim?.34:1)*(1+p.spread*.11)*Math.sqrt(this.rand())*(j===0&&count>1?0:1)
        const a=TAU*this.rand(),du=Math.cos(a)*radius,dv=Math.sin(a)*radius
        const dir=normalized(d.x+du*Math.cos(p.yaw),d.y+dv,d.z+du*Math.sin(p.yaw))
        const hit=this.trace(o,dir,dig?(this.sandbox?16:6.5):146)
        const end=hit?.at||plus(o,dir,dig?5.6:100)
        if(hit){
          if(dig&&hit.block)this.beginEdit()
          const scale=k===1?clamp(1.22-hit.t*.034,.27,1):1
          if(hit.type==='unit'){
            hasHit=true
            const val=hits.get(hit.unit)||{damage:0,crit:false,at:hit.at}
            val.damage+=(dig?39:g.damage)*this.multiplier*scale*hitScale(hit.critical)
            if(hit.critical&&!val.crit)val.at=hit.at
            val.crit=val.crit||hit.critical;hits.set(hit.unit,val)
          }else{
            if(hit.type==='beacon')hasHit=true
            this.applyRay(hit,(dig?39:g.damage)*this.multiplier*scale,dig?999:g.terrain,dir,dig)
          }
        }
        if(!dig||hit)this.event('beam',{tile:hit?.block?.tile,target:hit?.type,hit:!!hit,from:o,to:end,color:dig?GEAR[4].shade:g.shade,width:k===2?.038:.015,dir,t:hit?.t||100})
      }
      if(hasHit&&!dig)this.stats.hits++
      for(const [unit,val] of hits)this.damageUnit(unit,val.damage,val.at,val.crit)
    }
    p.recoil=Math.min(.091,p.recoil+shake*(p.aim?.44:.77))
    if(g.mag&&!p.ammo[k]&&p.stock[k]>0)p.cool=Math.max(.16,p.cool)
  }
  applyRay(hit,damage,terrain,dir,dig=false){
    if(hit.type==='block'){
      const {x,y,z,tile}=hit.block,at=plus(hit.at,dir,-.045)
      const t=this.w.hit(x,y,z,terrain)
      if(t)this.broken(x,y,z,t,dig,false,hit.block)
      else if(tile===B.rock&&dig)this.toast('已到达基岩')
      this.puff(at,BLOCKS[tile][1],t?9:4,t?5:3,t?.12:.066)
      if(dig)this.sfx('break',at)
    }else if(hit.type==='unit')this.damageUnit(hit.unit,damage*hitScale(hit.critical),hit.at,hit.critical)
    else this.damageBeacon(hit.beacon,damage,hit.at)
  }
  broken(x,y,z,t,dig=false,blast=false,source=null,energy=1){
    const at=point(x+.5,y+.5,z+.5)
    this.stats.broken++
    if(Math.abs(this.p.x-x)<45&&Math.abs(this.p.z-z)<45){
      const normal=source?.nx!==undefined?point(source.nx,source.ny,source.nz):source?toward(source,at):toward(at,this.eye)
      this.event('fracture',{at,t,energy,normal,blast:blast&&source?.nx===undefined,dig,contact:source?.at})
    }
    if(t===B.charge){
      if(!dig)this.queue.push({at,r:3.6,damage:146,t:this.time+.07+this.rand()*.09})
      else if(!this.sandbox)this.p.balls=Math.min(9,this.p.balls+1)
    }else if(t===B.glass){
      this.sfx('glass',at)
      this.puff(at,0xb2f8ff,15,5,.083)
    }else if(t===B.supply){
      this.drop(instantRoll(this,'supply')||['heal','supply','shield','charge'][Math.floor(this.rand()*4)],at)
      this.drop('crystal',at,2)
    }else if(t===B.ore&&this.w.initial(this.w.index(x,y,z))===B.ore&&!this.sandbox){
      this.shard(1)
    }
    if(!this.sandbox&&t!==B.charge&&(dig||(!blast&&this.rand()<.39)))this.p.blocks=Math.min(999,this.p.blocks+1)
    if(blast&&this.rand()<.34)this.puff(at,BLOCKS[t][1],2,5,.14)
  }
  damageUnit(e,amount,at,critical=false,origin=null){
    if(e.hp<=0)return
    const p=this.p,damage=Math.round(amount)
    e.hp=Math.max(0,e.hp-damage);e.flash=.115;e.alert=15;e.hurt=2.8;e.goal=point(p.x,p.y,p.z)
    e.stun=Math.min(.21,e.stun+(critical?.095:.028))
    this.puff(at,critical?0xffce55:0xff6247,critical?8:4)
    if(e.hp>0&&damage>0)this.event('spray',{at,critical,dir:toward(origin||this.eye,at)})
    this.event('number',{at,damage,critical})
    this.sfx(critical?'crit':'hit',at)
    p.hit=.152;p.crit=critical
    if(e.hp===0){
      const center=point(e.x,e.y+(e.drone?.42:KINDS[e.kind].size),e.z)
      if(isTitan(e)){
        for(const shot of this.orbs)if(shot.kind==='enemy')shot.ttl=0
        const k=TITANS[e.titan]
        center.y=e.y+1.9+titanLift(e,this.time)
        this.event('rupture',{at:center})
        this.puff(center,k.tint,70,9,.27)
        for(let j=0;j<12;j++){
          const a=TAU*j/12,r=e.titan===0?2.1:e.titan===1?3.2:1.7
          const side=Math.sin(a)*r
          const y=e.titan===0?-1.35:e.titan===1?Math.abs(side)*.52:r*Math.cos(a)
          const depth=e.titan===0?r*Math.cos(a):0
          this.puff(point(e.x+side*Math.cos(e.yaw)+depth*Math.sin(e.yaw),center.y+y,e.z-side*Math.sin(e.yaw)+depth*Math.cos(e.yaw)),j%2?k.light:k.tint,7,5,.17)
        }
        this.sfx('boom',center)
      }
      this.event('wreck',{type:e.kind,id:e.id,at:center,hit:at,yaw:e.yaw,walk:e.walk,
        vx:e.vx,vy:e.vy,vz:e.vz,dir:toward(origin||this.eye,center),blast:!!origin,critical})
      this.stats.kills++
      if(critical)this.stats.crit++
      p.streak=this.time-p.lastFrag<4.5?p.streak+1:1;p.lastFrag=this.time
      this.puff(at,0x46384b,26,6,.14)
      this.puff(at,0xff8d40,17,5,.126)
      this.sfx('kill',at)
      const n=isTitan(e)?reward(this.wave.number):e.kind==='heavy'?4:2
      this.event('frag',{name:isTitan(e)?TITANS[e.titan].name:KINDS[e.kind].name,n,critical,streak:p.streak})
      if(!this.sandbox){
        this.shard(n)
        const bonus=instantRoll(this,isTitan(e)?'titan':e.kind)
        if(bonus)this.drop(bonus,e)
        if(this.rand()<.53||this.mode===1)this.drop(['supply','supply','heal','charge','shield'][Math.floor(this.rand()*5)],e)
      }
    }
  }
  foundation(b){
    const x=Math.floor(b.x),z=Math.floor(b.z)
    let support=0
    for(let i=x-1;i<=x+1;i++)for(let k=z-1;k<=z+1;k++){
      if(this.w.get(i,b.y-1,k))support++
    }
    return support
  }
  damageBeacon(b,amount,at){
    if(b.hp<=0)return
    b.hp=Math.max(0,b.hp-Math.round(amount));b.flash=.16
    this.p.hit=.13;this.p.crit=false
    this.puff(at,0xff6244,6);this.sfx('hit',at)
    this.event('number',{at,damage:Math.round(amount),critical:false})
    if(b.hp<=0){
      this.event('rupture',{at:point(b.x,b.y+1.7,b.z)})
      this.shard(8)
      this.queue.push({at:point(b.x,b.y+1,b.z),r:3.9,damage:128,t:this.time+.21})
      this.p.balls=Math.min(9,this.p.balls+1)
      this.p.shield=this.shieldMax;this.p.hp=Math.min(100,this.p.hp+30)
      this.sfx('goal')
      if(this.count===3){
        this.extraction=true;this.banner('撤离通道已开启',this.trial?'前往 H 标记处撤离':'前往北侧停机坪')
        if(this.customGuards!==0)this.spawnAround(3,true)
      }else{
        this.banner(b.label+' 信标已摧毁','剩余 '+(3-this.count)+' 座  ·  护盾已充满')
        if(this.customGuards!==0)this.spawnAround(2,true)
      }
    }
  }
  hurt(amount,source){
    const p=this.p
    if(p.immune>0||p.dash>0||this.status!=='playing'||this.sandbox)return
    const dmg=Math.max(1,Math.round(amount*diffMul[this.difficulty]))
    const used=Math.min(dmg,p.shield)
    p.shield-=used;p.hp=Math.max(0,p.hp-dmg+Math.ceil(used));p.regen=5.5
    p.hurt=.57;p.hurtAngle=Math.atan2(source.x-p.x,p.z-source.z)
    this.sfx(used?'shieldHit':'hurt');this.event('shake',{amount:.05})
    if(p.hp===0){
      this.status=this.respawns?'down':'dead'
      this.sfx('dead')
    }
  }
  orb(kind,o,d,speed,damage,ttl,source=null){
    const q={id:this.serial++,kind,...o,vx:d.x*speed,vy:d.y*speed,vz:d.z*speed,damage,ttl,source,age:0}
    this.orbs.push(q)
    return q
  }
  blast(at,r,damage){
    const {W,D,H}=this.w
    const w=this.w,p=this.p
    const center=point(p.x,p.y+.7,p.z),pd=dist(at,center)
    if(pd<r*1.4){
      const t=1-pd/(r*1.4)
      // Overload amplifies the hit on guards, not the user's splash penalty.
      this.hurt(Math.min(245,damage)*.55*t,at)
      const v=toward(at,center)
      p.vx+=v.x*13*t;p.vz+=v.z*13*t;p.vy+=Math.max(3,v.y*16)*t
    }
    for(const e of this.units){
      if(e.hp<=0)continue
      const pos=point(e.x,e.y+(isTitan(e)?1.9+titanLift(e,this.time):KINDS[e.kind].reach*.5),e.z),d=dist(pos,at)
      if(d<r*1.59){
        this.damageUnit(e,damage*clamp(1.27-d/(r*1.6),.09,1),pos,false,at)
        if(!isTitan(e))e.vy+=clamp(7-d,0,7)
      }
    }
    for(const b of this.targets){
      const core=point(b.x,b.y+1.3,b.z),d=dist(core,at)
      if(d<r*1.6)this.damageBeacon(b,damage*clamp(1.45-d/(r*1.8),.25,1),core)
    }
    let hits=0
    // Sample the original blast volume. Destruction order must not change shielding.
    const occupied=new Set()
    for(let y=Math.max(1,Math.floor(at.y-r));y<=Math.min(H-1,at.y+r);y++)for(let z=Math.max(0,Math.floor(at.z-r));z<=Math.min(D-1,at.z+r);z++)for(let x=Math.max(0,Math.floor(at.x-r));x<=Math.min(W-1,at.x+r);x++){
      if(w.get(x,y,z))occupied.add(x+W*(z+D*y))
    }
    for(let y=Math.max(1,Math.floor(at.y-r));y<=Math.min(H-1,at.y+r);y++)for(let z=Math.max(0,Math.floor(at.z-r));z<=Math.min(D-1,at.z+r);z++)for(let x=Math.max(0,Math.floor(at.x-r));x<=Math.min(W-1,at.x+r);x++){
      const t=w.get(x,y,z)
      if(!t)continue
      const d=Math.hypot(x+.5-at.x,y+.5-at.y,z+.5-at.z)
      if(d>r*(.85+.2*this.rand()))continue
      let energy=1.32-.74*d/r
      for(let i=1;i<d-.55;i++){
        const f=i/d
        if(occupied.has(Math.floor(at.x+(x+.5-at.x)*f)+W*(Math.floor(at.z+(z+.5-at.z)*f)+D*Math.floor(at.y+(y+.5-at.y)*f))))energy*=.64
      }
      const id=w.hit(x,y,z,Math.max(1,damage*(1.48-d/r)))
      if(id){this.broken(x,y,z,id,false,true,at,energy);hits++}
    }
    this.event('blast',{at,r});this.sfx('boom',at)
    this.event('shake',{amount:.18*clamp(1-pd/40,0,1)})
    this.puff(at,0xffb038,42,10,.21);this.puff(at,0xff5732,39,8,.17)
    this.puff(at,0x51475a,25,5,.26)
    return hits
  }

  tickOrbs(dt){
    const p=this.p,w=this.w
    for(const q of this.orbs){
      if(q.ttl<=0&&q.kind==='enemy')continue
      const enemy=q.kind==='enemy'
      if(q.kind==='ball'){
        const src=point(q.x,q.y,q.z),impact=this.grenadeStep(q,dt)
        if(impact?.end)this.blast(impact.end,3.75,q.damage)
        else if(impact?.loud)this.sfx('bounce',q)
        else if(!impact&&this.rand()<.52&&q.age>.18)this.puff(src,0xffe068,1,.7,.105)
        continue
      }
      q.age+=dt;q.ttl-=dt
      const d=normalized(q.vx,q.vy,q.vz),len=Math.hypot(q.vx,q.vy,q.vz)*dt+.05
      const src=point(q.x,q.y,q.z)
      const h=enemy?w.trace(q,d,len):this.trace(q,d,len)
      if(enemy){
        const t=castBox(src,d,p.x,p.y+p.h*.5,p.z,.44,p.h*.5,.44,h?h.t:len)
        if(t<Infinity){
          this.hurt(q.damage,q.source||q);q.ttl=-1
          this.puff(src,0xff6c54,6)
          continue
        }
      }
      if(h||q.ttl<=0){
        q.ttl=-1
        const at=h?.at||src
        if(enemy){
          if(h){
            this.puff(at,0xff5e34,5)
            const t=w.hit(h.x,h.y,h.z,11)
            if(t)this.broken(h.x,h.y,h.z,t,false,true,h)
          }
        }else{
          if(h?.type==='unit'||h?.type==='beacon')this.stats.hits++
          this.blast(at,3.28,q.damage)
        }
        continue
      }
      q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt
      if(q.x<0||q.z<0||q.x>this.w.W||q.z>this.w.D||q.y<0||q.y>this.w.H+32)q.ttl=-1
      if(!enemy&&this.rand()<.52)this.puff(src,0xff844d,1,.7,.105)
    }
    this.orbs=this.orbs.filter(q=>q.ttl>0)
    const pending=this.queue
    this.queue=[]
    let chain=0
    for(const q of pending){
      if(this.time<q.t||chain>=5)this.queue.push(q)
      else{this.blast(q.at,q.r,q.damage);chain++}
    }
    // Large player-made arrays can generate thousands of identical effects.
    // Coalesce only overlapping bursts in crowded queues. Keep mission
    // objectives separate and preserve queue order across a save and reload.
    if(this.queue.length>96){
      const width=this.queue.length>2048?5:3,occupied=new Set()
      this.queue=this.queue.filter(q=>{
        if(q.r!==3.6)return true
        const a=q.at,id=this.w.index(Math.floor(a.x/width),Math.floor(a.y/width),Math.floor(a.z/width))
        if(occupied.has(id))return false
        occupied.add(id)
        return true
      })
    }
  }
  tickLoot(dt){
    const p=this.p
    for(const l of this.loot){
      l.age+=dt
      if(!this.w.collides(l.x,l.y-.06,l.z,.13,.31)||l.vy>0){
        l.vy=Math.max(-14,l.vy-16*dt)
        l.y+=l.vy*dt
        if(this.w.collides(l.x,l.y,l.z,.13,.31)){
          if(l.vy<0)l.y=Math.ceil(l.y)
          else l.y=Math.floor(l.y+.31)-.31
          l.vy=0
        }
      }
      if(flat(l,p)>1.44||Math.abs(l.y+.4-p.y-.7)>1.8||l.age<.18)continue
      let take=true
      if(aura[l.kind]&&this.w.trace(this.eye,toward(this.eye,plus(l,point(0,1,0),.43)),Math.max(0,dist(this.eye,plus(l,point(0,1,0),.43))-.08)))continue
      switch(l.kind){
        case 'heart':if(p.hp<100)p.hp=Math.min(100,p.hp+30);else take=false;break
        case 'shoes':p.boost=boostDuration;break
        case 'heal':if(p.heal<5)p.heal++;else if(p.hp<100)p.hp=Math.min(100,p.hp+42);else take=false;break
        case 'charge':if(p.balls<9)p.balls++;else take=false;break
        case 'shield':if(p.shield<this.shieldMax)p.shield=Math.min(this.shieldMax,p.shield+Math.max(40,this.shieldMax*.25));else take=false;break
        case 'supply':{
          take=false
          GEAR.forEach((g,j)=>{
            if(g.mag&&p.stock[j]<g.stock*1.5){p.stock[j]=Math.min(g.stock*1.5,p.stock[j]+g.mag*2);take=true}
          })
          break
        }
        case 'upgrade':this.shard(5);break
        case 'crystal':this.shard(l.qty);break
      }
      if(take){
        l.used=true
        if(aura[l.kind]){
          const at=point(l.x,l.y+.64,l.z)
          this.event('absorb',{item:l.kind,at,color:aura[l.kind]})
          this.sfx(l.kind)
          continue
        }
        this.sfx('pickup');this.toast((LOOT_NAMES[l.kind]||'物资')+' +'+(l.kind==='upgrade'?5:l.qty),'cyan')
        this.puff(point(l.x,l.y+.42,l.z),0x58ffde,8,2,.085)
      }
    }
    this.loot=this.loot.filter(l=>!l.used&&(l.fixed||l.age<120))
  }
  enemyStep(e,dt){
    if(e.hp<=0)return
    if(isTitan(e))return stepTitan(this,e,dt)
    const p=this.p,w=this.w,k=KINDS[e.kind],drone=e.drone
    const d=dist(p,e),range=flat(p,e)
    for(const key of ['flash','stun','hurt','alert','melee','plan','sight','shot','roam'])e[key]=Math.max(0,e[key]-dt)
    if(d>53&&this.mode!==1&&e.alert<=0)return
    const eye=point(e.x,e.y+(drone?.44:1.36*k.size),e.z)
    const target=point(p.x,p.y+p.h*.63,p.z)
    const towardP=toward(eye,target)
    if(e.sight<=0){
      e.sight=.085+this.rand()*.085
      e.seen=d<k.range+8&&!w.trace(eye,towardP,dist(eye,target)-.16)
      if(e.seen&&(e.alert>0||d<k.range*(p.h===LOW?.54:1)||this.mode===1)){
        if(e.alert<=0)e.shot=Math.max(e.shot,1.18+this.rand()*.61)
        e.alert=12;e.goal=point(p.x,p.y,p.z)
      }
      if(this.mode===1){e.alert=20;e.goal=point(p.x,p.y,p.z)}
    }
    const chase=e.alert>0,combat=chase&&e.seen
    if(!chase&&e.roam<=0){
      e.roam=2+this.rand()*5
      const a=this.rand()*TAU
      e.goal=point(e.home.x+Math.cos(a)*2.2,e.home.y,e.home.z+Math.sin(a)*2.2)
    }
    let dest=e.goal
    if(!drone&&chase&&!combat&&d<(w.modern?88:65)){
      if(e.plan<=0){
        e.plan=.68+this.rand()*.67
        e.route=findRoute(w,e,dest,k.reach,w.modern?620:280)
      }
      while(e.route.length&&flat(e,e.route[0])<.38)e.route.shift()
      if(e.route.length)dest=e.route[0]
    }else e.route=[]
    const a=combat?Math.atan2(p.x-e.x,p.z-e.z):Math.atan2(dest.x-e.x,dest.z-e.z)
    e.yaw+=wrap(a-e.yaw)*Math.min(1,dt*(combat?7:3.9))
    const side=e.toggle*Math.sin(this.time*.86+e.phase)
    let forward=combat?(range>(drone?13:10)?1:range<4.1?-.72:.04):(flat(e,dest)>(e.route.length?.27:.62)?1:0)
    let lateral=combat?side*(drone?.92:.63):0
    const speed=k.speed*(chase?1:.38)*(e.warm>0?.44:1)*(e.stun>0?.14:1)
    let vx=(Math.sin(a)*forward+Math.cos(a)*lateral)*speed
    let vz=(Math.cos(a)*forward-Math.sin(a)*lateral)*speed
    // Separate crowd members without pushing solid bodies through walls.
    for(const b of this.units){
      if(e===b||Math.abs(e.x-b.x)>1.8||Math.abs(e.z-b.z)>1.8||Math.abs(e.y-b.y)>1.5)continue
      const dist=Math.hypot(e.x-b.x,e.z-b.z)||.01
      if(dist<1.43){
        const mag=(1.43-dist)*3.4/dist
        vx+=(e.x-b.x)*mag;vz+=(e.z-b.z)*mag
      }
    }
    if(range<1.3){
      const mag=(1.3-range)*8/(range||.1)
      vx+=(e.x-p.x)*mag;vz+=(e.z-p.z)*mag
    }
    e.vx=damp(e.vx,vx,8,dt);e.vz=damp(e.vz,vz,8,dt)
    if(drone){
      const floor=w.surface(e.x,e.z,e.y)
      const high=clamp(Math.max(floor+2.85,chase?p.y+2.92:e.home.y)+Math.sin(this.time*1.9+e.phase)*.53,2,w.H+3)
      const ahead=w.collides(e.x+.4*Math.sin(a),e.y,e.z+.4*Math.cos(a),k.r,k.reach)
      e.vy=damp(e.vy,ahead?4.5:clamp((high-e.y)*3,-4,4),6,dt)
    }else{
      e.vy=Math.max(-22,e.vy-23*dt)
      if(e.onGround&&dest.y>e.y+1.2&&flat(e,dest)<3.4)e.vy=8.2
    }
    moveBody(w,e,dt,k.r,k.reach,!drone,drone)
    if(w.voidY&&e.y<w.voidY){e.hp=0;return}
    e.walk+=Math.hypot(e.vx,e.vz)*dt*3.9
    if(this.mode===1&&!combat){
      // If the route ends at a sealed room, show the impact before the next hit.
      const stalled=range<1||Math.hypot(e.vx,e.vz)<.65
      e.blocked=stalled?(e.blocked||0)+dt:0
      if(e.blocked>=1.35&&e.melee<=0){
        const h=w.trace(eye,towardP,Math.min(2.4,d+.2))
        if(h&&h.y>0){
          const t=w.hit(h.x,h.y,h.z,e.kind==='heavy'?84:39)
          this.puff(plus(h.at,towardP,-.12),BLOCKS[h.tile][1],8,2.8,.104)
          this.sfx('break',h.at)
          if(t)this.broken(h.x,h.y,h.z,t,false,true,h)
          e.melee=.92
          e.plan=0
        }
      }
    }else e.blocked=0
    if(combat&&d<1.45&&!drone&&e.melee<=0){this.hurt(k.damage*1.2*this.waveScale.attack,e);e.melee=1.1}
    if(!combat||d>k.range+1||p.immune>1.15){e.warm=0;return}
    if(e.shot<=0&&e.warm<=0){
      e.warm=drone?.35:.52
      this.sfx('lock',eye)
    }
    if(e.warm>0){
      e.warm-=dt
      if(e.warm<=0){
        e.warm=0
        const speed=(e.kind==='heavy'?11:14)*(1+.08*(this.difficulty-1))
        const error=(this.rand()-.5)*.052
        const lead=.18*clamp(d/speed,0,1)
        const dir=normalized(target.x+p.vx*lead-eye.x+error*d,target.y-eye.y+.14*(this.rand()-.5),target.z+p.vz*lead-eye.z-error*d)
        const damage=k.damage*this.waveScale.attack
        this.orb('enemy',eye,dir,speed,damage,4,eye)
        if(e.kind==='heavy'){
          for(const dx of [-1,1])this.orb('enemy',eye,normalized(dir.x+dx*dir.z*.132,dir.y,dir.z-dx*dir.x*.132),speed,damage*.67,4,eye)
        }
        this.sfx('enemy',eye);this.puff(eye,0xff6822,4,2,.07)
        e.shot=k.rate*(.8+this.rand()*.4)/(.5+.5*diffMul[this.difficulty])
      }
    }
  }
  spawnAround(n,pursue=true,reinforce=false){
    const p=this.p
    for(let j=0;j<n;j++){
      const a=this.rand()*TAU
      let point1,backup
      const eligible=pos=>pos&&pos.y>(this.w.voidY||0)&&flat(pos,p)>=9&&!this.units.some(e=>flat(pos,e)<1.3)
      for(let attempt=0;attempt<25;attempt++){
        const ang=a+attempt*2.4,r=12+this.rand()*10
        const x=p.x+r*Math.cos(ang),z=p.z+r*Math.sin(ang)
        if(x<3||x>this.w.W-4||z<3||z>this.w.D-4)continue
        const pos=this.freeSpot(point(x,p.y,z),.39,2,attempt<4?10:3)
        if(!eligible(pos)||Math.abs(pos.y-p.y)>3){
          const X=Math.floor(x)+.5,Z=Math.floor(z)+.5,alt=point(X,this.w.top(X,Z),Z)
          if(eligible(alt)&&(!backup||Math.abs(p.y-alt.y)<Math.abs(p.y-backup.y)))backup=alt
          continue
        }
        point1=pos;break
      }
      if(!point1)point1=backup
      if(!point1)continue
      const special=!reinforce&&this.mode===1&&this.wave.number%5===0&&j===0
      const b=this.rand(),kind=special?'heavy':b<.25||p.y-point1.y>6?'drone':b<.4&&this.wave.number>1?'heavy':'walker'
      const e=this.addUnit(kind,point1,pursue)
      if(e){
        if(special){e.hp*=2;e.max=e.hp}
        this.puff(e,0xe7a65c,13,4)
      }
    }
  }
  summonUnit(){
    if(this.units.length>35)return this.toast('守卫数量已达上限')
    const dir=this.aimDir,at=plus(this.eye,dir,10)
    const hit=this.w.trace(this.eye,dir,10)
    const pos=this.freeSpot(hit?plus(hit.at,dir,-1):at,.4,2)
    if(!pos)return this.toast('前方没有可站立的位置')
    const kind=['walker','drone','heavy'][this.summon++%3]
    const e=this.addUnit(kind,pos,true)
    if(e){this.toast('已召唤 '+KINDS[kind].name,'cyan');this.sfx('goal');this.puff(pos,0x77ffff,15)}
  }
  get scanRadius(){
    const a=this.wave
    if(a.boss&&this.time-a.last<3)return 32*(this.time-a.last)**2
    if(this.mode!==1||!a.number||!a.rebuild||a.incoming>9)return -1
    const t=Math.abs(a.incoming-6)
    return 32*t*t
  }
  rebuildField(){
    const {w,p}=this
    const restored=[]
    const stride=Math.max(1,Math.ceil(w.changed.size/4800))
    let cursor=0
    for(const i of w.changed){
      if(cursor++%stride)continue
      const pos=this.w.coords(i)
      if(Math.abs(pos.x-p.x)<38&&Math.abs(pos.z-p.z)<38)restored.push(pos)
    }
    w.reconstruct(this.blueprintWorld)
    this.queue.length=this.orbs.length=this.loot.length=0
    this.collapseAt=0
    for(const item of w.loot)if(!this.trial||!w.collides(item.x,item.y,item.z,.18,.74))this.drop(item.kind,item,1,true)
    // Preserve the view and position where possible. A vanished perch or
    // restored tunnel wall needs a supported landing spot.
    if(w.collides(p.x,p.y,p.z,BODY,HEIGHT)||!w.collides(p.x,p.y-.12,p.z,BODY,HEIGHT)){
      const spot=this.freeSpot(p,BODY,HEIGHT,3)||this.freeSpot(point(p.x,w.top(p.x,p.z),p.z))||w.start
      Object.assign(p,spawnBody(spot),{slide:0,dash:0,land:0,h:HEIGHT,eye:EYE})
    }
    p.immune=Math.max(1.6,p.immune)
    this.event('rebuild',{restored})
    this.sfx('restore')
    this.banner('战场重构完成','地形与补给已复原  ·  强化保留')
  }
  tickMode(dt){
    if(this.mode===0&&this.extraction&&flat(this.p,this.exit)<5.3&&Math.abs(this.p.y-this.exit.y)<4.1){
      this.status='won';this.sfx('win')
    }else if(this.mode===1){
      const a=this.wave
      if(a.boss){
        if(!this.units.some(e=>isTitan(e)&&e.hp>0)){
          a.boss=false;a.incoming=6;a.remaining=0
          if(this.drill!==undefined){this.status='won';this.sfx('win');return}
          this.orbs=this.orbs.filter(o=>o.kind!=='enemy')
          this.p.shield=this.shieldMax
          this.banner('首领已击破','护盾恢复  ·  晶片 +'+reward(a.number))
          this.sfx('goal')
        }
        return
      }
      if(a.incoming>0){
        a.incoming-=dt
        if(a.rebuild&&a.incoming<=6){
          a.rebuild=false
          this.rebuildField()
          if(!a.legacy){
            a.last=this.time
            deploy(this,a.champion??Math.floor(this.rand()*3))
            delete a.champion
            return
          }
          delete a.legacy
        }
        if(a.incoming<=0){
          a.number++
          a.incoming=-1;a.last=this.time
          const n=population(a.number)
          this.spawnAround(Math.min(n,fieldLimit(a.number)))
          a.reserve=Math.max(0,n-this.units.length)
          a.countdown=3
          a.remaining=n
          this.banner('第 '+a.number+' 波',a.number%5===0?'重装精英出动':'消灭所有守卫')
          this.sfx('wave')
        }
      }else{
        if(a.reserve>0){
          a.countdown-=dt
          const live=this.units.length,space=fieldLimit(a.number)-live
          if(space>0&&(a.countdown<=0||!live)){
            this.spawnAround(Math.min(space,a.reserve,5),true,true)
            const added=this.units.length-live
            a.reserve-=added
            // Never strand the player if a custom arena has no viable spawns.
            if(!live&&!added)a.reserve=0
            a.countdown=2.6
          }
        }
        a.remaining=this.units.length+(a.reserve||0)
        if(!a.remaining){
          a.rebuild=a.number>0&&a.number%REBUILD===0
          if(a.rebuild)a.champion=Math.floor(this.rand()*3)
          a.incoming=a.rebuild?12:9
          const p=this.p
          p.hp=Math.min(100,p.hp+27);p.shield=this.shieldMax
          p.balls=Math.min(9,p.balls+1);p.blocks=Math.min(999,p.blocks+15)
          GEAR.forEach((g,i)=>{if(g.mag)p.stock[i]=Math.min(g.stock*1.5,p.stock[i]+g.mag)})
          this.shard(3)
          if(a.rebuild){
            this.banner('轨道阵列充能','6 秒后重构  ·  '+TITANS[a.champion].name+' 即将降临')
            this.sfx('chargeGrid')
          }else{
            this.banner('区域已清空','已补给弹药和护盾')
            this.sfx('goal')
          }
        }
        // Resolve stragglers that fall into sealed shafts or get cut off by a collapse.
        if(this.time-a.last>8){
          a.last=this.time
          for(const e of this.units)if(!e.seen&&!e.route.length&&e.blocked>=4&&dist(this.p,e)>12&&this.rand()<.1){
            const k=KINDS[e.kind]
            const pos=this.freeSpot(plus(this.p,direction(this.p.yaw+2.3+this.rand(),0),14),k.r,k.reach)
            if(pos&&flat(pos,this.p)>6){
              if(e.drone&&!this.w.collides(pos.x,pos.y+2,pos.z,k.r,k.reach))pos.y+=2
              Object.assign(e,spawnBody(pos))
              e.blocked=0;e.plan=0;e.sight=0
              this.puff(pos,0xe7a65c,12,4)
            }
          }
        }
      }
    }
  }
  collapse(){
    if(!this.w.touched.size)return
    this.collapseAt=this.time+.095
    let pieces=0,falling=[]
    this.w.collapse((x,y,z,t,n)=>{
      if(pieces++<52&&this.rand()<Math.min(1,65/n))this.puff(point(x+.5,y+.5,z+.5),BLOCKS[t][1],3,2.5,.23)
      if(falling.length<2400)falling.push({x,y,z,t})
      this.stats.broken++
    })
    if(falling.length)this.event('tumble',{cells:falling})
    if(pieces>4)this.sfx('collapse')
    for(const b of this.targets){
      if(b.hp<=0||this.foundation(b))continue
      this.toast(b.label+' 信标失去支撑','gold')
      this.puff(point(b.x,b.y+.55,b.z),0xffba47,36,5,.25)
      this.damageBeacon(b,b.hp,point(b.x,b.y+1.55,b.z))
    }
  }
  tick(dt,input=emptyInput()){
    if(this.status!=='playing')return
    this.time+=dt
    const p=this.p
    p.boost=p.boost<=dt+1e-9?0:p.boost-dt
    for(const key of ['cool','swap','flash','hit','hurt','hand','ballCD','regen'])p[key]=Math.max(0,p[key]-dt)
    this.inspect=Math.max(0,this.inspect-dt)
    this.slash=Math.max(0,this.slash-dt)
    if(input.aim&&p.slot<4)this.inspect=0
    p.aim=this.p.slot<4&&!!input.aim&&p.reload<=0
    p.zoom=damp(p.zoom,p.aim?1:0,17,dt)
    p.recoil=damp(p.recoil,0,13,dt);p.kick=damp(p.kick,0,14,dt)
    p.spread=damp(p.spread,0,6.7,dt)
    if(!p.regen&&p.shield<this.shieldMax)p.shield=Math.min(this.shieldMax,p.shield+Math.max(6.5,this.shieldMax*.052)*dt)
    if(p.reload>0){
      if(p.reload<=dt)p.reloadCarry=Math.min(STEP,dt-p.reload)
      p.reload=Math.max(0,p.reload-dt)
      if(!p.reload){
        const g=this.gear,k=p.slot,n=Math.min(g.mag-p.ammo[k],p.stock[k])
        p.stock[k]-=n;p.ammo[k]+=n;this.sfx('ready')
      }
    }
    movePlayer(this,dt,input)
    if(this.w.voidY&&!p.fly&&p.y<this.w.voidY){
      this.relocate();this.sfx('dash');p.shield=Math.max(0,p.shield-25)
    }
    if(this.pendingCut){
      const move=STRIKES[+this.heavy]
      if(this.slash<=move.duration-move.impact+1e-9){
        this.pendingCut=false
        if(p.slot===6)this.cut(true,this.heavy)
      }
    }
    if(!input.fire)this.blockFire=false
    if(this.blockFire)p.buffer=0
    else if(p.slot===7)this.grenadeInput(input)
    else if(p.slot===6){
      if(input.aim&&!this.aimHeld)this.heavyBuffer=.28
      if(this.heavyBuffer>0||input.aim)this.fire(true)
      else if(input.fire||p.buffer>0)this.fire()
      this.heavyBuffer=Math.max(0,this.heavyBuffer-dt)
    }else if((input.fire||p.buffer>0||(p.slot===5&&input.aim))&&p.reload<=0)this.fire(p.slot===5&&input.aim)
    this.fireHeld=!!input.fire;this.aimHeld=!!input.aim
    p.buffer=Math.max(0,p.buffer-dt)
    for(const e of this.units)this.enemyStep(e,dt)
    for(const b of this.targets)b.flash=Math.max(0,b.flash-dt)
    this.tickOrbs(dt)
    this.tickLoot(dt)
    this.units=this.units.filter(u=>u.hp>0)
    if(this.w.changes)this.commitEdit()
    else if(this.time>=this.collapseAt)this.collapse()
    if(this.chainEdit&&!this.queue.length){this.chainEdit=null;this.chainIds=null}
    if(this.status==='playing')this.tickMode(dt)
  }
}

