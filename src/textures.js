import * as T from 'three'
import {B,BLOCKS} from './world.js'
import {hash,rand,clamp,mix,TAU} from './core.js'

export const css=c=>'#'+(c>>>0).toString(16).padStart(6,'0')
export function tint(c,f,r=0,g=0,b=0) {
  return (Math.min(255,Math.max(0,(c>>16)*f+r))<<16)|(Math.min(255,Math.max(0,((c>>8)&255)*f+g))<<8)|Math.min(255,Math.max(0,(c&255)*f+b))
}
export function blend(c,d,t){
  return (mix(c>>16,d>>16,t)<<16)|(mix((c>>8)&255,(d>>8)&255,t)<<8)|mix(c&255,d&255,t)
}
export const surface=(w,h,readback=false)=>{
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d',{alpha:true,willReadFrequently:readback})
}
export function texture(canvas, repeat=false){
  const tex=new T.CanvasTexture(canvas)
  tex.magFilter=T.NearestFilter;tex.minFilter=T.NearestFilter
  tex.generateMipmaps=false
  if(repeat)tex.wrapS=T.RepeatWrapping
  return tex
}
export const TILE=16,GRID=20
export function atlas(){
  const ctx=surface(GRID*TILE,GRID*TILE)
  const tiles=[B.sand,B.dirt,B.mesa,B.red,B.light,B.brown,B.grass,B.coral,B.basalt,B.rock,B.ice,B.amethyst]
  for(let type=1;type<BLOCKS.length;type++){
    const base=BLOCKS[type][1]
    for(let f=0;f<6;f++){
      const top=f%2===1,stage=f>>1
      const slot=(type-1)*6+f
      const R=rand(type*151+(+top)*39),ri=(a,b)=>Math.floor(R()*(b+1-a))+a
      ctx.save()
      ctx.translate((slot%GRID)*16,Math.floor(slot/GRID)*16)
      ctx.beginPath();ctx.rect(0,0,16,16);ctx.clip()
      const rect=(x,y,w,h,c)=>{ctx.fillStyle=css(c);ctx.fillRect(x,y,w,h)}
      const shade=(f)=>tint(base,f)
      const line=(x,y,x2,y2,col,size=1)=>{
        const n=Math.max(Math.abs(x-x2),Math.abs(y-y2))
        for(let j=0;j<=n;j++)rect(Math.round(mix(x,x2,j/n)),Math.round(mix(y,y2,j/n)),size,size,col)
      }
      const panel=(x,y,w,h,c,dark=.54)=>{
        rect(x,y,w,h,tint(c,dark));rect(x,y,w-1,h-1,tint(c,1.17,10,6,1));rect(x+1,y+1,w-2,h-2,c)
      }
      rect(0,0,16,16,base)
      if(tiles.includes(type)){
        const stone=type!==B.sand&&type!==B.light
        for(let j=0;j<(stone?19:13);j++){
          const x=ri(-2,15),y=ri(0,15)
          const d=.88+R()*.22
          rect(x,y,ri(1,stone?6:4),ri(1,2),shade(d))
          if(R()>.52)rect(x+1,y-1,2,1,shade(d))
        }
        if(!top&&type!==B.sand&&type!==B.dirt){
          rect(0,0,16,1,shade(1.1));rect(0,14,16,2,shade(.92))
          rect(2,5,8,1,shade(.87));rect(10,4,5,1,shade(.88))
        }
        if(type===B.sand||type===B.light){
          rect(9,9,2,1,shade(.79));rect(8,10,3,1,shade(1.1))
          rect(3,3,1,1,shade(.85))
        }
      }else if([B.wall,B.pale,B.slab,B.white,B.asphalt,B.yellow,B.rust,B.blue,B.teal,B.cyan].includes(type)){
        const metal=[B.rust,B.cyan,B.teal,B.blue,B.yellow].includes(type)
        for(let j=0;j<12;j++)rect(ri(0,15),ri(0,15),ri(1,4),1,shade(.88+R()*.18))
        if(metal){
          rect(0,0,16,1,shade(1.16))
          rect(0,15,16,1,shade(.65));rect(15,0,1,16,shade(.8))
          rect(2,2,1,1,shade(.68));rect(12,12,1,1,shade(.74))
        }
        if(type===B.slab){
          rect(0,15,16,1,shade(.71));rect(15,0,1,16,shade(.74))
          for(const x of [2,13])for(const y of [2,13])rect(x,y,1,1,shade(.66))
        }
      }else if([B.bark,B.wood,B.plank].includes(type)){
        if(type!==B.plank&&top){
          for(let i=0;i<=6;i+=2){
            rect(i,i,16-i*2,16-i*2,shade(.82+i*.04))
            rect(i+1,i+1,14-i*2,14-i*2,shade(1.16+i*.03))
          }
        }else{
          const hor=type===B.plank
          for(let i=0;i<16;i+=4){
            const plank=(x,y,width,len,k)=>hor?rect(y,x,len,width,shade(k)):rect(x,y,width,len,shade(k))
            plank(i,0,4,16,.93+.11*R());plank(i,0,1,16,.68)
            plank(i+1,ri(0,5),1,ri(6,11),1.12)
            plank(i+2,ri(0,11),1,ri(2,7),.81)
            if(hor)rect(1,i+2,1,1,0x603d38)
          }
        }
      }else if(type===B.cactus){
        if(top){panel(1,1,14,14,0x81ac46);rect(4,3,6,9,0x699a41)}
        else for(let i=0;i<4;i++){
          rect(i*4,0,1,16,shade(.65));rect(i*4+1,0,1,16,shade(1.17))
          for(let j=0;j<2;j++)rect(i*4+2,ri(0,7)+j*8,1,2,0xe1d274)
        }
      }else if(type===B.lawn){
        if(!top){
          rect(0,4,16,12,0x905b48)
          for(let i=0;i<15;i++)rect(ri(0,15),ri(7,15),ri(1,5),1,R()<.5?0x784335:0xb0774d)
        }
        for(let i=0;i<16;i++){
          const h=top?16:ri(3,7)
          if(!top)rect(i,0,1,h+1,0x385d37)
          rect(i,0,1,h,shade(.8+R()*.27))
          for(let j=0;j<(top?5:2);j++)rect(i,ri(0,h-1),ri(1,3),1,shade(.72+R()*.56))
        }
      }else if(type===B.snow){
        for(let i=0;i<14;i++)rect(ri(0,15),ri(0,15),ri(1,4),1,R()<.62?0xd5eaf9:0xffffff)
        if(!top){
          for(let x=0;x<16;x+=2)rect(x,ri(12,15),2,4,0xc0dbef)
          rect(0,0,16,2,0xffffff)
        }
      }else if(type===B.frozen){
        for(let i=0;i<15;i++){
          const x=ri(-4,13),y=ri(-1,19),n=ri(1,8)
          line(x,y,x+n,y-Math.floor(n*.5),shade(.88+R()*.27))
        }
        line(2,9,10,5,0x9be3f5);line(8,8,12,6,0xb4ecf8)
        rect(1,13,3,1,0x95d9ef)
        if(!top)for(const x of [1,6,10,14])rect(x,0,1,ri(4,14),0x81cee4)
      }else if(type===B.roof){
        for(let j=0;j<4;j++)for(let i=-1;i<2;i++){
          const x=i*8+(j%2)*4,y=j*4
          rect(x,y,8,4,shade(.57))
          rect(x,y,7,3,shade(.96+R()*.17))
          rect(x+1,y,2,3,shade(1.26));rect(x+5,y,2,2,shade(.84))
        }
      }else if([B.leaf,B.vine,B.crown,B.petal,B.spruce].includes(type)){
        for(let j=0;j<38;j++)rect(ri(-1,15),ri(-1,15),ri(1,4),ri(1,4),tint(base,.6+R()*.55,ri(-10,38),4,0))
        if(type===B.petal)for(let j=0;j<4;j++){
          const x=ri(1,14),y=ri(1,14)
          rect(x-1,y-2,3,5,0xff98aa);rect(x-2,y-1,5,3,0xffb3ad);rect(x,y,1,1,0xffeb80)
        }
      }else if([B.slate,B.limestone,B.ivy,B.moss].includes(type)){
        const moss=type===B.moss||type===B.ivy
        for(let j=0;j<2;j++)for(let i=-1;i<2;i++){
          const x=i*16+j*8,y=j*8,c=shade(.91+R()*.16)
          panel(x,y,16,8,c,.67)
          rect(x+1,y,1,2,tint(c,.72));rect(x+2,y+1,9,1,tint(c,1.09))
          for(let q=0;q<6;q++)rect(x+ri(2,13),y+ri(1,6),ri(1,3),1,tint(c,.83+R()*.27))
        }
        if(moss)for(let i=0;i<14;i++){
          const x=ri(0,15),y=R()<.7?0:8,k=ri(1,4)
          rect(x,y,k,ri(1,3),R()<.49?0x6fa449:0x567a45)
          if(type===B.ivy)rect(x+1,y,1,ri(1,11),R()<.54?0x327248:0x6eb847)
        }
      }else if(type===B.jade||type===B.gold){
        panel(0,0,16,16,base,.56)
        panel(2,2,12,12,shade(.84))
        for(let j=0;j<2;j++){
          const x=3+j*7
          rect(x,4,3,7,shade(.57));rect(x+1,4,2,5,shade(1.07));rect(x,4,3,1,shade(1.37))
        }
        rect(7,5,2,7,shade(1.21))
      }else if(type===B.rune||type===B.spring){
        panel(0,0,16,16,0x265366)
        panel(1,1,13,13,0x152f46)
        for(const k of [2,11])for(const j of [2,11])rect(k,j,2,2,0xf29932)
        for(let j=0;j<2;j++){
          const y=type===B.rune?8:5+j*5,F=type===B.rune&&j?-1:1
          for(let i=-5;i<5;i++){
            const a=Math.floor(Math.abs(i+.5))
            const yy=y+(type===B.rune?F*(a-4):a*.74)
            rect(i+8,Math.floor(yy),1,2,base)
          }
        }
        if(type===B.rune)rect(7,7,2,3,0xf1fff3)
      }else if(type===B.crate||type===B.supply){
        const color=type===B.crate?0xb77642:0x457362
        panel(0,0,16,16,0x562f29)
        for(let i=1;i<15;i+=3)rect(i,1,2,14,tint(color,.75+R()*.33))
        panel(0,0,16,3,tint(color,1.14));panel(0,13,16,3,tint(color,1.07))
        panel(0,1,3,14,color);panel(13,1,3,14,color)
        if(type===B.crate){
          for(let j=3;j<13;j++){
            rect(j,14-j,1,3,0x774628);rect(j,13-j,1,2,0xc48143)
            rect(j,j,1,3,0x623633);rect(j,j-1,1,3,0xd59151)
            rect(j,j-1,1,1,0xf3b667)
          }
        }else{
          rect(3,3,10,10,0x224a4b);rect(6,4,4,8,0xfff3cf);rect(4,6,8,4,0xfff3cf)
        }
        for(const i of [0,12])for(const j of [0,12]){
          panel(i,j,4,4,type===B.crate?0x91614a:0x445858)
          rect(i+1,j+1,1,1,0x352b2b)
        }
      }else if(type===B.charge){
        rect(0,0,16,16,0x902739);rect(1,0,13,16,0xdb3934);rect(2,0,2,16,0xff6c42)
        for(const j of [0,13])panel(0,j,16,3,0x414254)
        rect(1,4,14,8,0xffb535);rect(0,4,2,8,0xb84832)
        for(let j=0;j<7;j++)rect(8-Math.floor(j*.75),4+j,Math.floor(j*.75)*2+1,1,0x342433)
        rect(8,7,1,2,0xffecae);rect(8,10,1,1,0xffecae)
        if(top){panel(0,0,16,16,0x5e4c52);panel(2,2,12,12,base);panel(4,4,4,4,0x312b3a)}
      }else if(type===B.brick){
        for(let j=0;j<4;j++)for(let i=-1;i<3;i++)
          panel(i*8+(j%2)*4,j*4,8,4,shade(.85+R()*.25),.6)
      }else if(type===B.glass){
        panel(0,0,16,16,0x306079)
        rect(2,2,12,12,base)
        rect(2,2,12,5,0x45a4c5)
        for(let k=0;k<8;k++)rect(2+k,10-k,2,1,0xaef4f6)
        for(let k=0;k<5;k++)rect(8+k,12-k,1,1,0xdcfffd)
        ctx.globalCompositeOperation='destination-out'
        ctx.fillStyle='rgba(0,0,0,.73)'
        ctx.fillRect(2,2,12,12)
        ctx.globalCompositeOperation='source-over'
        ctx.globalAlpha=.36
        for(let k=0;k<8;k++)rect(2+k,10-k,2,1,0xaef4f6)
        ctx.globalAlpha=1
      }else if(type===B.hazard){
        rect(0,0,16,16,0x303344)
        for(let j=2;j<14;j++)for(let i=0;i<16;i++)if((i+(j>>1))%8<4)rect(i,j,1,1,j===2?0xffdb6b:base)
        rect(0,0,16,1,0x596074)
      }else if(type===B.lamp||type===B.signal){
        panel(0,0,16,16,0x383744)
        rect(2,2,12,12,base);rect(3,3,10,10,tint(base,1.35,10,24,32))
        rect(4,5,7,2,type===B.lamp?0xffffff:0xffbb88)
        for(const i of [2,12])rect(i,2,1,12,shade(.8))
      }else if(type===B.ore){
        rect(0,0,16,16,0x694657)
        for(let j=0;j<10;j++)panel(ri(-1,14),ri(0,13),ri(2,5),ri(3,6),shade(.64+R()*.5))
      }else if(type===B.grate){
        rect(0,0,16,16,0x202638)
        for(let i=0;i<16;i+=4){rect(0,i,16,1,shade(.8));rect(i,0,1,16,shade(1.25))}
      }else if(type===B.panel){
        panel(0,0,16,16,0x465069)
        for(let i=2;i<15;i+=4)for(let j=2;j<15;j+=6)panel(i,j,4,6,shade(.83+R()*.3))
      }else{
        panel(0,0,16,16,base)
        if(type===B.steel||type===B.carbon)panel(2,3,12,10,shade(.9))
        for(const i of [2,13])for(const j of [2,13])rect(i,j,1,1,shade(.56))
      }
      for(let j=0;j<25;j++) {
        ctx.fillStyle=R()<.58?'rgba(40,12,15,.065)':'rgba(255,238,197,.085)'
        ctx.fillRect(ri(0,15),ri(0,15),1,1)
      }
      if(stage>0){
        const C=0x352532
        for(let k=0;k<stage*3;k++){
          const angle=k*2.33
          let x=8,y=8
          for(let j=0;j<(stage===2?9:6);j++){
            const a=x+Math.round(Math.cos(angle)*1.3)+ri(-1,1)
            const b=y+Math.round(Math.sin(angle)*1.3)+ri(-1,1)
            line(x,y,a,b,C)
            x=a;y=b
          }
        }
        rect(7,6,3,4,C);rect(6,7,5,2,C)
      }
      ctx.restore()
    }
  }
  return texture(ctx.canvas)
}

