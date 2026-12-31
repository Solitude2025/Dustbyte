import * as T from 'three'
import {rand,mix} from './core.js'
import {W,H,D,B} from './world.js'

// A seamless, seeded field. Red is cloud density, green is the stepped grain.
export function noiseField(){
  const n=128,R=rand(239),data=new Uint8Array(n*n*4)
  const layers=[4,8,16,32,64].map(w=>{
    const samples=Float32Array.from({length:w*w},R)
    const at=(x,y)=>samples[x%w+(y%w)*w]
    return (x,y)=>{
      const u=x*w/n,v=y*w/n,i=u|0,j=v|0
      return mix(mix(at(i,j),at(i+1,j),u-i),mix(at(i,j+1),at(i+1,j+1),u-i),v-j)
    }
  })
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4
    data[i]=layers.reduce((s,fn,k)=>s+fn(x,y)*[106,72,45,21,11][k],0)
    data[i+1]=R()*255
    data[i+2]=layers[2](x,y)*255
    data[i+3]=255
  }
  const tex=new T.DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

// One low frequency RGB irradiance sample per 2x2x2 cells. Each dirty chunk
// removes its previous emitters before adding the new ones, including neighbors
// across chunk boundaries. Avoid rebuilding the volume for ordinary damage.
const tones={
  [B.lamp]:[142,80,24],[B.signal]:[144,16,4],[B.rune]:[12,114,96],
  [B.ore]:[8,58,96],[B.spring]:[8,80,114],[B.ice]:[12,40,76]
}
export class BounceField {
  constructor(size={W,H,D}){
    this.size=size;const {W:width,H:height,D:depth}=size
    this.chunks=new Map()
    this.acc=new Int32Array(width*height*depth/2)
    this.texture=new T.Data3DTexture(new Uint8Array(this.acc.length),width/2,height/2,depth/2)
    this.texture.magFilter=this.texture.minFilter=T.LinearFilter
    this.texture.needsUpdate=true
  }
  replace(id,next){
    const previous=this.chunks.get(id)||[]
    if(previous.length===next.length&&previous.every((v,i)=>v===next[i]))return
    this.chunks.set(id,next)
    this.apply(previous,-1)
    this.apply(next,1)
    this.texture.needsUpdate=true
  }
  apply(list,sign){
    const {W,D,H}=this.size
    const a=this.acc,out=this.texture.image.data
    for(let i=0;i<list.length;i+=4){
      const x=list[i]*.5-.25,y=list[i+1]*.5-.25,z=list[i+2]*.5-.25
      const c=tones[list[i+3]]
      if(!c)continue
      for(let k=Math.max(0,Math.ceil(z-2.35));k<=Math.min(D/2-1,z+2.35);k++)
        for(let j=Math.max(0,Math.ceil(y-2.35));j<=Math.min(H/2-1,y+2.35);j++)
          for(let h=Math.max(0,Math.ceil(x-2.35));h<=Math.min(W/2-1,x+2.35);h++){
            const weight=1.-((x-h)**2+(y-j)**2+(z-k)**2)/5.5
            if(weight<=0)continue
            const idx=(h+(j+k*H/2)*W/2)*4
            for(let ch=0;ch<3;ch++){
              a[idx+ch]+=sign*Math.round(weight**3*c[ch])
              out[idx+ch]=Math.min(255,a[idx+ch])
            }
          }
    }
  }
}

