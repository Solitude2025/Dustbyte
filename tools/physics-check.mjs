import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge',headless:true})
try{
  const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.goto(pathToFileURL(resolve('check/game.html')).href)
  await p.waitForFunction(()=>window.dev&&document.getElementById('loading').hidden)
  await p.evaluate(async()=>{
    dev.frame=()=>{}
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
    dev.state='playing';dev.classes();dev.settings.hints=false
    window.resetScene=(type,region=0)=>{
      const g=dev.sim=new dev.sim.constructor({region,mode:2})
      dev.hud.clear();dev.view.clearEffects();dev.view.reset(g)
      if(type){
        const e=g.addUnit(type,{x:64.5,y:11,z:98.3})
        e.stun=12
        g.p.pitch=Math.atan2(e.y+(type==='drone'?.42:1.54)-g.eye.y,g.eye.z-e.z)
      }
      window.step(1)
    }
    window.step=(count,aim=false)=>{
      const g=dev.sim
      for(let i=0;i<count;i++){
        g.tick(1/90)
        if(aim)g.p.pitch+=(-.194-g.p.pitch)*.045
        dev.feedback()
        dev.view.effectsStep(1/90)
        dev.view.impactSounds.length=0
      }
      dev.view.render(g,0,false);dev.hud.update()
      const r=dev.view.fragments
      return {shapes:r.active.filter(x=>x.shape).map(x=>[x.shape.name,x.sleep,...x.pos.toArray().map(v=>+v.toFixed(2))]),count:r.active.length,marks:r.marks.length,draw:r.batch.count,fall:dev.view.falling.active.length,gl:dev.view.renderer.getContext().getError()}
    }
  })
  for(const kind of ['walker','heavy','drone']){
    await p.evaluate(type=>resetScene(type),kind)
    await p.evaluate(()=>{
      const g=dev.sim,e=g.units[0]
      g.damageUnit(e,500,{x:e.x,y:e.y+(e.drone?.4:1.56),z:e.z+.31},true)
    })
    let time=0
    for(const t of [12,49,139,300,1300]){
      const r=await p.evaluate(n=>step(n,true),t-time)
      time=t
      if(t===12||t===139||t===300)console.log(kind,t,JSON.stringify(r))
      if(t<300)await p.screenshot({path:'check/'+kind+t+'.png'})
      assert.equal(r.gl,0)
      if(t===12)assert.equal(r.shapes.length,kind==='drone'?3:6)
      if(t===139)assert.ok(r.marks>0)
      if(t===300)assert.ok(r.shapes.every(part=>part[1]))
      if(t===1300)assert.equal(r.count+r.marks,0)
    }
  }
  await p.evaluate(()=>{resetScene(null,5);dev.sim.fire()})
  let time=0
  for(const t of [15,49,82,108,215]){
    const r=await p.evaluate(n=>step(n),t-time);time=t
    assert.equal(r.gl,0)
    console.log('factory',t,JSON.stringify(r))
    await p.screenshot({path:'check/fall'+t+'.png'})
  }
  const clean=await p.evaluate(()=>{dev.sim.undoEdit();return step(1)})
  assert.equal(clean.count+clean.fall+clean.marks,0)
  assert.deepEqual(errors,[])
}finally{await b.close()}

