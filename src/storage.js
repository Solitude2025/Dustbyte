import {loadGame} from './game.js'
import {checkBlueprint} from './validation.js'
import {SETTINGS,ACTIONS,clamp,BUILD_MAPS} from './core.js'
import {validateLighting} from './lighting-options.js'
const ns='dustbyte-v1:'
const memory=new Map()
export function read(key){
  if(memory.has(key))return memory.get(key)
  try{return localStorage.getItem(ns+key)??null}
  catch{return memory.get(key)??null}
}
export function write(key,raw){
  try{
    localStorage.setItem(ns+key,raw)
    memory.delete(key)
    return true
  }catch{memory.set(key,raw);return false}
}
// Keep the previous durable snapshot usable if the browser has room for
// metadata but not for the new map. The latest pair is still exportable
// from this page if a storage quota or privacy setting blocks persistence.
function writeSnapshot(key,raw,meta,protect=false){
  const info=key+'Meta'
  try{
    const previous=localStorage.getItem(ns+info)
    localStorage.setItem(ns+info,meta)
    try{localStorage.setItem(ns+key,raw)}catch(error){
      if(previous===null)localStorage.removeItem(ns+info)
      else localStorage.setItem(ns+info,previous)
      throw error
    }
    memory.delete(key);memory.delete(info)
    return true
  }catch{
    if(protect&&read(key))return false
    memory.set(key,raw);memory.set(info,meta)
    return false
  }
}
export function prefs(){
  let s={}
  try{s=JSON.parse(read('settings'))||{}}catch{}
  const v={...SETTINGS,bindings:{}}
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)v.shake=0
  for(const [key,standard] of Object.entries(v)){
    if(typeof standard==='boolean'&&typeof s[key]==='boolean')v[key]=s[key]
    if(typeof standard==='number'&&Number.isFinite(s[key]))v[key]=s[key]
  }
  if(s.lighting===undefined&&matchMedia('(pointer: coarse)').matches)v.lighting=1
  if(s.fluid===false)v.blood=0
  validateLighting(v)
  v.blade=clamp(Math.round(v.blade),0,3)
  v.detail=clamp(Math.round(v.detail),0,2)
  v.fragments=clamp(Math.round(v.fragments),0,2)
  v.fov=clamp(v.fov,55,100);v.sens=clamp(v.sens,1,100);v.cross=clamp(Math.floor(v.cross),0,2)
  v.volume=clamp(v.volume,0,100);v.music=clamp(v.music,0,100);v.shake=clamp(v.shake,0,1)
  if(s.bindings&&typeof s.bindings==='object')for(const [,d] of ACTIONS){
    const b=s.bindings[d]
    if(typeof b==='string'&&/^[A-Za-z0-9]{2,18}$/.test(b))v.bindings[d]=b
  }
  // KeyI was unassigned in v1. Do not shadow an existing custom action.
  if(!v.bindings.KeyI&&Object.values(v.bindings).includes('KeyI')){
    const used=new Set(ACTIONS.map(([,code])=>v.bindings[code]||code))
    v.bindings.KeyI=[...ACTIONS.map(([,code])=>code),'KeyJ','KeyO'].find(k=>!used.has(k))
  }
  // Keep the physical quick-melee key on customized profiles. Assign
  // inspection and skin cycling to unused keys if a previous action owns F/O.
  if(s.blade===undefined&&v.bindings.KeyF&&v.bindings.KeyF!=='KeyF'){
    v.bindings.KeyJ=v.bindings.KeyF;delete v.bindings.KeyF
  }
  for(const code of ['KeyJ','KeyF','KeyO','Digit7','Digit8']){
    if(!v.bindings[code]&&Object.values(v.bindings).includes(code)){
      const used=new Set(ACTIONS.map(([,k])=>v.bindings[k]||k))
      v.bindings[code]=['KeyJ','KeyO','KeyF','KeyI','BracketRight','BracketLeft','Semicolon','Quote','Comma','Period','Slash','Minus','Equal'].find(k=>!used.has(k))
    }
  }
  return v
}
export function savePrefs(settings){return write('settings',JSON.stringify(settings))}
export function summary(sim){
  return {time:sim.time,mode:sim.mode,region:sim.region,difficulty:sim.difficulty,kills:sim.stats.kills,wave:sim.wave.number,
    broken:sim.stats.broken,count:sim.count,built:sim.stats.built,hp:sim.p.hp,slot:sim.p.slot,saved:Date.now()}
}
export const manualSlots=Array.from({length:8},(_,i)=>'slot'+(i+1))
export function slots(){
  return ['auto0','auto1','auto2','backup',...manualSlots].map(key=>{
    try{
      const meta=JSON.parse(read(key+'Meta'))
      if(meta&&[0,1,2].includes(meta.mode)&&BUILD_MAPS.includes(meta.region)&&
        ['time','saved','built','count','wave'].every(k=>Number.isFinite(meta[k]))&&read(key))return {key,meta,temporary:memory.has(key)||memory.has(key+'Meta')}
    }catch{}
    return {key,meta:null,occupied:!!read(key)}
  })
}
export function storeSave(sim,key='auto'+sim.mode){
  if(sim.status!=='playing'||sim.trial)return false
  return writeSnapshot(key,sim.save(),JSON.stringify(summary(sim)))
}
export function storeImport(game,key,expected){
  if(!manualSlots.includes(key)||game.status!=='playing'||game.trial||read(key)!==expected)return false
  const ok=writeSnapshot(key,game.save(),JSON.stringify(summary(game)),true)
  return ok?'saved':expected?false:'temporary'
}
export function backup(key){
  if(!read(key))return true
  return writeSnapshot('backup',read(key),read(key+'Meta'))
}
export function openSave(key){return loadGame(read(key))}
export function exportSave(key){
  const text=read(key)
  if(!text)throw Error('无存档')
  download(text,key)
}
function download(text,key){
  const blob=new Blob([text],{type:'application/json'})
  const href=URL.createObjectURL(blob)
  const anchor=document.createElement('a')
  anchor.download='Dustbyte-'+key+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
  anchor.href=href;document.body.appendChild(anchor);anchor.click();anchor.remove()
  setTimeout(()=>URL.revokeObjectURL(href),30000)
}
export async function importSave(file){
  if(!file||!file.size||file.size>20*1024*1024)throw Error('文件大小超出范围')
  return loadGame(await file.text())
}
export function plans(){
  return Array.from({length:4},(_,i)=>{
    const key='plan'+i
    try{
      const plan=loadPlan(read(key))
      return {plan,temporary:memory.has(key)}
    }catch{return {}}
  })
}
export function loadPlan(raw){
  const v=JSON.parse(raw)
  if(v?.type!=='DustbytePlan'||v.version!==1)throw Error('蓝图格式错误')
  return checkBlueprint(v.plan)
}
function packPlan(b){
  return JSON.stringify({type:'DustbytePlan',version:1,plan:checkBlueprint(b)})
}
export function keepPlan(i,b){
  if(!Number.isInteger(i)||i<0||i>3)throw Error('蓝图位置无效')
  return write('plan'+i,packPlan(b))
}
export function exportPlan(b){download(packPlan(b),'blueprint')}
export async function importPlan(file){
  if(!file||!file.size||file.size>512*1024)throw Error('蓝图大小超出范围')
  return loadPlan(await file.text())
}
export function records(mode,sim=null){
  const key='records'+mode
  const data={}
  try{
    const old=JSON.parse(read(key))
    if(old)for(const k of ['kills','wave','broken','time']){
      if(Number.isFinite(old[k])&&old[k]>=0)data[k]=old[k]
    }
  }catch{}
  if(sim){
    data.kills=Math.max(data.kills||0,sim.stats.kills)
    data.wave=Math.max(data.wave||0,sim.wave.number)
    data.broken=Math.max(data.broken||0,sim.stats.broken)
    if(sim.status==='won')data.time=Math.min(data.time||Infinity,sim.time)
    write(key,JSON.stringify(data))
  }
  return data
}

