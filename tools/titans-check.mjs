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
  await page.waitForFunction(()=>window.dev&&document.getElementById('loading').hidden,null,{timeout:25000})
  await page.evaluate(async()=>{
    dev.frame=()=>{}
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
    dev.settings.hints=false;dev.state='playing';dev.classes()
    window.startBoss=id=>{
      const g=dev.sim=new dev.sim.constructor({mode:1,region:0})
      dev.hud.clear();dev.view.reset(g)
      g.p.mods=[15,14,6,6];g.p.shield=g.shieldMax
      Object.assign(g.wave,{number:10,incoming:6.005,rebuild:true,champion:id})
      dev.settings.blade=id;g.switchTo(6)
    }
    window.stepBoss=count=>{
      const g=dev.sim
      for(let i=0;i<count;i++){
        g.tick(1/90)
        const e=g.units[0],p=g.p
        const y=Math.atan2(e.x-p.x,p.z-e.z)
        p.yaw+=Math.atan2(Math.sin(y-p.yaw),Math.cos(y-p.yaw))*.11
        p.pitch+=(Math.atan2(e.y+2-g.eye.y,Math.max(.5,Math.hypot(e.z-p.z,e.x-p.x)))-p.pitch)*.12
        dev.feedback()
        dev.view.effectsStep(1/90);dev.view.impactSounds.length=0
      }
      dev.view.clock=g.time;dev.view.render(g,0,false);dev.hud.update()
      return [g.units[0].state,g.units[0].skill,g.p.hp,g.p.shield,dev.view.renderer.getContext().getError()]
    }
  })
  for(let i=0;i<3;i++){
    await page.evaluate(i=>startBoss(i),i)
    let t=0
    for(const f of [35,106,196,248,265,287,374,428,479,501]){
      const r=await page.evaluate(n=>stepBoss(n),f-t);t=f
      assert.equal(r.at(-1),0)
      console.log(i,t,r)
      await page.screenshot({path:'check/titan'+i+'-'+t+'.png'})
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
