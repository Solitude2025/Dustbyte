import * as T from 'three'
import {B,BLOCKS,LUMINOUS} from './world.js'
import {Batch,FACES,skies} from './mesh.js'
import {blend,tint} from './textures.js'
import {hash,clamp,mix} from './core.js'
import {ridge,ramp} from './landscape.js'

// Secondary views keep windows and open spaces. Coalesce adjacent vertical
// faces with the same pigment instead of projecting solid towers from a roof.
export function distantChunk(w,j,material){
  const b=new Batch(),x0=j%(w.W/16)*16,z0=Math.floor(j/(w.W/16))*16
  function face(x,y,z,i,t,h=1){
    const col=BLOCKS[t][1],f=LUMINOUS.has(t)?1.1:[.81,.96,1,.58,.94,.77][i]
    const pts=[]
    for(const {pos:p} of FACES[i].verts)pts.push(x+p[0],y+h*p[1],z+p[2])
    b.quad(pts,tint(col,f))
  }
  for(let z=z0;z<z0+16;z++)for(let x=x0;x<x0+16;x++){
    let y=w.top(x,z)
    if(y<=1&&w.voidY)continue
    const t=w.get(x,y-1,z)
    face(x,y-1,z,2,t)
    for(let k=(w.terrain?.[x+z*w.W]||1);k<y;k++){
      const above=w.get(x,k,z),below=w.get(x,k-1,z)
      if(above&&!below)face(x,k,z,3,above)
      if(!above&&below&&(!w.voidY||k>1))face(x,k-1,z,2,below)
    }
    // Preserve gaps in trestles, canopies and airborne platforms.
    for(const i of [0,1,4,5]){
      const [dx,,dz]=FACES[i].n,a=x+dx,k=z+dz
      if(a<0||k<0||a>=w.W||k>=w.D)continue
      const low=Math.min(w.terrain?.[x+z*w.W]||1,w.terrain?.[a+k*w.W]||1)
      let left=y
      while(left>low){
        const j=left-1,t=w.get(x,j,z)
        if(!t||w.get(a,j,k)){left--;continue}
        let end=j
        while(end>low&&w.get(x,end-1,z)===t&&!w.get(a,end-1,k))end--
        face(x,end,z,i,t,left-end);left=end
      }
    }
  }
  return b.mesh(material)
}
export function skyline(view){
  const w=view.world,r=w.region,sky=skies[r]
  const material=new T.ShaderMaterial({
    uniforms:{mist:view.pal.common.mist,density:view.pal.common.density,lightning:view.pal.common.lightning},
    vertexShader:`attribute vec3 pigment;varying vec3 c;uniform vec3 mist;uniform float density,lightning;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      float d=density*length(p.xyz);
      vec3 grade=vec3(${sky.light.join(',')})*vec3(${r===2?'.37,.49,.66':'.92,.94,.98'});
      vec3 color=pigment*grade+lightning*vec3(.33,.38,.51);
      c=mix(color,mist*${r===2?'.54':'1.'},min(.9,1.-exp(-d*d-.13*d)));
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:'varying vec3 c; void main(){gl_FragColor=vec4(c,1.);}',
    side:T.DoubleSide
  })
  if(!w.voidY){
    const {W,D}=w,b=new Batch()
    // Extrude each actual shoreline/contour into a second mountain chain.
    const h=(x,z,d)=>{
      const X=clamp(x,0,W-1),Z=clamp(z,0,D-1),base=w.top(X,Z)
      if(!d)return base
      const n=ridge(x,z,544),sea=r===2&&x>185||r===6&&z>=D&&Math.abs(x-151)<62+n*45
      const far=sea?(r===6?24:17):r===2?24:Math.max(15,(r===6?93:r===4?56:61)+n*56+24*Math.sin(.05*d))
      return Math.round(mix(base,far,ramp(0,33,d)))
    }
    for(let side=0;side<4;side++){
      const p=(i,d)=>{
        const x=[i,W+d,W-i,-d][side],z=[-d,i,D+d,D-i][side]
        return [x,h(x,z,d)-.42,z]
      }
      for(let d=0;d<198;){
        const step=d<9?1:d<32?3:7,n=d+step
        for(let i=-d;i<W+d;i+=step){
          const j=Math.min(W+d,i+step),a=p(i,d),c=p(j,d)
          const k=t=>(t+d)*(W+2*n)/(W+2*d)-n
          const e=p(Math.round(k(j)),n),f=p(Math.round(k(i)),n)
          const base=r===6?(a[1]<26?0x78bbdb:a[1]>70?0xe0eefc:0x6d8e9c):r===4?0x328361:r===2?0x224574:r===1?0x994d44:0xcf7045
          b.quad([...a,...c,...e,...f],tint(blend(base,sky.far[0],.44*d/198),.86+.16*hash(side,i,d)))
        }
        d=n
      }
    }
    view.scene.add(b.mesh(material))
  }
  return material
}
