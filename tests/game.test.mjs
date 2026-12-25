import test from 'node:test'
import assert from 'node:assert/strict'
import {STEP,PI,TAU,BODY,HEIGHT,LOW,point,dist,flat,rand,normalized,direction,GEAR,ARENAS,BUILD_MAPS} from '../src/core.js'
import {B,BLOCKS,W,H,D,FLOOR as F,World,index,coords,ci} from '../src/world.js'
import {Game,loadGame,emptyInput,KINDS} from '../src/game.js'
import {findRoute,moveBody,spawnBody} from '../src/motion.js'
import {terrainMesh} from '../src/mesh.js'
function run(game,seconds,input=emptyInput()){
  for(let j=0;j<Math.round(seconds/STEP);j++)game.tick(STEP,input)
}
const sandbox=()=>new Game({mode:2})
const aim=(g,at)=>{
  const o=g.eye
  g.p.yaw=Math.atan2(at.x-o.x,o.z-at.z)
  g.p.pitch=Math.atan2(at.y-o.y,flat(o,at))
}
const eq=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b)

test('initial state and traversable routes in all environments',()=>{
  for(const region of ARENAS){
    const g=new Game({region}),w=g.w
    assert.ok(!w.collides(g.p.x,g.p.y,g.p.z,BODY,HEIGHT))
    assert.equal(g.targets.length,3)
    assert.ok(g.units.length>=12)
    for(const e of g.units)assert.ok(!w.collides(e.x,e.y,e.z,KINDS[e.kind].r,KINDS[e.kind].reach))
    for(const target of [...g.targets,g.exit]){
      assert.equal(w.surface(target.x,target.z,target.y-1),target.y)
      assert.ok(!w.collides(target.x,target.y,target.z,.99,3.52))
      const path=findRoute(w,g.p,target,HEIGHT,15000)
      assert.ok(path.length>10&&flat(path[0],g.p)<1.1)
      assert.ok(flat(path.at(-1),target)<1.1)
      for(const step of path)assert.ok(!w.collides(step.x,step.y,step.z,BODY,HEIGHT))
    }
    for(const pickup of g.loot)assert.ok(!w.collides(pickup.x,pickup.y,pickup.z,.2,.5))
    for(let i=0;i<W*D;i++)assert.equal(w.data[i],B.rock)
  }
})
test('deterministic terrain and indexed voxel round trip',()=>{
  const a=new World(0,735),b=new World(0,735),c=new World(2,735)
  assert.deepEqual(a.data,b.data)
  assert.ok(a.data.some((t,i)=>t!==c.data[i]))
  for(let i=0;i<a.data.length;i+=239){
    const p=coords(i)
    assert.equal(index(p.x,p.y,p.z),i)
    assert.ok(BLOCKS[a.data[i]]||a.data[i]===0)
  }
})
test('3D DDA hits first occupied face, including axis-aligned and boundary rays',()=>{
  const w=new World(),o=point(64.5,12.5,103.5)
  w.set(64,12,98,B.steel)
  let a=w.trace(o,point(0,0,-1))
  eq(a.t,4.5);assert.equal(a.nz,1);assert.equal(a.tile,B.steel)
  assert.equal(w.trace(o,point(0,0,-1),4.4),null)
  a=w.trace(o,point(0,-1,0));eq(a.t,1.5);assert.equal(a.ny,1)
  a=w.trace(point(64,12.5,99),point(0,0,-1));eq(a.t,0);assert.equal(a.nz,1)
  assert.equal(w.trace(point(64,40,90),point(0,1,0)),null)
  assert.equal(w.trace(point(64,53,104),point(0,-1,0))?.y,10)
})
test('persistent partial damage and geometry updates across chunk boundaries',()=>{
  const w=new World()
  w.set(63,11,99,B.steel);w.set(64,11,99,B.plank)
  w.dirty.clear()
  assert.equal(w.hit(63,11,99,33),0)
  assert.ok(w.dirty.has(ci(63,99))&&w.dirty.has(ci(64,99)))
  const patch=w.serialize(),restored=new World()
  restored.restore(patch)
  assert.deepEqual(restored.data,w.data);assert.deepEqual(restored.damage,w.damage)
  assert.equal(restored.hit(63,11,99,100),B.steel)
  assert.equal(restored.get(63,11,99),0)
  assert.equal(restored.top(63,99),F)
  assert.equal(restored.set(9,0,10,0),false)
  assert.equal(restored.get(9,0,10),B.rock)
  assert.throws(()=>restored.restore({runs:[9,B.steel,1],damage:[]}))
  const geom=terrainMesh(restored,4,6)
  assert.ok(geom.index.count>100)
  assert.ok(geom.getAttribute('position').array.every(Number.isFinite))
  assert.equal(geom.getAttribute('position').count,geom.getAttribute('uv').count)
})
test('removing a support collapses the disconnected piece, never the neighboring building',()=>{
  const w=new World()
  for(let j=0;j<5;j++)w.set(64,F+j,101,B.wood)
  for(let k=0;k<4;k++)w.set(65+k,F+4,101,B.glass)
  w.set(64,F,101,0)
  const pieces=[]
  w.collapse((x,y,z,t)=>pieces.push(t))
  assert.equal(pieces.length,8)
  assert.equal(w.top(64,101),F)
  assert.equal(w.changed.size,0)
  w.set(63,F,101,B.wood);w.set(64,F,101,B.wood)
  w.set(63,F+1,101,B.glass);w.set(64,F+1,101,B.glass)
  w.set(63,F,101,0);w.collapse(()=>assert.fail('still supported'))
  assert.equal(w.get(63,F+1,101),B.glass)
})
test('standing, sliding, jumping twice, dashing and ceiling collision',()=>{
  const g=sandbox(),p=g.p,i=emptyInput()
  i.keys.add('KeyW');i.keys.add('ShiftLeft')
  run(g,.55,i);assert.ok(p.z<101&&p.sprint&&p.stamina===100)
  i.keys.add('KeyC');run(g,.05,i)
  assert.ok(p.slide>0&&p.h<HEIGHT&&p.stamina<100)
  i.keys.clear();run(g,.65,i)
  g.key('Space');run(g,.31,i)
  const peak=p.y
  assert.ok(peak>F+1.25)
  g.key('Space');run(g,.25,i);assert.ok(p.y>peak+.8);assert.equal(p.jumps,2)
  const vy=p.vy;g.key('Space');run(g,.02,i);assert.ok(p.vy<vy)
  run(g,1.5,i);assert.ok(p.onGround)
  const z=p.z;g.key('KeyQ');run(g,.18,i)
  assert.ok(p.dashCD>1&&p.z<z-2)
  const x=64
  g.relocate();g.w.set(x,F+2,104,B.steel)
  g.key('Space');run(g,.04)
  assert.ok(p.y<=F+2-p.h+.0001&&!g.w.collides(p.x,p.y,p.z,BODY,p.h))
})
test('crouching and sliding enter a one-block tunnel, persist inside and stand on exit',()=>{
  for(const slide of [false,true]){
    let g=new Game({mode:2,region:3})
    const i=emptyInput()
    for(let x=63;x<66;x++)for(let z=50;z<=63;z++)g.w.set(x,F+1,z,B.steel)
    i.keys.add('KeyW')
    if(slide){
      i.keys.add('ShiftLeft')
      run(g,.37,i)
      assert.ok(g.p.vz<-6)
    }else{
      run(g,1,i)
      assert.ok(g.p.z>=64+BODY-.0001)
    }
    i.keys.add('KeyC')
    run(g,.35,i)
    assert.equal(g.p.h,LOW)
    assert.equal(g.p.slide>0,slide)
    assert.ok(g.p.z<64-BODY)
    i.keys.delete('KeyC')
    i.keys.delete('ShiftLeft')
    g.key('Space')
    run(g,.29,i)
    assert.ok(g.p.y+g.p.h<=F+1.00001&&g.eye.y<F+1)
    g=loadGame(g.save())
    assert.equal(g.p.h,LOW)
    for(let k=0;k<510;k++){
      g.tick(STEP,i)
      assert.ok(!g.w.collides(g.p.x,g.p.y,g.p.z,BODY,g.p.h))
    }
    assert.ok(g.p.z<50-BODY)
    assert.equal(g.p.h,HEIGHT)
  }
})

