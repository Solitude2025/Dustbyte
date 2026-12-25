import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,emptyInput,loadGame} from '../src/game.js'
import {STEP,SETTINGS} from '../src/core.js'
import {LookInput,syncSprint,resolveKey,sensitivity} from '../src/controls.js'
import {prefs} from '../src/storage.js'
const run=(g,i,t)=>{for(let n=0;n<t;n++)g.tick(STEP,i)}
const game=()=>new Game({region:3,mode:2})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
test('default Shift or left Alt and custom Alt always resolve to a single sprint action',()=>{
  for(const code of ['ShiftLeft','ShiftRight','AltLeft'])assert.equal(resolveKey(SETTINGS,code),'ShiftLeft')
  for(const code of ['AltLeft','AltRight','KeyJ','ControlRight']){
    const settings={bindings:{ShiftLeft:code}}
    assert.equal(resolveKey(settings,code),'ShiftLeft')
    assert.equal(resolveKey(settings,'ShiftLeft'),'')
    for(const action of ['KeyW','KeyA','KeyS','KeyD'])assert.equal(resolveKey(settings,action),action)
  }
  assert.equal(resolveKey({bindings:{KeyV:'AltLeft'}},'AltLeft'),'KeyV')
  const swapped={bindings:{KeyW:'ShiftLeft',ShiftLeft:'KeyW'}}
  assert.equal(resolveKey(swapped,'ShiftLeft'),'KeyW')
  assert.equal(resolveKey(swapped,'KeyW'),'ShiftLeft')
})
test('W/A/S/D and all diagonals retain equal speed after releasing sprint, including during direction handoff',()=>{
  for(const combo of ['W','S','A','D','WA','WD','SA','SD']){
    const g=game(),p=g.p,i=emptyInput()
    const press=(key,on=true)=>{if(on)i.keys.add(key);else i.keys.delete(key);syncSprint(i)}
    press('ShiftLeft')
    for(const k of combo)press('Key'+k)
    press('ShiftLeft',false)
    run(g,i,100)
    close(Math.hypot(p.vx,p.vz),8.65)
    assert.equal(p.sprint,true)
    if(combo.length===2){
      assert.equal(Math.sign(p.vx),combo.includes('A')?-1:1)
      assert.equal(Math.sign(p.vz),combo.includes('W')?-1:1)
      press('Key'+combo[0],false)
      run(g,i,90)
      close(Math.abs(p.vx),8.65)
    }
    press('Key'+combo.at(-1),false)
    press('KeyW')
    run(g,i,100)
    assert.equal(p.sprint,false)
    close(Math.abs(p.vz),5.65)
  }
})
test('continuous sprint survives aim, crouch, low stamina, jumps and 30 seconds of running',()=>{
  const g=game(),p=g.p,i=emptyInput()
  i.keys.add('KeyS');run(g,i,30);assert.ok(!p.sprint)
  i.keys.add('ShiftLeft');run(g,i,5);i.keys.delete('ShiftLeft')
  i.aim=true;run(g,i,30);assert.ok(!p.sprint&&i.latched)
  i.aim=false;run(g,i,50);assert.ok(p.sprint)
  i.keys.add('KeyC');run(g,i,60);assert.ok(!p.sprint&&i.latched)
  i.keys.delete('KeyC');g.key('Space')
  p.stamina=0;p.tired=true
  for(let n=0;n<2700;n++){
    p.yaw+=.011
    g.tick(STEP,i)
    assert.ok(p.sprint)
  }
  const next=loadGame(g.save());run(next,emptyInput(),3);assert.ok(!next.p.sprint)
})
test('opposing directions cancel motion without losing the latch until all movement keys are released',()=>{
  const g=game(),i=emptyInput()
  i.keys.add('KeyW');i.keys.add('ShiftLeft');run(g,i,18)
  i.keys.delete('ShiftLeft');i.keys.add('KeyS');run(g,i,96)
  close(g.p.vz,0);assert.ok(i.latched)
  i.keys.delete('KeyW');run(g,i,96);close(g.p.vz,8.65)
  i.keys.clear();run(g,i,1);assert.ok(!i.latched)
})
test('coalesced motion rejects cursor warps per axis without counting real reports twice',()=>{
  const s=new LookInput(),f=sensitivity(SETTINGS)
  const packets=[4,9,-540,11,914,10,5].map((d,t)=>({movementX:2,movementY:d,timeStamp:t}))
  const e={pointerType:'mouse',getCoalescedEvents:()=>packets,timeStamp:7,movementX:14,movementY:413}
  s.collect(e);s.mouse(e,f)
  s.consume(f,(x,y)=>{assert.equal(x,14);assert.equal(y,39)})
  s.consume(f,()=>assert.fail('counted twice'))
  s.sample(NaN,8,9,f);s.sample(12,Infinity,10,f)
  s.consume(f,()=>assert.fail('invalid coordinates'))
})
test('normal movement is 1:1 and a fast turn has a bounded per-frame angle and no residual drift',()=>{
  for(const sens of [1,50,100]){
    const s=new LookInput(),f=sensitivity({sens})
    for(let i=0;i<160;i++){
      const d=Math.round(Math.sin(i*.07)*40)
      s.sample(d,3,i,f)
      s.consume(f,(x,y)=>{close(x,d);close(y,3)})
    }
    for(let i=0;i<13;i++)s.sample(64,58,200+i,f)
    let n=0
    for(let j=0;j<8;j++)s.consume(f,(x,y)=>{
      assert.ok(x*f<=.821&&y*f<=.531);n++
    })
    assert.ok(n<=2)
    s.sample(38,5,270,f);s.reset()
    s.consume(f,()=>assert.fail('motion survived focus reset'))
  }
})
test('a previous binding on the new keyboard aim key survives a version upgrade',()=>{
  const oldStore=globalThis.localStorage,oldMatch=globalThis.matchMedia
  globalThis.localStorage={getItem:()=>JSON.stringify({bindings:{KeyH:'KeyI',ShiftLeft:'AltLeft'}})}
  globalThis.matchMedia=()=>({matches:false})
  try{
    const v=prefs()
    assert.equal(resolveKey(v,'KeyI'),'KeyH')
    assert.equal(resolveKey(v,'AltLeft'),'ShiftLeft')
    assert.equal(resolveKey(v,v.bindings.KeyI),'KeyI')
  }finally{globalThis.localStorage=oldStore;globalThis.matchMedia=oldMatch}
})

