import {REBUILD} from './progression.js'
import {Game} from './game.js'
import {Renderer} from './render.js'
import {SETTINGS,STEP,MODES,REGIONS} from './core.js'
import {HUD} from './hud.js'
import {Sound} from './audio.js'
import {Controls} from './input.js'
import {Menus} from './menus.js'
import {initialMission,missionIssue} from './mission.js'
import {prefs,savePrefs,read,write,slots,openSave,storeSave,backup,records,exportSave,keepPlan,exportPlan} from './storage.js'
const $=id=>document.getElementById(id)

class Application{
  constructor(){
    this.state='ready';this.screen='';this.saved=false;this.dragLook=false
    this.settings=prefs()
    this.desktop=locationIsDesktop()
    this.windowed=false
    if(this.desktop){
      this.desktopFull=true
      window.chrome.webview.addEventListener('message',e=>{
        if(e.data==='closing'){
          if(this.state==='playing')this.pause()
          window.chrome.webview.postMessage('saved')
        }
        if(e.data==='windowed'||e.data==='fullscreen'){
          this.desktopFull=e.data==='fullscreen'
          this.hud.syncIcons()
        }
      })
    }
    if(read('settings')===null)this.settings.touch=matchMedia('(pointer: coarse)').matches
    this.touch=this.settings.touch
    this.prevVol=this.settings.volume||60
    this.audio=new Sound(this.settings)
    this.last=0;this.acc=0;this.fps=60;this.lastSave=0;this.loss=false
    this.sim=new Game()
    this.view=new Renderer($('world'),this.settings)
    const gl=this.view.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    if(info&&read('settings')===null&&/SwiftShader|llvmpipe|Basic Render Driver/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))this.settings.lighting=1
    this.hud=new HUD(this)
    this.menu=new Menus(this)
    this.controls=new Controls(this)
    this.resumeKey=null
    this.registerGL()
    this.updateHome()
    this.classes();this.hud.syncIcons()
    this.frame=this.frame.bind(this)
    requestAnimationFrame(this.frame)
  }
  registerGL(){
    $('world').addEventListener('webglcontextlost',e=>{
      e.preventDefault()
      this.loss=true
      if(this.state==='playing')this.pause()
      $('loading').hidden=false
      $('loading').innerHTML='<b>尘境突袭</b><div>正在恢复图形设备…</div>'
      clearTimeout(this.recoverTimer)
      this.recoverTimer=setTimeout(()=>{
        if(this.loss)showError('图形设备连接中断。请重新载入游戏，或检查浏览器硬件加速。')
      },6800)
    })
    $('world').addEventListener('webglcontextrestored',()=>{
      clearTimeout(this.recoverTimer)
      this.loss=false;this.view.world=null;this.resize()
      this.last=0;$('loading').hidden=true
    })
  }
  classes(){
    document.body.classList.toggle('ready',this.state==='ready')
    document.body.classList.toggle('playing',this.state==='playing')
    document.body.classList.toggle('locked',!!document.pointerLockElement)
    document.body.classList.toggle('menu',!!this.screen)
    document.body.classList.toggle('sandbox',this.sim.sandbox)
    document.body.classList.toggle('touch',this.touch)
  }
  resize(){
    this.view.resize()
    this.hud.resize()
    if(this.screen==='map')this.menu.drawMap()
    if(this.screen==='mission')this.menu.drawMissionMap()
  }
  feedback(){
    this.audio.environment(this.sim,this.view)
    for(const e of this.sim.events){
      if(e.kind==='sound')this.audio.effect(e.name,e.at,this.sim.p)
      else if(['puff','slashFX','muzzle','beam','shake','blast','tumble','clearFall','fracture','wreck','rupture','spray','rebuild','absorb'].includes(e.kind))this.view.effect(e)
      else this.hud.add(e)
    }
    this.sim.events.length=0
  }
  updateHome(){
    const all=slots().filter(x=>x.meta&&x.key.startsWith('auto')).sort((a,b)=>b.meta.saved-a.meta.saved)
    this.resumeKey=null
    for(const {key} of all){
      try{this.sim=openSave(key);this.resumeKey=key;break}catch{}
    }
    if(!this.resumeKey&&(this.sim.time>0||this.sim.status!=='playing'))this.sim=new Game()
    this.lastSave=this.sim.time
    $('deploy').querySelector('span').textContent=this.resumeKey?'继续游戏':'进入战场'
    $('modeSwitch').textContent=this.resumeKey?'新游戏':'切换模式'
    const g=this.sim
    const progress=g.mode===1?(g.wave.number?'第 '+g.wave.number+' 波':'准备中'):g.mode===0?'信标 '+g.count+'/3':'已建 '+g.stats.built+' 块'
    $('homeLocation').textContent=REGIONS[g.region]+' · '+MODES[g.mode].name+(this.resumeKey?' · '+progress:'')
    $('homeStatus').setAttribute('aria-label','战术地图 '+$('homeLocation').textContent)
    this.hud.clear()
  }
  startNew(opts){
    const key='auto'+opts.mode
    if(this.state!=='ready'&&this.sim.status==='playing')this.saveNow()
    const copied=!read(key)||backup(key)
    this.sim=new Game(opts)
    this.saved=false;this.lastSave=0;this.resumeKey=null
    this.hud.clear();this.view.clearEffects()
    this.play()
    if(this.saveNow()&&!copied)this.hud.notify('备份仅在本次打开期间有效，请及时导出')
  }
  restore(game,id='file'){
    if(this.state!=='ready'&&this.sim.status==='playing')this.saveNow()
    const copied=id==='auto'+game.mode||!read('auto'+game.mode)||backup('auto'+game.mode)
    this.sim=game;this.hud.clear();this.view.clearEffects()
    this.lastSave=game.time;this.saved=true;this.play()
    if(this.saveNow())this.hud.notify(copied?'进度已恢复':'进度已恢复，上一次进度仅本次有效，请及时导出')
  }
  practice(id,region,difficulty){
    if(this.state!=='ready'&&!this.sim.trial&&this.sim.status==='playing')this.saveNow()
    const g=new Game({mode:1,trial:true,region,difficulty})
    g.drill=id
    Object.assign(g.wave,{number:REBUILD,incoming:8.5,rebuild:true,champion:id})
    g.p.mods=[16,14,5,5];g.p.shield=g.shieldMax;g.p.shards=75
    this.sim=g;this.hud.clear();this.view.clearEffects();this.play()
    g.banner('首领演练','第 '+REBUILD+' 波  ·  独立战场，进度不写入存档')
  }
  playTrial(difficulty,mode=1){
    const map=this.workshop||this.sim
    if(mode===0&&missionIssue(map)){this.hud.notify(missionIssue(map));return}
    const challenge=map.trialCopy(difficulty,mode)
    if(!challenge){this.hud.notify('脚下没有可站立的位置，请移到开阔处再试');return}
    if(!this.workshop)this.saveNow()
    this.workshop=map
    this.sim=challenge
    this.hud.clear();this.view.clearEffects();this.play()
    this.sim.banner(mode===0?'自定义突袭':'沙盒试战',mode===0?'摧毁三座信标，再前往 H 撤离':'保卫你的建造区域')
  }
  returnToBuild(){
    if(!this.workshop)return
    this.sim=this.workshop;this.workshop=null
    this.hud.clear();this.view.clearEffects();this.play()
    this.hud.notify('已返回试战前的沙盒')
  }
  play(){
    if(this.sim.status!=='playing')return
    this.audio.unlock()
    this.screen='';this.state='playing'
    this.menu.hide();this.controls.reset()
    this.dragLook=false;this.controls.enter()
    this.classes()
    this.audio.setPlaying(true)
    this.last=performance.now();this.acc=0
    if(!this.sim.activeStart){
      this.sim.activeStart=true
      this.audio.effect('start')
    }
  }
  pause(visible=true){
    if(this.state!=='playing')return
    this.state='paused';this.audio.setPlaying(false);this.controls.release();this.classes()
    this.saveNow()
    if(visible)this.menu.open('pause','game')
  }
  saveNow(loud=false,key='auto'+this.sim.mode){
    if(this.state==='ready'||this.sim.status!=='playing'||this.sim.trial)return false
    const ok=storeSave(this.sim,key)
    if(this.sim.sandbox)records(2,this.sim)
    if(key==='auto'+this.sim.mode){
      this.saved=ok;this.lastSave=this.sim.time
    }
    if(loud||!ok)this.hud.notify(ok?'进度已保存':'浏览器无法保存，关闭前请到存档管理导出文件')
    return ok
  }
  finish(){
    this.state='result';this.audio.setPlaying(false);this.controls.release()
    if(this.sim.trial){this.menu.open('result','');return}
    records(this.sim.mode,this.sim)
    const k='auto'+this.sim.mode
    if(this.sim.status!=='down'){
      // Retain the last checkpoint in backup and avoid reopening a finished run.
      if(read(k)&&backup(k)){write(k,'');write(k+'Meta','')}
    }
    this.menu.open('result','')
  }
  home(){
    if(this.state!=='ready'&&this.sim.status==='playing')this.saveNow()
    this.state='ready';this.screen='';this.controls.release()
    if(this.sim.trial)this.sim=new Game()
    this.audio.setPlaying(false);this.menu.hide();this.updateHome();this.view.clearEffects();this.classes()
  }
  toggleSound(){
    const s=this.settings
    if(s.volume){this.prevVol=s.volume;s.volume=0}
    else s.volume=this.prevVol||60
    this.applyPrefs('volume')
    if(this.screen==='settings')this.menu.draw()
    this.hud.notify(s.volume?'声音已开启':'已静音')
    this.audio.effect('click')
  }
  applyPrefs(name){
    if(name==='blood')this.settings.fluid=this.settings.blood>0
    const s=this.settings
    if(name==='touch'||name==='all')this.touch=!!s.touch
    if(name==='detail'||name==='all'){
      this.view.dynamicScale=1
      this.resize()
    }
    if(name==='touch'||name==='all')this.hud.resize()
    if(name==='volume'&&s.volume)this.prevVol=s.volume
    this.audio.sync();this.hud.syncIcons();this.classes()
    savePrefs(s)
  }
  async toggleFull(){
    if(this.desktop){window.chrome.webview.postMessage('toggle');return}
    try{
      this.windowed=!!document.fullscreenElement
      if(document.fullscreenElement)await document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen({navigationUI:'hide'})
      else this.hud.notify('当前浏览器不支持全屏')
    }catch{this.hud.notify('浏览器未允许全屏，可使用 F11')}
  }
  usePlan(plan){
    if(!plan||!this.sim.selectBlueprint(plan))return
    if(this.state==='ready'){
      this.sim.p.swap=0;this.sim.p.cool=0
      this.screen='';this.menu.hide();this.classes()
    }else this.play()
  }
  action(what){
    const [type,id,val]=what.split('-')
    const a=this.sim,s=this.settings,m=this.menu
    if(this.screen&&!this.menu.root.contains(document.activeElement)&&this.state==='playing')return
    switch(type){
      case 'start':this.play();break
      case 'resume':this.play();break
      case 'pause':this.pause();break
      case 'back':m.close();break
      case 'home':this.home();break
      case 'drills':m.open('drills','mode');break
      case 'practice':this.practice(+id,m.selection.region,m.selection.difficulty);break
      case 'retryBoss':this.practice(a.drill,a.region,a.difficulty);break
      case 'trial':
        m.trialDifficulty=1;m.open('trial','pause');break
      case 'trialDiff':m.trialDifficulty=+id;m.draw();break
      case 'launchTrial':this.playTrial(m.trialDifficulty);break
      case 'mission':
        m.site=0;m.open('mission','trial');break
      case 'site':m.site=+id;m.draw();break
      case 'siteHere':m.positionSite(a.p.x,a.p.z,true);break
      case 'guards':a.mission.guards=+id;this.saveNow();m.draw();break
      case 'resetSites':
        m.ask('恢复默认布局','将重置信标、出生点、撤离点和守卫配置，保留地形与建筑。','恢复默认',()=>{
          a.mission=initialMission(a.w);m.site=0;this.saveNow();m.open('mission','trial')
        });break
      case 'launchMission':this.playTrial(m.trialDifficulty,0);break
      case 'leaveTrial':
        m.ask('返回沙盒','本次试战将结束，沙盒会恢复到试战前的状态。','返回沙盒',()=>this.returnToBuild());break
      case 'returnToBuild':this.returnToBuild();break
      case 'fullscreen':this.toggleFull();break
      case 'quit':if(this.desktop)window.chrome.webview.postMessage('quit');break
      case 'audio':this.toggleSound();break
      case 'mode':
        if(this.state==='playing'){this.pause();return}
        m.open('mode');break
      case 'settings':{
        const from=this.screen
        m.open('settings',from==='help'?m.parent:null)
        if(from==='help'){m.tab='keys';m.draw()}
        break
      }
      case 'help':case 'map':case 'saves':case 'upgrades':case 'materials':
        m.open(type,this.screen==='mode'?'mode':null);break
      case 'clearPin':a.waypoint=null;m.drawMap();break
      case 'brush':a.key('KeyY');break
      case 'copy':a.key('KeyN');break
      case 'undo':a.undoEdit();break
      case 'redo':a.undoEdit(true);break
      case 'batch':m.batch=+id;m.draw();break
      case 'up':
        if(a.upgrade(+id,m.batch)){this.saveNow();m.draw()}
        break
      case 'slot':
        if(+id===6&&a.p.slot===6&&this.touch){this.action('cycleBlade');break}
        a.switchTo(+id)
        if(this.state==='ready'){
          a.p.swap=0;a.p.cool=0;a.p.zoom=0
          if(a.p.slot===5&&this.resumeKey)this.hud.notify('继续后可建造和回收方块')
        }
        break
      case 'mat':a.setMaterial(+id);if(this.state==='ready'){a.p.swap=0;a.p.cool=0}m.close();break
      case 'family':m.family=+id;m.draw();break
      case 'plans':
        if(a.sandbox){
          m.inventoryParent=m.parent
          m.open('plans',this.screen==='materials'?'materials':null)
        }
        break
      case 'applyPlan':this.usePlan(m.designs[+id]);break
      case 'keepPlan':{
        if(!a.blueprint||!a.sandbox)break
        const keep=()=>{
          const ok=keepPlan(+id,a.blueprint)
          this.screen='plans';m.draw()
          this.hud.notify(ok?'已收藏，可在其他沙盒地图中使用':'仅本次有效，关闭前请导出蓝图')
        }
        if(m.books[+id].plan)m.ask('替换收藏','将用当前蓝图替换收藏 '+(+id+1)+'。','替换',keep)
        else keep()
        break
      }
      case 'exportPlan':
        try{exportPlan(a.blueprint)}catch{this.hud.notify('无法导出当前蓝图')}
        break
      case 'importPlan':$('import-plan').click();break
      case 'tab':m.tab=id;m.capture=null;m.draw();break
      case 'bind':m.capture=id;m.draw();break
      case 'toggle':
        s[id]=id==='shake'?+!s[id]:!s[id]
        if(id==='immersive'){
          this.windowed=!s.immersive
          if(!s.immersive&&document.fullscreenElement)this.toggleFull()
        }
        this.applyPrefs(id);m.draw();break
      case 'cycleBlade':
        if(a.slash>0)break
        s.blade=(s.blade+1)%4;this.applyPrefs('blade');a.switchTo(6)
        a.slash=0;a.inspect=1.85;this.audio.effect('inspect')
        break
      case 'pick':s[id]=+val;this.applyPrefs(id);m.draw();break
      case 'resetPrefs':
        Object.assign(s,SETTINGS,{bindings:{},touch:matchMedia('(pointer: coarse)').matches})
        this.windowed=false
        this.applyPrefs('all');m.capture=null;m.draw();break
      case 'resetPosition':
        a.relocate();a.toast('已返回出生点');this.play();break
      case 'modeSel':
        m.selection.mode=+id
        if(+id!==2&&m.selection.region===3)m.selection.region=0
        m.draw();break
      case 'region':m.selection.region=+id;m.draw();break
      case 'diff':m.selection.difficulty=+id;m.draw();break
      case 'new':{
        const opts={...m.selection}
        if(read('auto'+opts.mode)||a.mode===opts.mode&&this.state!=='ready'){
          m.ask('开启新游戏','该模式的自动存档将移到“上一次进度”。手动存档会保留。','开始游戏',()=>this.startNew(opts))
        }else this.startNew(opts)
        break
      }
      case 'saveNow':this.saveNow(true);m.draw();break
      case 'save':{
        const run=()=>{this.saveNow(true,id);m.open('saves','pause')}
        if(read(id))m.ask('覆盖手动存档','将用本局进度替换存档 '+id.slice(-1)+'。','保存',run)
        else run()
        break
      }
      case 'replace':m.chooseSlot(id);break
      case 'import':$('import-save').click();break
      case 'export':{
        try{exportSave(id)}catch{this.hud.notify('导出失败，请确认该存档仍然存在')}
        break
      }
      case 'load':{
        const run=()=>{
          try{
            this.restore(openSave(id),id)
          }catch{this.hud.notify('无法读取该存档，请选择其他记录')}
        }
        if(this.state!=='ready'&&a.status==='playing')m.ask('读取存档','当前进度将自动保存。','读取',run)
        else run()
        break
      }
      case 'confirm':{
        const fn=m.confirm?.fn;m.confirm=null;fn?.();break
      }
      case 'again':if(a.trial)this.playTrial(a.difficulty,a.mode);else this.startNew({mode:a.mode,region:a.region,difficulty:a.difficulty});break
      case 'revive':if(a.revive()){this.play();this.saveNow()}break
      case 'ball':a.key('KeyG');break
      case 'heal':a.key('KeyH');break
      case 'dash':a.key('KeyQ');break
    }
  }
  frame(ms){
    const elapsed=this.last?Math.max(0,(ms-this.last)/1000):.016
    this.last=ms
    if(this.loss||document.hidden){requestAnimationFrame(this.frame);return}
    const dt=Math.min(.1,elapsed),playing=this.state==='playing'
    if(dt>0)this.fps+=((1/dt)-this.fps)*.065
    if(this.state==='ready'){
      this.sim.p.swap=Math.max(0,this.sim.p.swap-dt)
      this.sim.p.zoom*=Math.exp(-16*dt)
    }
    if(playing){
      this.controls.frame()
      this.acc+=dt
      while(this.acc>=STEP){
        this.controls.tick(STEP);this.sim.tick(STEP,this.controls.data);this.acc-=STEP
        if(this.sim.status!=='playing')break
      }
      this.audio.score(this.sim.units.some(e=>e.alert>0&&e.seen))
      if(!this.sim.trial&&this.sim.time-this.lastSave>=18)this.saveNow()
    }
    if(this.view.world!==this.sim.w)this.view.reset(this.sim)
    this.feedback()
    if(playing&&this.sim.status!=='playing')this.finish()
    if(this.state!=='playing'&&this.state!=='ready'&&this.lastScreen===this.screen&&this.lastView===this.sim&&this.lastW===innerWidth&&this.lastH===innerHeight&&ms-this.lastPaused<280){
      this.hud.update()
      requestAnimationFrame(this.frame);return
    }
    this.lastScreen=this.screen;this.lastView=this.sim;this.lastW=innerWidth;this.lastH=innerHeight;this.lastPaused=ms
    this.view.render(this.sim,dt,this.state==='paused'||this.state==='result',this.state==='ready')
    if(playing)for(const {name,at} of this.view.impactSounds)this.audio.effect(name,at,this.sim.p)
    this.view.impactSounds.length=0
    this.hud.update()
    if(!this.loss&&$('loading').hidden===false&&this.view.renderer.info.render.calls>0)$('loading').hidden=true
    requestAnimationFrame(this.frame)
  }
}
function locationIsDesktop(){
  return window.location?.hostname==='dustbyte.local'&&!!window.chrome?.webview
}

function showError(message){
  const el=$('loading')
  el.hidden=false;el.replaceChildren()
  const title=document.createElement('b');title.textContent='尘境突袭'
  const text=document.createElement('div');text.textContent=message
  const btn=document.createElement('button');btn.textContent='重新载入';btn.onclick=()=>location.reload()
  el.append(title,text,btn)
}
async function start(){
  if(document.fonts?.load)await Promise.allSettled([document.fonts.load('24px Pixel','赤岩峡谷'),document.fonts.load('22px Digits','0123456789')])
  const app=new Application()
  if(__CHECK__)window.dev=app
}
start().catch(e=>{
  console.error(e)
  showError(/webgl/i.test(e.message)?'无法启用 WebGL 2，请使用开启硬件加速的新版 Chrome 或 Edge。':'启动失败，请重新载入游戏。')
})

