import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge',headless:true})
try{
  const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const snap=name=>p.screenshot({path:'check/'+name+'.png'})
  const click=id=>p.locator('[data-do="'+id+'"]:visible').last().click()
  await p.goto(pathToFileURL(resolve('check/game.html')).href)
  await p.waitForFunction(()=>window.dev&&document.getElementById('loading').hidden)
  await p.evaluate(async()=>{
    dev.frame=()=>{}
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
    const g=dev.sim=new dev.sim.constructor({mode:1,region:5})
    dev.settings.hints=false;dev.state='playing';dev.classes()
    dev.view.reset(g);dev.hud.clear()
    window.step=n=>{
      for(let i=0;i<n;i++){
        g.tick(1/90)
        dev.feedback()
        dev.view.effectsStep(1/90)
      }
      dev.view.render(g,0,false);dev.hud.update()
      return {wave:g.wave,dirty:g.w.changed.size,gl:dev.view.renderer.getContext().getError()}
    }
    g.p.mods=[45,37,14,14];g.p.shards=526
    g.wave.number=10;g.wave.incoming=-1
    g.fire()
    step(180)
  })
  for(const [n,label] of [[0,'ruin'],[293,'pulse'],[104,'rebuild'],[84,'restored']]){
    const r=await p.evaluate(n=>step(n),n)
    console.log(label,r)
    assert.equal(r.gl,0)
    if(label==='ruin')assert.ok(r.dirty>300)
    if(label==='restored'){assert.equal(r.dirty,0);assert.ok(r.wave.boss)}
    await snap(label)
  }
  await p.keyboard.press('u')
  await click('batch-10');await snap('forge')
  await click('up-0')
  assert.equal(await p.evaluate(()=>dev.sim.p.mods[0]),55)
  await click('batch-9999')
  await click('up-1')
  assert.equal(await p.evaluate(()=>dev.sim.quote(1).count),0)
  await p.evaluate(()=>{dev.sim.p.mods=[9998,9999,8537,9998];dev.sim.p.shards=132780;dev.menu.draw()})
  await p.setViewportSize({width:360,height:750})
  await snap('forge-small')
  assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.upgrade,.menu-inner')].every(e=>e.scrollWidth<=e.clientWidth+1)))
  assert.deepEqual(errors,[])
}finally{await b.close()}
