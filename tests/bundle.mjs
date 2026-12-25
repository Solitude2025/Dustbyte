/* Execute the release script without a browser process. These doubles check
   the game loop, event routing, menus and storage, not pixels or GPU drivers. */
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
assert.ok(!html.match(/<script\s+src|@import|src="https?:|window\.dev=/))
assert.equal((html.match(/data:font\/woff2;base64/g)||[]).length,2)
assert.ok(!html.includes('regions.png')&&html.includes('url("data:image/png;base64,'))
const script=html.split('<script>')[1].split('</script>')[0]
const noop=()=>{}
let calls=0
function webGL(canvas){
  const c={canvas,drawingBufferWidth:1280,drawingBufferHeight:720,
    getContextAttributes:()=>({alpha:false}),getExtension:()=>null,
    getShaderPrecisionFormat:()=>({precision:23,rangeMin:127,rangeMax:127}),
    getParameter(value){
      switch(value){
        case 'VERSION':return 'WebGL 2.0'
        case 'SCISSOR_BOX':case 'VIEWPORT':return [0,0,1280,720]
        case 'MAX_TEXTURE_SIZE':case 'MAX_CUBE_MAP_TEXTURE_SIZE':return 8192
        default:return 16
      }
    },
    getProgramParameter:(_,value)=>value==='LINK_STATUS'?true:0,
    getError:()=>0,getProgramInfoLog:()=>'',getShaderInfoLog:()=>'',
    getSupportedExtensions:()=>[],getShaderParameter:()=>true
  }
  return new Proxy(c,{get(o,k){
    if(k in o)return o[k]
    if(/^[A-Z0-9_]+$/.test(k))return k
    if(k.startsWith('create'))return ()=>({})
    if(k.startsWith('draw'))return ()=>calls++
    return noop
  }})
}
function twoD(canvas){
  const image=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(4*w*h)})
  return new Proxy({canvas,createImageData:image,getImageData:(x,y,w,h)=>image(w,h),
    createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>k in o?o[k]:noop})
}
class Events{
  listeners={}
  addEventListener(type,handler){(this.listeners[type]??=[]).push(handler)}
  emit(type,fields={}){
    for(const handler of this.listeners[type]||[])handler({target:this,preventDefault:noop,...fields})
  }
  removeEventListener(){}
}
class Element extends Events{
  constructor(tag='div',parent){
    super()
    this.tag=tag;this.parent=parent;this.dataset={};this.children=[]
    this.style={setProperty:noop};this.attributes={};this.textContent='';this.hidden=false
    this.classes=new Set()
    this.classList={
      toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k),
      add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)
    }
    if(tag==='canvas'){this.width=300;this.height=150}
  }
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node)}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  contains(child){return child===this||this.children.some(x=>x.contains(child))}
  setAttribute(k,v){
    this.attributes[k]=v
    if(k==='id')this.id=v
    if(k==='data-do')this.dataset.do=v
    if(k==='class')this.className=v
    if(k==='hidden'||k==='disabled')this[k]=true
    if(k==='width'||k==='height')this[k]=Number(v)
  }
  set className(v){this.classes=new Set(v.split(/\s+/))}
  set innerHTML(source){
    this.replaceChildren()
    let active=this
    for(const [s] of source.matchAll(/<[^>]+>|[^<]+/g)){
      if(s[0]!=='<'){active.textContent+=s;continue}
      if(s.startsWith('</')){active=active.parent;continue}
      const tag=s.match(/^<(\w+)/)?.[1]
      if(!tag)continue
      const el=new Element(tag,active)
      for(const [,k,v] of s.slice(1+tag.length,-1).matchAll(/([\w-]+)(?:="([^"]*)")?/g))el.setAttribute(k,v||'')
      active.append(el)
      if(!['img','input','br'].includes(tag))active=el
    }
  }
  get firstElementChild(){return this.children[0]}
  match(q){
    if(q.startsWith('.'))return this.classes.has(q.slice(1))
    if(q.startsWith('#'))return q.slice(1)===this.id
    if(q.startsWith('[')){
      const [k,v]=q.slice(1,-1).replaceAll('"','').split('=')
      if(['hidden','disabled'].includes(k))return !!this[k]
      return k in this.attributes&&(v==null||this.attributes[k]===v)
    }
    if(q.includes(':not('))return this.match(q.split(':not(')[0])&&!this.match(q.split(':not(')[1].slice(0,-1))
    if(q.includes('.'))return q.split('.').every((t,i)=>this.match(i?'.'+t:t))
    return this.tag===q
  }
  closest(q){return this.match(q)?this:this.parent?.closest(q)}
  querySelectorAll(q){
    if(q.includes(','))return q.split(',').flatMap(x=>this.querySelectorAll(x.trim()))
    const [first,...rest]=q.split(' ')
    const found=[]
    for(const el of this.children){
      if(el.match(first))found.push(...(rest.length?el.querySelectorAll(rest.join(' ')):[el]))
      found.push(...el.querySelectorAll(q))
    }
    return found
  }
  querySelector(q){return this.querySelectorAll(q)[0]||null}
  focus(){document.activeElement=this}
  blur(){document.activeElement=document.body}
  getContext(name){return this.ctx??=name==='2d'?twoD(this):webGL(this)}
  getBoundingClientRect(){return {width:this.width,height:this.height,top:0,left:0}}
  toDataURL(){return 'data:image/png;base64,'}
  requestPointerLock(){document.pointerLockElement=this;document.emit('pointerlockchange')}
}
const document=new Element('html')
document.documentElement=document
document.body=new Element('body')
document.append(document.body)
document.body.innerHTML=html.split('<body>')[1].split('<script>')[0]
document.activeElement=document.body
document.createElement=tag=>new Element(tag)
document.createElementNS=(ns,tag)=>new Element(tag)
document.getElementById=k=>document.querySelector('#'+k)
document.exitPointerLock=()=>{document.pointerLockElement=null;document.emit('pointerlockchange')}
document.fonts={load:async()=>[]}
const storage=new Map()
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v))}
const errors=[]
let frame,t=100
const sandbox=Object.assign(new Events(),{document,localStorage,console:{...console,error:(...m)=>errors.push(m.join(' '))},
  navigator:{userAgent:'simulation'},performance:{now:()=>t},
  innerWidth:1280,innerHeight:720,matchMedia:()=>({matches:false}),
  requestAnimationFrame:f=>{frame=f},cancelAnimationFrame:noop,clearTimeout,setTimeout,
  URL,Blob,TextDecoder,TextEncoder,structuredClone,AbortController,AbortSignal,Request,Response,Headers,DOMException
})
sandbox.window=sandbox.self=sandbox
const tick=(steps=1)=>{
  for(let i=0;i<steps;i++){
    t+=1000/30
    assert.ok(frame,'no animation loop, '+errors.join(' | '))
    frame(t)
  }
  assert.deepEqual(errors,[])
}
const id=k=>document.getElementById(k)
const key=(code,ctrlKey=false)=>{
  document.emit('keydown',{target:document.body,code,ctrlKey})
  document.emit('keyup',{target:document.body,code,ctrlKey})
  tick()
}
const click=name=>{
  const el=(id('dialog')||document.body).querySelector('[data-do="'+name+'"]')
  assert.ok(el&&!el.disabled,'missing or disabled button '+name)
  document.emit('click',{target:el})
  tick(2)
}
const save=mode=>JSON.parse(localStorage.getItem('dustbyte-v1:auto'+mode))
const fire=()=>{
  id('world').emit('mousedown',{button:0})
  tick(1);document.emit('mouseup',{button:0,buttons:0})
}
try{
  runInNewContext(script,sandbox,{filename:'Dustbyte.min.js'})
  await new Promise(ok=>setImmediate(ok))
  tick(2)
  assert.ok(id('loading').hidden&&calls>100,'visibility / draws '+id('loading').hidden+' / '+calls)
  assert.equal(sandbox.dev,undefined)
  assert.equal(id('area').textContent,'赤岩峡谷')
  click('settings');click('tab-keys');click('bind-KeyC');key('ControlRight',true)
  assert.equal(JSON.parse(localStorage.getItem('dustbyte-v1:settings')).bindings.KeyC,'ControlRight')
  click('back')
  click('mode');click('modeSel-2');click('region-5');click('new')
  assert.equal(id('area').textContent,'空中工厂')
  assert.match(id('context').textContent,/能量罐/)
  fire();tick(45)
  key('Tab')
  assert.ok(save(2).stats.broken>340)
  assert.equal(JSON.parse(localStorage.getItem('dustbyte-v1:records2')).broken,save(2).stats.broken)
  click('resume');key('KeyZ',true);key('Tab')
  assert.equal(save(2).world.runs.length,0)
  click('resume');key('KeyK');click('applyPlan-0')
  key('KeyK');click('keepPlan-1');click('back')
  key('Tab');click('mode');click('modeSel-2');click('region-3');click('new');click('confirm')
  assert.equal(id('area').textContent,'空白场地')
  key('KeyE');click('family-4');click('plans');click('applyPlan-5')
  document.emit('mousemove',{movementX:0,movementY:94})
  tick(11);fire();tick(8)
  key('Tab')
  assert.equal(save(2).stats.built,147)
  click('trial');click('launchTrial');tick(145)
  assert.match(id('modeLabel').textContent,/试战/)
  key('Tab');click('leaveTrial');click('confirm')
  key('Tab');click('trial');click('mission')
  assert.ok(id('dialog').classes.has('mission-editor')&&!id('dialog').classes.has('mission'))
  click('site-1')
  id('screens').emit('click',{target:id('layoutMap'),clientX:202,clientY:162})
  tick()
  assert.deepEqual(save(2).editor.mission.sites[1],{x:50.5,y:11,z:40.5})
  click('site-0');click('siteHere')
  assert.equal(save(2).editor.mission.sites[0].z,68.5)
  click('guards-0');click('trialDiff-2')
  click('resetSites');click('back')
  assert.equal(save(2).editor.mission.guards,0)
  click('launchMission')
  assert.equal(id('modeLabel').textContent,'自定义突袭')
  assert.equal(id('count').textContent,'0 / 3')
  key('KeyM');assert.ok(id('chart'));click('resume')
  key('Tab');click('leaveTrial');click('confirm')
  assert.equal(id('modeLabel').textContent,'自由沙盒')
  assert.equal(save(0),null)
  assert.equal(save(1),null)
  key('Tab');click('saves');click('save-slot1')
  assert.equal(JSON.parse(localStorage.getItem('dustbyte-v1:slot1')).stats.built,147)
  click('back');click('home')
  assert.equal(id('deploy').querySelector('span').textContent,'继续游戏')
  click('mode');click('modeSel-2');click('region-6');click('new');click('confirm')
  assert.equal(id('area').textContent,'霜桥水城')
  key('KeyE')
  assert.equal(id('dialog').querySelectorAll('.material').length,54)
  const seen=new Set()
  for(let n=1;n<=4;n++){
    click('family-'+n)
    for(const e of id('dialog').querySelectorAll('.material')){
      assert.ok(!seen.has(e.dataset.do))
      seen.add(e.dataset.do)
    }
  }
  assert.equal(seen.size,54)
  click('mat-51');key('Tab')
  assert.equal(save(2).p.material,51)
  click('map');click('back');click('trial');click('mission')
  click('guards-2');click('launchMission')
  assert.equal(id('modeLabel').textContent,'自定义突袭')
  key('Tab');click('leaveTrial');click('confirm');key('Tab');click('saves')
  const input=id('import-save')
  input.files=[new Blob([readFileSync(new URL('../Dustbyte-Outpost.json',import.meta.url))])]
  id('screens').emit('change',{target:input})
  await new Promise(ok=>setImmediate(ok))
  click('confirm');key('Tab')
  assert.equal(save(2).stats.built,409)
  assert.equal(save(2).editor.mission.sites[2].y,6)
  assert.equal(JSON.parse(localStorage.getItem('dustbyte-v1:backup')).p.material,51)
  click('trial');click('mission');click('launchMission')
  fire();tick(25)
  assert.equal(id('count').textContent,'1 / 3')
  key('Tab');click('leaveTrial');click('confirm');key('Tab')
  assert.equal(save(2).stats.broken,0)
  assert.equal(save(2).stats.built,409)
  click('resume')
  document.emit('keydown',{target:document.body,code:'ControlRight',ctrlKey:true})
  tick(5)
  document.emit('keyup',{target:document.body,code:'ControlRight'})
  key('Tab')
  assert.equal(save(2).p.h,.94)
  click('resume');tick(5)
  id('world').emit('webglcontextlost')
  assert.equal(id('loading').hidden,false)
  assert.equal(id('dialog').attributes['aria-label'],'游戏暂停')
  assert.equal(save(2).p.h,1.78)
  id('world').emit('webglcontextrestored')
  tick(2)
  assert.equal(id('loading').hidden,true)
  assert.deepEqual(errors,[])
  console.log('Release script check passed with simulated DOM and WebGL. Boot, key bindings, factory collapse, undo, template transfer, build, mission editor, both trials, save, continue, 54 materials, importing Outpost and context restoration verified.')
}catch(e){
  console.error(e.message,e.stack.split('\n').filter(s=>s.length<300).slice(0,8).join('\n'),errors)
  process.exitCode=1
}

