import assert from 'node:assert/strict'
import {Game,loadGame,emptyInput} from '../src/game.js'
import {BODY,STEP,rand,point} from '../src/core.js'
const gameSeconds=Number(process.argv[2]||600)
const random=rand(665541)
for(const [region,mode] of [[1,2],[2,1],[0,0],[5,2],[4,1],[6,0]]){
  let g=new Game({mode,region}),i=emptyInput(),largest=0,changes=0,loads=0
  const totals={kills:0,shots:0,broken:0,built:0,restarts:0}
  function stats(){
    for(const key of ['kills','shots','broken','built'])totals[key]+=g.stats[key]
  }
  for(let step=0;step<gameSeconds/STEP;step++){
    const p=g.p,t=step*STEP
    if(g.status==='down')g.revive()
    else if(g.status!=='playing'){
      stats()
      g=new Game({mode,region})
      totals.restarts++
      continue
    }
    if(step%90===0){
      if(p.hp<=50&&p.heal)g.key('KeyH')
      if(mode===2&&random()<.36)g.key('KeyT')
      if(random()<.32)g.key('KeyG')
      if(random()<.33)g.key('KeyQ')
      if(random()<.56)g.key('Space')
      if(random()<.14)g.key('KeyY')
      if(p.shards>=5)g.upgrade(Math.floor(random()*4))
      if(random()<.17)g.key('KeyJ')
      if(random()<.1)g.key('KeyZ')
      if(mode===2&&random()<.08)g.key('KeyV')
      if(mode===2&&random()<.11)g.undoEdit()
      if(mode===2&&random()<.16)g.key('KeyN')
      if(random()<.46)g.switchTo(Math.floor(random()*6))
    }
    if(step%41===0){
      p.pitch=random()*1.95-1.39
      i.fire=random()<.93;i.aim=random()<.41;i.run=random()<.34
      i.ax=random()*2-1;i.az=random()*1.5-.5
      i.keys.clear()
      if(random()<.16)i.keys.add('KeyC')
      if(random()<.22)i.keys.add('Space')
    }
    p.yaw+=Math.sin(t*1.92)*.019
    g.tick(STEP,i);g.events.length=0
    if(step%8===0)assert.ok(!g.w.collides(p.x,p.y,p.z,BODY,p.h),'embedded at '+t+'s')
    if(step%1151===12&&g.status==='playing'){
      const text=g.save(),other=loadGame(text)
      assert.deepEqual(g.w.data,other.w.data)
      assert.deepEqual(g.w.damage,other.w.damage)
      assert.deepEqual(g.units,other.units)
      assert.deepEqual(g.mission,other.mission)
      assert.equal(g.collapseAt,other.collapseAt)
      assert.equal(g.stats.shots,other.stats.shots)
      assert.equal(g.p.hp,other.p.hp)
      assert.deepEqual(g.history.slice(g.history.length-other.history.length),other.history)
      assert.equal(g.rand.state(),other.rand.state())
      largest=Math.max(largest,text.length)
      changes=Math.max(changes,g.w.changed.size)
      g=other;loads++
    }
  }
  stats()
  console.log({region,mode,seconds:gameSeconds,largest,changes,loads,...totals})
}

