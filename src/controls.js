import {ACTIONS,keyName,clamp} from './core.js'

// Input state belongs to the current focus session. It never becomes a part of a save.
export const directions=['KeyW','KeyA','KeyS','KeyD']
const actions=new Set(ACTIONS.map(([,k])=>k))
const defaultBoost=['ShiftRight','AltLeft']
export function resolveKey(settings,code){
  const mapped=ACTIONS.find(([,k])=>(settings.bindings[k]||k)===code)
  if(mapped)return mapped[1]
  if((!settings.bindings.ShiftLeft||settings.bindings.ShiftLeft==='ShiftLeft')&&defaultBoost.includes(code))return 'ShiftLeft'
  if(actions.has(code)||code==='ShiftRight')return ''
  return code
}
export function sprintLabel(settings){
  return keyName('ShiftLeft',settings)+((settings.bindings.ShiftLeft||'ShiftLeft')==='ShiftLeft'&&resolveKey(settings,'AltLeft')==='ShiftLeft'?' / Alt':'')
}
// Process both edges, even if an entire press is shorter than a simulation tick.
// Direction changes keep the latch when the keys overlap (W -> W+D -> D).
export function syncSprint(input){
  const keys=input.keys
  const moving=directions.some(k=>keys.has(k))
  const held=keys.has('ShiftLeft')||keys.has('ShiftRight')
  if(!moving)input.latched=false
  else if(held)input.latched=true
  return !!input.latched||input.run
}
export const sensitivity=s=>.00042+s.sens*.000034

// Pointer lock on some Windows/browser combinations reports cursor warps as
// physical movement. Reject discontinuities in device samples before applying
// sensitivity. Preserve small movements exactly, without continuous smoothing.
export class LookInput{
  constructor(){this.reset()}
  reset(){
    this.x=this.y=this.lastX=this.lastY=this.peakX=this.peakY=0
    this.time=-Infinity
    this.pendingX=this.pendingY=null
    this.packets=null
  }
  // A corresponding mousemove is also sent. Harvest sub-events here, but
  // consume just one source, and only if the totals match the mouse event.
  collect(e){
    this.packets=null
    if(!e.getCoalescedEvents||e.pointerType!=='mouse')return
    const samples=e.getCoalescedEvents()
    if(samples.length<2)return
    let dx=0,dy=0
    for(const s of samples){dx+=s.movementX;dy+=s.movementY}
    this.packets={samples,dx,dy,t:e.timeStamp}
  }
  mouse(e,f){
    const parts=this.packets
    this.packets=null
    if(parts&&Math.abs(parts.t-e.timeStamp)<1&&Math.abs(parts.dx-e.movementX)<1&&Math.abs(parts.dy-e.movementY)<1){
      for(const s of parts.samples)this.sample(s.movementX,s.movementY,s.timeStamp,f)
    }else this.sample(e.movementX,e.movementY,e.timeStamp,f)
  }
  sample(dx,dy,t,f){
    if(!Number.isFinite(dx)||!Number.isFinite(dy)||(!dx&&!dy))return
    if(!Number.isFinite(t))t=performance.now()
    const elapsed=Math.max(0,t-this.time)
    const decay=elapsed>60?0:Math.exp(-elapsed/24)
    this.peakX*=decay;this.peakY*=decay
    const clean=(d,last,peak,axis)=>{
      const prev=this[axis]
      this[axis]=null
      const n=Math.abs(d)
      if(n<=84&&n*f<=.275)return d
      // Very large single packets are never a credible raw mouse sample.
      if(n>=448||n*f>1.04)return 0
      const along=d*last>0
      if(n>Math.max(118,peak*(along?5:2.7)+28)&&n*f>.245){
        // Low polling rates can produce a train of large, legitimate reports.
        // Only recover a quarantined value when the next report corroborates it.
        if(prev&&t>=prev.t&&t-prev.t<30&&d/prev.d>.6&&d/prev.d<1.65)return d+prev.d
        this[axis]={d,t}
        return 0
      }
      return d
    }
    dx=clean(dx,this.lastX,this.peakX,'pendingX');dy=clean(dy,this.lastY,this.peakY,'pendingY')
    this.time=t
    if(dx){this.lastX=dx;this.peakX=Math.max(Math.abs(dx),this.peakX)}
    if(dy){this.lastY=dy;this.peakY=Math.max(Math.abs(dy),this.peakY)}
    this.x+=dx;this.y+=dy
  }
  consume(f,apply){
    if(!this.x&&!this.y)return
    // A long frame can collect many device reports. Split rapid turns across
    // consecutive frames, with a small, bounded remainder, never a long tail.
    const m=Math.max(Math.abs(this.x)*f/.82,Math.abs(this.y)*f/.53,1)
    const x=this.x/m,y=this.y/m
    this.x=clamp(this.x-x,-.82/f,.82/f)
    this.y=clamp(this.y-y,-.53/f,.53/f)
    apply(x,y)
  }
}

