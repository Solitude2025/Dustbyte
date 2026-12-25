import {chromium} from 'playwright'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const strike=process.argv.includes('--strike')
const titans=process.argv.includes('--titans')
const update=process.argv.includes('--update'),endless=process.argv.includes('--endless')
const {cuts,director}=await import(strike?'./strike-take.mjs':titans?'./titans-take.mjs':endless?'./endless-take.mjs':update?'./update-take.mjs':'./take.mjs')
const prefix=strike?'strike-':titans?'titans-':endless?'endless-':update?'update-':'',output=strike?'Dustbyte-1.3.2.mp4':titans?'Dustbyte-1.3.mp4':endless?'Dustbyte-1.2.mp4':update?'Dustbyte-1.1.mp4':'Dustbyte.mp4'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const frames=cuts.reduce((n,c)=>n+c.length,0),fps=30,rate=44100
const story=process.argv.includes('--samples')
const path='check/'+prefix+(story?'samples':'frames')
const pcmPath='check/'+prefix+(story?'sample':'capture')+'.pcm'
await mkdir(path,{recursive:true})
process.argv.push('--check')
await import('./build.mjs')
const url=pathToFileURL(resolve('check/game.html')).href
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',err=>{console.log(err);errors.push(err.message)})
  await page.goto(url);await page.waitForFunction(()=>window.dev&&document.getElementById('loading').hidden)
  await page.evaluate(async({frames,fps,rate})=>{
    // Use a fixed clock for the normal renderer and the in-game Web Audio mixer.
    dev.frame=()=>{}
    await new Promise(yes=>requestAnimationFrame(()=>requestAnimationFrame(yes)))
    Object.assign(dev.settings,{hints:false,detail:1,volume:75,music:64})
    dev.resize()
    const ctx=new OfflineAudioContext(2,Math.round(frames/fps*rate),rate)
    window.AudioContext=function(){return ctx}
    window.captureT=0
    dev.audio.now=()=>captureT
    dev.audio.unlock()
    dev.audio.setPlaying(true)
    dev.audio.effect('start')
    dev.state='playing';dev.classes()
    window.gCtor=dev.sim.constructor
  },{frames,fps,rate})
  await page.addScriptTag({content:'window.director='+director.toString()})
  const cdp=await page.context().newCDPSession(page)
  let idx=0
  const started=performance.now()
  for(const [scene,opts] of cuts.entries()){
    const skip=opts.skip||0
    await page.evaluate(({opts,scene,skip})=>{
      dev.sim=new gCtor(opts);dev.classes()
      dev.hud.clear();dev.view.clearEffects()
      dev.view.clock=0
      for(let f=0;f<skip;f++){
        director(dev.sim,scene,f)
        dev.sim.events.length=0
      }
      dev.view.render(dev.sim,1/30,false);dev.hud.update()
    },{scene,opts,skip})
    for(let f=0;f<opts.length;f++,idx++){
      const sample=f%15===0||[22,121,125,164,189].includes(f)||f===opts.length-1
      const stats=await page.evaluate(({f,idx,scene})=>{
        window.captureT=idx/30
        const g=dev.sim
        dev.audio.voices=0
        director(g,scene,f)
        dev.feedback()
        dev.audio.score(g.units.some(o=>o.alert>0&&o.seen))
        dev.view.render(g,1/30,false)
        for(const {name,at} of dev.view.impactSounds)dev.audio.effect(name,at,g.p)
        dev.view.impactSounds.length=0
        dev.hud.update()
        return g.stats
      },{f:f+skip,idx,scene})
      if(!story||sample){
        const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:96,fromSurface:true,captureBeyondViewport:false})
        await writeFile(path+'/f'+String(idx).padStart(4,'0')+'.jpg',Buffer.from(data,'base64'))
      }
      if(idx%90===0||f===opts.length-1)console.log(Math.round((performance.now()-started)/1000)+'s',idx+1+'/'+frames,'scene',scene,'kills',stats.kills,'built',stats.built,'broken',stats.broken)
    }
  }
  const encoded=await page.evaluate(async()=>{
    const data=await dev.audio.ctx.startRendering()
    const pcm=new Int16Array(data.length*2)
    for(let i=0;i<2;i++){
      const track=data.getChannelData(i)
      for(let j=0;j<track.length;j++)pcm[2*j+i]=Math.round(Math.max(-1,Math.min(1,track[j]))*32767)
    }
    let result=''
    const bytes=new Uint8Array(pcm.buffer)
    for(let i=0;i<bytes.length;i+=24576)result+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)))
    return result
  })
  const sound=Buffer.from(encoded,'base64')
  assert.equal(sound.length,Math.round(frames*rate/fps)*4)
  assert.ok(sound.some(v=>v!==0))
  await writeFile(pcmPath,sound)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
if(!story){
  const ffmpeg=process.env.FFMPEG||spawnSync('python',['-c','import imageio_ffmpeg as f;print(f.get_ffmpeg_exe())'],{encoding:'utf8'}).stdout?.trim()||'ffmpeg'
  const result=spawnSync(ffmpeg,['-v','error','-y','-framerate',String(fps),'-i',path+'/f%04d.jpg',
    '-f','s16le','-ar',String(rate),'-ac','2','-i',pcmPath,'-frames:v',String(frames),'-map','0:v:0','-map','1:a:0',
    '-c:v','libx264','-crf','20','-preset','medium','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k',
    '-vf','fade=t=out:st='+(frames/fps-.38)+':d=0.38','-af','afade=t=out:st='+(frames/fps-.66)+':d=0.65',
    '-movflags','+faststart',output],{stdio:'inherit'})
  if(result.error)throw result.error
  assert.equal(result.status,0)
  console.log(output,frames/fps,'seconds')
}