test('continuous collision blocks dashes, then an excavated gap is passable',()=>{
  const g=sandbox(),w=g.w,input=emptyInput()
  for(let y=F;y<F+4;y++)w.set(64,y,102,B.steel)
  input.keys.add('KeyW');g.key('KeyQ');run(g,.8,input)
  assert.ok(g.p.z>=103+BODY-.0001)
  w.hit(64,F,102,999);w.hit(64,F+1,102,999)
  run(g,.7,input);assert.ok(g.p.z<101)
  assert.ok(!w.collides(g.p.x,g.p.y,g.p.z,BODY,g.p.h))
})
test('build preview, place, recycle, inventory caps, and self-trap prevention',()=>{
  const g=new Game(),p=g.p
  g.key('Digit8');run(g,.26)
  aim(g,point(64.5,10.9,101.5))
  let dest=g.buildTarget()
  assert.ok(dest.ok)
  const start=p.blocks
  g.fire();assert.equal(p.blocks,start-1);assert.equal(g.stats.built,1)
  assert.equal(g.w.get(dest.x,dest.y,dest.z),B.plank)
  aim(g,point(dest.x+.5,dest.y+.5,dest.z+.5))
  run(g,.24);g.fire(true);assert.equal(p.blocks,start)
  assert.equal(g.w.get(dest.x,dest.y,dest.z),0)
  p.pitch=-PI*.487
  assert.equal(g.buildTarget().ok,false)
  run(g,.39);g.fire();assert.equal(p.blocks,start)
  assert.equal(g.w.collides(p.x,p.y,p.z,BODY,p.h),false)
  g.key('KeyB');assert.equal(p.slot,0)
})
test('fire cooldown, same-frame input, reload reserve transfer and cancel',()=>{
  const g=new Game(),p=g.p
  g.fire();g.fire()
  assert.equal(p.ammo[0],29);assert.equal(g.stats.shots,1)
  g.reload();run(g,.42);assert.ok(p.reload>0)
  g.switchTo(1);assert.equal(p.reload,0);run(g,.27)
  g.switchTo(0);run(g,.3);g.reload();run(g,1.52)
  assert.equal(p.ammo[0],30);assert.equal(p.stock[0],179)
  p.ammo[0]=28;p.stock[0]=1;g.reload();run(g,1.52)
  assert.equal(p.ammo[0],29);assert.equal(p.stock[0],0)
  g.switchTo(4);run(g,.26);g.fire();assert.equal(g.stats.shots,1)
})
test('all four arcade attachments and both tools hit robotic targets with finite health',()=>{
  for(let slot=0;slot<6;slot++){
    const g=sandbox(),e=g.addUnit('walker',point(64.5,F,100.5))
    g.switchTo(slot);run(g,.26);aim(g,point(e.x,e.y+1.27,e.z))
    g.fire(slot===5);run(g,.18)
    assert.ok(Number.isFinite(e.hp)&&e.hp<e.max,'bad damage in slot '+slot)
    if(slot<4)assert.equal(g.p.ammo[slot],GEAR[slot].mag)
  }
})
test('hitscan collision respects cover and uses weak-point damage',()=>{
  const g=sandbox(),w=g.w,e=g.addUnit('walker',point(64.5,F,100.5))
  w.set(64,F+1,102,B.trim)
  g.fire();assert.equal(e.hp,e.max)
  w.set(64,F+1,102,0);run(g,.18)
  aim(g,point(e.x,e.y+1.66,e.z))
  const hit=g.trace(g.eye,g.aimDir)
  assert.equal(hit.type,'unit');assert.ok(hit.critical)
  g.fire();assert.ok(e.max-e.hp>GEAR[0].damage)
})
test('explosion events chain across adjacent cells, disarmed cells are safe',()=>{
  const g=sandbox(),w=g.w
  for(let i=0;i<3;i++)w.set(64+i*2,F,98,B.charge)
  const hit=w.trace(g.eye,normalized(0,-.94,-6))
  assert.equal(hit.tile,B.charge)
  g.applyRay({type:'block',block:hit,at:hit.at},55,55,g.aimDir)
  assert.equal(g.queue.length,1)
  run(g,.69)
  assert.equal(g.events.filter(v=>v.kind==='blast').length,3)
  assert.ok(g.stats.broken>90&&g.queue.length===0)
  assert.equal(w.get(68,F,98),0)
  w.set(64,F,102,B.charge)
  g.broken(64,F,102,B.charge,true)
  assert.equal(g.queue.length,0)
  g.key('KeyG');run(g,1.8)
  assert.equal(g.orbs.length,0);assert.equal(g.events.filter(v=>v.kind==='blast').length,4)
})
test('sandbox free flight, unlimited materials, and summon rotation',()=>{
  const g=sandbox(),i=emptyInput()
  g.key('KeyV');i.keys.add('Space')
  run(g,1.07,i);assert.ok(g.p.y>18&&g.p.fly)
  i.keys.clear();run(g,.5,i);g.key('KeyV');run(g,1.55,i)
  assert.equal(g.p.y,F)
  g.key('KeyT');g.key('KeyT');g.key('KeyT')
  assert.deepEqual(g.units.map(e=>e.kind),['walker','drone','heavy'])
  g.hurt(9999,point());assert.equal(g.p.hp,100)
  for(let n=0;n<3;n++)assert.ok(g.upgrade(0))
  assert.equal(g.upgrade(0),true);assert.equal(g.p.mods[0],4)
  assert.ok(g.available.length>=35)
})
test('shield regeneration, pickup, upgrade economy, death and limited revives',()=>{
  const g=new Game({difficulty:2});g.units=[]
  g.hurt(21,point());assert.ok(g.p.shield<30)
  const shield=g.p.shield;run(g,6.8)
  assert.ok(g.p.shield>shield)
  g.drop('upgrade',point(64.5,F,104.5),1,true);run(g,.33)
  assert.equal(g.p.shards,5);assert.equal(g.upgrade(1),true);assert.equal(g.shieldMax,75)
  assert.equal(g.p.shards,0);assert.equal(g.upgrade(1),false)
  g.hurt(1000,point());assert.equal(g.status,'down')
  assert.ok(g.revive());assert.equal(g.p.hp,100);assert.equal(g.respawns,0)
  g.hurt(2000,point());assert.equal(g.p.hp,100)
  run(g,3.1);g.hurt(999,point());assert.equal(g.status,'dead');assert.equal(g.revive(),false)
})
test('survival has intermission, ammunition rewards and increasing waves',()=>{
  const g=new Game({mode:1})
  run(g,4.62);assert.equal(g.wave.number,1);assert.ok(g.units.length>0)
  const first=g.units.length
  for(const e of g.units)g.damageUnit(e,999,e)
  run(g,.14);assert.equal(g.units.length,0);assert.ok(g.wave.incoming>8)
  assert.ok(g.p.shards>3&&g.p.stock[0]>GEAR[0].stock)
  run(g,9.1);assert.equal(g.wave.number,2);assert.ok(g.units.length>first)
})
test('mission requires three separate beacon kills followed by extraction',()=>{
  for(const region of ARENAS){
    const g=new Game({region})
    g.units=[]
    Object.assign(g.p,g.exit);run(g,.1);assert.equal(g.status,'playing')
    for(const b of g.targets){
      const pos=g.freeSpot(point(b.x,b.y,b.z+2))
      Object.assign(g.p,pos)
      const aimPoint=point(b.x,b.y+1.6,b.z)
      aim(g,aimPoint)
      assert.equal(g.trace(g.eye,g.aimDir)?.type,'beacon')
      for(let shot=0;shot<17;shot++){
        const hit=g.trace(g.eye,g.aimDir)
        if(hit?.type==='beacon')g.applyRay(hit,24,33,g.aimDir)
      }
      assert.equal(b.hp,0)
    }
    assert.ok(g.extraction);assert.equal(g.count,3);assert.ok(g.units.length>=5)
    Object.assign(g.p,g.exit);run(g,.1);assert.equal(g.status,'won')
    const t=g.time;run(g,1);assert.equal(g.time,t)
  }
})
test('a factory mission can be completed from below using the recycler and a mid-cut save',()=>{
  let g=new Game({region:5,difficulty:0})
  g.units=[];g.switchTo(4);run(g,.4)
  for(let k=0;k<3;k++){
    const a=g.targets[k]
    Object.assign(g.p,{x:a.x,y:F,z:a.z,vx:0,vy:0,vz:0})
    assert.equal(g.foundation(a),9)
    for(let j=0;j<9;j++){
      const b=g.targets[k]
      assert.equal(g.foundation(b),9-j)
      assert.equal(b.hp,b.max)
      aim(g,point(b.x+j%3-1,b.y-1,b.z+(j/3|0)-1))
      const target=g.trace(g.eye,g.aimDir,6.5)
      assert.equal(target.block?.y,b.y-1)
      g.fire();run(g,.18)
      if(j===7)g=loadGame(g.save())
    }
    assert.equal(g.targets[k].hp,0)
    assert.equal(g.count,k+1)
    assert.equal(g.extraction,k===2)
    Object.assign(g.p,g.w.start)
    g.units=[];run(g,.4)
  }
  assert.equal(g.stats.shots,0)
  assert.equal(g.p.shards,24)
  Object.assign(g.p,g.exit);run(g,.1)
  assert.equal(g.status,'won')
})

