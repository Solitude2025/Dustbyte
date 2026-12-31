import * as T from 'three'

// One planar capture shared by all visible frozen tiles at the chosen height.
// The chunk records are regenerated on damage, building, collapse and undo.
export class IceReflection {
  camera=new T.PerspectiveCamera()
  frustum=new T.Frustum()
  matrix=new T.Matrix4()
  target=null
  dispose(){
    this.target?.dispose()
    this.target=null
  }
  plane(view){
    const c=view.cam
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
    let level=-1,best=42
    for(const chunk of view.chunks.values()){
      for(const box of chunk.userData.ice){
        const h=box.max.y
        if(h>=c.position.y-.06)continue
        const d=box.distanceToPoint(c.position)
        if(d>=best||!this.frustum.intersectsBox(box))continue
        best=d;level=h
      }
    }
    return level
  }
  render(view,power){
    const {renderer:r,cam,scene,pal,canvas}=view,u=pal.common
    u.reflected.value=null
    u.reflection.value=0
    const level=view.world.sea&&view.world.top(cam.position.x,cam.position.z)<view.world.sea.height?view.world.sea.height:view.world.water??11
    const wet=(view.region===2||view.region===4)&&u.weather.value.w>0&&cam.position.y>level
    const height=!power?-1:wet?level:this.plane(view)
    if(height<0){
      if(!power)this.dispose()
      return
    }
    const scale=power>75?.75:.5
    const w=Math.max(1,Math.round(canvas.width*scale)),h=Math.max(1,Math.round(canvas.height*scale))
    this.target??=new T.WebGLRenderTarget(w,h,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    this.target.setSize(w,h)
    const mirror=this.camera
    mirror.copy(cam)
    mirror.layers.set(wet&&view.region===2?3:0)
    mirror.position.y=height*2-cam.position.y
    mirror.rotation.set(-cam.rotation.x,cam.rotation.y,-cam.rotation.z,'YXZ')
    mirror.updateMatrixWorld()
    u.iceHeight.value=height
    u.mirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    // Clip the underside and suppress secondary light scattering / recursion.
    const shafts=u.shafts.value
    u.shafts.value=0
    u.reflection.value=-1
    r.setRenderTarget(this.target)
    r.clear();r.render(scene,mirror)
    r.setRenderTarget(null)
    u.shafts.value=shafts
    u.reflection.value=power/100
    u.reflected.value=this.target.texture
  }
}
