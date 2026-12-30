import * as T from 'three'
import assets from './kit-data.js'
import {tracks,weightedGeometry,bind} from './armature.js'

const rig=assets.walker,skin=rig.Plating,walk=tracks(rig)
export function walkerGeometry(){
  const g=weightedGeometry(skin)
  g.setAttribute('pigment',new T.Uint8BufferAttribute(skin.rgb,3,true))
  g.setAttribute('uv',new T.Float32BufferAttribute(skin.uv,2))
  return g
}
export function scout(geometry,mat){
  const root=new T.Group(),head=new T.SkinnedMesh(geometry,mat)
  head.name='Scout'
  // Static bounds include the extended feet and the aerial throughout the walk.
  head.boundingSphere=new T.Sphere(new T.Vector3(0,1.05,0),1.45)
  const bones=bind(head,rig,skin)
  root.add(head)
  const samples=walk.map(({name,turn,track})=>({
    target:turn?bones[name].quaternion:bones[name].position,turn,curve:track.createInterpolant()
  }))
  function pose(phase){
    const [a,b]=rig.clips.walk
    const f=a+(b-a)*(phase/(Math.PI*2)%1)
    for(const {target,curve,turn} of samples){
      target.fromArray(curve.evaluate(f))
      if(turn)target.normalize()
    }
  }
  return {root,head,legs:[],pose,dispose:()=>head.skeleton.dispose()}
}

// Copy into the owning terrain chunk. Negative U is the existing wind weight.
export function prop(batch,name,x,y,z,s=1,wind=0){
  const {p,idx,rgb}=assets.outpost[name],base=batch.pos.length/3
  for(let i=0;i<p.length;i+=3){
    batch.pos.push(x+s*p[i],y+s*p[i+1],z+s*p[i+2])
    batch.col.push(rgb[i]/255,rgb[i+1]/255,rgb[i+2]/255)
    batch.uv.push(-wind*p[i+1],0)
  }
  for(const i of idx)batch.ids.push(base+i)
}
