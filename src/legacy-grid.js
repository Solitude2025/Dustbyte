import {CORE,W,D,H,LAYER} from './world.js'

// Earlier files numbered a cell x + 128*z + 16384*y. A compressed run may
// cross both row and layer boundaries. Split before changing the stride.
export function upgradeGrid(data){
  const area=CORE*CORE,limit=area*H
  function id(i){
    if(!Number.isInteger(i)||i<area||i>=limit)throw Error('Invalid legacy cell')
    return i%CORE+Math.floor(i/CORE)%CORE*W+Math.floor(i/area)*LAYER
  }
  const {runs,damage}=data.world
  if(!Array.isArray(runs)||runs.length%3||runs.length>3*limit||!Array.isArray(damage)||damage.length>limit)throw Error('Invalid terrain')
  const out=[]
  let prev=area
  for(let k=0;k<runs.length;k+=3){
    const start=runs[k],n=runs[k+2]
    if(!Number.isInteger(start)||start<prev||!Number.isInteger(n)||n<=0||start+n>limit)throw Error('Invalid legacy run')
    prev=start+n
    for(let i=start;i<prev;){
      const count=Math.min(CORE-i%CORE,prev-i)
      out.push(id(i),runs[k+1],count)
      i+=count
    }
  }
  const cell=row=>{
    if(!Array.isArray(row))throw Error('Invalid cell')
    return [id(row[0]),...row.slice(1)]
  }
  // Leave a player-edited southern boundary completely untouched. Otherwise
  // allow a small passage under the old ridge into the expanded play area.
  const nearGate=i=>{
    const x=i%W,z=Math.floor(i/W)%D
    return x>=61&&x<=67&&z>=114&&z<CORE
  }
  let blocked=false
  for(let j=0;j<out.length;j+=3){
    const start=out[j],end=start+out[j+2]-1
    if(start%W<=67&&end%W>=61&&nearGate(start-start%W+64)){blocked=true;break}
  }
  const next={...data,layout:blocked||damage.some(row=>nearGate(id(row[0])))?0:1,world:{runs:out,damage:damage.map(cell)}}
  if(data.pendingCuts!==undefined)next.pendingCuts=data.pendingCuts.map(id)
  if(data.editor!==undefined){
    const remap=stack=>stack.map(patch=>patch.map(cell))
    next.editor={...data.editor,history:remap(data.editor.history),redo:remap(data.editor.redo)}
  }
  return next
}
