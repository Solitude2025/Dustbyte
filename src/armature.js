import * as T from 'three'

export function tracks(rig){
  return rig.tracks.map(([name,path,times,values])=>{
    const turn=path==='rotation'
    const Track=turn?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
    return {name,turn,track:new Track(name,times,values)}
  })
}

export function weightedGeometry(skin){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(skin.p,3))
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin.bones,4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(skin.weights,4))
  geometry.setIndex(skin.idx)
  return geometry
}

// The project exports an unscaled armature and mesh at the same origin.
// Compute inverse bind matrices once in the destination units, before parenting.
export function bind(mesh,rig,skin){
  const bones={}
  for(const name of skin.joints){
    const b=bones[name]=new T.Bone()
    b.name=name;b.position.fromArray(rig[name].at)
    if(rig[name].q)b.quaternion.fromArray(rig[name].q).normalize()
  }
  for(const b of Object.values(bones))for(const k of rig[b.name].children??[])b.add(bones[k])
  for(const b of Object.values(bones))if(!b.parent)mesh.add(b)
  mesh.updateMatrixWorld(true)
  mesh.bind(new T.Skeleton(skin.joints.map(k=>bones[k])))
  return bones
}
