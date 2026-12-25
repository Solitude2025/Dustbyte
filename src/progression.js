export const MAX_RANK=9999,REBUILD=10
export const hitScale=critical=>critical?1.86:.96
export const rankCost=v=>v<3?5*(v+1):16+Math.floor(3*Math.sqrt(v-3))
const extra=v=>Math.max(0,v-3)
export const power=v=>1+.18*Math.min(v,3)+.42*(Math.sqrt(1+extra(v)/5)-1)
export const armor=v=>50+25*Math.min(v,3)+Math.floor(150*Math.sqrt(extra(v))+4*extra(v))/10
export const reloadTime=v=>v<3?1-.15*v:.16+.39/(1+.24*Math.log1p(extra(v)))
export const dashTime=v=>v<3?1.7*(1-.2*v):.27+.41/(1+.26*Math.log1p(extra(v)))
export function offer(slot,v,amount,wallet){
  let cost=0,count=0
  while(count<amount&&v+count<MAX_RANK){
    const price=rankCost(v+count)
    if(cost+price>wallet)break
    cost+=price;count++
  }
  const next=v+count
  return {count,cost,next,slot}
}
export function rankText(slot,v){
  if(slot===0)return '×'+power(v).toFixed(3)
  if(slot===1)return String(armor(v))
  if(slot===2)return +(reloadTime(v)*100).toFixed(3)+'%'
  return +dashTime(v).toFixed(4)+' 秒'
}
export function rankChange(slot,v,n){
  const from=rankText(slot,v),to=rankText(slot,n)
  if(from!==to)return from+' → '+to
  if(slot===2)return from+' ↓'
  if(slot===3)return from+' ↓'
  return from
}
// Initially near-linear growth, decreasing to a slower curve in long runs.
export function guardScale(w){
  const n=Math.max(0,w-1),r=Math.sqrt(n)
  return {hp:1+.036*n/(1+.095*r),attack:1+.012*n/(1+.055*r)}
}
export function population(w){
  const n=Math.max(0,w-1)
  return 4+Math.min(n,10)+Math.floor(3.4*Math.log1p(n/3)+.77*Math.sqrt(n))
}
export const fieldLimit=w=>Math.min(21,10+Math.floor(Math.sqrt(w)*1.4))
