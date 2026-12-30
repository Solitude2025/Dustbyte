import * as T from 'three'
import {tracks,weightedGeometry,bind} from './armature.js'
import assets from './kit-data.js'
import {forgeMaterial} from './kit.js'

const rig=assets.gauntlet,skin=rig.Gauntlet
function frame(name,t){
  const [a,b]=rig.clips[name]
  return a+(b-a)*T.MathUtils.clamp(t,0,1)
}
const curves=tracks(rig)
export function reloadRig(magazine,support){
  const offsets=curves.filter(c=>['Support','Feed'].includes(c.name)&&!c.turn)
    .map(({name,track})=>({target:name==='Feed'?magazine:support,home:new T.Vector3().fromArray(rig[name].at),curve:track.createInterpolant()}))
  return t=>{
    const f=frame('reload',t)
    for(const {target,home,curve} of offsets)target.position.fromArray(curve.evaluate(f)).sub(home)
  }
}

let geometry,echoGeometry
function shape(){
  if(geometry)return geometry
  geometry=weightedGeometry(skin)
  geometry.setAttribute('uv',new T.Float32BufferAttribute(skin.uv,2))
  geometry.setAttribute('uvAO',new T.Float32BufferAttribute(new Float32Array(skin.uv.length),2))
  geometry.computeVertexNormals()
  // The dash echo needs only the rigid forearm, in wrist-relative coordinates.
  const at=rig.Forearm.at,fore=skin.joints.indexOf('Forearm')
  const positions=[]
  for(const i of skin.idx)if(skin.bones[4*i]===fore){
    for(let k=0;k<3;k++)positions.push(skin.p[i*3+k]-at[k])
  }
  echoGeometry=new T.BufferGeometry()
  echoGeometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  return geometry
}

const forward=new T.Vector3(0,0,1),up=new T.Vector3(0,1,0)
export function gauntlet(pivot,weapon,hook){
  const hand=new T.SkinnedMesh(shape(),forgeMaterial())
  hand.name='Gauntlet';hand.frustumCulled=false
  const bones=bind(hand,rig,skin)
  pivot.add(hand)
  const palm=bones.Palm,fore=bones.Forearm,anchor=new T.Group()
  // Keep the weapon on the palm socket without inheriting the skin's bind scale.
  palm.add(anchor);anchor.quaternion.copy(palm.quaternion).invert();anchor.add(weapon)
  const samples=curves.filter(c=>!['Support','Feed'].includes(c.name)).map(({name,turn,track})=>{
    const dst=turn?bones[name].quaternion:bones[name].position,curve=track.createInterpolant()
    // A separate authored grip threads the index finger through the pommel.
    const pin=hook&&(!turn||name==='Index'||name==='IndexTip')
    if(pin)dst.fromArray(curve.evaluate(frame('hook',1)))
    return pin?null:{dst,turn,curve}
  }).filter(Boolean)
  const sleeve=new T.Object3D()
  sleeve.geometry=echoGeometry
  const q=new T.Quaternion(),ray=new T.Vector3(),axis=new T.Vector3(),invBind=fore.quaternion.clone().invert()
  const rest=new T.Vector3().fromArray(rig.Forearm.at)
  function pose(action,t){
    const f=frame(action,t)
    for(const {dst,turn,curve} of samples){
      dst.fromArray(curve.evaluate(f))
      if(turn)dst.normalize()
    }
    fore.position.copy(rest).applyQuaternion(palm.quaternion)
  }
  function reach(arm,sign,elbow){
    // Aim at the elbow in pivot space. Preserve the authored roll around the bone.
    const at=sleeve.position.copy(fore.position).applyQuaternion(pivot.quaternion)
    at.x*=sign;at.applyQuaternion(arm.quaternion).add(arm.position)
    ray.copy(elbow).sub(at)
    sleeve.scale.z=fore.scale.y=ray.length()/12
    ray.normalize();sleeve.quaternion.setFromUnitVectors(forward,ray)
    ray.applyQuaternion(q.copy(arm.quaternion).invert());ray.x*=sign
    ray.applyQuaternion(q.copy(pivot.quaternion).invert())
    axis.copy(up).applyQuaternion(fore.quaternion)
    fore.quaternion.premultiply(q.setFromUnitVectors(axis,ray))
    // Align the echo's roll to the solved sleeve for the unmirrored arm.
    if(sign>0)sleeve.quaternion.copy(arm.quaternion).multiply(pivot.quaternion).multiply(fore.quaternion).multiply(invBind)
  }
  return {hand,sleeve,pose,reach,bones}
}
