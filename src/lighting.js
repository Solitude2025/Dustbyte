import * as T from 'three'
import {aura} from './instant.js'
import {IceReflection} from './reflection.js'
import {Bloom} from './bloom.js'
import {options} from './lighting-options.js'

export function lightUniforms(){
  const vecs=()=>Array.from({length:8},()=>new T.Vector4())
  return {
    mirrorMatrix:{value:new T.Matrix4()},reflected:{value:null},reflection:{value:0},iceHeight:{value:0},
    style:{value:new T.Vector4()},solar:{value:new T.Vector3()},lightParams:{value:new T.Vector4()},
    shafts:{value:0},sunShift:{value:0},shadowMapSize:{value:0},solarDepth:{value:null},
    solarMatrix:{value:new T.Matrix4()},localCount:{value:0},
    sources:{value:vecs()},radiance:{value:vecs()},glassPower:{value:0}
  }
}
export const lightingShader=`
  uniform vec4 style; // armor, surface finish, haze, seconds
  uniform mat4 mirrorMatrix;
  uniform sampler2D reflected;
  uniform float reflection,iceHeight;
  uniform vec3 solar;
  uniform vec4 lightParams; // sun, fill, contact, PCF spread
  uniform float shadowMapSize,glassPower,shafts;
  uniform sampler2D solarDepth;
  uniform mat4 solarMatrix;
  uniform vec4 sources[8],radiance[8];
  uniform int localCount;
  vec3 lightSpace(vec3 p){
    return (solarMatrix*vec4(p,1.)).xyz*.5+.5;
  }
  float obscured(vec3 q,vec2 offset){
    return step(textureLod(solarDepth,q.xy+offset,0.).r+.00012,q.z);
  }
  float shade(vec3 p,vec3 n){
    vec3 q=lightSpace(p+n*(.017+50./shadowMapSize));
    float edge=max(abs(q.x-.5),abs(q.y-.5));
    if(edge>=.5)return 0.;
    float occlusion=obscured(q,vec2(0.));
    if(lightParams.w>0.){
      float radius=(.55+lightParams.w)/shadowMapSize;
      for(int i=0;i<8;i++){
        float a=float(i)*2.399963;
        occlusion+=obscured(q,vec2(cos(a),sin(a))*radius*sqrt(float(i+1)*.125));
      }
      occlusion/=9.;
    }
    return occlusion*(1.-smoothstep(.43,.5,edge));
  }
  // Integrate sunlight along the visible segment, clipped at the first surface.
  vec3 scatter(vec3 eyeRay){
    if(shafts<=0.||shadowMapSize<=0.)return vec3(0.);
    float len=min(38.,length(eyeRay));
    vec3 ray=normalize(eyeRay);
    float phase=.09+.91*pow(max(0.,dot(ray,solar)),6.);
    vec3 start=lightSpace(cameraPosition);
    vec3 span=lightSpace(cameraPosition+ray*len)-start;
    float samples=shafts>.75?16.:9.;
    float jitter=fract(dot(floor(gl_FragCoord.xy),vec2(.7549,.5698)));
    float visible=0.;
    for(int i=0;i<16;i++){
      if(float(i)>=samples)break;
      vec3 q=start+span*((float(i)+jitter)/samples);
      if(max(abs(q.x-.5),abs(q.y-.5))<.5)visible+=1.-obscured(q,vec2(0.));
    }
    return mix(vec3(1.,.81,.49),mist,.42)*phase*shafts*len*.0138*visible/samples;
  }
  #ifdef GUARD
  vec3 armor(vec3 lit,vec3 n){
    // Each box face has its own UV square. Preserve the paint under strong light,
    // reserve the white end of the palette for the visor, seams and reactor.
    vec2 edge=min(vUv,1.-vUv);
    vec2 fw=max(fwidth(vUv),vec2(.0001));
    float px=min(edge.x/fw.x,edge.y/fw.y);
    float bevel=1.-smoothstep(.015,.075,min(edge.x,edge.y));
    float paint=max(vTint.r,vTint.b);
    float chroma=max(vTint.r,max(vTint.g,vTint.b))-min(vTint.r,min(vTint.g,vTint.b));
    vec3 eye=normalize(cameraPosition-vWorld);
    float rim=pow(1.-abs(dot(n,eye)),2.);
    vec3 color=max(vec3(.025,.035,.065),mix(vec3(dot(vTint,vec3(.25,.55,.2))),vTint,1.32)*1.26-.052);
    float side=step(.5,vUv.x);
    float light=.84+.16*vUv.y+.14*max(0.,dot(n,solar));
    color*=light*(1.-.29*bevel);
    color+=clamp(lit-vTint,-.1,.29)*vec3(.57,.46,.48);
    color+=vec3(.13,.27,.42)*rim+vec3(.09,.13,.19)*pow(max(0.,dot(reflect(-eye,n),solar)),16.);
    float seam=(1.-smoothstep(.4,1.25,px))*(1.-smoothstep(.055,.18,max(fw.x,fw.y)));
    color=mix(color,vec3(.046,.045,.098),seam*.84);
    color+=vec3(.24,.43,.62)*bevel*smoothstep(.7,1.9,px)*(.21+.66*step(.94,vUv.y)+.21*side);
    float lamp=smoothstep(.78,.96,paint)*smoothstep(.33,.55,chroma);
    color=mix(color,vTint*1.35+vec3(.12,.03,.02),lamp*.69);
    if(vTint.r>.96&&vTint.g>.72&&vTint.b<.72)color=vec3(1.,.88,.53)+.24*step(.26,edge.y);
    #ifdef STRUCK
      color+=vec3(1.,.42,.095)*(.09+.68*bevel+.36*rim);
    #endif
    return color;
  }
  #endif
  vec3 illuminate(vec3 base,vec3 albedo,vec3 n,vec3 info){
    float direct=max(0.,dot(n,solar));
    float cover=0.;
    if(shadowMapSize>0.)cover=direct>.02?shade(vWorld,n):.45;
    float energy=lightParams.x*(1.-info.z);
    // Fade the original short fixed shadow where a live map takes over.
    if(shadowMapSize>0.){
      vec2 edge=abs(lightSpace(vWorld).xy-.5);
      base/=mix(vec3(1.),bakedTint,info.y*.94*(1.-smoothstep(.43,.5,max(edge.x,edge.y))));
    }
    vec3 fill=vec3(.09,.14,.22)*lightParams.y*(1.-direct);
    vec3 sun=vec3(.23,.16,.08)*direct;
    base*=1.+fill+energy*(sun*(1.-cover)-vec3(.74,.59,.36)*cover);
    base*=1.-info.x*lightParams.z*vec3(.34,.31,.25);
    for(int i=0;i<8;i++){
      if(i>=localCount)break;
      vec3 delta=sources[i].xyz-vWorld;
      float d=length(delta),f=max(0.,1.-d*sources[i].w);
      base+=(.12+min(base,albedo))*.84*radiance[i].rgb*f*f*(.32+.68*max(0.,dot(n,delta)/max(.001,d)));
    }
    #ifdef WINDOW
      vec3 eye=normalize(cameraPosition-vWorld);
      float rim=pow(1.-abs(dot(n,eye)),3.);
      float glint=pow(max(dot(reflect(-eye,n),solar),0.),48.);
      base+=glassPower*(vec3(.34,.64,.87)*(.12+rim)+vec3(1.,.88,.66)*glint*(1.-cover));
    #endif
    return base;
  }
`

