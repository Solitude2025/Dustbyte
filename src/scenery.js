import * as T from 'three'
import {B,W,D} from './world.js'
import {hash,rand} from './core.js'
import {mask} from './combat-fx.js'

// Shallow relief on exposed faces, never a second set of colliders. Rebuilt
// with its owner chunk, including the adjoining chunk after a boundary edit.
const iron=0x273445,shadow=0x151e32,edge=0x889ebe
export function dressFace(batch,tile,x,y,z,normal,region){
  const [nx,ny,nz]=normal
  if(ny===-1||y<3)return
  const u=x+.5,v=y+1,w=z+.5
  if(ny===1){
    if(tile===B.cactus){
      if(hash(x,y,z)<.57)return
      batch.box(u+.17,v+.08,w,.22,.16,.23,0xe93e68)
      batch.box(u+.17,v+.19,w,.12,.07,.14,0xffbd35)
    }else if(tile===B.lawn||tile===B.grass||tile===B.moss){
      const r=hash(x,z,y)
      if(r>.064)return
      for(let i=-1;i<=1;i++){
        const h=.1+.14*hash(x+i,z,y)
        batch.box(u+.115*i,v+h*.5,w+i*.055,.064,h,.077,0x5b8938,1,false)
        if(i===0)batch.box(u,v+h,w,.16,.074,.125,r>.025?0xffad32:0xff649b)
      }
    }else if(tile===B.sand||tile===B.dirt||tile===B.snow){
      const r=hash(x,y,z)
      if(r>.037)return
      for(let i=0;i<3;i++){
        const a=.5+hash(z,i,x)
        batch.box(u+(i-1)*.19,v+.022*a,w+.31*(a-1),.12*a,.048*a,.089*a,
          tile===B.snow?0x99c9e9:i?0x9d6348:0xe39458,1,false)
      }
    }
    return
  }
  if(tile!==B.wood&&tile!==B.steel&&tile!==B.trim&&tile!==B.panel&&tile!==B.lamp&&
     tile!==B.signal&&tile!==B.supply&&tile!==B.crate&&tile!==B.roof&&tile!==B.ice)return
  const h=hash(x+nx*12,y,z+nz*12)
  const led=region===2||region===6?0x54ffff:0xffbd42
  const part=(a,b,width,height,depth,c,d=0)=>{
    const offset=.498+depth*.5+d
    batch.box(u+nz*a+nx*offset,y+b,w-nx*a+nz*offset,nx?depth:width,height,nx?width:depth,c)
  }
  if(tile===B.lamp||tile===B.signal){
    // Recessed light cage with a hood and dark retaining bars.
    part(0,.93,1,.125,.13,iron)
    part(0,.055,1,.11,.08,shadow)
    for(const i of [-1,1])part(i*.33,.475,.033,.798,.044,iron)
  }else if(tile===B.roof||tile===B.ice){
    if(region!==6||h>.29)return
    for(let i=-1;i<=1;i++){
      const l=.12+.4*hash(z+i,x,y)
      part(i*.155,.05-l/2,.115,l,.09,0xa4dff5)
      part(i*.155,.01-l,.058,.107,.064,0xd8faff)
    }
  }else if(tile===B.wood){
    if(y%3!==0)return
    part(0,.49,1,.22,.048,iron)
    part(0,.59,1,.037,.061,edge)
    for(const i of [-1,1])part(i*.36,.49,.085,.085,.041,edge,.048)
    if(h<.39)part(0,.465,.31,.058,.026,led,.048)
  }else if(tile===B.crate||tile===B.supply){
    part(0,.84,.32,.21,.037,iron)
    part(0,.855,.201,.049,.022,tile===B.supply?0x6affb8:0xffb63e,.037)
    for(const i of [-1,1])part(i*.404,.11,.18,.19,.051,iron)
  }else if(h<.128||tile===B.panel){
    part(0,.54,.818,.52,.035,shadow)
    for(let i=0;i<4;i++)part(-.043,.37+i*.111,.596,.046,.04,iron,.034)
    part(.336,.54,.043,.373,.025,led,.035)
    part(-.203,.855,.4,.039,.019,edge)
  }else if(h<.245){
    part(0,.21,.97,.195,.028,iron)
    part(-.12,.224,.604,.074,.014,led,.028)
    part(.33,.224,.101,.074,.014,0xff6941,.028)
  }
}

// Camera-relative volume with world-anchored points. Wrap only at the fading
// perimeter, so moving the camera never drags snow or sparks across the scene.
export function drift(scene,region,weather,roof){
  const {width:W,height:D}=roof.image
  const geo=new T.BufferGeometry(),R=rand(5377+region)
  const snow=region===6
  const xyz=new Float32Array((snow?16000:region<2?6400:664)*3)
  for(let i=0;i<xyz.length;i++)xyz[i]=R()*24
  geo.setAttribute('position',new T.BufferAttribute(xyz,3))
  const m=new T.ShaderMaterial({...mask,transparent:true,depthWrite:false,
    uniforms:{weather,roof:{value:roof},clock:{value:0},density:{value:0},viewport:{value:new T.Vector2()},
      tint:{value:new T.Color([0xffda89,0xffb73b,0x76faff,0xffd977,0xa2ff72,0xff8fda,0xc3ecff][region])}},
    vertexShader:`
      uniform float clock,density;
      uniform sampler2D roof;
      uniform vec4 weather;
      uniform vec2 viewport;
      varying float opacity;
      void main(){
        float seed=fract(position.x*7.);
        vec3 p=position+vec3(weather.x+sin(clock+position.y)*.37,
          ${snow?'-clock*(.64+seed*.53)':'clock*(.07+.19*seed)+sin(clock*.72+position.x)*.44'},.29*weather.x);
        vec3 q=mod(p-cameraPosition+12.,24.)-12.;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*q,1.);
        vec2 uv=clip.xy/max(.01,clip.w);
        uv.x*=viewport.x/viewport.y;
        float h=texture2D(roof,(q.xz+cameraPosition.xz)/vec2(${W}.,${D}.)).r*255.;
        opacity=step(h,q.y+cameraPosition.y)*sqrt(density)*smoothstep(.92,3.5,clip.w)*
          (1.-smoothstep(7.,12.,length(q)))*(${snow?'.79':'.46'}+.22*sin(clock*1.6+position.z));
        gl_Position=clip;
        gl_PointSize=clamp(viewport.y*(.007+seed*${snow?'.043':'.012'})/max(1.,clip.w),1.,${snow?'10.':'3.'});
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float opacity;
      void main(){gl_FragColor=vec4(tint,opacity);}
    `})
  const points=new T.Points(geo,m)
  points.layers.set(2)
  points.renderOrder=4;points.frustumCulled=false
  scene.add(points)
  return (time,haze,canvas)=>{
    points.visible=haze>0&&region!==3
    geo.setDrawRange(0,Math.floor(xyz.length/3*haze*.01))
    m.uniforms.clock.value=time
    m.uniforms.density.value=haze*.01
    m.uniforms.viewport.value.set(canvas.width,canvas.height)
  }
}
