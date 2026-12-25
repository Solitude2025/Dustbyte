// Fast-forward only the combat. Exercise actual spawns, drops, rewards, upgrades,
// reconstruction and snapshots over a long continuous campaign.
import assert from 'node:assert/strict'
import {Game,loadGame} from '../src/game.js'
import {STEP} from '../src/core.js'
import {population,REBUILD,fieldLimit} from '../src/progression.js'
import {reward} from '../src/titans.js'
import {B} from '../src/world.js'
let g=new Game({mode:1,region:5}),earned=0,rebuilds=0,loads=0,total=0,spent=0
const limit=Number(process.argv[2]||1000)
const weights=[.45,.35,.1,.1],bank=[0,0,0,0]
for(let w=1;w<=limit;w++){
  g.tickMode(g.wave.incoming+STEP)
  assert.equal(g.wave.number,w)
  const size=population(w)
  total+=size
  let remaining=size
  while(g.wave.incoming<0){
    assert.equal(g.wave.remaining,remaining)
    assert.ok(g.units.length>0&&g.units.length<=fieldLimit(w))
    for(const u of g.units){
      earned+=u.kind==='heavy'?4:2
      g.damageUnit(u,u.hp,u)
      remaining--
    }
    g.units.length=0
    g.tickMode(STEP)
    g.events.length=0
  }
  earned+=3
  assert.equal(remaining,0);assert.equal(g.stats.kills,total)
  assert.equal(g.stats.shards,earned)
  for(let i=0;i<4;i++){
    bank[i]=weights[i]*earned
    if(!g.invested)g.invested=[0,0,0,0]
    while(g.quote(i).count&&g.invested[i]+g.quote(i).cost<=bank[i]){
      const cost=g.quote(i).cost
      assert.ok(g.upgrade(i))
      spent+=cost;g.invested[i]+=cost
    }
  }
  assert.equal(g.p.shards,earned-spent)
  g.w.set(64,40,93,B.steel)
  if(w%REBUILD===0){
    const invested=g.invested
    g.tickMode(5.5)
    g=loadGame(g.save());g.invested=invested;loads++
    g.tickMode(1)
    assert.deepEqual(g.w.original,g.w.data)
    assert.equal(g.events.filter(e=>e.kind==='rebuild').length,1)
    assert.equal(g.wave.boss,true)
    assert.equal(g.units.length,1)
    const boss=g.units[0]
    assert.ok([0,1,2].includes(boss.titan))
    g.damageUnit(boss,boss.hp,g.eye)
    earned+=reward(w);total++
    g.tick(STEP)
    assert.equal(g.wave.boss,false)
    assert.equal(g.p.shards,earned-spent)
    rebuilds++
    g=loadGame(g.save());g.invested=invested;loads++
  }else assert.equal(g.w.get(64,40,93),B.steel)
}
assert.equal(rebuilds,Math.floor(limit/REBUILD))
console.log({waves:limit,defeated:total,earned,spent,ranks:g.p.mods,rebuilds,loads})
