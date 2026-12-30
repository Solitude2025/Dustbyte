import * as T from 'three'

// Display-space bloom. Keep the full resolution layer point sampled.
const vertexShader=`
  varying vec2 pt;
  void main(){pt=uv;gl_Position=vec4(position.xy,0.,1.);}
`
function pass(code){
  return new T.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader,
    uniforms:{frame:{value:null},glow:{value:null},pixel:{value:new T.Vector2()},power:{value:0}},
    fragmentShader:`
      varying vec2 pt;
      uniform sampler2D frame,glow;
      uniform vec2 pixel;
      uniform float power;
      ${code}
    `})
}
export class Bloom {
  constructor(){
    this.camera=new T.Camera()
    this.frame=new T.WebGLRenderTarget(1,1,{stencilBuffer:true,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    this.a=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
    this.b=this.a.clone()
    this.bright=pass(`
      vec3 hot(vec2 pos){
        vec3 c=texture2D(frame,pos).rgb;
        float peak=max(c.r,max(c.g,c.b));
        float light=dot(c,vec3(.3,.5,.2));
        float cold=max(c.b,c.g);
        return c*smoothstep(.86,.98,peak)*smoothstep(.55,.93,light)*
          max(smoothstep(.83,.95,cold),.28*smoothstep(.5,.8,c.r-c.b));
      }
      void main(){
        vec2 d=pixel*.73;
        gl_FragColor=vec4(.25*(hot(pt+d)+hot(pt-d)+hot(pt+vec2(d.x,-d.y))+hot(pt+vec2(-d.x,d.y))),1.);
      }`)
    this.blur=pass(`
      void main(){
        vec3 sum=texture2D(frame,pt).rgb*.227;
        for(int i=-1;i<=1;i+=2){
          vec2 d=pixel*float(i);
          sum+=texture2D(frame,pt+d*1.385).rgb*.316;
          sum+=texture2D(frame,pt+d*3.231).rgb*.0705;
        }
        gl_FragColor=vec4(sum,1.);
      }`)
    this.merge=pass(`
      void main(){
        vec4 src=texture2D(frame,pt);
        vec3 c=src.rgb;
        vec3 b=texture2D(glow,pt).rgb;
        gl_FragColor=vec4(c+power*b*(1.-.68*c)*mix(.12,1.,src.a),1.);
      }`)
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.bright)
    this.quad.frustumCulled=false
  }
  begin(r,w,h){
    this.frame.setSize(w,h)
    this.a.setSize(Math.max(1,w>>2),Math.max(1,h>>2))
    this.b.setSize(this.a.width,this.a.height)
    r.setRenderTarget(this.frame)
  }
  finish(r,power){
    const draw=(mat,source,dest,x=0,y=0)=>{
      mat.uniforms.frame.value=source.texture
      mat.uniforms.pixel.value.set(x/source.width,y/source.height)
      this.quad.material=mat
      r.setRenderTarget(dest)
      r.render(this.quad,this.camera)
    }
    draw(this.bright,this.frame,this.a,1,1)
    draw(this.blur,this.a,this.b,1.55,0)
    draw(this.blur,this.b,this.a,0,1.55)
    this.merge.uniforms.glow.value=this.a.texture
    this.merge.uniforms.power.value=power/125
    draw(this.merge,this.frame,null)
  }
  dispose(){
    for(const obj of [this.frame,this.a,this.b,this.bright,this.blur,this.merge,this.quad.geometry])obj.dispose()
  }
}
