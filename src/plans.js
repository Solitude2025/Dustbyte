import {B,BLOCKS} from './world.js'
import {surface,css,tint} from './textures.js'
import {checkBlueprint} from './validation.js'

// Authored structures use the same coordinate format as the copy tool.
function plan(name,w,h,d,draw){
  const voxels=new Map()
  const put=(x,y,z,t)=>{
    const i=x+w*(z+y*d)
    if(t)voxels.set(i,[x,y,z,t])
    else voxels.delete(i)
  }
  const box=(x,y,z,X,Y,Z,t)=>{
    for(let j=y;j<=Y;j++)for(let k=z;k<=Z;k++)for(let i=x;i<=X;i++)put(i,j,k,t)
  }
  draw(put,box)
  return {name,plan:checkBlueprint({w,h,d,cells:Array.from(voxels.values())})}
}

export const templates=[
  plan('前哨小屋',7,6,6,(put,box)=>{
    for(let y=0;y<4;y++){
      for(let x=0;x<7;x++){
        put(x,y,0,y===2&&x>=2&&x<=4?B.glass:B.plank)
        if(x!==3||y===3)put(x,y,5,y===2&&(x===1||x===5)?B.glass:B.plank)
      }
      for(const x of [0,6]){
        for(let z=1;z<5;z++)put(x,y,z,y===2&&(z===2||z===3)?B.glass:B.plank)
        for(const z of [0,5])put(x,y,z,B.wood)
      }
    }
    box(0,4,0,6,4,5,B.teal);box(1,5,1,5,5,4,B.cyan)
    put(3,3,5,B.lamp);put(3,4,2,B.lamp)
  }),
  plan('悬谷栈桥',5,4,13,(put,box)=>{
    box(0,0,0,4,0,12,B.plank)
    for(const x of [0,4]){
      box(x,1,0,x,1,12,B.trim)
      for(const z of [0,6,12]){
        box(x,0,z,x,2,z,B.wood)
        put(x,3,z,B.lamp)
      }
    }
  }),
  plan('翡翠拱门',9,8,3,(put,box)=>{
    for(const x of [0,7]){
      box(x,0,0,x+1,5,2,B.moss)
      for(const y of [1,4])box(x,y,0,x+1,y,2,B.gold)
      for(const z of [0,2])put(x+1,3,z,B.rune)
      box(x,6,0,x+1,6,2,B.jade)
    }
    box(1,5,0,7,5,2,B.jade);box(2,6,0,6,6,2,B.ivy)
    for(const x of [2,6])box(x,4,0,x,4,2,B.jade)
    box(3,7,0,5,7,2,B.gold)
    for(const z of [0,2])put(4,6,z,B.rune)
  }),
  plan('跃迁塔',7,9,7,(put,box)=>{
    for(const x of [0,6])for(const z of [0,6]){
      box(x,0,z,x,8,z,B.steel)
      for(const y of [1,5])put(x,y,z,B.yellow)
      put(x,8,z,B.signal)
    }
    box(0,6,0,6,6,6,B.carbon)
    box(1,6,1,5,6,5,B.grate)
    box(2,6,2,4,6,5,0)
    box(2,6,6,4,6,6,B.glass)
    box(2,0,3,4,0,5,B.spring)
    for(let x=0;x<7;x++)put(x,7,0,B.hazard)
    for(const x of [0,6])box(x,7,1,x,7,5,B.cyan)
  })
]

export function thumbnail(plan){
  const {w,h,d}=plan
  const ctx=surface(112,86),size=Math.min(14,102/(w+d),74/(h+(w+d)/2))
  const cells=plan.cells.slice().sort(([x,y,z],[X,Y,Z])=>x+z+y-X-Z-Y)
  const face=(c,points)=>{
    ctx.fillStyle=css(c)
    ctx.strokeStyle=css(tint(c,.8))
    ctx.lineWidth=.65
    ctx.beginPath()
    for(const [x,y] of points)ctx.lineTo(x*size,y*size)
    ctx.closePath();ctx.fill();ctx.stroke()
  }
  for(const [x,y,z,t] of cells){
    const c=BLOCKS[t][1]
    ctx.save()
    ctx.translate(56+(x-z+(d-w)*.5)*size,43+((x+z)*.5-y+h*.5-1-(w+d)*.25)*size)
    face(tint(c,.78),[[-1,.5],[0,1],[0,2],[-1,1.5]])
    face(tint(c,.96),[[1,.5],[0,1],[0,2],[1,1.5]])
    face(tint(c,1.14,8,9,10),[[0,0],[1,.5],[0,1],[-1,.5]])
    ctx.restore()
  }
  return ctx.canvas.toDataURL()
}