test('save snapshots reconstruct terrain edits, partial cracks and live projectiles',()=>{
  let g=new Game({mode:0,region:2,difficulty:0})
  g.w.set(60,14,100,B.brick);g.w.hit(60,14,100,12)
  g.blast(point(58,13,87),4.8,180)
  g.p.shards=9;g.upgrade(3);g.key('KeyG');g.key('KeyZ')
  run(g,.28)
  const raw=g.save(),copy=loadGame(raw)
  assert.deepEqual(copy.w.data,g.w.data)
  assert.deepEqual(copy.w.damage,g.w.damage);assert.deepEqual(copy.w.roof,g.w.roof)
  assert.deepEqual(copy.orbs,g.orbs);assert.deepEqual(copy.stats,g.stats);assert.deepEqual(copy.units,g.units)
  assert.deepEqual(copy.p.mods,g.p.mods);assert.deepEqual(copy.waypoint,g.waypoint)
  assert.equal(copy.time,g.time)
  assert.throws(()=>loadGame('{}'))
  assert.ok(raw.length<100000)
})
test('random high-rate destruction, input and save/reload stress leaves all entities finite',()=>{
  let g=sandbox(),i=emptyInput(),R=rand(354)
  for(let j=0;j<2400;j++){
    if(j%180===0)g.key('KeyT')
    if(j%121===0)g.key('KeyG')
    if(j%80===0){
      g.switchTo(Math.floor(R()*6));g.key('Space')
      g.p.yaw+=R()-.5;g.p.pitch=R()*1.46-1.1
    }
    if(j%41===0){i.ax=R()*2-1;i.az=R()*2-1;i.fire=true;i.aim=R()<.5}
    if(j%190===13)g.key('KeyQ')
    if(j%800===750)g=loadGame(g.save())
    g.tick(STEP,i);g.events.length=0
    for(const e of [g.p,...g.units,...g.orbs]){
      assert.ok([e.x,e.y,e.z,e.vx,e.vy,e.vz].every(Number.isFinite))
      if('hp'in e)assert.ok(Number.isFinite(e.hp))
    }
    assert.ok(!g.w.collides(g.p.x,g.p.y,g.p.z,BODY,g.p.h),'embedded at frame '+j)
  }
  assert.ok(g.stats.broken>10)
})