export const atmosphere=`
  uniform sampler2D field;
  uniform highp sampler3D irradiance;
  uniform vec3 dustColor;
  uniform float nightMix;
  vec3 bounceAt(vec3 p){
    return texture(irradiance,p/(2.*vec3(textureSize(irradiance,0)))).rgb;
  }
  vec3 haze(vec3 color,vec3 p){
    vec3 trace=p-cameraPosition;
    float d=length(trace);
    vec3 span=trace*min(1.,46./max(d,.001));
    vec2 flow=vec2(-.009,.003)*style.w;
    float sum=0.;
    for(int i=0;i<4;i++){
      vec3 at=cameraPosition+span*(.125+.25*float(i));
      vec2 st=at.xz*.047+vec2(at.y*.071,at.y*.119)+flow;
      float wisp=textureLod(field,st,0.).r+.36*textureLod(field,st*1.71+flow,0.).b;
      float band=1.-smoothstep(10.,19.,at.y);
      sum+=smoothstep(.48,.97,wisp)*(.37+.63*band);
    }
    float opacity=style.z*min(.37,sum*.108)*smoothstep(2.,34.,d);
    opacity*=1.-.65*nightMix;
    return mix(color,dustColor,opacity);
  }

  #ifdef TERRAIN
  vec3 surfaceFinish(vec3 color,vec3 n){
    vec2 at=vUv*20.;
    vec2 st=fract(at);
    int id=1+int(floor(at.x)+(19.-floor(at.y))*20.)/6;
    vec2 uv=abs(n.y)>.5?vWorld.xz:vec2(abs(n.x)>.5?vWorld.z:vWorld.x,vWorld.y);
    vec2 q=(floor(uv*16.)+.5)/128.;
    vec3 grit=textureLod(field,q,0.).rgb;
    float nearFade=1.-smoothstep(6.,22.,vDist);
    vec3 eye=normalize(cameraPosition-vWorld);
    float facing=abs(dot(n,eye));
    vec3 reflected=reflect(-eye,n);
    float sky=smoothstep(-.18,.6,reflected.y);
    float highlight=pow(max(.0,dot(reflected,solar)),22.);
    float fresnel=pow(1.-facing,3.);
    vec2 edge=min(st,1.-st);
    float trim=1.-smoothstep(.009,.041,min(edge.x,edge.y));
    bool metal=(id>=10&&id<=13)||id==17||id==25||id==27||id==31||id==35||id==36||id==37||id==44;
    if(metal){
      float scuff=step(.94,grit.b)*.041;
      float gloss=(.14+.26*grit.r)*(.29+fresnel);
      color*=.94+.045*step(.54,grit.r);
      color+=vec3(.13,.21,.32)*gloss*sky+vec3(.19,.14,.09)*highlight*(.56+.44*step(.38,fract(uv.y*5.)));
      color+=nearFade*(scuff+trim*mix(-.04,.062,step(.5,st.y)));
      if(min(edge.x,edge.y)>.06&&max(edge.x,edge.y)<.122)color*=1.-.39*nearFade;
    }else if(id==15||id==29||id==53||id==16){
      float fiber=textureLod(field,q*vec2(1.,.14),0.).b;
      color*=.91+floor(fiber*4.)*.044+.02*grit.r;
      color+=nearFade*vec3(.046,.029,.015)*step(.81,fiber);
    }else if(id==56||id==39||id==40||id==45||id==55){
      color+=vec3(.18,.31,.43)*(highlight+fresnel*.22);
      color+=nearFade*.13*step(.97,grit.g)*step(.56,grit.b);
      if(id==40)color*=vec3(.53,.89,1.03)*(.66+.47*grit.b);
    }else if(id<=7||id==24||id==22||id==32||id==50||id==52){
      float strata=textureLod(field,uv*vec2(.093,.28),0.).r;
      float fleck=step(.89,grit.b)*.044-step(grit.b,.125)*.05;
      color*=.88+.037*floor(strata*5.)+nearFade*fleck;
      if(id==2&&n.y>.9){
        float ripple=sin(uv.y*18.+grit.r*6.+uv.x*4.);
        color*=1.+.041*step(.68,ripple)*nearFade;
      }
    }else if(id==23||id==26||id==54||id==46){
      color=mix(color,color*vec3(1.2,1.07,.98),.81);
      if(id==23){
        color*=1.-trim*.85;
        color*=.64+.36*step(.13,fract(st.y*6.));
      }
    }
    color*=1.+nearFade*(grit.g-.5)*.015;
    return color;
  }
  #endif
`