test('large continuous low-rate mouse reports recover while isolated jumps do not',()=>{
  const s=new LookInput(),f=.002
  let x=0,y=0
  for(const [i,d] of [130,150,200,160].entries()){
    s.sample(d,i===2?260:3,i*8,f)
    s.consume(f,(a,b)=>{x+=a;y+=b})
  }
  close(x,640);close(y,9)
  s.sample(0,147,100,f);s.sample(0,140,160,f)
  s.consume(f,()=>assert.fail('stale spike'))
})

test('v1.2 bindings survive new hotbar, quick melee, inspect and blade cycle actions',()=>{
  const oldStore=globalThis.localStorage,oldMatch=globalThis.matchMedia
  globalThis.localStorage={getItem:()=>JSON.stringify({bindings:{KeyF:'KeyO',KeyH:'KeyF',KeyQ:'KeyJ',KeyN:'Digit7',KeyG:'Digit8',ShiftLeft:'AltLeft'}})}
  globalThis.matchMedia=()=>({matches:false})
  try{
    const v=prefs()
    for(const [key,action] of Object.entries({KeyO:'KeyJ',KeyF:'KeyH',KeyJ:'KeyQ',Digit7:'KeyN',Digit8:'KeyG',AltLeft:'ShiftLeft'}))assert.equal(resolveKey(v,key),action)
    for(const action of ['KeyO','KeyF','Digit7','Digit8'])assert.equal(resolveKey(v,v.bindings[action]),action)
  }finally{globalThis.localStorage=oldStore;globalThis.matchMedia=oldMatch}
})
