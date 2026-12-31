import * as T from 'three'
import {hash,clamp,dist,point} from './core.js'
import {B,BLOCKS,inside,index} from './world.js'
import {Batch,FACES,uvs} from './mesh.js'

// Broken geometry is cosmetic. Once detached it cannot trap a player, stop a ray
// or alter a saved map. Use small, texture-matched pieces and ray-check the fall.
const LIMIT=40
const tint=[.79,.94,1,.51,.9,.68]
export class FallingPieces{
  constructor(scene,world,palette){
    this.scene=scene;this.world=world;this.palette=palette
    this.active=[]
  }
  add(cells,eye){
    const {index,inside}=this.world
    const groups=new Map()
    for(const cell of cells){
      const {x,y,z}=cell
      if(dist(cell,eye)>58)continue
      const key=index(x>>2,y>>2,z>>2)
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push(cell)
    }
    for(const group of [...groups.values()].sort((a,b)=>b.length-a.length)){
      if(this.active.length>=LIMIT)break
      const voxels=new Set(group.map(({x,y,z})=>index(x,y,z)))
      const mid=point()
      let room=Infinity
      for(const {x,y,z} of group){
        mid.x+=x+.5;mid.y+=y+.5;mid.z+=z+.5
        room=Math.min(room,y-this.world.surface(x,z,y-1))
      }
      if(room<1)continue
      for(const k of ['x','y','z'])mid[k]/=group.length
      const solid=new Batch(),glass=new Batch()
      for(const {x,y,z,t} of group){
        const batch=t===B.glass?glass:solid
        for(let i=0;i<6;i++){
          const {n,verts}=FACES[i],X=x+n[0],Y=y+n[1],Z=z+n[2]
          if(inside(X,Y,Z)&&voxels.has(index(X,Y,Z)))continue
          const pts=[]
          for(const {pos} of verts)pts.push(x-mid.x+pos[0],y-mid.y+pos[1],z-mid.z+pos[2])
          const v=Math.floor(tint[i]*245)
          batch.quad(pts,(v<<16)|(v<<8)|(v+5),uvs[(t-1)*6+(i===2?1:0)])
        }
      }
      const obj=new T.Group()
      if(solid.ids.length)obj.add(solid.mesh(this.palette.ground))
      if(glass.ids.length)obj.add(glass.mesh(this.palette.glass))
      obj.position.copy(mid)
      const {x,y,z}=group[0]
      const dx=hash(x,z,y)-.5,dz=hash(z,y,x)-.5
      const weight=1/Math.sqrt(Math.sqrt(group.length))
      this.scene.add(obj)
      this.active.push({obj,group,dx,dz,weight,age:0,mid,lastDrop:0})
    }
  }
  remove(b){
    this.scene.remove(b.obj)
    for(const m of b.obj.children)m.geometry.dispose()
  }
  clear(){
    for(const p of this.active)this.remove(p)
    this.active.length=0
  }
  update(dt,impact){
    if(!this.active.length||dt<=0)return
    const world=this.world
    this.active=this.active.filter(b=>{
      const {obj,mid,dx,dz,weight,group}=b
      const t=b.age+=dt
      const drop=14*t*t
      const spin=t*weight*(.8+t)
      obj.position.set(mid.x+dx*spin,mid.y-drop,mid.z+dz*spin)
      obj.rotation.set(dz*spin,.17*spin,-dx*spin)
      obj.scale.setScalar(clamp(1-.1*t,.8,1))
      obj.updateMatrix()
      let ground=null,penetration=0
      const v=new T.Vector3()
      for(const cell of group){
        const {x,y,z}=cell
        v.set(x+.5-mid.x,y+.5-mid.y,z+.5-mid.z).applyMatrix4(obj.matrix)
        const floor=world.surface(v.x,v.z,Math.min(y-1,v.y+.53+drop-b.lastDrop))
        const depth=floor+.46*obj.scale.y-v.y
        if(depth>=penetration&&depth<drop-b.lastDrop+1.1){
          ground={x:v.x,y:floor,z:v.z,t:cell.t};penetration=depth
        }
      }
      b.lastDrop=drop
      if(ground||t>2){
        this.remove(b)
        if(ground){
          const {x,y,z,t}=ground
          const cells=group.map(cell=>{
            v.set(cell.x+.5-mid.x,cell.y+.5-mid.y,cell.z+.5-mid.z).applyMatrix4(obj.matrix)
            return {x:v.x,y:v.y+penetration,z:v.z,t:cell.t}
          })
          impact(point(x,y+.22,z),BLOCKS[t][1],group.length,cells)
        }
        return false
      }
      return true
    })
  }
}

