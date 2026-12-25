import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
export async function verifyInstalled(url,release){
  await mkdir('check',{recursive:true})
  const failures=[]
  for(const channel of ['chrome','msedge']){
    let b,t
    const reports=[]
    try{
      b=await chromium.launch({channel,headless:true})
      console.log(channel,b.version(),'offline',url)
      t=await b.newPage({viewport:{width:1366,height:768},offline:true})
      const click=sel=>t.locator(sel).click()
      const errors=[]
      t.on('pageerror',e=>{console.error(e);errors.push(e.message)})
      t.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
      t.on('console',m=>{if(['error','warning'].includes(m.type()))reports.push(m.text().slice(0,400))})
      t.setDefaultTimeout(8000)
      await t.goto(url)
      await t.waitForFunction(()=>document.getElementById('loading').hidden,null,{timeout:16000})
      await t.waitForTimeout(850)
      await t.waitForSelector('#deploy')
      const check=await t.evaluate(()=>{
        const canvas=document.getElementById('world'),gl=canvas.getContext('webgl2')
        return {online:navigator.onLine,hook:!!window.dev,gl:gl?.getError(),w:canvas.width,h:canvas.height,
          fonts:document.fonts.check('22px Pixel','赤岩峡谷')&&document.fonts.check('20px Digits','0123456')}
      })
      console.log(channel,check)
      assert.ok(!check.online&&!check.gl&&check.w>500&&check.h>=400&&check.fonts&&check.hook===!release)
      await t.screenshot({path:'check/'+channel+'.png'})
      await click('#modeSwitch')
      assert.match(await t.innerText('[data-do="region-4"]'),/翡翠遗城/)
      assert.match(await t.innerText('[data-do="region-5"]'),/空中工厂/)
      assert.match(await t.innerText('[data-do="region-6"]'),/霜桥水城/)
      await click('#dialog [data-do="back"]')
      await click('#deploy')
      await t.waitForFunction(()=>document.pointerLockElement===document.getElementById('world'))
      assert.equal(await t.innerText('#clip'),'30')
      await t.mouse.down();await t.waitForTimeout(490);await t.mouse.up()
      assert.ok(Number(await t.innerText('#clip'))<=29)
      await t.keyboard.down('w');await t.waitForTimeout(460);await t.keyboard.up('w')
      await t.evaluate(()=>window.dispatchEvent(new Event('blur')))
      await t.getByRole('dialog',{name:'游戏暂停'}).waitFor()
      const read=()=>t.evaluate(()=>JSON.parse(localStorage.getItem('dustbyte-v1:auto0')))
      const data=await read()
      assert.ok(data.p.z<104&&data.stats.shots>=1)
      await t.reload();await t.waitForSelector('#deploy')
      assert.equal(await t.locator('#deploy span').textContent(),'继续游戏')
      assert.equal(await t.innerText('#clip'),String(data.p.ammo[0]).padStart(2,'0'))
      await click('#deploy')
      await t.waitForSelector('body.playing')
      await t.keyboard.press('Tab')
      await t.getByRole('dialog',{name:'游戏暂停'}).waitFor()
      await click('#dialog [data-do="saves"]')
      await click('#dialog [data-do="save-slot1"]')
      await t.waitForSelector('[data-do="load-slot1"]')
      assert.deepEqual(errors,[])
      console.log(channel,'verified offline, pointer lock, fire, walk, blur pause, reload and manual save',reports)
    }catch(e){
      console.log(channel,'failed',e.message,reports)
      failures.push(channel+': '+e.message)
      if(t)await t.screenshot({path:'check/'+channel+'-failure.png',timeout:2000}).catch(()=>{})
    }finally{await b?.close()}
  }
  assert.deepEqual(failures,[])
}

export async function verifyTemporary(url,b){
  const t=await b.newPage({viewport:{width:1024,height:768},offline:true})
  const errors=[]
  t.on('pageerror',e=>errors.push(e.message))
  t.setDefaultTimeout(8000)
  try{
    await t.addInitScript(()=>{
      Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage unavailable','SecurityError')}})
      Object.defineProperty(HTMLCanvasElement.prototype,'requestPointerLock',{value:undefined})
    })
    await t.goto(url)
    await t.waitForFunction(()=>document.getElementById('loading').hidden,null,{timeout:15000})
    await t.locator('#deploy').click()
    await t.keyboard.press('Enter')
    await t.waitForFunction(()=>+document.getElementById('clip').textContent<30)
    await t.keyboard.press('Tab')
    await t.getByRole('dialog',{name:'游戏暂停'}).waitFor()
    await t.locator('#dialog [data-do="saves"]').click()
    await t.locator('.save small').filter({hasText:'仅本次有效'}).first().waitFor()
    await t.screenshot({path:'check/limited-storage.png'})
    const download=t.waitForEvent('download')
    await t.locator('[data-do="export-auto0"]').click()
    const file=await download
    const text=await (await import('node:fs/promises')).readFile(await file.path(),'utf8')
    const g=(await import('../src/game.js')).loadGame(text)
    assert.ok(g.time>0&&g.stats.shots>0&&g.mode===0)
    assert.deepEqual(errors,[])
    console.log('Restricted local storage and unavailable pointer lock: Enter fires, automatic fallback and JSON export verified.')
  }finally{await t.close()}
}

