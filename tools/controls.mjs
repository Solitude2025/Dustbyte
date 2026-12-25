import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const url=pathToFileURL(resolve('check/game.html')).href
for(const channel of ['msedge','chrome']){
  const b=await chromium.launch({channel,headless:true})
  try{
    const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    p.setDefaultTimeout(11000)
    await p.goto(url)
    const click=selector=>p.locator('[data-do="'+selector+'"]:visible').last().click()
    const down=key=>p.keyboard.down(key)
    const up=key=>p.keyboard.up(key)
    const until=fn=>p.waitForFunction(fn)
    await until(()=>window.dev&&document.querySelector('#loading').hidden)
    await click('settings');await click('tab-keys');await click('bind-ShiftLeft')
    await p.keyboard.press('AltLeft')
    assert.equal(await p.evaluate(()=>dev.settings.bindings.ShiftLeft),'AltLeft')
    await click('back');await click('mode');await click('modeSel-2');await click('region-3');await click('new')
    await until(()=>document.pointerLockElement&&dev.sim.time>.35)
    console.log(channel,await p.evaluate(()=>({full:!!document.fullscreenElement,lock:!!document.pointerLockElement,keyboard:!!navigator.keyboard?.lock})))
    assert.equal(await p.evaluate(()=>!!document.fullscreenElement),true)
    await p.evaluate(()=>{
      window.excludedReports=0
      window.isolate=e=>{if(e.isTrusted){window.excludedReports++;e.stopImmediatePropagation()}}
      window.addEventListener('mousemove',window.isolate,true)
      window.addEventListener('pointermove',window.isolate,true)
      dev.sim.p.yaw=dev.sim.p.pitch=0
      dev.controls.mouse.reset()
    })
    await down('AltLeft');await down('KeyW');await down('KeyD')
    await until(()=>dev.sim.p.sprint&&dev.sim.p.vz<-5&&dev.sim.p.vx>5)
    await up('AltLeft')
    await until(()=>dev.sim.p.sprint&&dev.sim.p.vz<-5&&dev.sim.p.vx>5&&!dev.controls.down.has('AltLeft'))
    await up('KeyW')
    await until(()=>dev.sim.p.vx>8&&dev.sim.p.sprint)
    await p.screenshot({path:'check/'+channel+'-sprint.png'})
    await up('KeyD')
    await until(()=>!dev.sim.p.sprint&&Math.abs(dev.sim.p.vx)<.3)
    await down('KeyS')
    await until(()=>dev.sim.p.vz>5&&!dev.sim.p.sprint)
    await down('AltLeft');await down('KeyA')
    await until(()=>dev.sim.p.sprint&&dev.sim.p.vz>5&&dev.sim.p.vx< -5)
    await up('AltLeft');await up('KeyS')
    await until(()=>dev.sim.p.sprint&&dev.sim.p.vx< -8)
    await down('KeyI');await until(()=>dev.sim.p.aim&&!dev.sim.p.sprint)
    await up('KeyI');await until(()=>!dev.sim.p.aim&&dev.sim.p.sprint)
    await up('KeyA')
    await until(()=>!dev.sim.p.sprint&&dev.sim.p.zoom<.0001)
    const moves=await p.evaluate(async()=>{
      const f=()=>new Promise(ok=>requestAnimationFrame(ok))
      const samples=[],c=dev.sim.p
      const mouse=(dx,dy)=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:dx,movementY:dy,bubbles:true}))
      // Keep a fixed basis for velocity assertions and injected mouse packets.
      // Restore browser input before the independent ADS and firing checks.
      const isolate=window.isolate
      const before={yaw:c.yaw,pitch:c.pitch}
      for(const d of [4,8,11,-540,9,12,919,13,12,-967,10,9,7]){
        mouse(3,d);await f()
        samples.push([c.yaw-before.yaw,c.pitch-before.pitch])
      }
      window.removeEventListener('mousemove',isolate,true)
      window.removeEventListener('pointermove',isolate,true)
      const r=new MouseEvent('contextmenu',{button:2,cancelable:true,bubbles:true})
      document.getElementById('world').dispatchEvent(r)
      return {samples,external:window.excludedReports,blocked:r.defaultPrevented}
    })
    console.log('Excluded host motion reports during injected sequence:',moves.external)
    assert.ok(moves.blocked)
    const factor=.00042+.000034*50
    for(let i=0;i<moves.samples.length;i++){
      assert.ok(Math.abs(moves.samples[i][0]-factor*3*(i+1))<.001,JSON.stringify(moves.samples))
      assert.ok(Math.abs(moves.samples[i][1]-(i?moves.samples[i-1][1]:0))<.03)
    }
    await p.mouse.down({button:'right'})
    await until(()=>dev.sim.p.aim)
    await p.mouse.move(650,360,{steps:4})
    await p.mouse.down()
    await until(()=>dev.sim.p.aim&&dev.sim.stats.shots>2)
    await p.mouse.up();await p.mouse.up({button:'right'})
    await until(()=>!dev.sim.p.aim&&!dev.controls.data.fire)
    await down('KeyW');await p.keyboard.press('AltLeft')
    await until(()=>dev.sim.p.sprint)
    await p.keyboard.press('Tab');await up('KeyW')
    await until(()=>dev.state==='paused')
    assert.ok(await p.evaluate(()=>!dev.controls.data.latched&&!dev.controls.data.keys.size&&!dev.sim.p.sprint))
    await click('resume');await until(()=>document.pointerLockElement)
    await down('KeyW');await until(()=>!dev.sim.p.sprint&&dev.controls.data.keys.has('KeyW'));await up('KeyW')
    assert.deepEqual(errors,[])
    console.log(channel,'passed Alt+W+D, Alt+S+A, release, resume, keyboard and mouse aim, turn spikes, fullscreen and mouse lock')
  } catch(err){
    const p=b.contexts()[0]?.pages()[0]
    if(p)console.log(await p.evaluate(()=>window.dev&&({state:dev.state,screen:dev.screen,binding:dev.settings.bindings,keys:[...dev.controls.data.keys],locked:!!document.pointerLockElement,sprint:dev.sim.p.sprint,vx:dev.sim.p.vx,vz:dev.sim.p.vz,aim:dev.sim.p.aim})).catch(()=>{}))
    throw err
  }finally{await b.close()}
}

