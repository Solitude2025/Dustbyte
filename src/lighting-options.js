export const levels=['关闭','低','中','高','极致','自定义']
export const fields=[
  ['sun','阳光强度'],['drift','太阳移动速度'],['ambient','环境补光'],['ao','角落遮蔽'],
  ['shadow','阴影分辨率',['关','1024','2048','4096']],['soft','阴影柔和度'],
  ['lights','局部光源',['关','2','4','8']],['sparks','粒子强度'],['plume','烟雾与尘浪'],['tracer','特效强度'],
  ['contrast','敌人对比度'],['finish','材质细节'],['haze','流动雾气'],
  ['bloom','泛光'],['rays','体积光'],['fog','距离雾',160],['glass','玻璃高光'],['mirror','平面反射'],['blood','溅血强度',['关','低','中','高','极高']],
  ['weather','场景细节'],['bass','低音强度']
]
export const presets=[
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,100,0,0,0,0,0],
  [38,30,40,18,0,0,1,23,12,38,78,0,0,0,0,100,18,0,1,25,24],
  [62,35,48,42,1,0,2,55,48,75,92,65,45,56,0,106,55,0,2,54,32],
  [72,40,54,60,2,68,2,80,74,92,100,90,76,70,68,110,72,68,3,78,38],
  [76,40,58,92,3,85,3,100,100,100,100,100,100,82,93,110,90,85,4,100,42]
].map(values=>Object.fromEntries(fields.map(([name],i)=>[name,values[i]])))
export const defaults={lighting:3,...presets[3]}
export function validateLighting(s){
  const bound=(v,max)=>Math.min(max,Math.max(0,Math.round(v)))
  s.lighting=bound(s.lighting,5)
  for(const [name,,limit] of fields)s[name]=bound(s[name],Array.isArray(limit)?limit.length-1:limit||100)
}
export const options=s=>presets[s.lighting]??s
