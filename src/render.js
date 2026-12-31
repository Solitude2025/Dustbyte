import * as T from 'three'
import {aura} from './instant.js'
import {life} from './life.js'
import {skyline,distantChunk} from './horizon.js'
import {Lighting,caster} from './lighting.js'
import {nightPort} from './night-port.js'
import {weatherSystem} from './weather.js'
import {drift} from './scenery.js'
import {CombatFX,mask} from './combat-fx.js'
import {options} from './lighting-options.js'
import {direction,dist,point,plus,clamp,mix,rand,TAU,PI,damp,GEAR} from './core.js'
import {BLOCKS,B,W,D,H,CHUNK,ci} from './world.js'
import {terrainMesh,detailBuffer,createSky,makePalette,Batch} from './mesh.js'
import {decorationMesh,createModels} from './models.js'
import {Viewmodel} from './viewmodel.js'
import {FallingPieces} from './debris.js'
import {FragmentView} from './fragments.js'
import {isTitan} from './titans.js'
import {poseTitan,titanModel} from './titan-models.js'
import {KINDS} from './game.js'
import {tint} from './textures.js'

const UP=new T.Vector3(0,1,0),mat4=new T.Matrix4(),v3=new T.Vector3(),q4=new T.Quaternion()
const val3=c=>new T.Vector3((c>>16)/255,((c>>8)&255)/255,(c&255)/255)
const plain=(color,alpha=1,depthWrite=true)=>new T.MeshBasicMaterial({color,transparent:alpha!==1,opacity:alpha,depthWrite})
function freeGeometry(group){group.traverse(o=>o.geometry?.dispose())}
function cubeMaterial(){
  return new T.ShaderMaterial({
    vertexShader:`
    varying vec3 c;
    void main(){
      vec3 n = mat3(instanceMatrix)*normal;
      float f = .79+.22*dot(normalize(n),normalize(vec3(-.6,1.,.5)));
      c=instanceColor*vec3(f,f,f+.03);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}'
  })
}

export class Renderer {
  constructor(canvas,settings){
    this.canvas=canvas
    this.settings=settings
    this.renderer=new T.WebGLRenderer({canvas,antialias:false,stencil:true,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'})
    this.renderer.autoClear=false
    this.renderer.info.autoReset=false
    this.cam=new T.PerspectiveCamera(settings.fov,16/9,.032,715)
    this.cam.layers.enable(2)
    this.cam.rotation.order='YXZ'
    this.viewmodel=new Viewmodel()
    this.effects=[];this.clock=0;this.shake=0;this.flash=0;this.region=-1
    this.world=null
    this.impactSounds=[]
    this.dynamicScale=1
    this.resize()
  }
  resize(){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
    const vh=Math.round(clamp(h*.72,402,690)*[.72,1,1.46][this.settings.detail]*this.dynamicScale)
    this.width=w;this.height=h;this.ratio=w/h
    this.renderer.setSize(Math.round(vh*w/h),vh,false)
    this.cam.aspect=w/h
    this.cam.updateProjectionMatrix()
    this.viewmodel.resize(w/h)
  }
  clearEffects(){
    this.fx?.clear()
    this.light?.clear()
    this.sparks=0
    this.shake=0;this.flash=0;this.effects.length=0
    this.falling?.clear()
    this.fragments?.clear()
    this.impactSounds.length=0
    if(this.cubes)this.cubes.count=0
    this.rings?.forEach(m=>{m.visible=false})
    this.trails?.forEach(m=>{m.visible=false})
  }
  disposeWorld(){
    if(!this.scene)return
    this.light.dispose()
    this.pal.common.reflected.value=null
    this.pal.common.solarDepth.value=null
    this.fragments.dispose()
    const mats=new Set(),geo=new Set(),textures=new Set()
    this.scene.traverse(o=>{
      if(o.geometry)geo.add(o.geometry)
      if(o.material)mats.add(o.material)
    })
    for(const key of ['ground','glass','plain','decals','guard','hurt'])mats.add(this.pal[key])
    mats.add(this.hurtMat)
    for(const mat of mats){
      if(mat.uniforms)for(const u of Object.values(mat.uniforms))if(u.value?.isTexture)textures.add(u.value)
      mat.dispose()
    }
    for(const t of textures)t.dispose()
    for(const g of geo)g.dispose()
    for(const actor of this.actors.values())actor.dispose?.()
    this.models.dispose()
    this.cubes.dispose()
    this.blobs.dispose()
    this.ghosts.dispose()
    this.renderer.renderLists.dispose()
  }
  reset(sim){
    this.disposeWorld()
    this.region=sim.region;this.world=sim.w;this.sim=sim
    this.scene=new T.Scene()
    this.pal=makePalette(this.region,sim.w)
    this.falling=new FallingPieces(this.scene,sim.w,this.pal)
    this.light=new Lighting(this)
    this.fx=new CombatFX(this)
    this.port=this.region===2?nightPort(this.scene,sim.w):null
    this.weather=weatherSystem(this)
    this.drift=drift(this.scene,this.region,this.pal.common.weather,this.weather.roof)
    this.scene.add(createSky(this.region,this.pal.common.sunShift,this.pal.common))
    this.chunks=new Map()
    this.decor=new Map()
    this.rotors=new Set()
    this.stacks=sim.w.decor.filter(o=>o.kind==='smoke')
    this.detailed=null
    this.models=createModels(this.pal)
    this.fragments=new FragmentView(this.scene,sim.w,this.models,this.settings,this.pal,(name,at)=>{
      if(this.impactSounds.length<5&&!this.impactSounds.some(v=>v.name===name))this.impactSounds.push({name,at:point(at.x,at.y,at.z)})
    })
    this.actors=new Map()
    this.static=new Map()
    this.hurtMat=this.pal.hurt
    this.shape=new T.BoxGeometry(1,1,1)
    this.outline=new T.LineSegments(new T.EdgesGeometry(this.shape),new T.LineBasicMaterial({color:0x7fffe5,transparent:true,opacity:.96,depthWrite:false}))
    this.preview=new T.Mesh(this.shape,plain(0x5deeba,.24,false))
    this.outline.scale.setScalar(1.01);this.preview.scale.setScalar(1.006)
    this.scene.add(this.outline,this.preview)
    this.ghosts=new T.InstancedMesh(this.shape,this.preview.material,4096)
    this.ghosts.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.ghosts.frustumCulled=false
    this.ghosts.visible=false
    this.scene.add(this.ghosts)
    this.cubes=new T.InstancedMesh(this.shape,cubeMaterial(),1050)
    this.cubes.frustumCulled=false
    this.cubes.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.cubes.setColorAt(0,new T.Color(1,1,1))
    this.scene.add(this.cubes)
    for(const m of [this.fragments.batch,this.cubes]){
      m.renderOrder=2
      Object.assign(m.material,mask)
    }
    this.trails=Array.from({length:38},()=>{
      const m=new T.Mesh(this.shape,plain(0xffd778,.92,false))
      Object.assign(m.material,mask)
      m.visible=false;m.renderOrder=3;this.scene.add(m);return m
    })
    const torus=new T.TorusGeometry(1,.039,5,24)
    this.rings=Array.from({length:10},()=>{
      const m=new T.Mesh(torus,plain(0xffe569,.85,false))
      Object.assign(m.material,mask)
      m.visible=false;m.renderOrder=3;this.scene.add(m);return m
    })
    this.blobs=new T.InstancedMesh(this.shape,plain(0x3f2332,.32,false),180)
    this.blobs.frustumCulled=false
    this.blobs.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.scene.add(this.blobs)
    this.clearEffects()
    this.far=new Map()
    if(sim.w.modern){
      this.horizon=skyline(this)
      this.stream(sim.p,true)
    }else for(let j=0;j<sim.w.LAYER/(CHUNK*CHUNK);j++){
      this.refreshChunk(j);this.refreshDecor(j)
    }
    sim.w.dirty.clear();sim.w.dirtyDecor.clear();sim.w.cutChunks.clear()
    this.life=sim.w.modern?life(this):null
    this.cycle=0
    for(const t of sim.targets){
      const m=this.models.model('beacon')
      const beam=new T.Mesh(this.shape,plain(0xff4744,.54,false))
      const glow=new T.Mesh(this.shape,plain(0xff3542,.18,false))
      m.position.set(t.x,t.y,t.z);beam.position.set(t.x,t.y+10,t.z)
      beam.scale.set(.226,13,.226);glow.position.copy(beam.position);glow.scale.set(.65,13,.65)
      caster(m)
      this.scene.add(m,beam,glow);this.static.set(t,{m,beam,glow})
    }
    this.exitBeam=new T.Mesh(this.shape,plain(0x24ffd0,.34,false))
    this.exitBeam.position.set(sim.exit.x,sim.exit.y+12,sim.exit.z)
    this.exitBeam.scale.set(1.74,24,1.74)
    this.scene.add(this.exitBeam)
    this.warmed=false
  }
  stream(p,initial=false){
    const w=this.world,n=w.W/16,queue=[],retire=[]
    const radius=[84,92,108,121,139,139][this.settings.lighting]||110
    const key=[Math.floor(p.x/4),Math.floor(p.z/4),radius].join(',')
    if(!initial&&this.streamKey===key)return
    for(let j=0;j<w.LAYER/256;j++){
      const d=(j%n*16+8-p.x)**2+(Math.floor(j/n)*16+8-p.z)**2
      if(d<radius*radius){
        if(!this.chunks.has(j))queue.push({j,d})
      }else if(!this.chunks.has(j)||d>(radius+23)**2){
        if(!this.far.has(j)){
          if(initial||!this.chunks.has(j))this.refreshFar(j)
          else retire.push(j)
        }
      }
    }
    queue.sort((a,b)=>a.d-b.d)
    const start=performance.now()
    for(const {j,d} of queue){
      this.refreshChunk(j);this.refreshDecor(j)
      w.dirty.delete(j);w.cutChunks.delete(j);w.dirtyDecor.delete(j)
      const far=this.far.get(j)
      if(far){this.scene.remove(far);freeGeometry(far);this.far.delete(j)}
      if(!initial&&d>50*50&&performance.now()-start>3)return
    }
    // Move the outer band to LOD over several frames, even after a fast dash.
    for(const j of retire){
      this.refreshFar(j)
      if(performance.now()-start>2.5)return
    }
    this.streamKey=key
  }
  refreshFar(j){
    const old=this.far.get(j)
    if(old){this.scene.remove(old);freeGeometry(old)}
    const mesh=distantChunk(this.world,j,this.horizon)
    this.scene.add(mesh);this.far.set(j,mesh)
    for(const m of [this.chunks,this.decor]){
      const group=m.get(j)
      if(!group)continue
      for(const o of group.children)this.rotors.delete(o)
      this.scene.remove(group);freeGeometry(group);m.delete(j)
    }
    this.pal.bounce.replace(j,[])
  }
  refreshChunk(j){
    const w=this.world,x=j%(this.world.W>>4),z=Math.floor(j/(this.world.W>>4))
    if(this.chunks.has(j)){
      const prev=this.chunks.get(j)
      this.scene.remove(prev);freeGeometry(prev)
    }
    const obj=new T.Group()
    const batch=new Batch(),details=detailBuffer()
    const terrain=new T.Mesh(terrainMesh(w,x,z,batch,details),this.pal.ground)
    if(details.count){
      const props=new T.Mesh(details.finish(),this.pal.plain)
      props.visible=!!this.detailed
      obj.userData.props=props;obj.add(props)
    }
    if(batch.ids.length)obj.add(batch.mesh(this.pal.glass))
    this.pal.bounce.replace(j,terrain.geometry.userData.emitters)
    obj.userData.ice=terrain.geometry.userData.ice
    caster(terrain)
    obj.add(terrain)
    this.chunks.set(j,obj);this.scene.add(obj)
  }
  refreshDecor(j){
    const prev=this.decor.get(j)
    if(prev){
      for(const m of prev.children)this.rotors.delete(m)
      this.scene.remove(prev);freeGeometry(prev)
    }
    const next=decorationMesh(this.world,j%(this.world.W>>4),Math.floor(j/(this.world.W>>4)),this.pal)
    caster(next)
    for(const m of next.children)if(m.userData.rpm)this.rotors.add(m)
    this.decor.set(j,next);this.scene.add(next)
  }
  edits(){
    const w=this.world
    if(!w.dirty.size&&!w.dirtyDecor.size)return
    this.weather.roof.needsUpdate=true
    // Update actual cuts before neighbours whose indirect lighting changed.
    // Bound deferred shading work during a chain reaction. World collision,
    // ray tests and undo operate on the new voxels immediately.
    const start=performance.now(),eye=this.sim.eye
    const cost=i=>{
      const cols=w.W/CHUNK
      const d=(eye.x-(i%cols+.5)*CHUNK)**2+(eye.z-(Math.floor(i/cols)+.5)*CHUNK)**2
      return (w.cutChunks.has(i)?0:40000)+d
    }
    const order=[...w.dirty]
    if(order.length>1)order.sort((a,b)=>cost(a)-cost(b))
    let updated=0
    for(const i of order){
      if(this.far.has(i))this.refreshFar(i)
      else this.refreshChunk(i)
      w.dirty.delete(i);w.cutChunks.delete(i)
      updated++
      if(w.modern?performance.now()-start>=2.4:updated>=2&&performance.now()-start>=5.5)break
    }
    // After reconstruction, queue distant props behind the nearby structure.
    const props=[...w.dirtyDecor]
    if(props.length>3)props.sort((a,b)=>cost(a)-cost(b))
    for(const i of props){
      if(!this.far.has(i))this.refreshDecor(i)
      w.dirtyDecor.delete(i)
      if(performance.now()-start>=(w.modern?3.7:7))break
    }
  }
  // Camera-space handoff only. Keep simulated collisions at the original coordinates.
  throwView(p,age){
    v3.set(p.x,p.y,p.z)
    if(age<.32){
      v3.applyMatrix4(this.cam.matrixWorldInverse)
      const depth=Math.max(.01,-v3.z),k=depth*Math.exp(-age*8.64)*(1-(age/.32)**3)
      v3.x+=.48*k/this.cam.projectionMatrix.elements[0]
      v3.y-=.62*k/this.cam.projectionMatrix.elements[5]
      v3.applyMatrix4(this.cam.matrixWorld)
    }
    return point(v3.x,v3.y,v3.z)
  }
  project(p,offset=0){
    v3.set(p.x,p.y+offset,p.z).applyMatrix4(this.cam.matrixWorldInverse)
    const depth=-v3.z
    v3.applyMatrix4(this.cam.projectionMatrix)
    return {x:(v3.x*.5+.5)*this.width,y:(.5-v3.y*.5)*this.height,depth,visible:depth>.1&&Math.abs(v3.x)<1&&Math.abs(v3.y)<1}
  }
  burst(at,count,speed,size,life,color,dir){
    const density=options(this.settings).sparks
    const n=Math.min(Math.ceil(count*density/100),Math.ceil(1.6*density)-this.sparks,900-this.effects.length)
    for(let i=0;i<n;i++){
      const ttl=life*(.45+.55*Math.random())
      const random=()=>speed*(Math.random()-.5)
      this.effects.push({kind:'cube',spark:true,...at,ttl,life:ttl,size:size*(.6+Math.random()*.8),
        vx:random()+(dir?.x||0)*speed*.55,vy:random()+speed*.24+(dir?.y||0)*speed*.55,
        vz:random()+(dir?.z||0)*speed*.55,angle:Math.random()*6.28,c:i%3?color:0xfff6bc})
      this.sparks++
    }
  }
  effect(e){
    switch(e.kind){
      case 'slashFX':this.fx.slash(e);break
      case 'muzzle':{
        const p=this.sim.p,at=plus(e.from,e.dir,.84)
        at.x+=Math.cos(p.yaw)*.31*(1-p.zoom)
        at.z+=Math.sin(p.yaw)*.31*(1-p.zoom)
        at.y-=.19-.15*p.zoom
        this.fx.pending.push(e)
        this.burst(at,9,2.6,.008,.135,e.color,e.dir)
        break
      }
      case 'tumble':
        if(this.settings.fragments!==0)this.falling.add(e.cells,this.sim.eye)
        break
      case 'absorb':{
        this.light.flash(e.at,e.color,3.4,1.12,.32)
        if(options(this.settings).sparks)this.effects.push({...e,life:.39,ttl:.39})
        break
      }
      case 'rebuild':{
        this.clearEffects()
        // Bright voxel outlines sink into the rebuilt surfaces as the scan expands.
        const cells=e.restored,step=Math.max(1,Math.ceil(cells.length/380))
        for(let i=0;i<cells.length;i+=step){
          const {x,y,z}=cells[i]
          if(!this.world.get(x,y,z))continue
          const ttl=.42+Math.random()*.76
          this.effects.push({kind:'weave',x:x+.5,y:y+.5,z:z+.5,ttl,life:ttl})
        }
        break
      }
      case 'wreck':case 'rupture':
        this.fx.explosion(e.at,e.kind==='rupture'?2.4:1.33,true)
        this.light.flash(e.at,0xff6021,4.6,1.6,.21)
        this.fragments.enqueue(e,this.sim.eye);break
      case 'spray':case 'fracture':this.fragments.enqueue(e,this.sim.eye);break
      case 'clearFall':
        this.fx.clear();this.light.clear();this.sparks=0
        this.falling.clear();this.fragments.clear()
        this.effects=this.effects.filter(item=>item.kind!=='cube'&&item.kind!=='ring')
        for(const m of this.rings)m.visible=false
        this.flash=this.shake=0
        this.impactSounds.length=0
        break
      case 'puff':{
        const mult=this.settings.lighting===0?1:options(this.settings).sparks*.01*(e.scale>.15?.52:1)
        const n=Math.min(Math.ceil(mult*e.n),800-this.effects.length)
        for(let i=0;i<n;i++){
          const size=e.scale*(.39+Math.random()*.84)
          const t=.22+Math.random()*.55
          this.effects.push({kind:'cube',...e.at,vx:(Math.random()-.5)*e.power*2,vy:(Math.random()-.17)*e.power*1.37,
            vz:(Math.random()-.5)*e.power*2,life:t,ttl:t,size,angle:Math.random()*6.28,c:tint(e.c,.76+Math.random()*.56)})
        }
        break
      }
      case 'shake':this.shake=Math.max(this.shake,e.amount);break
      case 'blast':{
        this.light.flash(e.at,0xff721c,e.r*2.6,2.2,.47)
        this.fx.explosion(e.at,e.r)
        this.burst(e.at,64,15,.063,.61,0xff9626)
        this.fragments.blast(e.at,e.r)
        const m=(this.settings.lighting===0||options(this.settings).tracer)&&this.rings.find(m=>!m.visible)
        if(m){
          m.visible=true;m.position.copy(e.at);m.rotation.x=-PI*.5;m.rotation.z=Math.random()
          this.effects.push({kind:'ring',ttl:.36,r:e.r,mesh:m})
        }
        this.flash=.39*(this.settings.lighting===0?1:options(this.settings).tracer*.01)
        this.pal.common.flareAt.value.copy(e.at)
        break
      }
      case 'beam':{
        if(e.hit){
          const at=plus(e.to,e.dir,-.075)
          this.fx.impact(e)
          this.burst(at,7,4.8,.026,.28,0xffc450)
          if(options(this.settings).lights>=2)this.light.flash(at,e.color,2.5,.86,.12)
        }
        if(options(this.settings).tracer){this.fx.pending.push(e);break}
        if(this.settings.lighting!==0)break
        const mesh=this.trails.find(m=>!m.visible)
        if(!mesh)break
        const p=this.sim.p,zoom=p.zoom
        const src=point(e.from.x+Math.cos(p.yaw)*.32*(1-zoom)+e.dir.x*.54,e.from.y-.21+.14*zoom+e.dir.y*.54,e.from.z+Math.sin(p.yaw)*.32*(1-zoom)+e.dir.z*.54)
        const d=dist(src,e.to)
        mesh.visible=true;mesh.position.set((src.x+e.to.x)*.5,(src.y+e.to.y)*.5,(src.z+e.to.z)*.5)
        mesh.scale.set(e.width,Math.max(.012,d),e.width)
        mesh.quaternion.setFromUnitVectors(UP,v3.set(e.to.x-src.x,e.to.y-src.y,e.to.z-src.z).normalize())
        mesh.material.color.setHex(e.color)
        this.effects.push({kind:'line',mesh,ttl:.065,life:.065})
        break
      }
    }
  }
  putCube(x,y,z,w,h,d,c,rot=0){
    if(this.cubeIndex>=1050)return
    q4.setFromAxisAngle(UP,rot)
    mat4.makeRotationFromQuaternion(q4).scale(v3.set(w,h,d)).setPosition(x,y,z)
    this.cubes.setMatrixAt(this.cubeIndex,mat4)
    this.cubes.setColorAt(this.cubeIndex++,new T.Color((c>>16)/255,((c>>8)&255)/255,(c&255)/255))
  }
  effectsStep(dt){
    const world=this.world
    if(this.settings.fragments===0&&this.falling.active.length)this.falling.clear()
    this.falling.update(dt,(at,c,count,cells)=>{
      this.fragments.impact(at,c,count,cells)
      this.effect({kind:'puff',at,c,n:Math.min(12,3+count),power:4,scale:.17})
      if(count>=8)this.shake=Math.max(this.shake,.047*clamp(1-dist(at,this.sim.p)/28,0,1))
    })
    this.fragments.update(dt)
    this.effects=this.effects.filter(e=>{
      e.ttl-=dt
      if(e.ttl<=0){if(e.spark)this.sparks--;if(e.mesh)e.mesh.visible=false;return false}
      if(e.kind==='absorb'){
        const u=e.ttl/e.life
        for(let i=0;i<18;i++){
          const a=TAU*i/18+2*u
          const h=e.item==='shield'?1.3*(1-u):.89*u
          const x=e.at.x+Math.cos(a)*h,z=e.at.z+Math.sin(a)*h
          this.putCube(x,e.at.y+.62*(1-u)+i%3*.074,z,.052,.108,.052,e.color)
          if(e.item==='shield'&&i%3===0){
            for(let j=0;j<6;j++){
              const b=a+j*TAU/6
              this.putCube(x+.14*Math.cos(b),e.at.y+.31+.14*Math.sin(b),z,.085,.076,.065,e.color)
            }
          }
        }
      }else if(e.kind==='cube'){
        e.vy-=dt*12;e.x+=e.vx*dt;e.y+=e.vy*dt;e.z+=e.vz*dt
        if(world.get(Math.floor(e.x),Math.floor(e.y),Math.floor(e.z))){
          e.x-=e.vx*dt;e.y-=e.vy*dt;e.z-=e.vz*dt;e.vy*=-.41;e.vx*=.58;e.vz*=.58
        }
        const r=e.size*clamp(e.ttl*7,.1,1)
        this.putCube(e.x,e.y,e.z,r,r,r,e.c,e.angle+e.ttl*7)
      }else if(e.kind==='weave'){
        const h=e.ttl/e.life
        this.putCube(e.x,e.y+h*1.8,e.z,.95*h,.065,.95*h,0x51faff)
        this.putCube(e.x,e.y+h*2.25,e.z,.092,.32*h,.092,0xc4ffff)
      }else if(e.kind==='line'){
        e.mesh.material.opacity=.9*e.ttl/e.life
      }else if(e.kind==='ring'){
        e.mesh.scale.setScalar(e.r*(1-e.ttl/.36)**.65*1.35)
        e.mesh.material.opacity=e.ttl*2.1
      }
      return true
    })
  }
  instances(sim,clock){
    const detailed=options(this.settings).finish>0
    if(this.detailed!==detailed){
      this.detailed=detailed
      for(const e of sim.units)if(e.kind==='walker'){
        const old=this.actors.get(e.id)
        if(old){old.dispose?.();this.scene.remove(old.root);this.actors.delete(e.id)}
      }
      if(!detailed)for(const {userData} of this.chunks.values())if(userData.props)userData.props.visible=false
      for(const geo of Object.values(this.models.geometries)){
        if(geo.userData.trimStart)geo.setDrawRange(0,detailed?Infinity:geo.userData.trimStart)
      }
    }
    if(detailed)for(const {userData} of this.chunks.values()){
      const m=userData.props
      if(m)m.visible=m.geometry.boundingSphere.center.distanceToSquared(this.cam.position)<56*56
    }
    let slot=0
    const used=new Set()
    for(const m of this.rotors)m.rotation.z=clock*m.userData.rpm
    for(const s of this.stacks){
      if(sim.w.modern?(!sim.w.get(Math.floor(s.x),Math.floor(s.y)-1,Math.floor(s.z))||dist(s,sim.p)>86||!options(this.settings).weather):sim.w.get(Math.floor(s.x),Math.floor(s.y),Math.floor(s.z))!==B.signal)continue
      for(let i=0;i<10;i++){
        const u=((clock*.19+i*.1+s.x*.1)%1),a=(.62+u*1.32)*Math.min(.98,7*(1-u))
        const x=s.x+u*u*(4.1+this.pal.common.weather.value.y)+Math.sin(u*8.3+clock)*.23
        this.putCube(x,s.y+.48+u*8.9,s.z+Math.sin(u*9+clock*.4)*.38,a,a*.81,a,sim.region===6?0xabbcd3:[0x915d69,0xab7078,0xc67a72,0xe38573][Math.floor(u*4)],u*.8)
      }
    }
    const mark=(e,size)=>{
      if(slot>=180)return
      const y=sim.w.surface(e.x,e.z,e.y+.05)
      if(y>e.y+.14||e.y-y>8)return
      mat4.makeScale(size,.016,size*.77).setPosition(e.x,y+.008,e.z)
      this.blobs.setMatrixAt(slot++,mat4)
    }
    const active=(e,make)=>{
      let s=this.actors.get(e.id)
      if(!s){s=make();caster(s.root);this.scene.add(s.root);this.actors.set(e.id,s)}
      used.add(e.id)
      return s
    }
    for(const e of sim.units){
      if(e.hp<=0)continue
      if(isTitan(e)){
        const model=active(e,()=>titanModel(e.titan,this.pal.guard))
        poseTitan(this,model,e,sim.time);mark(e,2.74)
        continue
      }
      const s=active(e,()=>this.models.robot(e.kind,detailed))
      s.root.visible=dist(e,sim.p)<79
      if(!s.root.visible)continue
      const k=KINDS[e.kind],high=e.drone?Math.sin(clock*2.3+e.phase)*.089:Math.sin(e.walk*2)*.034
      s.root.position.set(e.x,e.y+high,e.z)
      s.root.rotation.y=e.yaw
      s.root.rotation.z=e.flash*.72
      if(s.pose)s.pose(e.walk)
      else s.head.position.y=(e.drone?0:Math.sin(clock*2+e.phase)*.035)
      s.legs.forEach((leg,i)=>{
        const a=Math.sin(e.walk+i*PI)
        leg.position.y=Math.max(a,0)*.147;leg.position.z=a*.22
      })
      const activeMat=e.flash>.042?this.hurtMat:this.pal.guard
      if(s.head.material!==activeMat)for(const m of s.root.children)m.material=activeMat
      if(e.warm>0){
        const size=.11+(.56-e.warm)*.48
        this.putCube(e.x+.54*Math.sin(e.yaw),e.y+(e.drone?.33:1.05*k.size),e.z+.54*Math.cos(e.yaw),size,size,size,0xffda7b)
      }
      mark(e,k.size*1.29)
    }
    for(const a of sim.loot){
      const s=active(a,()=>({root:this.models.model(a.kind)}))
      s.root.position.set(a.x,a.y+.24+Math.sin(clock*2.67+a.id)*.092,a.z)
      const color=aura[a.kind]
      s.root.rotation.y=color?Math.atan2(sim.p.x-a.x,sim.p.z-a.z)+.69*Math.sin(clock*1.57+a.id):clock*1.02+a.id*1.86
      if(color&&dist(sim.p,a)<30&&options(this.settings).sparks){
        for(let i=0;i<5;i++){
          const u=clock*2.7+a.id+i*1.257
          this.putCube(a.x+.61*Math.cos(u),a.y+.47+.3*Math.sin(2*u),a.z+.61*Math.sin(u),.05,.046,.05,color)
        }
      }
      mark(a,.65)
    }
    for(const q of sim.orbs){
      const s=active(q,()=>({root:this.models.model('orb')}))
      const m=s.root
      m.position.set(q.x,q.y,q.z);m.rotation.set(q.age*11,q.age*5,q.age*9.13)
      m.scale.setScalar(q.tint?.68:q.kind==='enemy'?.92:1.2)
      if(q.kind==='ball'){
        m.position.copy(this.throwView(q,q.age))
        m.scale.setScalar(Math.min(.84,q.age*4.9))
        if(q.age>.13)this.putCube(m.position.x-q.vx*.018,m.position.y-q.vy*.018,m.position.z-q.vz*.018,.1,.1,.1,0xffe091)
        continue
      }
      if(q.tint)this.putCube(q.x,q.y,q.z,.27,.27,.27,q.tint,q.age*4)
      this.putCube(q.x-q.vx*.018,q.y-q.vy*.018,q.z-q.vz*.018,.143,.136,.137,q.tint||(q.kind==='enemy'?0xff2f21:0xffe091))
    }
    for(const [id,obj] of this.actors)if(!used.has(id)){
      if(obj.parts)freeGeometry(obj.root)
      obj.dispose?.();this.scene.remove(obj.root);this.actors.delete(id)
    }
    this.blobs.count=slot
    if(slot)this.blobs.instanceMatrix.needsUpdate=true
    for(const [a,s] of this.static){
      s.m.visible=s.glow.visible=s.beam.visible=a.hp>0
      s.m.material=a.flash>.064?this.hurtMat:this.pal.plain
      s.beam.material.opacity=.52+.26*Math.cos(clock*3.1)
      s.glow.material.opacity=.11+.07*Math.sin(clock*2.5)
    }
    this.exitBeam.visible=sim.extraction
  }
  warmCombat(){
    // Compile alone does not upload the first particle/skin buffers. Submit one
    // clipped pass to the current target before its normal full-frame clear.
    const r=this.renderer,vm=this.viewmodel,scene=new T.Scene()
    const scout=this.models.robot('walker',true)
    scout.head.material=this.hurtMat;scout.root.position.z=-6
    scene.add(scout.root)
    const standIn=(src,material=src.material)=>{
      const mesh=new T.Mesh(src.geometry,material)
      mesh.position.z=-5;mesh.frustumCulled=false
      scene.add(mesh)
    }
    standIn(this.models.robot('heavy').head,this.hurtMat)
    standIn(vm.frames[0].jet)
    const saved=[]
    for(const stream of [this.fx.hot,this.fx.smoke]){
      const g=stream.mesh.geometry
      saved.push([g,g.instanceCount])
      if(!stream.count)stream.data.array[8]=1
      g.instanceCount=1
      standIn(stream.mesh)
    }
    const rect=r.getScissor(new T.Vector4()),enabled=r.getScissorTest()
    try{
      r.setScissor(0,0,1,1);r.setScissorTest(true)
      r.render(scene,vm.camera)
    }finally{
      r.setScissor(rect);r.setScissorTest(enabled)
      for(const [g,count] of saved)g.instanceCount=count
      scout.dispose()
    }
    r.compile(this.scene,this.cam)
    r.compile(vm.scene,vm.camera)
    this.warmed=true
  }
  render(sim,dt,paused=false,ready=false){
    if(this.world!==sim.w)this.reset(sim)
    const s=this.settings,p=sim.p,cam=this.cam,r=this.renderer
    r.info.reset()
    this.edits()
    this.clock+=paused?0:dt
    const time=this.clock,d=paused?0:dt
    const hint=p.slot===5?sim.buildTarget():null
    this.preview.visible=!!hint&&!hint.stamp
    this.outline.visible=false
    this.outline.scale.setScalar(1.01)
    const selection=sim.copyBounds()
    this.ghosts.visible=!!hint&&(hint.stamp||hint.cells.length>1)
    if(this.ghosts.visible){
      let used=0
      for(let j=hint.stamp?0:1;j<hint.cells.length;j++){
        const c=hint.cells[j]
        mat4.makeScale(.986,.986,.986).setPosition(c.x+.5,c.y+.5,c.z+.5)
        this.ghosts.setMatrixAt(used++,mat4)
      }
      this.ghosts.count=used
      this.ghosts.instanceMatrix.needsUpdate=true
    }
    if(selection){
      const {x,y,z,w,h,d,ok}=selection
      this.outline.visible=true
      this.outline.material.color.setHex(ok?0xaffff2:0xff4b2f)
      this.outline.scale.set(w+.034,h+.034,d+.034)
      this.outline.position.set(x+w/2,y+h/2,z+d/2)
    }else if(hint){
      this.outline.visible=true
      this.outline.material.color.setHex(hint.ok?0xbaffef:0xff6250)
      this.preview.material.color.setHex(hint.ok?0x38f0bd:0xff5959)
      this.preview.position.set(hint.x+.5,hint.y+.5,hint.z+.5)
      this.outline.position.copy(this.preview.position)
    }else if(p.slot===4){
      const h=sim.trace(sim.eye,sim.aimDir,sim.sandbox?16:6.5)
      if(h?.block){
        this.outline.visible=true;this.outline.material.color.setHex(0xffe17a)
        this.outline.position.set(h.block.x+.5,h.block.y+.5,h.block.z+.5)
      }
    }
    this.flash=Math.max(0,this.flash-d)
    this.shake=damp(this.shake,0,17,d)
    const shake=this.shake*s.shake
    const uniforms=this.pal.common
    uniforms.lampAt.value.copy(sim.eye);uniforms.lamp.value=p.lamp?.93:0
    uniforms.flare.value=this.flash*3
    uniforms.scan.value=sim.scanRadius
    const field=s.fov+((p.sprint?4:0)+(p.dash>0?5:0))*s.shake*options(s).tracer*.01
    const zoom=1+(Math.max(1,sim.gear.zoom)-1)*p.zoom
    const nextFov=2*Math.atan(Math.tan(PI*field/360)/zoom)*180/PI
    cam.fov=damp(cam.fov,nextFov,22,dt)
    cam.updateProjectionMatrix()
    const bob=s.shake*Math.sin(p.stride*3.86)*p.walk*.027
    cam.position.copy(sim.eye);cam.position.y+=bob
    cam.rotation.set(p.pitch+p.recoil*.48+Math.sin(time*150)*shake*.16,-p.yaw+Math.cos(time*181)*shake*.14,p.tilt*s.shake*.53+Math.sin(time*115)*shake*.18,'YXZ')
    cam.updateMatrixWorld()
    this.cubeIndex=0
    if(sim.w.modern)this.stream(sim.p)
    this.instances(sim,time);this.effectsStep(d)
    this.life?.(sim.time,options(s).weather)
    this.cubes.count=this.cubeIndex
    this.cubes.instanceMatrix.needsUpdate=true;this.cubes.instanceColor.needsUpdate=true
    this.viewmodel.pose(sim,d,time,s)
    const cfg=options(s)
    this.pal.guard.stencilWrite=this.pal.hurt.stencilWrite=s.lighting!==0
    this.weather.update(time,d,cfg)
    this.port?.(time,cfg.weather)
    this.drift(time,cfg.weather,this.canvas)
    this.fx.step(d)
    this.light.update(sim,d)
    this.light.begin()
    if(!this.warmed)this.warmCombat()
    r.clear();r.render(this.scene,cam)
    this.viewmodel.render(r,this.light)
    this.light.finish()
  }
}

