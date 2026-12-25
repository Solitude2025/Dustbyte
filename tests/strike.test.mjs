import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,loadGame,emptyInput} from '../src/game.js'
import {STEP,STRIKES,point,dist} from '../src/core.js'
import {B} from '../src/world.js'

function advance(g,n,input=emptyInput()){
  for(let j=0;j<n;j++)g.tick(STEP,input)
}
function arena(slot){
  const g=new Game({mode:2,region:3})
  g.key('Digit'+slot);advance(g,42)
  return g
}
for(const heavy of [false,true])test('blade contact at swing time, once per animation: '+(heavy?'heavy':'light'),()=>{
  const g=arena(3),p=g.p,move=STRIKES[+heavy]
  const e=g.addUnit('heavy',point(p.x,p.y,p.z-3))
  e.hp=e.max=1000
  const i=emptyInput()
  i[heavy?'aim':'fire']=true
  advance(g,1,i)
  assert.equal(g.heavy,heavy)
  assert.ok(g.slash>0)
  const wait=Math.ceil(move.impact/STEP-1e-8)
  advance(g,wait-1)
  assert.equal(e.hp,1000)
  advance(g,1)
  assert.equal(e.hp,1000-Math.round(move.damage*.96))
  const after=e.hp
  advance(g,80)
  assert.equal(e.hp,after);assert.equal(g.slash,0)
})
test('heavy respects cover, reach, weapon changes and turning during windup',()=>{
  for(const change of ['cover','range','switch','turn']){
    const g=arena(3),p=g.p
    const e=g.addUnit('heavy',point(p.x,p.y,p.z-(change==='range'?6:3)))
    if(change==='cover')g.w.set(Math.floor(p.x),Math.floor(p.y+1),Math.floor(p.z-1.2),B.trim)
    g.fire(true)
    if(change==='switch')g.key('Digit1')
    if(change==='turn')g.p.yaw+=Math.PI
    advance(g,39)
    assert.equal(e.hp,e.max,change)
  }
})
test('trajectory matches live throws after gravity, floor and wall rebounds; prediction has no side effects',()=>{
  for(const pitch of [-1.1,-.35,-.08,.11,.36,.75,1.22]){
    for(const wall of [false,true]){
      const g=arena(4),p=g.p
      if(wall)for(let y=0;y<7;y++)g.w.set(Math.floor(p.x),Math.floor(p.y)+y,Math.floor(p.z-5),B.trim)
      p.pitch=pitch
      advance(g,8,{...emptyInput(),fire:true})
      assert.ok(g.primed)
      const save=g.save()
      const forecast=g.grenadePath()
      assert.ok(forecast.end)
      assert.deepEqual(g.grenadePath(),forecast)
      assert.equal(g.save(),save)
      if(wall&&pitch===-.08)assert.ok(forecast.bounces.length>=2)
      advance(g,1)
      assert.equal(g.orbs.length,1)
      advance(g,153)
      const blast=g.events.find(e=>e.kind==='blast')
      assert.ok(blast)
      assert.ok(dist(blast.at,forecast.end)<.0001)
    }
  }
})
test('priming is safe through pause, G, weapon change, and save/load; quick tap still throws',()=>{
  const g=new Game({mode:1}),i={...emptyInput(),fire:true}
  g.key('Digit4');advance(g,193,i);g.key('KeyG')
  assert.equal(g.p.balls,3);assert.ok(g.primed);assert.equal(g.orbs.length,0)
  const copy=loadGame(g.save());advance(copy,1)
  assert.ok(!copy.primed&&!copy.orbs.length)
  g.resetAttackInput();advance(g,1)
  assert.equal(g.p.balls,3)
  advance(g,2,i);g.key('Digit3');advance(g,2);g.key('Digit4');advance(g,30)
  assert.equal(g.p.balls,3);assert.ok(!g.primed)
  g.p.buffer=.15;advance(g,1)
  assert.equal(g.p.balls,2);assert.equal(g.orbs.length,1)
})
