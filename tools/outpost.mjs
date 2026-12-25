import {Game,loadGame} from '../src/game.js'
import {point} from '../src/core.js'
import {B} from '../src/world.js'
import {moveSite,missionIssue} from '../src/mission.js'
import {templates} from '../src/plans.js'
import {checkBlueprint} from '../src/validation.js'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const g=new Game({mode:2,region:6})
const put=(x,y,z,t)=>{
  if(g.w.get(x,y,z)===t)return
  assert.ok(g.canPlace(x,y,z),'occupied '+[x,y,z].join(','))
  g.w.set(x,y,z,t)
  g.stats.built++
}
function build(work){
  g.beginEdit()
  work()
  g.commitEdit()
}
function stamp(n,x,y,z){
  build(()=>{
    const plan=templates[n].plan
    for(const [i,j,k,t] of plan.cells)put(x+i,y+j,z+k,t)
  })
}
// A side route using ordinary library buildings.
stamp(1,52,10,78)
stamp(3,23,11,70)
stamp(2,60,11,95)
const cells=[]
function add(x,y,z,t){cells.push([x,y,z,t])}
for(let j=0;j<4;j++)add(4,j,3,j===0?B.charge:j===1?B.hazard:B.steel)
for(let i=-4;i<=4;i++)for(let k=-3;k<=3;k++){
  if(Math.abs(i)+Math.abs(k)>6)continue
  if(Math.abs(i)<2&&Math.abs(k)<2)add(i+4,4,k+3,B.steel)
  add(i+4,5,k+3,Math.abs(i)+Math.abs(k)<=2?B.teal:Math.abs(i)===4||Math.abs(k)===3?B.hazard:B.carbon)
}
for(const i of [1,7])for(const k of [1,5]){
  add(i,6,k,B.yellow);add(i,7,k,B.lamp);add(i,8,k,B.snow)
}
g.blueprint=checkBlueprint({w:9,h:9,d:7,cells})
build(()=>{
  for(const [x,y,z,t] of cells)put(x+60,y+12,z+81,t)
})
// The player starts on the south side with the fragile support in view.
Object.assign(g.p,point(64.5,11,105.5))
for(const [id,x,z,h] of [[0,64,105],[1,64,84],[2,24,66,6],[3,82,44],[4,103,48]]){
  if(h)g.p.y=h
  assert.equal(moveSite(g,id,x,z,!!h),'')
  g.p.y=11
}
assert.equal(missionIssue(g),'')
assert.equal(g.trace(g.eye,g.aimDir).block.tile,B.charge)
const raw=g.save()
assert.deepEqual(loadGame(raw).w.data,g.w.data)
writeFileSync(new URL('../Dustbyte-Outpost.json',import.meta.url),raw)
console.log('Outpost workshop',g.stats.built,g.mission,raw.length)

