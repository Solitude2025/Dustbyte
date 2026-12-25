import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {loadGame} from '../src/game.js'
import {summary} from '../src/storage.js'
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const click=id=>p.locator('[data-do="'+id+'"]:visible').last().click()
  await p.goto(pathToFileURL(resolve('check/game.html')).href)
  const old=readFileSync('Dustbyte-Rebuild.json','utf8')
  const before={'dustbyte-v1:auto1':old,'dustbyte-v1:auto1Meta':JSON.stringify(summary(loadGame(old)))}
  await p.evaluate(data=>Object.assign(localStorage,data),before)
  await p.reload()
  await p.waitForFunction(()=>window.dev&&document.getElementById('loading').hidden)
  for(let id=0;id<3;id++){
    assert.equal(await p.evaluate(()=>dev.sim.wave.number),50)
    await click('mode');await click('modeSel-1');await click('region-0');await click('drills')
    if(!id)await p.screenshot({path:'check/drills.png'})
    await click('practice-'+id)
    await p.waitForFunction(()=>dev.sim.wave.boss)
    assert.equal(await p.evaluate(()=>dev.sim.units[0].titan),id)
    await p.evaluate(()=>{const g=dev.sim;dev.saveNow();g.damageUnit(g.units[0],1e6,g.eye)})
    await click('retryBoss')
    await p.keyboard.press('Tab')
    await click('home')
    assert.deepEqual(await p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(before)),before)
    console.log('Drill',id,'won, retried, exited, v3 save and metadata unchanged')
  }
  await click('start')
  await p.waitForFunction(()=>dev.sim.wave.number===51)
  assert.ok(await p.evaluate(()=>!dev.sim.wave.boss))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
