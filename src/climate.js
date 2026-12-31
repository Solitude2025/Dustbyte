import {W,D} from './world.js'

// Shared wind phase drives cloud shadows, the moving weather front and spray.
// All distances in world units. Use a continuous volume rather than camera fog.
export const climateShader=`
  const int biome=BIOME;
  uniform float lightning;
  uniform sampler2D canopy;
  vec3 climate(vec3 c,vec3 n){
    float amount=weather.z;
    if(amount<=0.||biome==3)return c;
    vec3 ray=vWorld-cameraPosition;
    float height=texture2D(canopy,vWorld.xz/vec2(textureSize(canopy,0))).r*255.;
    float exposed=smoothstep(-1.5,.12,vWorld.y-height+.2);
    float up=max(0.,n.y);
    vec2 uv=vWorld.xz*.016+vWorld.y*.005-weather.x*vec2(.009,.002);
    vec2 cl=texture2D(field,uv).rb;
    if(biome==2){
      float moon=pow(max(dot(normalize(ray),solar),0.),5.);
      c*=mix(vec3(1.),vec3(.61,.73,.86),amount);
      c+=amount*exposed*up*vec3(.036,.082,.15)*(.28+moon);
      c+=vec3(.44,.64,.94)*lightning*(.2+.8*exposed)*(.42+.62*up)*(.44+c);
    }else if(biome==4){
      float dapple=smoothstep(.38,.68,cl.x*.74+cl.y*.26);
      c*=mix(vec3(1.),mix(vec3(.44,.69,.82),vec3(.97,1.01,.84),dapple),amount);
      // Wet, cupped leaves catch a sliver of bright sky along their edges.
      bool plant=vUv.x<0.;
      #ifdef TERRAIN
        plant=plant||(vInfo.z>.2&&vInfo.z<.3);
      #endif
      vec3 eye=normalize(-ray);
      float rim=pow(max(0.,1.-abs(dot(n,eye))),3.);
      vec3 grain=texture2D(field,floor(vWorld.xz*14.+vWorld.y*5.)*.011).rgb;
      vec3 wetN=normalize(n+vec3(grain.x-.5,0.,grain.z-.5)*.51);
      float sun=pow(max(0.,dot(reflect(-eye,wetN),solar)),24.);
      float gloss=(plant?.94:.43*up)*(.18+.82*smoothstep(.22,.76,grain.r));
      c+=amount*vec3(.39,.71,.73)*gloss*(.58*rim+.07+sun*.83)*(.36+.64*dapple);
      if(plant)c+=vec3(.12,.23,.036)*amount*dapple*max(0.,dot(eye,-solar));
    }else if(biome==1){
      c*=mix(vec3(1.),vec3(1.04,.83,.87),amount);
      c+=amount*vec3(.09,.026,.042)*max(dot(n,solar),0.);
    }else if(biome==5||biome==6){
      c*=mix(vec3(1.),vec3(.78,.87,.98),amount);
    }
    float d=min(vDist,86.);
    vec3 span=ray*d/max(vDist,.01);
    float storm=0.;
    for(int i=0;i<4;i++){
      vec3 p=cameraPosition+span*(.125+.25*float(i));
      vec2 st=p.xz*.028+p.y*vec2(.033,-.046)-weather.x*vec2(.025,.007);
      vec2 f=textureLod(field,st,0.).rb;
      float layer=1.-smoothstep(11.,biome<=1?17.:26.,p.y);
      storm+=(.16+.84*layer)*(.17+.83*smoothstep(.25,.76,f.x*.69+f.y*.31));
    }
    float depth=storm*.18*smoothstep(.65,7.,d)*d;
    float rate=biome==0?.089:biome==1?.046:biome==2?.013:biome==4?.039:biome==5?.064:.018+.079*pow(amount,4.);
    vec3 front=biome==0?vec3(.91,.625,.35):biome==1?vec3(.97,.432,.28):
      biome==2?vec3(.12,.22,.39)+lightning*vec3(.29,.39,.49):
      biome==4?vec3(.39,.72,.69):biome==5?vec3(.56,.688,.778):vec3(.576,.717,.849);
    float forwardLight=pow(max(0.,dot(normalize(ray),solar)),8.);
    front+=forwardLight*(biome<=1?vec3(.19,.22,.12):vec3(.056,.087,.088));
    return mix(c,front,(1.-exp(-depth*rate*amount))*.89);
  }
`

export const skyWeather=`
  uniform vec4 weather;
  uniform sampler2D field;
  const int biome=BIOME;
  uniform float lightning,boltX;
  vec3 cloudscape(vec3 c,vec3 a){
    if(weather.z<=0.||biome==3)return c;
    float sun=max(dot(a,solar),0.);
    float horizon=1.-smoothstep(.06,.63,abs(a.y));
    vec2 q=floor(a.xz*364./(max(a.y,0.)+.18))/364.;
    q-=weather.x*vec2(.011,.003);
    vec2 vapor=texture2D(field,q*.26).rb;
    float cloud=smoothstep(.38,.66,vapor.r*.7+.3*vapor.g);
    vec3 sky=c;
    if(biome==1){
      // Narrow red cloud banks, gold undersides and a violet upper sky.
      vec2 layer=vec2(q.x*.046,q.y*.48);
      float cirrus=texture2D(field,layer).r*.68+texture2D(field,layer*1.62).b*.32;
      float bank=smoothstep(.46,.57,cirrus)*smoothstep(-.02,.095,a.y);
      float edge=bank*(1.-smoothstep(.57,.64,cirrus));
      float glow=pow(sun,9.);
      sky*=vec3(1.07,.79,.97);
      sky=mix(sky,vec3(.335,.105,.438)+horizon*vec3(.6,.125,.016),bank*.64);
      sky+=vec3(.36,.11,.014)*glow+vec3(.43,.29,.048)*edge*(.36+.64*glow);
      sky=mix(sky,vec3(1.16,.95,.53),smoothstep(.9948,.9953,sun));
    }else if(biome==2){
      sky=mix(sky*vec3(.34,.49,.71),vec3(.065,.115,.212),cloud*.81);
      sky+=vec3(.17,.32,.51)*pow(sun,48.)+vec3(.52,.65,.69)*smoothstep(.9976,.998,sun);
      if(lightning>.001){
        float y=floor(a.y*330.)/330.;
        float x=atan(a.x,-a.z)-boltX+.29*y+.031*sin(y*41.)+.016*sin(y*79.)+.005*sin(y*226.);
        float fork=abs(x+.52*(y-.54)+.012*sin(y*105.));
        float bolt=min(abs(x),fork+step(.54,y));
        sky+=lightning*vec3(.56,.69,.92)*(.26+.51*cloud+exp(-abs(x)*6.)*.46+
              (1.-smoothstep(.002,.008,bolt))*smoothstep(.05,.24,y)*(1.-smoothstep(.68,.87,y))*1.65);
      }
    }else{
      vec3 tone=biome==0?vec3(.98,.68,.38):biome==4?vec3(.52,.81,.79):biome==5?vec3(.65,.77,.84):vec3(.77,.86,.93);
      sky=mix(sky,tone,clamp(horizon*.69+cloud*.27+(biome==6?.34:.0),0.,.92));
    }
    return mix(c,sky,weather.z);
  }
`
