import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Game,loadGame,KINDS,emptyInput} from '../src/game.js'
import {STEP,ARENAS,BLADES,point} from '../src/core.js'
import {reward,titanLift} from '../src/titans.js'
const step=(g,n)=>{for(let i=0;i<n;i++){g.tick(STEP);g.events.length=0}}
test('legacy v3 retains terrain, progress and weapons through a new save and finishes the old interval',()=>{
  for(const f of ['Dustbyte-Rebuild.json','Dustbyte-Outpost.json','tests/legacy-factory.json']){
    const raw=JSON.parse(readFileSync(f,'utf8')),g=loadGame(raw),b=loadGame(g.save())
    assert.equal(raw.version,3)
    assert.deepEqual(b.w.data,g.w.data)
    for(const key of ['mods','shards','hp','shield','slot'])assert.deepEqual(b.p[key],raw.p[key])
    for(const key of ['ammo','stock'])assert.deepEqual(b.p[key],[...raw.p[key],0,0])
    if(raw.wave.rebuild){step(b,1150);assert.equal(b.wave.number,51);assert.ok(!b.wave.boss)}
  }
})
test('one persisted random draw per 10 completed waves',()=>{
  const seen=new Set()
  for(let n=1;n<=60;n++){
    const g=new Game({mode:1,seed:901+n})
    Object.assign(g.wave,{number:n,incoming:-1})
    step(g,1)
    assert.equal(g.wave.rebuild,n%10===0)
    if(!g.wave.rebuild)continue
    const b=loadGame(g.save())
    step(b,550)
    assert.equal(b.units.length,1)
    assert.equal(b.units[0].titan,g.wave.champion)
    seen.add(b.units[0].titan)
  }
  assert.ok(seen.size>1)
})
for(const region of ARENAS)for(const id of [0,1,2])test('boss '+id+' in region '+region+' saves both attacks and advances to 11',()=>{
  let g=new Game({mode:1,region})
  Object.assign(g.wave,{number:10,incoming:6.005,rebuild:true,champion:id})
  step(g,1)
  assert.equal(g.units[0].titan,id)
  const casts=new Set()
  for(let n=0;n<1260;n++){
    const e=g.units[0]
    if(n===0||n===245){
      const y=e.y+titanLift(e,g.time)
      for(const [h,critical] of [[3.03,true],[1.5,false]]){
        const ray=g.trace(point(e.x,e.y+10,e.z),point(0,-1,0),10)
        assert.ok(ray)
        const hit=g.trace(point(e.x,y+h,e.z+.84),point(0,0,-1),1)
        assert.equal(hit?.critical,critical)
      }
    }
    if(n===580)e.hp=Math.floor(e.max*.49)
    if(e.state==='cast')casts.add(e.skill)
    if(n%137===0||e.state==='cast'&&e.timer===e.duration){
      const next=loadGame(g.save())
      assert.deepEqual(next.units[0].targets,e.targets)
      assert.equal(next.units[0].state,e.state)
      assert.equal(next.units[0].timer,e.timer)
      g=next
    }
    g.p.immune=2;step(g,1)
  }
  assert.equal(casts.size,2)
  assert.ok(g.units[0].rage)
  const before=g.p.shards
  g.damageUnit(g.units[0],1e6,g.eye)
  step(g,2)
  assert.equal(g.p.shards,before+reward(10))
  assert.equal(g.p.shield,g.shieldMax)
  assert.ok(!g.wave.boss&&!g.orbs.some(o=>o.kind==='enemy'))
  g=loadGame(g.save());step(g,550)
  assert.equal(g.wave.number,11)
  assert.ok(g.units.length>0)
})
test('blade is a single fast melee slot across all skins, inspection yields to combat',()=>{
  assert.equal(BLADES.length,4)
  const speed=slot=>{
    const g=new Game({mode:1})
    g.switchTo(slot);step(g,36)
    const i=emptyInput();i.keys.add('KeyW');i.run=true
    for(let n=0;n<25;n++)g.tick(STEP,i)
    if(slot===6){
      assert.equal(g.gear.range,3.85);assert.equal(g.gear.damage,98)
      g.key('KeyF');assert.ok(g.inspect);g.fire()
      assert.ok(g.slash&&!g.inspect)
      assert.equal(loadGame(g.save()).p.slot,6)
    }
    return Math.hypot(g.p.vx,g.p.vz)
  }
  assert.ok(Math.abs(speed(6)/speed(0)-1.18)<.01)
  assert.deepEqual([KINDS.walker.damage,KINDS.heavy.damage,KINDS.drone.damage],[12,21,9])
})
test('hotbar preserves saved weapons, 3 selects blade, 4 equips grenade, one throw per press',()=>{
  const g=new Game({mode:1})
  for(const [i,id] of ['pulse','burst','blade','grenade','rail','nova','dig','build'].entries()){
    g.key('Digit'+(i+1));step(g,28)
    assert.equal(g.gear.id,id)
    assert.equal(loadGame(g.save()).gear.id,id)
  }
  g.key('Digit3');g.key('Digit4');step(g,28)
  assert.equal(g.p.balls,3)
  const i=emptyInput();i.fire=true
  for(let n=0;n<98;n++)g.tick(STEP,i)
  assert.equal(g.p.balls,3);assert.ok(g.primed)
  step(g,1);assert.equal(g.p.balls,2);assert.ok(!g.primed)
  step(g,82);g.tick(STEP,i);step(g,1)
  assert.equal(g.p.balls,1)
  g.key('KeyX');assert.equal(g.gear.id,'blade')
  step(g,82);g.key('KeyG')
  assert.equal(g.p.balls,0);assert.equal(g.gear.id,'blade')
})
test('all three titans have 70 percent of v1.3.4 HP',()=>{
  for(const difficulty of [0,1,2])for(const id of [0,1,2]){
    const g=new Game({mode:1,difficulty})
    const base=[1520,1190,1330][id],factor=[.8,1,1.23][difficulty]
    g.wave.number=10
    const previous=15*Math.round(base*g.waveScale.hp*factor)
    Object.assign(g.wave,{number:10,incoming:6.005,rebuild:true,champion:id})
    step(g,1)
    const e=g.units[0]
    assert.equal(e.max,Math.round(previous*7/10))
    e.hp-=300
    assert.equal(loadGame(g.save()).units[0].hp,e.hp)
  }
})
test('all six boss skills use the increased damage scale',()=>{
  for(const id of [0,1,2]){
    const g=new Game({mode:1})
    Object.assign(g.wave,{number:10,incoming:6.005,rebuild:true,champion:id})
    const damage=[]
    g.hurt=n=>damage.push(n)
    step(g,1120)
    for(const base of [[31,42],[14,34],[18,35]][id]){
      assert.ok(damage.some(n=>Math.abs(n-3*base*g.waveScale.attack)<1e-7),id+' '+base+' '+damage)
    }
  }
})
test('all bosses cast every 2.5 or 1.8 seconds including doubled windup',()=>{
  for(const id of [0,1,2])for(const rage of [false,true]){
    const g=new Game({mode:1})
    Object.assign(g.wave,{number:10,incoming:6.005,rebuild:true,champion:id})
    step(g,1)
    const e=g.units[0]
    if(rage)e.hp=Math.floor(e.max*.49)
    const interval=rage?162:225
    const times=[]
    for(let t=0;t<1200;t++){
      g.p.immune=2;step(g,1)
      if(e.state==='windup')assert.equal(e.duration,rage?.64:.96)
      if(e.state==='cast'&&e.timer===e.duration){
        if(times.length){
          const last=times.at(-1)
          assert.notEqual(e.skill,last.skill)
          assert.equal(t-last.t,interval)
        }
        times.push({t,skill:e.skill})
      }
    }
    assert.ok(times.length>=5)
    console.log('boss',id,'rage',rage,'cast intervals in ticks',times[1].t-times[0].t,times[2].t-times[1].t)
  }
})
test('starstorm still hits without a blink, rolls once and respects the saved cooldown',()=>{
  const g=new Game({mode:1})
  Object.assign(g.wave,{number:10,incoming:6.005,rebuild:true,champion:2})
  step(g,1)
  function storm(game,roll){
    const e=game.units[0],p=game.p
    Object.assign(e,{state:'windup',duration:.96,timer:STEP,skill:1,targets:[point(p.x,p.y,p.z)]})
    const rand=game.rand
    let rolls=0,damage=0
    game.rand=()=>{rolls++;return roll}
    game.hurt=n=>damage=n
    game.enemyStep(e,STEP)
    game.rand=rand
    assert.ok(damage>0)
    return rolls
  }
  assert.equal(storm(g,.10),1)
  assert.equal(g.units[0].blinkReady,undefined)
  assert.equal(storm(g,.099),1)
  assert.equal(g.units[0].blinkReady,g.time+8)
  const next=loadGame(g.save())
  assert.equal(storm(next,0),0)
  next.time+=8
  assert.equal(storm(next,0),1)
})
