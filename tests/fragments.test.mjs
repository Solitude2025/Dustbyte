import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,loadGame} from '../src/game.js'
import {B,FLOOR} from '../src/world.js'
import {STEP,point} from '../src/core.js'
import {createModels} from '../src/models.js'
import {Fragments} from '../src/fragments.js'
const testModels=createModels({})
function setup(){
  const g=new Game({mode:2,region:3})
  const sounds=[]
  const fx=new Fragments(g.w,testModels,{fragments:2,fluid:true},n=>sounds.push(n))
  return {g,w:g.w,fx,sounds}
}
function kill(g,fx,type){
  const e=g.addUnit(type,point(64.5,FLOOR,61.5))
  g.damageUnit(e,500,point(e.x,e.y+(e.drone?.4:1.6),e.z+.33),true)
  g.tick(STEP)
  const wreck=g.events.filter(e=>e.kind==='wreck')
  assert.equal(wreck.length,1)
  fx.enqueue(wreck[0],g.eye)
  g.events.length=0
}
function tick(fx,n){
  for(let j=0;j<n;j++)fx.update(.01)
}
test('terrain damage emits oriented textured pieces. Distinct material response with finite, bounded motion',()=>{
  const {g,w,fx}=setup()
  const props=[]
  for(const t of [B.plank,B.steel,B.glass,B.sand,B.leaf]){
    w.set(64,12,65,t)
    const h=g.trace(g.eye,g.aimDir)
    assert.equal(h.block.tile,t)
    g.applyRay(h,1,999,g.aimDir)
    const e=g.events.find(e=>e.kind==='fracture')
    assert.equal(e.normal.z,1)
    assert.equal(e.contact.z,66)
    fx.enqueue(e,g.eye);tick(fx,1)
    assert.equal(fx.active.filter(p=>p.tile===t).length,16)
    props.push(fx.active[0].mat)
    assert.ok(fx.active.filter(a=>a.tile===t).every(a=>a.v.z>0))
    tick(fx,49)
    for(const a of fx.active)assert.ok([...a.q.toArray(),...a.pos.toArray()].every(Number.isFinite))
    fx.clear();g.events.length=0
  }
  assert.equal(new Set(props).size,5)
})
for(const kind of ['drone','heavy','walker'])test(kind+' pieces match the source model, land, respond to a second explosion, then expire',()=>{
  const {g,w,fx,sounds}=setup()
  kill(g,fx,kind)
  const initial=g.save(),parts=fx.active.filter(o=>o.shape)
  assert.equal(parts.length,kind==='drone'?3:6)
  const boxes=parts.reduce((sum,a)=>sum+a.count,0)
  const geometry=type=>testModels.geometries[kind+type].attributes.position.count/24
  assert.equal(boxes,geometry('Head')+geometry('Body')+geometry('Leg')*2)
  tick(fx,275)
  assert.ok(parts.every(a=>a.sleep))
  for(const a of parts){
    assert.ok(Math.abs(a.pos.y-a.base-FLOOR)<.015)
    assert.ok(a.bounces>0)
    assert.ok(Math.abs(a.q.length()-1)<.00001)
  }
  assert.ok(fx.marks.length>0&&fx.marks.length<=175)
  assert.ok(sounds.includes('clank')&&sounds.includes('rupture'))
  assert.equal(g.save(),initial)
  const head=parts.find(a=>a.shape.name==='head'),height=head.pos.y
  fx.blast(head.pos.clone(),3.2);tick(fx,10)
  assert.ok(head.pos.y>height+.26)
  const check=fx.marks[0].check
  w.set(check.x,check.y,check.z,0)
  tick(fx,1);assert.ok(!fx.marks.some(m=>m.check.equals(check)))
  tick(fx,1400)
  assert.equal(fx.active.length+fx.marks.length+fx.boxes,0)
})
test('walls in all four directions stop shards and removing support wakes resting pieces',()=>{
  const {w,fx}=setup()
  for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]){
    w.set(63+x,12,63+z,B.steel)
    const at=point(63.5,12.55,63.5)
    fx.chips({at,t:B.steel,normal:point(x,0,z)},1)
    const a=fx.active[0]
    a.pos.copy(at);a.v.set(x*19,0,z*19)
    tick(fx,3)
    assert.ok(a.v.x*x+a.v.z*z<0)
    assert.ok((a.pos.x-at.x)*x+(a.pos.z-at.z)*z<.5)
    w.set(63+x,12,63+z,0);fx.clear()
  }
  fx.chips({at:point(63.5,13,63.5),t:B.steel,normal:point(0,-1,0)},1)
  tick(fx,230)
  const a=fx.active[0],y=a.pos.y
  assert.ok(a.sleep)
  for(let x=-2;x<3;x++)for(let z=-2;z<3;z++)
    w.set(Math.floor(a.pos.x)+x,FLOOR-1,Math.floor(a.pos.z)+z,0)
  tick(fx,15);assert.ok(!a.sleep&&a.pos.y<y-.15)
})
test('emission budgets, fluid and physics controls, partition-independent updates and no save state leakage',()=>{
  const a=setup(),b=setup()
  for(const {g,fx} of [a,b])kill(g,fx,'walker')
  tick(a.fx,200)
  for(let i=0;i<20;i++)b.fx.update(.1)
  assert.deepEqual(a.fx.active.map(o=>o.pos),b.fx.active.map(o=>o.pos))
  const {g,fx}=a
  fx.settings.fluid=false
  tick(fx,1);assert.equal(fx.marks.length,0)
  for(let n=0;n<36;n++)kill(g,fx,'heavy')
  for(let j=0;j<2000;j++)fx.enqueue({at:g.eye,t:B.wood,normal:point(0,1,0),blast:true},g.eye)
  tick(fx,1)
  assert.ok(fx.active.length<=520&&fx.boxes<=1250)
  assert.deepEqual(loadGame(g.save()).w.data,g.w.data)
  fx.settings.fragments=1;tick(fx,4)
  assert.ok(fx.active.length<=170)
  fx.settings.fragments=0;tick(fx,1)
  assert.equal(fx.active.length+fx.boxes+fx.marks.length,0)
})

test('repeated blasts leave room for new impacts while retaining articulated parts',()=>{
  const {g,fx}=setup()
  kill(g,fx,'walker')
  const at=g.eye,normal=point(0,1,0)
  for(let k=0;k<8;k++){
    for(let i=0;i<38;i++)fx.enqueue({at,t:B.steel,normal,blast:true},at)
    tick(fx,6)
  }
  fx.enqueue({at,t:B.plank,normal},at)
  tick(fx,1)
  assert.equal(fx.active.filter(a=>a.tile===B.plank).length,16)
  assert.equal(fx.active.filter(a=>a.shape).length,6)
  assert.ok(fx.active.length<=520)
  fx.settings.fragments=1
  fx.update(0)
  assert.ok(fx.active.length<=170&&fx.boxes<=480)
  assert.equal(fx.active.filter(a=>a.shape).length,6)
})

