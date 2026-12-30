import * as T from 'three'
import {mask} from './combat-fx.js'

// Projected on the scene before the weapon and HUD. No hard cut-out or camera roll.
export function lens(scene,region,uniforms){
  const wet=region===2||region===4,snow=region===6
  const strength={value:0}
  const material=new T.ShaderMaterial({...mask,transparent:true,depthTest:false,depthWrite:false,
    uniforms:{...uniforms,strength,aspect:{value:1}},
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform float strength,time,aspect;
      uniform vec4 weather;
      uniform sampler2D field;
      varying vec2 vUv;
      float seed(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
      float bead(vec2 xy,float speed){
        vec2 cell=floor(xy);
        float k=seed(cell);
        float phase=fract(time*speed+k*19.);
        float fade=smoothstep(0.,.16,phase)*(1.-smoothstep(.57,1.,phase));
        vec2 p=fract(xy)-vec2(.16+.68*k,.75-.49*phase*phase+.08*sin(k*26.));
        p.y*=.76;
        float r=length(p)/(.046+.116*k);
        float rim=smoothstep(.48,.93,r)*(1.-smoothstep(.96,1.24,r));
        float shine=1.-smoothstep(.03,.34,length(p/ (.046+.116*k)-vec2(-.32,.46)));
        float trail=step(0.,p.y)*(1.-smoothstep(0.,.026,abs(p.x)))*(1.-smoothstep(0.,.3,p.y));
        return fade*step(.53,k)*(.24*rim+.76*shine+.12*trail);
      }
      void main(){
        vec2 q=vUv-.5;
        float falloff=dot(q,q)*2.6;
        vec2 plane=vec2(q.x*aspect,q.y);
        vec2 flow=plane*vec2(.64,1.84)-vec2(weather.x*.049,time*.04);
        float wave=texture2D(field,flow).r;
        float edge=strength*falloff;
        ${wet?`
          float drops=bead(plane*9.1,.29)+bead(plane*17.4,.47);
          gl_FragColor=vec4(.64,.88,1.,edge*(.061*wave+drops));
        `:`
          float gust=smoothstep(.39,.76,wave);
          vec2 p=plane*vec2(24.,52.)-vec2(weather.x*3.6,-time*${snow?'9.':'1.2'});
          float s=seed(floor(p));
          float spray=(1.-smoothstep(.012,.14,length((fract(p)-.5)*vec2(.54,1.))))*step(.85,s);
          gl_FragColor=vec4(${snow?'.88,.97,1.':region===5?'.63,.77,.85':region===1?'1.,.44,.18':'.94,.65,.33'},
            edge*(.042+.19*gust+${region===5?'0.':'.56'}*spray));
        `}
      }`
  })
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),material)
  screen.frustumCulled=false;screen.renderOrder=18;screen.layers.set(2);scene.add(screen)
  return (cam,amount,outdoors,dt)=>{
    const target=outdoors?amount:0
    strength.value=amount>0?strength.value+(target-strength.value)*(1-Math.exp(-dt*(outdoors?4:wet?.67:3))):0
    material.uniforms.aspect.value=cam.aspect
    screen.visible=strength.value>.004
  }
}