test('creative flat world and 3x3, 5x3 and 1x5 brushes can be undone and redone',()=>{
  for(const [brush,n] of [[1,9],[2,15],[3,5]]){
    const g=new Game({mode:2,region:3})
    assert.equal(g.w.decor.length,0)
    assert.ok(g.w.roof.every(y=>y===F))
    g.p.brush=brush;g.switchTo(5);run(g,.3)
    aim(g,point(64.5,F-.01,62.5))
    const where=g.buildTarget()
    assert.equal(where.cells.length,n)
    g.fire();assert.equal(g.stats.built,n);assert.equal(g.w.changed.size,n)
    const data=g.w.data.slice()
    g.undoEdit();assert.equal(g.w.changed.size,0)
    assert.deepEqual(g.w.data,g.w.original)
    g.undoEdit(true);assert.deepEqual(g.w.data,data)
    const after=loadGame(g.save())
    assert.equal(after.region,3);assert.equal(after.p.brush,brush);assert.deepEqual(after.w.data,data)
  }
  const forbidden=new Game({mode:0,region:3})
  assert.equal(forbidden.region,0)
})
test('undo restores a collapsed column together and refuses to trap the player',()=>{
  const g=new Game({mode:2,region:3})
  g.key('Digit8');run(g,.23);g.p.brush=3
  aim(g,point(64.5,10.95,63.5))
  const dest=g.buildTarget()
  g.fire()
  assert.equal(g.w.changed.size,5)
  run(g,.36)
  aim(g,point(dest.x+.5,F+.22,dest.z+.5))
  g.fire(true);run(g,.25)
  assert.equal(g.w.changed.size,0)
  const prev={...g.p}
  g.p.x=dest.x+.5;g.p.z=dest.z+.5
  g.undoEdit();assert.equal(g.w.changed.size,0)
  g.p=prev;g.undoEdit()
  assert.equal(g.w.changed.size,5)
  g.undoEdit(true);assert.equal(g.w.changed.size,0)
  g.undoEdit();g.undoEdit()
  assert.equal(g.w.changed.size,0)
})

test('complete runs with ordinary inputs on all arena and difficulty combinations',async()=>{
  const {playMission}=await import('./pilot.mjs')
  for(let difficulty=0;difficulty<3;difficulty++)for(const region of ARENAS){
    const result=playMission(region,difficulty)
    assert.equal(result.status,'won',JSON.stringify(result))
    assert.equal(result.beacons,3)
    assert.ok(result.distance>160&&result.kills>=6&&result.shots>0)
  }
})

test('water tower ladder leads to its landing and disappears with its support',()=>{
  const g=sandbox(),a=g.w.ladders[0],i=emptyInput()
  Object.assign(g.p,{x:a.x,z:a.z+.48,y:a.y})
  assert.equal(g.w.ladder(g.p),a)
  i.keys.add('KeyW');run(g,2.45,i)
  eq(g.p.y,a.y+a.height)
  assert.ok(g.p.onGround&&g.p.z<a.z)
  g.w.set(Math.floor(a.x),a.y+a.height-1,Math.floor(a.z)-1,0)
  assert.equal(g.w.ladder(point(a.x,a.y,a.z+.4)),null)
})

test('all four Skyworks ladders connect the apron to the deck even off centre',()=>{
  const g=new Game({mode:2,region:5}),i=emptyInput()
  i.keys.add('KeyW')
  assert.equal(g.w.ladders.length,4)
  for(const a of g.w.ladders)for(const offset of [-.72,0,.72]){
    Object.assign(g.p,{x:a.x+offset,z:a.z+1.73,y:a.y,yaw:0,vx:0,vy:0,vz:0,onGround:true})
    assert.ok(!g.w.collides(g.p.x,g.p.y,g.p.z,BODY,HEIGHT))
    run(g,2.6,i)
    eq(g.p.y,a.y+a.height)
    assert.ok(g.p.onGround&&g.p.z<a.z)
  }
})

test('sandbox trials copy each edited world without consuming survival saves or undo history',()=>{
  for(const region of BUILD_MAPS){
    const g=new Game({mode:2,region})
    g.switchTo(5);run(g,.3);g.p.brush=2
    aim(g,point(64.5,10.96,g.p.z-3))
    const v=g.buildTarget()
    assert.ok(v.ok)
    g.fire()
    g.p.y+=8;g.p.fly=true;g.upgrade(0);g.p.material=32
    const raw=g.save()
    const trial=g.trialCopy(2)
    assert.equal(trial.trial,true)
    assert.equal(trial.p.fly,false)
    assert.equal(trial.difficulty,2)
    assert.equal(trial.region,region)
    assert.equal(trial.p.y,F)
    assert.equal(trial.p.mods[0],0)
    assert.deepEqual(trial.w.data,g.w.data)
    assert.throws(()=>trial.save())
    trial.blast(point(v.x,F,v.z),3.4,160)
    run(trial,4.72)
    assert.equal(trial.wave.number,1)
    assert.ok(trial.units.length>0)
    trial.hurt(999,point())
    assert.equal(trial.status,'dead')
    assert.equal(g.save(),raw)
    assert.equal(g.history.length,1)
    g.undoEdit();assert.equal(g.w.changed.size,0)
  }
})

test('regenerating fractional shield produces whole-number HP and valid snapshots',()=>{
  const g=new Game()
  g.p.shield=3.76
  g.hurt(11,point())
  assert.equal(g.p.hp,93);assert.equal(g.p.shield,0)
  assert.equal(loadGame(g.save()).p.hp,93)
})

test('a malformed saved game never overwrites terrain of the running session',()=>{
  const g=new Game()
  const content=g.save()
  for(const edit of [a=>a.world.runs.push(0,B.rust,1),a=>a.p.material=420,a=>a.p.ammo[1]=-2,
    a=>a.p.x=-1,a=>a.units[0].kind='<unknown>',a=>{a.trial=true;a.mode=1},a=>a.targets[1].label=1,a=>a.wave.number='bad',
    a=>a.world.damage.push([1,3]),a=>a.units[3].id=a.units[1].id,a=>a.p.mods=[]]){
    const data=JSON.parse(content);edit(data)
    assert.throws(()=>loadGame(data))
  }
  assert.equal(g.save(),content)
})

