import {districts} from './districts.js'
import {hash,clamp,flat,point,TAU,PI} from './core.js'
import {surface,blend,tint,css} from './textures.js'
import {W,D,B,FLOOR,BLOCKS} from './world.js'
import {BADGES,badgeColor} from './mission.js'
const ink='#142034',cream='#fff4d6',mint='#59ffe4'
const colours = {
  [B.wood]:0x80553f,[B.plank]:0xb77a51,[B.wall]:0xe2b783,[B.steel]:0x435366,
  [B.trim]:0x374057,[B.crate]:0x996243,[B.sand]:0xd99f63,[B.light]:0xebb573,[B.rust]:0xb94b31,
  [B.leaf]:0x569659,[B.cactus]:0x52855d,[B.dirt]:0xca8b51,[B.charge]:0xe54334
}
export class Radar{
  constructor(){
    this.image=surface(W,D);this.tile=null;this.rev=-1
    this.cache={}
  }
  update(world){
    if(world===this.tile&&world.rev===this.rev)return
    const {W,D}=world
    if(this.image.canvas.width!==W)this.image=surface(W,D)
    const change=this.tile===world&&this.changes===world.radarChanges?this.changes:null
    this.tile=world;this.rev=world.rev
    world.radarChanges=this.changes={x0:W,z0:D,x1:-1,z1:-1}
    if(change&&change.x1<0)return
    const left=change?Math.max(0,change.x0):0,top=change?Math.max(0,change.z0):0
    const right=change?Math.min(W,change.x1+1):W,bottom=change?Math.min(D,change.z1+1):D
    const ctx=this.image
    if(!change)this.pixels=ctx.createImageData(W,D)
    const im=this.pixels
    for(let z=top;z<bottom;z++)for(let x=left;x<right;x++){
      const y=world.top(x,z),t=world.get(x,y-1,z)
      let c=colours[t]||BLOCKS[t]?.[1]||0x382731
      if(y<FLOOR-1)c=blend(0x4e4851,c,.34)
      const dark=x>0&&world.top(x-1,z)>y||z>0&&world.top(x,z-1)>y
      const lit=x<W-1&&world.top(x+1,z)<y||z<D-1&&world.top(x,z+1)<y
      c=tint(c,(dark?.7:lit?1.14:.99)+(hash(x,y,z)-.5)*.044)
      const i=(x+W*z)*4
      im.data[i]=c>>16;im.data[i+1]=c>>8&255;im.data[i+2]=c&255;im.data[i+3]=255
    }
    ctx.putImageData(im,0,0,left,top,right-left,bottom-top)
  }
  draw(canvas,sim,big=false,site=-1){
    const ctx=canvas.getContext('2d'),p=sim.p,L=canvas.width,N=L/2
    const info=!big&&this.cache[canvas.id]
    if(info&&this.tile===sim.w&&sim.w.rev===this.rev&&performance.now()-info<75)return
    this.cache[canvas.id]=performance.now()
    this.update(sim.w)
    const {W,D}=sim.w
    const span=big?W:53,s=L/span,origin=big?{x:W/2,z:D/2}:p
    const pos=(v,k)=>Math.round(N+(v-origin[k])*s)
    const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
    const text=(t,x,y,col,size=14)=>{
      ctx.font=size+'px Pixel,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillStyle=ink;ctx.fillText(t,x+1,y+1)
      ctx.fillStyle=col;ctx.fillText(t,x,y)
    }
    ctx.save()
    ctx.imageSmoothingEnabled=false
    rect(0,0,L,L,'#5a3e3f')
    ctx.drawImage(this.image.canvas,pos(0,'x'),pos(0,'z'),W*s,D*s)
    rect(0,0,L,L,'#15203528')
    if(!big){
      const c=ctx.createRadialGradient(N,N,N*.42,N,N,N*1.29)
      c.addColorStop(0,'#16213300');c.addColorStop(1,'#10182caa')
      rect(0,0,L,L,c)
    }
    for(let i=0;i<W;i+=big?16:12){
      rect(pos(i,'x'),0,1,L,'#faf5dd29')
      rect(0,pos(i,'z'),L,1,'#faf5dd29')
    }
    if(big){
      for(let j=0;j<W/16;j++){
        text(String.fromCharCode(65+j),(16*j+8)*s,10,cream,16)
        text(String(j+1),10,(16*j+8)*s,cream,16)
      }
      const landmarks=sim.w.modern?sim.w.landmarks:sim.region===6?[['钟楼',64,54],['西市',24,36],['冰渠',43,84],['东仓',103,40],['南桥',64,91],['停机坪',64,15]]:
        sim.region===5?[['装配区',64,58],['风塔',23,42],['高架廊桥',64,86],['停机坪',64,15],['冷却站',103,49],['南站',64,109]]:
        sim.region===4?[['太阳神殿',64,81],['沉庭',23,31],['悬桥',52,53],['停机坪',64,15],['花园',105,28],['南门',64,99]]:
        [['物资仓库',48,76],['水塔',83,66],['矿井',38,46],['停机坪',64,15],['南哨站',64,104],['东部营地',97,78]]
      if(sim.w.layout===2&&sim.region===1)landmarks[0]=['采坑',52,91]
      if(sim.w.layout===2&&sim.region===2)landmarks[0]=['潮渠',52,91]
      if(!sim.w.modern)districts[sim.region].forEach((label,i)=>landmarks.push([label,...[[154,43],[32,157],[166,167]][i]]))
      if(sim.region!==3&&site===-1)for(const [label,x,z] of landmarks){
        if(sim.trial&&sim.mode===0&&label==='停机坪')continue
        const X=pos(x,'x'),Z=pos(z,'z')
        rect(X-label.length*8-4,Z-10,label.length*16+8,21,'#101a2ca6')
        text(label,X,Z,cream,16)
      }
    }
    const X=pos(p.x,'x'),Z=pos(p.z,'z')
    ctx.save()
    ctx.translate(X,Z);ctx.rotate(p.yaw)
    const v=big?53:41
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-v,-v*1.15);ctx.lineTo(v,-v*1.15);ctx.closePath()
    ctx.fillStyle='#c3ffe63b';ctx.fill()
    ctx.restore()
    if(big&&site===-1){
      for(const l of sim.loot){
        const x=pos(l.x,'x'),y=pos(l.z,'z')
        rect(x-4,y-4,8,8,ink);rect(x-3,y-3,6,6,l.kind==='heal'?'#6affad':l.kind==='upgrade'?'#dca0ff':'#ffcb59')
      }
    }
    for(const e of sim.units){
      if(site!==-1)break
      if(e.hp<=0||(!big&&flat(e,p)>26))continue
      const x=pos(e.x,'x'),z=pos(e.z,'z'),m=big?4:3
      rect(x-m-1,z-m-1,m*2+2,m*2+2,ink)
      rect(x-m,z-m,m*2,m*2,e.kind==='heavy'?'#e57cff':'#ff3f3e')
      rect(x-m,z-m,m,1,'#ffb2a4')
    }
    function marker(a,c,label){
      let x=pos(a.x,'x'),z=pos(a.z,'z')
      const px=clamp(x,10,L-10),pz=clamp(z,10,L-10)
      if(!big&&(x!==px||z!==pz)){
        const f=Math.max(Math.abs(x-N),Math.abs(z-N))/(N-7)
        x=Math.round(N+(x-N)/f);z=Math.round(N+(z-N)/f)
        for(let i=-4;i<=4;i++)rect(x-4+Math.abs(i),z+i,9-2*Math.abs(i),i===4||i===-4?ink:c)
        return
      }
      ctx.save();ctx.translate(x,z);ctx.rotate(PI/4)
      const r=big?12:8
      rect(-r-2,-r-2,r*2+4,r*2+4,ink);rect(-r,-r,r*2,r*2,c);ctx.restore()
      text(label,x,z,ink,big?19:13)
    }
    for(const b of sim.targets)if(b.hp>0)marker(b,'#ffd356',b.label)
    if(sim.extraction)marker(sim.exit,'#73ffd5','H')
    if(sim.waypoint&&site===-1)marker(sim.waypoint,'#85eeff','+')
    ctx.save();ctx.translate(X,Z);ctx.rotate(p.yaw)
    const a=big?12:8
    ctx.beginPath();ctx.moveTo(0,-a*1.42);ctx.lineTo(a,a);ctx.lineTo(0,a*.59);ctx.lineTo(-a,a);ctx.closePath()
    ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke()
    ctx.fillStyle=mint;ctx.fill();ctx.restore()
    if(site!==-1){
      sim.mission.sites.forEach((p,i)=>{
        const x=clamp(pos(p.x,'x'),20,L-20),z=clamp(pos(p.z,'z'),20,L-20)
        if(i===site){
          ctx.strokeStyle=cream;ctx.lineWidth=3
          ctx.strokeRect(x-19,z-19,38,38)
        }
        marker(point(x/s,0,z/s),badgeColor(i),BADGES[i])
      })
    }
    if(!big){
      rect(4,4,14,15,'#111c2edd');text('N',11,11,cream,15)
      for(const x of [0,L-3])for(const y of [0,L-3])rect(x,y,3,3,cream)
    }
    ctx.restore()
  }
}

