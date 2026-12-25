import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.log(m.text());errors.push(m.text())}})
  await page.goto(pathToFileURL(resolve('check/game.html')).href)
  await page.waitForFunction(()=>window.dev&&document.getElementById('loading').hidden,null,{timeout:8000})
  const click=id=>page.locator('[data-do="'+id+'"]:visible').last().click({timeout:4000})
  const shot=id=>page.screenshot({path:'check/'+id+'.png'})
  await click('settings');await click('tab-blades');await click('pick-blade-2');await shot('armory')
  await click('back');await page.reload()
  await page.waitForFunction(()=>window.dev&&document.getElementById('loading').hidden)
  assert.equal(await page.evaluate(()=>dev.settings.blade),2)
  await click('start')
  await page.keyboard.press('3')
  assert.equal(await page.evaluate(()=>dev.sim.gear.id),'blade')
  await page.keyboard.press('4')
  assert.equal(await page.evaluate(()=>dev.sim.gear.id),'grenade')
  await page.waitForTimeout(470)
  await shot('grenade')
  await page.mouse.down();await page.waitForTimeout(1100)
  assert.deepEqual(await page.evaluate(()=>[dev.sim.p.balls,dev.sim.primed]),[3,true])
  assert.equal(await page.evaluate(()=>typeof dev.hud.trajectory),'undefined')
  await shot('held-grenade')
  await page.mouse.up()
  await page.waitForFunction(()=>dev.sim.p.balls===2)
  assert.equal(await page.evaluate(()=>dev.sim.p.balls),2)
  await page.keyboard.press('3')
  await page.evaluate(async()=>{
    dev.frame=()=>{}
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
    const g=dev.sim=new dev.sim.constructor({mode:2,region:0})
    dev.view.reset(g);dev.hud.clear();dev.settings.hints=false;g.switchTo(6)
    window.step=n=>{
      for(let i=0;i<n;i++){g.tick(1/90);dev.feedback();dev.view.effectsStep(1/90)}
      dev.view.render(g,1/60,false);dev.hud.update()
      return dev.view.renderer.getContext().getError()
    }
    step(36)
  })
  for(let i=0;i<4;i++){
    await page.evaluate(i=>{dev.settings.blade=i;step(180)},i)
    await shot('skin'+i)
    for(const heavy of [false,true]){
      const button=heavy?'right':'left'
      await page.mouse.down({button})
      await page.evaluate(()=>step(1))
      await page.mouse.up({button})
      assert.deepEqual(await page.evaluate(()=>[dev.sim.slash>0,dev.sim.heavy]),[true,heavy])
      let last=0
      for(const frame of heavy?[15,22,27,34,42,56]:[3,7,10,14,19,25]){
        await page.evaluate(n=>{for(let j=0;j<n;j+=3)step(Math.min(3,n-j))},frame-last)
        last=frame;await shot('strike'+i+(heavy?'h':'l')+frame)
      }
      await page.evaluate(()=>step(48))
    }
    await page.keyboard.press('f')
    assert.equal(await page.evaluate(()=>dev.sim.inspect),1.85)
    for(let j=0;j<4;j++){
      const gl=await page.evaluate(()=>{for(let n=0;n<10;n++)step(3);return step(1)})
      assert.equal(gl,0)
      await shot('skin'+i+'-'+j)
    }
    await page.keyboard.press('o')
    assert.equal(await page.evaluate(()=>dev.settings.blade),(i+1)%4)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