test('blueprints copy two corners, rotate the materials, place atomically and survive a save',()=>{
  const g=new Game({mode:2,region:3}),w=g.w
  w.set(63,F,64,B.steel);w.set(64,F,64,B.brick)
  w.set(63,F+1,64,B.glass);w.set(64,F+1,64,B.ice)
  aim(g,point(63.5,F+.5,64.5));g.key('KeyN')
  assert.deepEqual(g.copyFrom,point(63,F,64))
  aim(g,point(64.5,F+1.6,64.5))
  assert.equal(g.copyBounds().w,2)
  g.key('KeyN')
  assert.equal(g.blueprint.cells.length,4)
  assert.equal(g.stamping,true);assert.equal(g.p.slot,5)
  run(g,.32)
  aim(g,point(69.5,F-.005,63.5))
  g.key('KeyR')
  assert.equal(g.angle,1)
  const a=g.buildTarget()
  assert.ok(a.ok&&a.stamp)
  assert.equal(a.cells[0].x,a.cells[1].x)
  assert.equal(a.cells[1].z,a.cells[0].z+1)
  const {x,y,z}=a.cells[1]
  w.set(x,y,z,B.ore);assert.equal(g.buildTarget().ok,false);g.fire()
  assert.equal(g.stats.built,0);assert.equal(w.get(x,y,z),B.ore)
  w.set(x,y,z,0)
  run(g,.37)
  g.fire()
  assert.equal(g.stats.built,4)
  assert.equal(w.get(x,y,z),B.brick)
  const copy=loadGame(g.save())
  assert.deepEqual(copy.blueprint,g.blueprint);assert.equal(copy.angle,1)
  assert.deepEqual(copy.w.data,g.w.data)
  copy.undoEdit()
  assert.equal(copy.w.get(x,y,z),0)
  const again=loadGame(copy.save())
  again.undoEdit(true)
  assert.deepEqual(again.w.data,g.w.data)
  copy.key('KeyN');assert.equal(copy.stamping,false)
  for(let j=0;j<4;j++)copy.key('KeyY')
  assert.ok(copy.stamping)
  const bad=JSON.parse(g.save());bad.editor.blueprint.cells[0][3]=B.rock
  assert.throws(()=>loadGame(bad))
  const damaged=JSON.parse(g.save());damaged.editor.history[0][0][0]=0
  assert.throws(()=>loadGame(damaged))
})
test('sandbox history includes destructive effects and stores partial damage',()=>{
  const g=new Game({mode:2,region:3})
  const before=g.w.data.slice()
  g.blast(point(67,11,59),3.8,132);run(g,.2)
  const after=g.w.data.slice()
  assert.notDeepEqual(after,before)
  assert.ok(g.history.length)
  const copy=loadGame(g.save())
  copy.undoEdit();assert.deepEqual(copy.w.data,before)
  copy.undoEdit(true);assert.deepEqual(copy.w.data,after)
  assert.deepEqual(copy.w.damage,g.w.damage)
})
test('saving mid-encounter preserves the random stream and pending collapses',()=>{
  const g=new Game({mode:0,region:1,difficulty:0})
  run(g,1.94);g.key('KeyG');run(g,.25)
  const other=loadGame(g.save())
  run(g,2.52);run(other,2.52)
  assert.deepEqual(g.units,other.units)
  assert.deepEqual(g.p,other.p)
  assert.deepEqual(g.w.data,other.w.data)
  assert.deepEqual(g.w.damage,other.w.damage)
})

test('a narrow custom tower spawns a full wave off the tower',()=>{
  const g=new Game({mode:2,region:3})
  for(let j=F;j<40;j++)g.w.set(64,j,68,B.wood)
  g.p.y=40
  const trial=g.trialCopy(1)
  run(trial,4.55)
  assert.equal(trial.wave.number,1)
  assert.equal(trial.units.length,4)
  for(const u of trial.units){
    assert.ok(flat(u,trial.p)>8)
    assert.ok(!trial.w.collides(u.x,u.y,u.z,KINDS[u.kind].r,KINDS[u.kind].reach))
  }
  run(trial,8)
  assert.ok(trial.units.some(u=>u.seen))
})

test('survival robots break blocked cells when sealed into a room',()=>{
  const g=new Game({mode:2,region:3}).trialCopy(1),w=g.w
  for(let z=61;z<=63;z++)for(let x=63;x<=65;x++)for(let y=F;y<=F+2;y++){
    if(x!==64||z!==62)w.set(x,y,z,B.wood)
  }
  const actor=g.addUnit('walker',point(64.5,F,62.5),true)
  run(g,3.1)
  assert.ok(g.stats.broken>=1)
  assert.ok(actor.seen)
})

test('spring panels lift the player onto high structures and can be suppressed by crouching',()=>{
  const g=new Game({mode:2,region:3})
  g.w.set(64,F-1,68,B.spring)
  const i=emptyInput();i.keys.add('KeyC')
  run(g,.42,i);assert.equal(g.p.y,F)
  i.keys.clear();run(g,.83,i)
  assert.ok(g.p.y>F+9)
  assert.equal(g.p.jumps,1)
  g.w.set(64,F-1,68,B.plank)
  run(g,1.4);assert.ok(g.p.onGround)
  assert.equal(g.p.y,F)
})
test('both ancient vault stairways connect from the surface to the lower gallery',()=>{
  const g=new Game({mode:2,region:4})
  for(const x of [32,96]){
    const route=findRoute(g.w,point(x+.5,F,96.5),point(66.5,4,96.5),HEIGHT,5000)
    assert.ok(route.at(-1).y===4&&route.length<50)
    for(const a of route)assert.equal(g.w.collides(a.x,a.y,a.z,BODY,HEIGHT),false)
  }
})

test('every library template places, rotates, persists and can be undone in one operation',async()=>{
  const {templates}=await import('../src/plans.js')
  for(const {name,plan} of templates){
    const g=new Game({mode:2,region:3})
    assert.ok(g.selectBlueprint(plan))
    run(g,.33)
    aim(g,point(64.5,F-.002,55.5))
    for(let i=0;i<4;i++){
      const b=g.buildTarget()
      assert.ok(b?.ok,name)
      assert.equal(b.cells.length,plan.cells.length)
      g.fire()
      assert.equal(g.w.changed.size,plan.cells.length)
      const copy=loadGame(g.save())
      assert.deepEqual(copy.w.data,g.w.data);assert.equal(copy.angle,i)
      g.undoEdit()
      assert.equal(g.w.changed.size,0)
      g.key('KeyR')
      run(g,.4)
    }
  }
  const g=new Game()
  assert.equal(g.selectBlueprint(templates[0].plan),false)
  assert.equal(g.blueprint,null)
})
test('saved library slots cross regions and reject malformed plan files',async()=>{
  const {loadPlan,plans,keepPlan,importPlan}=await import('../src/storage.js')
  const {templates}=await import('../src/plans.js')
  const from=new Game({mode:2,region:4})
  from.selectBlueprint(templates[1].plan)
  keepPlan(2,from.blueprint)
  const to=new Game({mode:2,region:0})
  to.selectBlueprint(plans()[2].plan)
  assert.deepEqual(to.blueprint,from.blueprint)
  const file={type:'DustbytePlan',version:1,plan:to.blueprint}
  assert.deepEqual(loadPlan(JSON.stringify(file)),to.blueprint)
  assert.throws(()=>loadPlan(from.save()))
  for(const plan of [{...file.plan,w:25},{...file.plan,h:0},{...file.plan,d:1},{...file.plan,cells:[[0,0,0,B.rock]]},
    {...file.plan,cells:[[1,1,1,10],[1,1,1,22]]},{...file.plan,cells:[]}]){
    const b=new Blob([JSON.stringify({...file,plan})])
    await assert.rejects(()=>importPlan(b))
  }
})
test('repositioned drones fit below a low ceiling in an enclosed survival arena',()=>{
  const s=new Game({mode:2,region:3})
  for(let x=1;x<W-1;x++)for(let z=1;z<D-1;z++)s.w.set(x,F+2,z,B.moss)
  const g=s.trialCopy(1)
  const e=g.addUnit('drone',point(23.5,F,19.5),true)
  g.time=30;g.wave.number=1;g.wave.incoming=-1
  g.rand=()=>0
  g.tickMode(STEP)
  assert.ok(flat(g.p,e)>24)
  e.blocked=5;g.time+=9;g.rand=()=>.1
  g.tickMode(STEP)
  assert.ok(flat(g.p,e)>24)
  g.time+=9;g.rand=()=>.09
  g.tickMode(STEP)
  assert.ok(flat(g.p,e)<24)
  assert.equal(e.y,F)
  assert.equal(g.w.collides(e.x,e.y,e.z,KINDS.drone.r,KINDS.drone.reach),false)
})

