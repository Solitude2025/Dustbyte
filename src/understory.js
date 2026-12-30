import {TAU} from './core.js'
import {tint} from './textures.js'

// Each leaf has a bent midrib, two pitched faces, a stepped edge and tapered tip.
// Negative U is the wind weight, zero at the root.
export function frond(flat,b,x,y,z,s,rnd){
  const color=[0x2d934e,0x40974c,0x168569,0x77a441,0x54b451][Math.floor(rnd()*5)]
  const start=rnd()*TAU
  for(let j=0;j<8;j++){
    const a=start+j*2.4,dx=Math.cos(a),dz=Math.sin(a)
    const reach=s*(.49+.34*rnd())*(1-.066*j),lift=s*(.3+.081*j+.19*rnd())
    const width=s*(.073+.084*rnd()),tone=tint(color,.73+.14*rnd()+j*.052)
    const xy=(k,side)=>{
      const u=k/5,f=reach*u
      const v=side*width*[.06,.63,1,.91,.62,.014][k]
      return [x+f*dx+v*dz,y+lift*u+s*.26*Math.sin(Math.PI*u)-Math.abs(v)*.41,z+f*dz-v*dx]
    }
    for(let k=0;k<5;k++){
      const a=-.021*k,c=a-.021,uv=[a,0,a,0,c,1,c,1]
      for(const side of [-1,1]){
        if(k>1&&k<4&&rnd()<.057)continue
        flat.quad([...xy(k,0),...xy(k,side),...xy(k+1,side),...xy(k+1,0)],tint(tone,(side<0?.85:1.05)*(.79+k*.089)),uv)
      }
      const line=(i,d)=>{const p=xy(i,d);p[1]+=.008;return p}
      flat.quad([...line(k,-.059),...line(k,.059),...line(k+1,.059),...line(k+1,-.059)],tint(tone,1.44),uv)
    }
  }
  if(rnd()<.32){
    b.box(x,y+.35*s,z,.043*s,.7*s,.048*s,0x598539)
    for(let j=0;j<6;j++)b.box(x+Math.cos(j*2)*.075*s,y+(.49+j*.052)*s,z+.07*s*Math.sin(j*2),
      .124*s,.101*s,.11*s,j===5?0xffb327:j%2?0xd92339:0xff5931)
  }
}

export function creeper(flat,x,y,z,len,rnd){
  const n=Math.ceil(len/.24)
  for(let i=0;i<n;i++){
    const t=i/n,u=(i+1)/n,w=.38*(1-.72*t)*(i%2?1:-1)
    const pt=(v,side,h)=>[x+.13*Math.sin(v*9)+side,y-len*v+h,z+.14*Math.sin(v*6)+side*.58]
    flat.quad([...pt(t,0,0),...pt(t,.036,0),...pt(u,.036,0),...pt(u,0,0)],0x45602d,[-t*.33,0,-t*.33,0,-u*.33,1,-u*.33,1])
    flat.quad([...pt(t,0,0),...pt(t,w*.75,.04),...pt(u,w,0),...pt(u,0,.07)],
      rnd()>.91?0xe9452f:i%2?0x489740:0x79b545,[-t*.33,0,-t*.33,0,-u*.33,1,-u*.33,1])
  }
}
