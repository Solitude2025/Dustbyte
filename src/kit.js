import * as T from 'three'
import assets from './kit-data.js'

let material
export function forgeMaterial(){
  if(!material){
    const map=new T.DataTexture(new Uint8Array(assets.pixels),...assets.size)
    map.needsUpdate=true
    const ao=new T.DataTexture(Uint8Array.from(assets.ao,c=>parseInt(c,16)*17),256,assets.ao.length/256,T.RedFormat)
    ao.needsUpdate=true
    material=new T.ShaderMaterial({
      uniforms:{ao:{value:ao},finish:{value:0},sheet:{value:map},bounce:{value:new T.Vector3()},pulse:{value:0}},
      vertexShader:`
        #include <skinning_pars_vertex>
        attribute vec2 uvAO;varying vec2 occ;varying vec2 st; varying vec3 normalV;
        void main(){
          vec3 transformed=position,objectNormal=normal;
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <skinning_vertex>
          st=uv;occ=uvAO;normalV=normalMatrix*objectNormal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
        }`,
      fragmentShader:`uniform sampler2D ao;uniform float finish;varying vec2 occ;varying vec2 st; varying vec3 normalV;uniform sampler2D sheet; uniform vec3 bounce; uniform float pulse;
        void main(){
          vec3 n=normalize(normalV),c=texture2D(sheet,st).rgb;
          float neon=step(.78,max(c.b,c.r));
          vec3 light=c*(.76+.21*n.y+.17*n.z)+vec3(.06,.11,.15)*max(0.,-n.x);
          if(occ.y>0.)light*=1.-.30*finish*(1.-texture2D(ao,occ).r);
          gl_FragColor=vec4(mix(light,c*1.12,neon)+.42*bounce+pulse*vec3(.38,.24,.07),1.);
        }`
    })
  }
  return material
}
export function mount(parent,name,keys=Object.keys(assets[name])){
  forgeMaterial()
  const result={}
  for(const key of keys){
    const data=assets[name][key]
    let node
    if(data.p){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(data.p,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
      g.setAttribute('uvAO',new T.Float32BufferAttribute(data.ao,2))
      g.setIndex(data.idx);g.computeVertexNormals()
      node=new T.Mesh(g,material)
    }else node=new T.Group()
    node.position.fromArray(data.at)
    if(data.q)node.quaternion.fromArray(data.q)
    node.name=key
    parent.add(node);result[key]=node
  }
  if(name==='rifle'){
    // The magazine moves independently. Merge the remaining shell pieces once.
    const pieces=Object.values(result).filter(o=>o.isMesh&&o!==result.Magazine)
    const pos=[],uv=[],ao=[],ids=[]
    for(const p of pieces){
      p.updateMatrix();const g=p.geometry.applyMatrix4(p.matrix),base=pos.length/3
      pos.push(...g.attributes.position.array);uv.push(...g.attributes.uv.array);ao.push(...g.attributes.uvAO.array)
      for(const i of g.index.array)ids.push(i+base)
      parent.remove(p);g.dispose();delete result[p.name]
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('uvAO',new T.Float32BufferAttribute(ao,2))
    g.setIndex(ids);g.computeVertexNormals()
    const chassis=new T.Mesh(g,material)
    chassis.name='Chassis';parent.add(chassis)
  }
  return result
}
export function lightKit(mat){
  material.uniforms.finish.value=mat.uniforms.finish.value
  material.uniforms.bounce.value.copy(mat.uniforms.bounce.value)
  material.uniforms.pulse.value=mat.uniforms.pulse.value
}