test('a single sandbox shot drops the suspended factory cabin, keeps both towers and reverses atomically',()=>{
  const g=new Game({mode:2,region:5})
  assert.equal(g.trace(g.eye,g.aimDir).block.tile,B.charge)
  const before=g.w.data.slice()
  g.fire();run(g,.04)
  assert.ok(g.queue.length)
  const copy=loadGame(g.save())
  for(const a of [g,copy]){
    run(a,1.5)
    assert.ok(a.stats.broken>340)
    assert.equal(a.w.get(64,F+6,88),0)
    for(const x of [46,82])assert.ok(a.w.top(x,89)>F+16)
    assert.ok(!a.queue.length)
    assert.equal(a.history.length,1)
    const rubble=a.w.data.slice()
    // All three upper decks can still be reached after a collapse.
    for(const t of a.w.targets){
      const path=findRoute(a.w,a.p,t,HEIGHT,15000)
      assert.ok(path.length>10&&flat(path.at(-1),t)<1.1)
    }
    a.undoEdit()
    assert.deepEqual(a.w.data,before)
    assert.equal(a.w.damage.size,0)
    a.undoEdit(true)
    assert.deepEqual(a.w.data,rubble)
  }
  assert.deepEqual(copy.w.data,g.w.data)
})
for(const region of BUILD_MAPS)test('all generated solids have a connection to bedrock in region '+region,()=>{
  const g=new Game({mode:region===3?2:0,region}),w=g.w
  const seen=new Uint8Array(w.data.length),q=new Uint32Array(w.data.length)
  let k=0
  for(let i=0;i<W*D;i++){q[k++]=i;seen[i]=1}
  for(let n=0;n<k;n++){
    const i=q[n],x=i%W,z=Math.floor(i/W)%D
    for(const delta of [-1,1,W,-W,W*D]){
      if(delta===-1&&!x||delta===1&&x===W-1||delta===W&&z===D-1||delta===-W&&!z)continue
      const j=i+delta
      if(w.data[j]&&!seen[j]){seen[j]=1;q[k++]=j}
    }
    if(i>=W*D&&w.data[i-W*D]&&!seen[i-W*D]){seen[i-W*D]=1;q[k++]=i-W*D}
  }
  assert.equal(k,w.data.filter(Boolean).length)
  for(const e of g.units)if(!e.drone)assert.equal(w.surface(e.x,e.z,e.y-.01),e.y)
})

