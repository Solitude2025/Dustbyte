import {HOTBAR,ACTIONS,clamp,PI} from './core.js'
import {resolveKey as actual,LookInput,sensitivity,syncSprint,directions} from './controls.js'
import {emptyInput} from './game.js'
import {icon} from './icons.js'
const $=id=>document.getElementById(id)
export class Controls{
  constructor(app){
    this.app=app;this.down=new Map()
    this.mouse=new LookInput()
    this.mouseAim=false;this.touchAim=false
    this.data=emptyInput();this.pointers=new Map()
    this.drag=null;this.hadLock=false;this.lockToken=0;this.relock=0
    this.audio=app.audio
    this.mountTouch()
    const canvas=$('world')
    document.addEventListener('keydown',e=>this.keydown(e),true)
    document.addEventListener('keyup',e=>{
      if(e.code==='Enter')this.data.fire=false
      const key=this.down.get(e.code)
      if(key||e.code==='AltLeft'||e.code==='AltRight')e.preventDefault()
      if(!key)return
      this.down.delete(e.code)
      if(![...this.down.values()].includes(key))this.data.keys.delete(key)
      syncSprint(this.data)
      this.syncAim()
    },true)
    for(const type of ['contextmenu','auxclick','dragstart','selectstart']){
      document.addEventListener(type,e=>{if(app.state==='playing'||e.target===canvas)e.preventDefault()},true)
    }
    canvas.addEventListener('wheel',e=>{
      if(app.state!=='playing'&&app.state!=='ready'||app.screen)return
      e.preventDefault()
      const p=app.sim.p,delta=e.deltaY>0?1:-1
      if(e.altKey&&p.slot===5)app.sim.cycleMaterial(delta)
      else app.sim.switchTo(HOTBAR[(HOTBAR.indexOf(p.slot)+HOTBAR.length+delta)%HOTBAR.length])
    },{passive:false})
    canvas.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch')return
      e.preventDefault()
      this.pointerDown(e)
    })
    // MouseEvent fires for each physical button. PointerEvent only signals the
    // transition between zero and one pressed buttons, which breaks aim + fire.
    canvas.addEventListener('mousedown',e=>{
      if(e.sourceCapabilities?.firesTouchEvents)return
      e.preventDefault()
      this.pointerDown(e)
    })
    document.addEventListener('mouseup',e=>{
      if(e.sourceCapabilities?.firesTouchEvents)return
      if(e.button===0)this.data.fire=false
      if(e.button===2){this.mouseAim=false;this.syncAim()}
      if(e.buttons===0)this.drag=null
    })
    document.addEventListener('mousemove',e=>{
      if(app.state!=='playing'||app.screen||e.sourceCapabilities?.firesTouchEvents)return
      if(document.pointerLockElement===canvas){
        if(e.buttons&2)e.preventDefault()
        this.mouse.mouse(e,sensitivity(app.settings))
      }
      else if(app.dragLook&&this.drag){
        const x=e.clientX,y=e.clientY
        this.mouse.sample(x-this.drag.x,y-this.drag.y,e.timeStamp,sensitivity(app.settings))
        this.drag.x=x;this.drag.y=y
      }
    })
    document.addEventListener('pointermove',e=>{
      if(e.pointerType==='mouse'&&document.pointerLockElement===canvas)this.mouse.collect(e)
      else this.pointerMove(e)
    })
    for(const evt of ['pointerup','pointercancel'])document.addEventListener(evt,e=>this.pointerUp(e))
    document.addEventListener('pointerlockchange',()=>{
      const locked=document.pointerLockElement===canvas,was=this.hadLock
      this.hadLock=locked
      this.mouse.reset()
      if(locked){
        if(app.state!=='playing'||app.screen){document.exitPointerLock?.();return}
        app.dragLook=false;this.drag=null
      }else if(was&&app.state==='playing'&&!app.screen){
        this.relock=performance.now()+1200
        app.pause()
      }
      app.classes()
    })
    document.addEventListener('pointerlockerror',()=>{
      if(app.state==='playing'&&!document.pointerLockElement){app.dragLook=true;app.classes()}
    })
    window.addEventListener('blur',()=>{if(app.state==='playing')app.pause();else this.down.clear()})
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&app.state==='playing')app.pause()
    })
    window.addEventListener('pagehide',()=>{if(app.state==='playing')app.saveNow()})
    window.addEventListener('resize',()=>{this.mouse.reset();app.resize()})
    document.addEventListener('fullscreenchange',()=>{
      this.mouse.reset()
      app.windowed=!document.fullscreenElement
      app.resize();app.hud.syncIcons();this.captureKeys()
    })
    document.addEventListener('click',e=>{
      const target=e.target.closest('[data-do]')
      if(!target||target.disabled||target.closest('[hidden]'))return
      if(app.state==='playing'&&document.pointerLockElement)return
      this.audio.unlock()
      this.audio.effect('click')
      app.action(target.dataset.do)
    })
    document.addEventListener('pointerdown',e=>{
      if(e.target.closest('#screens')&&app.screen==='settings')this.audio.unlock()
    })
  }
  reset(){
    this.app.sim.resetAttackInput()
    this.data=emptyInput();this.down.clear();this.pointers.clear()
    this.mouse.reset()
    this.mouseAim=this.touchAim=false
    this.drag=null
    if($('stickHat'))$('stickHat').style.transform='translate(0,0)'
    for(const el of document.querySelectorAll('.held'))el.classList.remove('held')
    const p=this.app.sim.p
    p.aim=false;p.sprint=false;p.buffer=0;p.jumpBuffer=0;p.dashRequest=false
  }
  syncAim(){
    const next=this.mouseAim||this.touchAim||this.data.keys.has('KeyI')
    if(next&&!this.data.aim&&this.app.sim.p.slot===6)this.app.sim.heavyBuffer=.28
    this.data.aim=next
  }
  captureKeys(){
    const kb=navigator.keyboard
    if(!kb?.lock||!document.fullscreenElement||this.app.state!=='playing'||this.app.touch)return
    // Keep Escape, F11, Tab and all operating-system shortcuts available.
    const bindings=this.app.settings.bindings
    const keys=ACTIONS.map(([,k])=>bindings[k]||k)
    keys.push('AltLeft','AltRight','ShiftLeft','ShiftRight','Space','ControlLeft','ControlRight',
      'Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','KeyP','KeyY','KeyZ')
    try{kb.lock([...new Set(keys)]).catch(()=>{})}catch{}
  }
  enter(){
    const a=this.app
    this.lock()
    if(!a.touch&&a.settings.immersive&&!a.desktop&&!a.windowed&&!document.fullscreenElement&&document.documentElement.requestFullscreen){
      // Request pointer lock first. Fullscreen consumes the user activation.
      try{document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{a.windowed=true})}catch{a.windowed=true}
    }else this.captureKeys()
  }
  async lock(){
    const app=this.app,canvas=$('world'),token=++this.lockToken
    if(app.touch){app.dragLook=false;return}
    if(document.pointerLockElement===canvas){app.dragLook=false;return}
    if(!canvas.requestPointerLock){app.dragLook=true;app.classes();return}
    try{
      if(app.settings.rawMouse){
        try{await canvas.requestPointerLock({unadjustedMovement:true})}
        catch(error){
          if(token!==this.lockToken||app.state!=='playing')return
          if(error.name!=='NotSupportedError'&&error.name!=='TypeError')throw error
          await canvas.requestPointerLock()
        }
      }else await canvas.requestPointerLock()
      if(token===this.lockToken&&app.state==='playing'&&!document.pointerLockElement){
        setTimeout(()=>{if(token===this.lockToken&&app.state==='playing'&&!document.pointerLockElement){app.dragLook=true;app.classes()}},220)
      }
    }catch{
      if(token===this.lockToken&&app.state==='playing'){app.dragLook=true;app.classes()}
    }
  }
  release(){
    this.lockToken++
    this.reset()
    try{navigator.keyboard?.unlock()}catch{}
    if(document.pointerLockElement)document.exitPointerLock()
  }
  fire(){
    this.data.fire=true
    this.app.sim.p.buffer=this.app.sim.p.slot===7?.28:.15
  }
  keydown(e){
    const app=this.app,k=e.code
    if(k==='F11'&&app.desktop){e.preventDefault();if(!e.repeat)app.toggleFull();return}
    if(app.state==='playing'&&e.altKey&&(k==='Tab'||k==='F4'))return
    if(app.state==='playing'&&!e.metaKey&&k!=='F11'&&k!=='F12')e.preventDefault()
    if((e.ctrlKey||e.metaKey)&&app.state==='playing'&&app.sim.sandbox&&['KeyZ','KeyY'].includes(k)){
      e.preventDefault()
      if(!e.repeat)app.sim.undoEdit(k==='KeyY'||e.shiftKey)
      return
    }
    if(app.menu.capture){e.preventDefault();if(!e.repeat)app.menu.bind(e);return}
    if(e.metaKey||e.ctrlKey&&!k.startsWith('Control')&&!this.down.has('ControlLeft')&&!this.down.has('ControlRight'))return
    const raw=actual(app.settings,k)
    if(e.repeat&&['Escape','Tab','KeyP','F1','Enter'].includes(k)){e.preventDefault();return}
    if(k==='KeyP'&&!e.repeat){e.preventDefault();app.audio.unlock();app.toggleSound();return}
    if(k==='F1'){e.preventDefault();app.screen==='help'?app.menu.close():!app.screen&&app.menu.open('help');return}
    if(app.screen){
      if(raw==='KeyK'&&app.screen==='materials'&&app.sim.sandbox&&!e.repeat){e.preventDefault();app.action('plans');return}
      if(k==='Escape'||raw==='KeyM'&&app.screen==='map'||raw==='KeyU'&&app.screen==='upgrades'||raw==='KeyE'&&app.screen==='materials'||raw==='KeyK'&&app.screen==='plans'){
        e.preventDefault();if(!e.repeat)app.menu.close();return
      }
      if(k==='Tab'){
        const buttons=Array.from($('dialog').querySelectorAll('button:not(:disabled),input:not([hidden])'))
        if(!buttons.length)return
        const pos=buttons.indexOf(document.activeElement)
        const next=(pos+(e.shiftKey?-1:1)+buttons.length)%buttons.length
        buttons[next].focus();e.preventDefault()
      }
      return
    }
    if(k==='Escape'||k==='Tab'&&app.state==='playing'){
      e.preventDefault()
      if(app.state==='playing')app.pause()
      return
    }
    if(app.state==='ready'){
      if(raw==='ShiftLeft'){
        e.preventDefault()
        if(!e.repeat)this.down.set(k,'ShiftLeft')
        return
      }
      if(['Enter','Space'].includes(k)&&e.target.closest('button'))return
      if(k==='Enter'||k==='Space'||directions.includes(raw)){
        e.preventDefault();if(e.repeat)return
        const startSprint=[...this.down].filter(([,action])=>action==='ShiftLeft')
        app.action('start')
        for(const [code,action] of startSprint){
          this.data.keys.add(action);this.down.set(code,action)
        }
        if(k==='Enter'||k==='Space')return
      }else if(/Digit[1-8]/.test(raw)||raw==='KeyB'||raw==='KeyX'){
        app.sim.key(raw);return
      }else if(raw==='KeyM'){e.preventDefault();app.menu.open('map');return}
      else return
    }
    if(app.state!=='playing'||app.screen)return
    if(e.repeat&&!this.down.has(k))return
    if(!raw||['F5','F11','F12'].includes(k))return
    e.preventDefault()
    if(k==='Enter'&&app.dragLook){this.fire();return}
    this.data.keys.add(raw);this.down.set(k,raw)
    syncSprint(this.data)
    this.syncAim()
    if(e.repeat)return
    if(raw==='KeyM'){app.menu.open('map');return}
    if(raw==='KeyU'){app.menu.open('upgrades');return}
    if(raw==='KeyE'){app.menu.open('materials');return}
    if(raw==='KeyK'&&app.sim.sandbox){app.menu.open('plans');return}
    if(raw==='KeyO'){app.action('cycleBlade');return}
    app.sim.key(raw)
  }
  look(dx,dy,mul=1){
    const app=this.app,s=app.settings,p=app.sim.p
    if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>1800||Math.abs(dy)>1800)return
    const f=sensitivity(s)*mul/(1+(app.sim.gear.zoom-1)*p.zoom*.88)
    p.yaw+=dx*f
    p.pitch=clamp(p.pitch-dy*f*(s.invert?-1:1),-PI*.491,PI*.491)
    app.view.viewmodel.sway(dx,dy)
  }
  pointerDown(e){
    const a=this.app
    if(a.screen)return
    if(a.state==='ready'){
      if(e.button===0)a.action('start')
      return
    }
    if(a.state!=='playing')return
    this.audio.unlock()
    if(e.pointerType==='touch'){
      if(!a.touch){a.touch=true;a.hud.resize()}
      const kind=e.clientX<innerWidth*.33?'move':'look'
      if(kind==='move'&&Array.from(this.pointers.values()).some(p=>p.kind==='move'))return
      this.pointers.set(e.pointerId,{kind,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY})
      e.target.setPointerCapture?.(e.pointerId)
      return
    }
    if(!document.pointerLockElement){
      a.dragLook=true
      if(performance.now()>this.relock&&!a.touch)this.lock()
      this.drag={x:e.clientX,y:e.clientY}
      if(!document.pointerLockElement&&e.pointerId!=null)try{e.target.setPointerCapture(e.pointerId)}catch{}
    }
    if(e.button===0)this.fire()
    if(e.button===2){this.mouseAim=true;this.syncAim()}
    if(e.button===1)a.sim.key('KeyJ')
  }
  pointerMove(e){
    const item=this.pointers.get(e.pointerId)
    if(!item||this.app.state!=='playing')return
    if(item.kind==='look'||item.kind==='fire'){
      this.look(e.clientX-item.x,e.clientY-item.y,2.1)
      item.x=e.clientX;item.y=e.clientY
    }
    if(item.kind==='move'){
      const dx=e.clientX-item.startX,dy=e.clientY-item.startY
      const m=Math.hypot(dx,dy)
      const r=$('stick').getBoundingClientRect().width*.35
      this.data.ax=dx/Math.max(r,m);this.data.az=-dy/Math.max(r,m)
      this.data.run=m>r*1.23
      $('stickHat').style.transform='translate('+this.data.ax*r+'px,'+(-this.data.az*r)+'px)'
    }
  }
  pointerUp(e){
    const control=this.pointers.get(e.pointerId)
    if(e.type==='pointercancel'&&(control?.kind==='fire'||e.pointerType==='mouse')){
      this.app.sim.primed=this.app.sim.waitingPin=false;this.app.sim.p.buffer=0;this.data.fire=false
    }
    if(control){
      if(control.kind==='fire')this.data.fire=false
      if(control.kind==='aim'){this.touchAim=false;this.syncAim()}
      if(control.kind==='move'){
        this.data.ax=0;this.data.az=0;this.data.run=false
        $('stickHat').style.transform='translate(0,0)'
      }
      if(control.code)this.data.keys.delete(control.code)
      control.el?.classList.remove('held')
      this.pointers.delete(e.pointerId)
      return
    }
    if(e.pointerType==='touch')return
    this.drag=null
    if(e.button===0)this.data.fire=false
    if(e.button===2){this.mouseAim=false;this.syncAim()}
  }
  frame(){
    this.mouse.consume(sensitivity(this.app.settings),(x,y)=>this.look(x,y))
  }
  tick(dt){
    const k=this.data.keys
    const x=+k.has('ArrowRight')-k.has('ArrowLeft'),y=+k.has('ArrowDown')-k.has('ArrowUp')
    if(x||y)this.look(x*760*dt,y*610*dt)
  }
  mountTouch(){
    const root=$('touch')
    const controls=[['fire','fire','开火'],['aim','target','瞄准'],['Space','jump','跳跃'],['KeyR','reset','换能'],['KeyC','down','下蹲'],['KeyG','orb','快速投雷'],['KeyQ','bolt','闪避'],['KeyV','','飞'],['KeyT','','召'],['KeyH','heal','修复']]
    root.innerHTML='<div id="stick" class="pad" data-key="move"><div id="stickHat"></div></div>'+
      controls.map(([code,g,title])=>'<button type="button" data-key="'+code+'" class="pad" id="tp-'+code+'" aria-label="'+title+'">'+(g?icon(g):title)+'</button>').join('')
    root.addEventListener('pointerdown',e=>{
      const el=e.target.closest('[data-key]')
      if(!el||this.app.state!=='playing')return
      e.preventDefault()
      const code=el.dataset.key
      const key=code==='aim'||code==='fire'||code==='move'?code:'button'
      const q={kind:key,code,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,el}
      if(code==='move'){
        const bounds=el.getBoundingClientRect()
        q.startX=bounds.x+bounds.width/2;q.startY=bounds.y+bounds.height/2
      }
      this.pointers.set(e.pointerId,q)
      el.setPointerCapture(e.pointerId);el.classList.add('held')
      if(code==='KeyR'&&this.app.sim.p.slot>=6)this.app.sim.key('KeyF')
      else if(code==='fire')this.fire()
      else if(code==='aim'){this.touchAim=true;this.syncAim()}
      else if(code==='move')this.pointerMove(e)
      else{this.data.keys.add(code);this.app.sim.key(code)}
    })
  }
}

