import {chromium} from 'playwright'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {deepTest,touchTest,stressTest,groveTest} from './interactions.mjs'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const release=process.argv.includes('--release')
if(!release)process.argv.push('--check')
await import('./build.mjs')
const url=pathToFileURL(resolve(release?'index.html':'check/game.html')).href
if(process.argv.includes('--installed'))await (await import('./offline.mjs')).verifyInstalled(url,release)
const b=await chromium.launch({args:process.argv.includes('--default')?[]:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-logging=stderr']})
const errors=[]
try{
  await mkdir('check',{recursive:true})
  const p=await b.newPage({viewport:{width:1440,height:900}})
  p.setDefaultTimeout(5500)
  p.on('pageerror',e=>{console.log('ERROR',e);errors.push(e.message)})
  p.on('console',m=>console.log(m.type(),m.text().slice(0,2500)))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected network request '+r.url())})
  await p.context().setOffline(true)
  await p.goto(url)
  await p.waitForFunction(()=>document.getElementById('loading')?.hidden,null,{timeout:15000})
  async function snap(name){
    await p.waitForTimeout(220)
    await p.screenshot({path:'check/'+name+'.png',timeout:15000})
    console.log('captured',name)
  }
  const click=async act=>await p.locator('[data-do="'+act+'"]:visible').last().click()
  const press=async key=>await p.keyboard.press(key)
  const screen=async title=>await p.getByRole('dialog',{name:title,exact:true}).waitFor()
  const set=async(width,height)=>{await p.setViewportSize({width,height});await p.waitForTimeout(190)}
  const pause=async()=>{await press('Escape');await screen('游戏暂停')}
  await p.waitForTimeout(630)
  await snap('home')
  if(release)assert.ok(await p.evaluate(()=>!window.dev&&performance.getEntriesByType('resource').every(r=>!/^https?:/.test(r.name))))
  if(!release){
    const v=await p.evaluate(()=>({calls:dev.view.renderer.info.render,gl:dev.view.renderer.getContext().getError()}))
    console.log(v)
    assert.ok(v.gl===0&&v.calls.calls>0&&v.calls.triangles>5000)
  }
  if(process.argv.includes('--smoke')){
    await click('help');await screen('操作指南');await snap('help');await click('back')
    await click('mode');await screen('选择战场');await snap('mode');await click('back')
    await click('settings');await screen('游戏设置');await snap('settings');await click('tab-keys');await snap('keys');await click('back')
    await click('start');await p.waitForTimeout(400);await snap('play')
    if(!release)console.log(await p.evaluate(()=>({state:dev.state,lock:!!document.pointerLockElement,shots:dev.sim.stats.shots,t:dev.sim.time})))
    await p.mouse.down();await p.waitForTimeout(420);await p.mouse.up();await p.waitForTimeout(150)
    if(!release)assert.ok(await p.evaluate(()=>dev.sim.stats.shots>0))
    await press('r');await snap('reload');await press('5');await p.waitForTimeout(370)
    await p.mouse.down({button:'right'});await p.waitForTimeout(360);await snap('zoom');await p.mouse.up({button:'right'})
    await press('1');await p.keyboard.down('w');await p.waitForTimeout(1020);await p.keyboard.up('w');await snap('walk')
    await press('m');await screen('战术地图');await snap('map');await p.locator('#chart').click({position:{x:112,y:144}});await click('resume')
    await p.waitForTimeout(310);await pause();await snap('pause')
    await click('saves');await screen('存档管理');await click('save-slot1');await snap('saves')
    await click('load-slot1');await screen('读取存档');await click('confirm');await p.waitForTimeout(220)
    await pause();await click('home')
    await p.reload();await p.waitForSelector('#deploy');assert.equal(await p.locator('#deploy span').textContent(),'继续游戏')
    await click('mode');await click('modeSel-2');await click('region-1');await click('new');await p.waitForTimeout(520)
    await press('v');await p.keyboard.down('Space');await p.waitForTimeout(780);await p.keyboard.up('Space');await press('8');await snap('sunset')
    await pause();await click('materials');await snap('materials');await click('mat-9');await click('resume');await p.waitForTimeout(340)
    await press('t');await press('6');await p.waitForTimeout(500);await snap('nova')
    await pause();await click('mode');await click('modeSel-1');await click('region-2');await click('new');await p.waitForTimeout(490)
    await snap('night')
  }
  if(process.argv.includes('--sizes')){
    for(const [w,h] of [[1280,720],[1920,1080],[1024,768],[844,390],[390,844],[375,667],[320,568],[640,360]]){
      await set(w,h);await snap('home-'+w+'x'+h)
    }
    await click('mode');await snap('small-mode');await set(390,844);await snap('portrait-mode');await click('back')
    await click('settings');await click('toggle-touch');await click('back')
    await click('start')
    await snap('touch-portrait');await set(844,390);await snap('touch-landscape')
  }
  if(!release&&process.argv.includes('--deep'))await deepTest({p,snap,click,press,screen,pause,set})
  if(!release&&process.argv.includes('--touch'))await touchTest({b,url,errors})
  if(!release&&process.argv.includes('--stress'))await stressTest({p,snap,click})
  if(!release&&process.argv.includes('--grove'))await groveTest({p,snap,click,press,pause,screen})
  if(process.argv.includes('--temporary'))await (await import('./offline.mjs')).verifyTemporary(url,b)
  if(errors.length)throw Error(errors.join(','))
}catch(e){
  for(const context of b.contexts())for(const page of context.pages()){
    await page.screenshot({path:'check/failure.png',timeout:2400}).catch(()=>{})
    console.log(await page.evaluate(()=>({screen:window.dev?.screen,state:window.dev?.state,text:document.body.innerText.slice(0,550)})).catch(()=>null))
  }
  throw e
}finally{await b.close()}

