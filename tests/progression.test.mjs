import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,loadGame} from '../src/game.js'
import {STEP,HEIGHT,BODY,point} from '../src/core.js'
import {B,FLOOR,index} from '../src/world.js'
import {power,armor,reloadTime,dashTime,guardScale,fieldLimit,rankCost,population,MAX_RANK,REBUILD} from '../src/progression.js'
import {Fragments} from '../src/fragments.js'
import {createModels} from '../src/models.js'
test('all ranks improve stats with bounded action intervals and retain first three upgrades',()=>{
  assert.equal(power(3),1.54)
  assert.equal(armor(3),125)
  for(let v=1;v<=MAX_RANK;v++){
    assert.ok(power(v)>power(v-1)&&armor(v)>armor(v-1))
    assert.ok(reloadTime(v)<reloadTime(v-1)&&reloadTime(v)>.16)
    assert.ok(dashTime(v)<dashTime(v-1)&&dashTime(v)>.27)
    assert.ok(rankCost(v)>=rankCost(v-1))
  }
})
test('subtick gains accumulate across many dashes and reloads and survive save/load',()=>{
  let g=new Game({mode:2,region:3})
  g.p.mods=[0,0,9762,9762]
  let dash=0,reload=0
  for(let i=0;i<100;i++){
    if(i===45)g=loadGame(g.save())
    const p=g.p
    p.ammo[0]=29;p.stock[0]=180
    g.key('KeyQ');g.reload()
    do{
      if(p.reload>0)reload+=STEP
      if(p.dashRequest||p.dashCD>0)dash+=STEP
      g.tick(STEP)
    }while(p.dashCD||p.reload)
    p.x=64.5;p.z=64.5
  }
  assert.ok(Math.abs(dash-100*dashTime(9762))<=STEP)
  assert.ok(Math.abs(reload-100*reloadTime(9762)*g.gear.reload)<=STEP)
})
test('partial batches, exact charge, cap, high rank projectiles and load limits',()=>{
  const g=new Game({mode:1}),p=g.p
  p.shards=31
  assert.equal(g.quote(0,10).count,3)
  assert.ok(g.upgrade(0,10));assert.equal(p.shards,1)
  assert.equal(g.upgrade(0,1),false)
  p.shards=10000000
  for(let i=0;i<4;i++){
    const prev=p.shards,q=g.quote(i,MAX_RANK)
    assert.ok(g.upgrade(i,MAX_RANK));assert.equal(p.shards,prev-q.cost)
    assert.equal(p.mods[i],MAX_RANK);assert.equal(g.upgrade(i),false)
  }
  g.ball();assert.ok(g.orbs[0].damage>1000)
  p.ammo[0]=1;g.reload();g.key('KeyQ');g.tick(STEP)
  assert.ok(p.dashCD>0&&p.reload>0)
  const save=g.save()
  assert.deepEqual(loadGame(save).p.mods,p.mods)
  for(const change of [a=>a.p.mods[0]++,a=>a.p.shield++,a=>a.wave.reserve=9999]){
    const data=JSON.parse(save);change(data);assert.throws(()=>loadGame(data))
  }
})
test('initial combat, late reinforcements, boss rarity, restored wave state and payouts',()=>{
  for(const w of [1,5,13,50,500,1000,9999]){
    let g=new Game({mode:1,region:5})
    Object.assign(g.wave,{number:w-1,incoming:.001})
    g.tickMode(STEP)
    assert.equal(g.wave.remaining,population(w))
    assert.equal(g.units.length,Math.min(population(w),fieldLimit(w)))
    if(w%5===0)assert.equal(g.units[0].max,2*Math.round(208*guardScale(w).hp))
    g=loadGame(g.save())
    let defeated=0,elites=0
    while(g.wave.incoming<0){
      assert.ok(g.units.length&&g.units.length<=fieldLimit(w))
      for(const u of g.units)if(u.kind==='heavy'&&u.max>Math.round(208*guardScale(w).hp))elites++
      defeated+=g.units.length;g.units.length=0
      g.tickMode(STEP)
      assert.equal(g.wave.remaining,population(w)-defeated)
    }
    assert.equal(defeated,population(w))
    assert.equal(elites,w%5?0:1)
    assert.equal(g.p.shards,3)
  }
})
test('enemy health, contact and projectile damage grow, sandbox unchanged',()=>{
  const values=[]
  for(const w of [1,50,500]){
    const g=new Game({mode:2,region:3}).trialCopy(1)
    g.wave.number=w
    const e=g.addUnit('walker',point(g.p.x,g.p.y,g.p.z-1.2),true)
    e.warm=.001;e.shot=0;g.enemyStep(e,STEP)
    values.push([e.hp,g.orbs[0].damage,50-g.p.shield])
  }
  for(let i=1;i<values.length;i++)assert.ok(values[i].every((v,j)=>v>values[i-1][j]))
  assert.equal(new Game({mode:2}).waveScale.attack,1)
})
test('body and weak point hits produce independent fluid bursts with opt-out',()=>{
  const g=new Game({mode:2,region:3}),fx=new Fragments(g.w,createModels({}),{fluid:true,fragments:2})
  const e=g.addUnit('heavy',point(g.p.x,FLOOR,g.p.z-5))
  for(const critical of [false,true]){
    const at=point(e.x,e.y+(critical?2.1:.7),e.z)
    g.p.pitch=Math.atan2(at.y-g.eye.y,5)
    g.p.cool=0;g.p.recoil=0;g.p.spread=0
    const hp=e.hp;g.fire()
    assert.equal(hp-e.hp,critical?45:23)
    const spray=g.events.find(v=>v.kind==='spray')
    assert.equal(spray.critical,critical)
    fx.enqueue(spray,g.eye)
    assert.equal(fx.active.length,critical?16:10)
    fx.clear();fx.settings.fluid=false;fx.enqueue(spray,g.eye)
    assert.equal(fx.active.length,0)
    fx.settings.fluid=true;g.events.length=0
  }
})
test('orbital reconstruction survives a mid-scan save and restores state once in each arena',()=>{
  for(const region of [0,1,2,4,5,6]){
    let g=new Game({mode:1,region})
    const {x,z}=g.p,X=Math.floor(x),Z=Math.floor(z)
    for(let y=1;y<40;y++)g.w.set(X,y,Z,0)
    g.p.y=1;g.p.shards=102;g.upgrade(1,4);g.stats.kills=76
    Object.assign(g.wave,{number:REBUILD,incoming:-1})
    g.tickMode(STEP)
    assert.equal(g.wave.incoming,12)
    g.tickMode(4.99)
    assert.ok(g.wave.rebuild&&g.scanRadius>0)
    g=loadGame(g.save())
    const prev=g.p.shards
    g.queue.push({});g.orbs.push({})
    g.tickMode(1.02)
    assert.ok(!g.wave.rebuild&&g.scanRadius>=0)
    assert.deepEqual(g.w.data,g.w.original)
    assert.equal(g.w.changed.size+g.w.damage.size+g.w.touched.size+g.queue.length+g.orbs.length,0)
    assert.ok(!g.w.collides(g.p.x,g.p.y,g.p.z,BODY,HEIGHT))
    assert.equal(g.p.shards,prev);assert.equal(g.p.mods[1],4);assert.equal(g.stats.kills,76)
    g=loadGame(g.save())
    assert.ok(g.wave.boss)
    assert.equal(g.units.length,1)
    g.damageUnit(g.units[0],1e6,g.eye)
    g.tick(STEP)
    g.w.set(X,41,Z,B.steel);g.tickMode(6)
    assert.equal(g.wave.number,REBUILD+1)
    assert.equal(g.w.get(X,41,Z),B.steel)
  }
})
test('arena stripped to bedrock uses bulk restoration and rebuilds every roof and chunk',()=>{
  const g=new Game({mode:1,region:4}),w=g.w,roof=w.roof.slice()
  for(let i=16384;i<w.data.length;i++)if(w.data[i]){
    w.data[i]=0;w.changed.add(i)
  }
  w.roof.fill(1);w.dirty.clear();w.dirtyDecor.clear();g.p.y=1
  g.rebuildField()
  assert.deepEqual(w.data,w.original)
  assert.deepEqual(w.roof,roof)
  assert.equal(w.changed.size,0)
  assert.equal(w.dirty.size,64)
  assert.ok(w.dirtyDecor.size)
  assert.ok(!w.collides(g.p.x,g.p.y,g.p.z,BODY,HEIGHT))
})
test('survival trial restores custom construction, not generated terrain or mid-battle edits',()=>{
  const b=new Game({mode:2,region:3})
  b.w.set(65,FLOOR,63,B.steel)
  b.w.hit(65,FLOOR,63,12)
  const g=b.trialCopy(1)
  g.w.set(65,FLOOR,63,0);g.w.set(67,FLOOR,62,B.steel)
  g.wave.number=100;g.wave.incoming=-1
  g.tickMode(STEP);g.tickMode(6.001)
  assert.deepEqual(g.w.data,b.w.data)
  assert.equal(g.w.damage.get(index(65,FLOOR,63)),12)
  assert.notEqual(g.w.data,b.w.data)
})