test('falling components use bounded geometry, accelerate, hit the terrain and dispose after undo',async()=>{
  const {Scene,MeshBasicMaterial}=await import('three')
  const {FallingPieces}=await import('../src/debris.js')
  const g=new Game({mode:2,region:5}),scene=new Scene()
  const test=new FallingPieces(scene,g.w,{ground:new MeshBasicMaterial(),glass:new MeshBasicMaterial()})
  g.fire();run(g,.45)
  const fall=g.events.find(e=>e.kind==='tumble')
  assert.ok(fall.cells.length>300)
  const before=g.save()
  test.add(fall.cells,g.eye)
  const n=test.active.length
  assert.ok(n>0&&n<=40)
  let geo=0,disposed=0
  scene.traverse(o=>{
    if(o.geometry){
      const a=o.geometry.attributes
      assert.ok(a.position.array.every(Number.isFinite))
      assert.ok(a.uv.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
      geo++
      o.geometry.addEventListener('dispose',()=>disposed++)
    }
  })
  const {obj}=test.active[0],y=obj.position.y
  let land=0
  const impact=()=>land++
  test.update(.05,impact)
  const halfway=y-obj.position.y
  test.update(.05,impact)
  assert.ok(halfway>0&&y-obj.position.y>halfway*3)
  for(let i=0;i<180;++i)test.update(STEP,impact)
  assert.equal(test.active.length,0);assert.equal(scene.children.length,0)
  assert.equal(land,n);assert.equal(geo,disposed)
  assert.equal(g.save(),before)
  for(let i=0;i<6;++i)test.add(fall.cells,g.eye)
  assert.equal(test.active.length,40)
  g.undoEdit()
  assert.ok(g.events.some(e=>e.kind==='clearFall'))
  test.clear()
  assert.equal(scene.children.length,0)
})

test('a suspended 4,096-block structure across chunk borders collapses and restores in full',()=>{
  const g=new Game({mode:2,region:3})
  for(let y=F;y<F+5;y++)g.w.set(32,y,32,B.trim)
  for(let y=F+5;y<F+21;y++)for(let z=24;z<40;z++)for(let x=24;x<40;x++)g.w.set(x,y,z,B.cyan)
  const before=g.w.data.slice()
  g.beginEdit()
  g.w.set(32,F+4,32,0)
  g.commitEdit()
  assert.equal(g.stats.broken,4096)
  assert.equal(g.w.changed.size,4)
  const copy=loadGame(g.save())
  copy.undoEdit()
  assert.deepEqual(copy.w.data,before)
  assert.deepEqual(copy.w.original,g.w.original)
})

test('a thick excavated island needs actual support and drops when its last connection is cut',()=>{
  const g=new Game({mode:2,region:3}),w=g.w
  g.beginEdit()
  for(let y=F-5;y<F;y++)for(let x=59;x<=65;x++)for(let z=59;z<=65;z++){
    if(x===62&&z===62&&y===F-5)continue
    if(y===F-5||x===59||x===65||z===59||z===65)w.set(x,y,z,0)
  }
  g.commitEdit()
  assert.equal(g.stats.broken,0)
  const propped=w.data.slice()
  g.beginEdit()
  w.set(62,F-5,62,0)
  g.commitEdit()
  assert.equal(g.stats.broken,100)
  assert.equal(w.top(62,62),F-5)
  g.undoEdit()
  assert.deepEqual(w.data,propped)
  g.undoEdit()
  assert.deepEqual(w.data,w.original)
})

test('16,384 linked cells resume mid-cascade and undo as one edit after reloading',()=>{
  const game=new Game({mode:2,region:3})
  for(let y=F;y<F+16;y++)for(let x=48;x<80;x++)for(let z=33;z<65;z++)game.w.set(x,y,z,B.charge)
  const before=game.w.data.slice()
  game.blast(point(64,12,64),3.6,143)
  const step=sim=>{sim.tick(STEP);sim.events.length=0}
  for(let j=0;j<110;j++)step(game)
  assert.ok(game.queue.length>0)
  const resumed=loadGame(game.save())
  for(let j=0;j<600&&game.queue.length;j++){
    assert.ok(game.queue.length<2048)
    step(game);step(resumed)
  }
  assert.equal(game.queue.length,0)
  assert.ok(game.stats.broken>16384)
  assert.deepEqual(resumed.w.data,game.w.data)
  assert.deepEqual(resumed.w.damage,game.w.damage)
  assert.equal(resumed.rand.state(),game.rand.state())
  assert.deepEqual(resumed.stats,game.stats)
  const final=loadGame(resumed.save())
  assert.equal(final.history.length,1)
  final.undoEdit()
  assert.deepEqual(final.w.data,before)
  const restored=loadGame(final.save())
  restored.undoEdit(true)
  assert.deepEqual(restored.w.data,game.w.data)
})

test('all 63 built-in trial layouts complete on ordinary controls without altering the workshop',async()=>{
  const {playMission}=await import('./pilot.mjs')
  for(const region of BUILD_MAPS){
    const g=new Game({mode:2,region})
    for(const guards of [0,1,2])for(const difficulty of [0,1,2]){
      g.mission.guards=guards
      const raw=g.save(),trial=g.trialCopy(difficulty,0)
      assert.ok(trial.trial)
      assert.equal(trial.mode,0)
      assert.equal(trial.region,region)
      assert.equal(trial.difficulty,difficulty)
      assert.equal(trial.respawns,[5,3,1][difficulty])
      assert.equal(trial.units.length,[0,6,15][guards])
      for(const e of trial.units)assert.ok(!trial.w.collides(e.x,e.y,e.z,KINDS[e.kind].r,KINDS[e.kind].reach))
      assert.throws(()=>trial.save())
      const result=playMission(region,difficulty,undefined,trial)
      assert.equal(result.status,'won',JSON.stringify(result))
      if(!guards)assert.equal(result.kills,0)
      assert.equal(g.save(),raw)
    }
  }
})
test('custom trial sites can be set on rooftops and in underground rooms and survive transport',async()=>{
  const {missionIssue,moveSite,initialMission}=await import('../src/mission.js')
  const g=new Game({mode:2,region:3})
  const old=g.save()
  assert.ok(moveSite(g,1,64,107))
  for(const v of [NaN,Infinity,-1,128,'52.5',undefined]){
    assert.ok(moveSite(g,1,v,50))
    assert.ok(moveSite(g,1,50,v))
  }
  assert.equal(g.save(),old)
  for(let x=25;x<38;x++)for(let z=62;z<=68;z++){
    for(let y=5;y<=9;y++)g.w.set(x,y,z,0)
    g.w.set(x,11,z,B.glass)
  }
  assert.equal(moveSite(g,0,30.5,67.5),'')
  assert.equal(g.mission.sites[0].y,12)
  Object.assign(g.p,{x:36.5,y:5,z:63.5})
  assert.equal(moveSite(g,2,g.p.x,g.p.z,true),'')
  assert.equal(g.mission.sites[2].y,5)
  assert.equal(moveSite(g,4,99,102),'')
  assert.equal(missionIssue(g),'')
  g.mission.guards=0
  const raw=g.save(),a=loadGame(raw)
  assert.deepEqual(a.mission,g.mission)
  const copy=a.trialCopy(2,0)
  assert.equal(copy.p.y,12)
  assert.equal(copy.targets[1].y,5)
  assert.equal(copy.exit.z,102.5)
  copy.hurt(999,point())
  assert.equal(copy.status,'down')
  assert.ok(copy.revive())
  assert.equal(copy.p.y,12)
  assert.equal(copy.p.yaw,Math.atan2(copy.targets[0].x-copy.p.x,copy.p.z-copy.targets[0].z))
  assert.equal(a.save(),raw)
  a.w.set(36,5,63,B.bark)
  assert.ok(missionIssue(a))
  assert.equal(a.trialCopy(1,0),null)
  assert.ok(a.trialCopy(1,1))
  const invalid=JSON.parse(raw)
  invalid.editor.mission.sites[0].x=-12.5
  assert.throws(()=>loadGame(invalid))
  invalid.editor.mission.sites[0].x='64.5'
  assert.throws(()=>loadGame(invalid))
  const legacy=JSON.parse(raw)
  delete legacy.editor.mission
  delete legacy.collapseAt
  assert.deepEqual(loadGame(legacy).mission,initialMission(g.w))
})

test('ice momentum, crouch braking and metal grip remain distinct after saving',()=>{
  const g=new Game({mode:2,region:3}),w=g.w
  for(let z=44;z<=72;z++)w.set(64,F-1,z,B.frozen)
  const i=emptyInput()
  i.run=true;i.keys.add('KeyW')
  run(g,.7,i)
  assert.ok(g.p.vz<-7.6)
  assert.ok(g.events.some(e=>e.name==='skate'))
  const src=g.save(),copy=loadGame(src),brake=loadGame(src),stone=loadGame(src)
  for(let z=44;z<=72;z++)stone.w.set(64,F-1,z,B.slate)
  i.keys.clear();i.run=false
  const start=g.p.z
  run(g,.45,i);run(copy,.45,i);run(stone,.45,i)
  i.keys.add('KeyC')
  run(brake,.45,i)
  assert.ok(start-g.p.z>2.4)
  eq(g.p.z,copy.p.z)
  assert.ok(brake.p.slide===0&&start-brake.p.z<.55)
  assert.ok(start-stone.p.z<.55)
  assert.ok(g.p.vz<-3&&Math.abs(brake.p.vz)<.01)
})

test('Frostbridge ice, upper street, west tunnel and rooftop stairs allow normal traversals',()=>{
  const travel=(x,y,z,yaw,seconds)=>{
    const g=new Game({mode:2,region:6})
    Object.assign(g.p,{x,y,z,yaw})
    assert.ok(!g.w.collides(x,y,z,BODY,HEIGHT))
    const i=emptyInput()
    i.keys.add('KeyW')
    for(let j=0;j<seconds/STEP;j++){
      g.tick(STEP,i)
      const p=g.p
      assert.ok(!g.w.collides(p.x,p.y,p.z,BODY,p.h))
    }
    return g.p
  }
  let p=travel(36.5,6,83.5,PI/2,9)
  assert.ok(p.x>=83&&p.y===6,'horizontal ice road '+p.x+' '+p.y)
  p=travel(80.5,6,114,0,18)
  assert.ok(p.z<=17&&p.y===6,'north ice road '+p.z+' '+p.y)
  p=travel(82.5,6,114,0,18.4)
  assert.ok(p.z<=17&&p.y===6,'spring lane '+p.z+' '+p.y)
  p=travel(24.5,6,82.5,0,7.1)
  assert.ok(p.z<46&&p.y===6,'vault '+p.z+' '+p.y)
  p=travel(64.5,F,109.5,0,7)
  assert.ok(p.z<73&&p.y===F,'central bridge '+p.z+' '+p.y)
  p=travel(103.5,F,62.5,0,2.2)
  assert.ok(p.z<52&&p.y===F+6,'east roof '+p.z+' '+p.y)
  p=travel(48.5,F,64.5,0,1.8)
  assert.ok(p.z<57&&p.y>=F+7,'clock tower '+p.z+' '+p.y)
  p=travel(49.5,F,103.5,0,1.4)
  assert.ok(p.z<98&&p.y===F+5,'post office '+p.z+' '+p.y)
})

test('objective labels separate at the reticle, at edges and across storeys',async()=>{
  const {markerLayout}=await import('../src/markers.js')
  const sim={p:{...point(64,11,65),yaw:0},targets:[
    {label:'A',x:74,y:6,z:46,hp:390},
    {label:'B',x:82,y:20,z:30,hp:390},
    {label:'C',x:60,y:11,z:62,hp:390}
  ],waypoint:point(80,12,26)}
  for(const [w,h,b] of [[320,568,.72],[568,320,.72],[1440,900,1.05],[1920,1080,1.3]]){
    for(const orientation of [0,1]){
      sim.p.yaw=orientation?PI:0
      const tags=markerLayout(sim,()=>({x:w*.5,y:h*.5,depth:orientation?-1:1}),w,h,b)
      assert.equal(tags.length,4)
      assert.equal(tags.find(t=>t.label==='A').vertical,-1)
      assert.equal(tags.find(t=>t.label==='B').vertical,1)
      assert.equal(tags.find(t=>t.label==='C').vertical,0)
      for(const [i,tag] of tags.entries()){
        assert.equal(!!orientation,tag.edge)
        assert.ok(tag.x>16&&tag.y>15&&tag.x<w-16&&tag.y<h-15)
        assert.ok(Math.abs(tag.x-w*.5)>=48*b||Math.abs(tag.y-h*.5)>=64*b)
        for(let j=0;j<i;j++)assert.ok(Math.hypot(tag.x-tags[j].x,tag.y-tags[j].y)>35*b)
      }
    }
  }
})

test('South Bridge Outpost imports as editable terrain, its support objective and nine mission variants work',async()=>{
  const {readFileSync}=await import('node:fs')
  const {importSave}=await import('../src/storage.js')
  const {playMission}=await import('./pilot.mjs')
  const data=readFileSync(new URL('../Dustbyte-Outpost.json',import.meta.url))
  const g=await importSave(new Blob([data]))
  assert.equal(g.stats.built,409)
  assert.equal(g.w.changed.size,g.stats.built)
  assert.equal(g.history.length,4)
  const before=g.w.data.slice()
  assert.equal(g.trace(g.eye,g.aimDir).block.tile,B.charge)
  g.fire();run(g,1)
  assert.ok(g.stats.broken>100)
  g.undoEdit()
  assert.deepEqual(g.w.data,before)
  for(const guards of [0,1,2]){
    g.mission.guards=guards
    for(const d of [0,1,2]){
      const initial=g.trialCopy(d,0)
      initial.fire();run(initial,1)
      assert.equal(initial.count,1)
      assert.equal(initial.foundation(initial.targets[0]),0)
      const trial=g.trialCopy(d,0)
      const score=playMission(6,d,undefined,trial)
      assert.equal(score.status,'won',JSON.stringify(score))
      assert.equal(score.beacons,3)
      assert.deepEqual(g.w.data,before)
    }
  }
  for(let n=0;n<4;n++)g.undoEdit()
  assert.deepEqual(g.w.data,g.w.original)
})

test('failed writes preserve durable slot metadata and keep fresh progress exportable',async()=>{
  const previous=globalThis.localStorage,data=new Map()
  let full=false
  globalThis.localStorage={
    getItem:key=>data.get(key)??null,
    setItem(key,val){
      if(full&&!key.endsWith('Meta'))throw new Error('Quota')
      data.set(key,val)
    },
    removeItem:key=>data.delete(key)
  }
  try{
    const {storeSave,backup,openSave,slots}=await import('../src/storage.js?test=quota')
    const first=new Game({region:4,mode:2}),next=new Game({region:6,mode:2})
    assert.ok(storeSave(first))
    const durable=new Map(data)
    full=true
    assert.equal(storeSave(next),false)
    assert.equal(storeSave(next,'slot3'),false)
    assert.equal(backup('auto2'),false)
    assert.deepEqual(data,durable)
    const fresh=slots().filter(s=>s.meta)
    assert.equal(fresh.length,3)
    for(const {key,meta,temporary} of fresh){
      assert.ok(temporary)
      assert.equal(meta.region,6)
      assert.equal(openSave(key).region,6)
    }
    const restart=await import('../src/storage.js?test=restart')
    assert.equal(restart.openSave('auto2').region,4)
    assert.equal(restart.slots().find(s=>s.key==='auto2').meta.region,4)
    full=false
    assert.ok(storeSave(next))
    assert.equal(restart.openSave('auto2').region,6)
    assert.equal(slots().find(s=>s.key==='auto2').temporary,false)
  }finally{
    if(previous===undefined)delete globalThis.localStorage
    else globalThis.localStorage=previous
  }
})

test('chunk buffers stay independent and dense user builds can exceed 65,535 vertices',()=>{
  const g=new Game({region:3,mode:2})
  const a=terrainMesh(g.w,2,2)
  const original=a.attributes.position.array.slice()
  for(let y=F;y<48;y++)for(let x=32;x<48;x++)for(let z=32;z<48;z++){
    if((x+y+z)%2===0)g.w.set(x,y,z,B.teal)
  }
  const b=terrainMesh(g.w,2,2)
  assert.ok(b.attributes.position.count>65535)
  assert.ok(b.index.array instanceof Uint32Array)
  const vertices=b.attributes.position.count
  assert.equal(b.index.array.reduce((max,n)=>Math.max(max,n)),vertices-1)
  assert.ok(b.attributes.position.array.every(Number.isFinite))
  assert.ok(b.attributes.pigment.array.every(Number.isFinite))
  assert.deepEqual(a.attributes.position.array,original)
  const c=terrainMesh(g.w,4,2)
  assert.ok(c.index.array instanceof Uint16Array)
  assert.deepEqual(a.attributes.position.array,original)
  for(const m of [a,b,c])m.dispose()
})