// Only opaque world geometry participates. Layer zero remains the main view.
export function caster(root){
  root.traverse(m=>{if(m.isMesh&&!m.material.transparent)m.layers.enable(1)})
}
export class Lighting {
  constructor(view){
    this.view=view
    this.sun=new T.OrthographicCamera(-36,36,36,-36,.1,180)
    this.sun.layers.set(1)
    // Only the depth attachment is sampled. Skip redundant 4K color writes.
    this.depth=new T.MeshDepthMaterial({colorWrite:false})
    this.ice=new IceReflection()
    this.bladeLight=new T.Vector3()
    this.angle=0
    this.flashes=[]
  }
  clear(){this.flashes.length=0}
  dispose(){
    this.target?.dispose()
    this.ice.dispose()
    this.depth.dispose()
    this.bloom?.dispose()
  }
  flash(at,color,radius,power,life){
    if(!options(this.view.settings).lights)return
    // Merge pellet hits on a single surface so a shotgun leaves room for the muzzle.
    const last=this.flashes[this.flashes.length-1]
    if(radius<3&&last?.radius===radius&&last.ttl===life&&Math.hypot(at.x-last.at.x,at.y-last.at.y,at.z-last.at.z)<2)return
    if(this.flashes.length>=12)this.flashes.shift()
    this.flashes.push({at:{x:at.x,y:at.y,z:at.z},color,radius,power,life,ttl:life})
  }
  local(g,dt,cfg,u){
    const limit=[0,2,4,8][cfg.lights]
    if(!limit)this.clear()
    let count=0
    const add=(p,c,r,strength)=>{
      if(count>=limit)return
      u.sources.value[count].set(p.x,p.y,p.z,1/r)
      u.radiance.value[count++].set(c>>16,(c>>8)&255,c&255,0).multiplyScalar(strength/255)
    }
    const p=g.p
    if(p.slot===6&&this.view.settings.blade===2){
      const {viewmodel,cam}=this.view,saber=viewmodel.blades.sets[2][0]
      const tip=saber.sockets.BladeTip.getWorldPosition(this.bladeLight)
      tip.project(viewmodel.camera);tip.z=0
      tip.unproject(cam).sub(cam.position).normalize().multiplyScalar(1.22).add(cam.position)
      add(tip,0x29faff,4.5,.69+cfg.tracer*.01*(.23+(g.slash?saber.speed*.92:0)))
    }
    for(let i=this.flashes.length-1;i>=0;i--){
      const f=this.flashes[i]
      add(f.at,f.color,f.radius,f.power*f.ttl/f.life*(.42+.68*cfg.tracer*.01))
      if((f.ttl-=dt)<=0)this.flashes.splice(i,1)
    }
    if(limit>=4&&cfg.sparks)this.view.fx.illuminate(add)
    else this.view.fx.embers.length=0
    if(limit>=4)for(const orb of g.orbs){
      if(count>=limit)break
      add(orb,orb.tint||(orb.kind==='enemy'?0xff4025:0xffae46),3,.85)
    }
    if(count<limit)for(const a of g.loot){
      if(!aura[a.kind]||Math.abs(a.x-p.x)+Math.abs(a.y-p.y)+Math.abs(a.z-p.z)>17)continue
      add(a,aura[a.kind],2.9,.68)
      if(count===limit)break
    }
    u.localCount.value=count
  }
  begin(){
    const {renderer:r,canvas,settings}=this.view
    this.ice.render(this.view,options(settings).mirror)
    this.power=options(settings).bloom
    if(!this.power){
      this.bloom?.dispose();this.bloom=null
      return
    }
    this.bloom??=new Bloom()
    this.bloom.begin(r,canvas.width,canvas.height)
  }
  finish(){
    this.bloom?.finish(this.view.renderer,this.power)
  }
  update(g,dt){
    const {pal,cam,renderer:r,settings,scene,region}=this.view
    const cfg=options(settings),u=pal.common
    this.local(g,dt,cfg,u)
    u.style.value.set(cfg.contrast/100,cfg.finish/100,cfg.haze/100,this.view.clock)
    u.lightParams.value.set(cfg.sun/100,cfg.ambient/100,cfg.ao/100,cfg.soft/100)
    u.shafts.value=cfg.rays/100
    u.glassPower.value=cfg.glass/100
    u.density.value=(g.w.modern?.0031:pal.sky.f)*cfg.fog/100
    this.angle+=dt*cfg.drift*.00018
    const shift=cfg.drift?Math.sin(this.angle)*.65:0
    u.sunShift.value=shift
    const yaw=((region===1?1096:region===2?986:928)/2048-.5)*2*Math.PI+shift
    const elevation=(340-(region===1?186:region===2?168:190))/512*Math.PI/2
    const dir=u.solar.value.set(Math.sin(yaw),Math.tan(elevation),-Math.cos(yaw)).normalize()
    const size=cfg.shadow?Math.min(r.capabilities.maxTextureSize,512<<cfg.shadow):0
    if(this.target&&size!==this.target.width){
      this.target.dispose();this.target=null
    }
    u.shadowMapSize.value=size
    u.solarDepth.value=null
    if(!size)return
    if(!this.target)this.target=new T.WebGLRenderTarget(size,size,{
      depthTexture:new T.DepthTexture(size,size),minFilter:T.NearestFilter,magFilter:T.NearestFilter
    })
    const sun=this.sun
    // Snap the projection to whole texels so strafing doesn't crawl across pixels.
    sun.position.copy(dir).multiplyScalar(90)
    sun.lookAt(0,0,0)
    sun.updateMatrixWorld()
    const center=cam.position.clone().applyMatrix4(sun.matrixWorldInverse)
    const pixel=72/size
    center.x=Math.round(center.x/pixel)*pixel
    center.y=Math.round(center.y/pixel)*pixel
    sun.position.add(center.applyMatrix4(sun.matrixWorld))
    sun.updateMatrixWorld()
    u.solarMatrix.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
    scene.overrideMaterial=this.depth
    r.setRenderTarget(this.target)
    r.clear(false,true,false);r.render(scene,sun)
    r.setRenderTarget(null)
    scene.overrideMaterial=null
    u.solarDepth.value=this.target.depthTexture
  }
}
