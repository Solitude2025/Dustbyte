import {dist,clamp,TAU,PI,HOTBAR,GEAR,BRUSHES,MODES,REGIONS,keyName,movementLabel} from './core.js'
import {BLOCKS,B} from './world.js'
import {REBUILD,population} from './progression.js'
import {TITANS,isTitan,phase} from './titans.js'
import {BLADES} from './core.js'
import {KINDS} from './game.js'
import {icon,iconUrl} from './icons.js'
import {Radar} from './radar.js'
import {markerLayout} from './markers.js'

const $=id=>document.getElementById(id)
export const button=(action,name,title,extra='')=>'<button class="square '+extra+'" type="button" data-do="'+action+'" aria-label="'+title+'" title="'+title+'">'+icon(name)+'</button>'
export const pad=v=>String(Math.floor(v)).padStart(2,'0')
export const timer=v=>pad(v/60)+':'+pad(v%60)
const color={white:'#fff8e1',cyan:'#73f8ff',green:'#7cffa2',red:'#ff7668',gold:'#ffce5e'}
const black='#101a28'
const write=(id,v)=>{const el=$(id),s=String(v);if(el&&el.textContent!==s)el.textContent=s}
function labels(g){
  return HOTBAR.map((id,i)=>{const a=GEAR[id];return '<button class="slot" data-do="slot-'+id+'" title="'+(i+1)+'  '+a.name+'" aria-label="'+a.name+'"><span>'+(i+1)+'</span>'+icon(a.icon,'sprite')+'</button>'}).join('')
}
export class HUD{
  constructor(app){
    this.app=app
    this.radar=new Radar()
    this.float=[];this.toasts=[];this.frags=[];this.message=null;this.prevSlot=-1;this.displayFps=0
    $('interface').innerHTML=
    '<div id="shade"></div><canvas id="overlay" aria-hidden="true"></canvas>'+
    '<section id="hud" aria-label="游戏状态">'+
      '<div id="navigator">'+
        '<button id="radar" class="panel" title="战术地图 M" data-do="map" aria-label="战术地图"><canvas id="map" width="136" height="136"></canvas><kbd>M</kbd></button>'+
        '<div class="location">'+icon('pin')+'<span id="area"></span></div>'+
      '</div>'+
      '<div id="topRight">'+
        '<div id="actions">'+
          button('help','help','操作指南  F1')+button('audio','sound','声音  P')+
          button('fullscreen','full','全屏  F11')+button('settings','gear','游戏设置')+
          button('pause','pause','暂停  Esc','ingame')+(app.desktop?button('quit','close','退出游戏','quitApp'):'')+
        '</div>'+
        '<button id="objective" class="panel" data-do="mode" aria-label="任务与模式">'+
          '<div class="objective-row">'+icon('flag')+'<span id="modeLabel"></span>'+icon('down','drop')+'</div>'+
          '<div class="mission"><span id="order"></span><b id="count"></b></div><div class="gauge" id="progress"></div>'+
        '</button>'+
        '<div id="stats" class="ingame"><span>'+icon('skull')+'<b id="kills"></b></span><span>'+icon('clock')+'<b id="elapsed"></b></span><button data-do="upgrades" aria-label="强化装备 U">'+icon('crystal')+'<b id="shards"></b><kbd>U</kbd></button></div>'+
        '<div id="fps" hidden></div>'+
      '</div>'+
      '<div id="toastQueue" aria-live="polite"></div>'+
      '<div id="banner" hidden><strong></strong><span></span></div>'+
      '<div id="cross" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div>'+
      '<div id="context" hidden></div>'+
      '<div id="vitals">'+
        '<div class="avatar">'+icon('helmet')+'</div><span id="sprinting" hidden>疾跑</span>'+
        '<div class="bars">'+
        '<div class="line hp">'+icon('heart')+'<div><i id="hpBar"></i></div><b id="hp">100</b></div>'+
        '<div class="line armor">'+icon('shield')+'<div><i id="armorBar"></i></div><b id="armor">50</b></div>'+
        '<div class="stamina"><i id="staminaBar"></i></div>'+
        '</div>'+
      '</div>'+
      '<div id="tools" class="ingame">'+
        '<button data-do="heal" title="修复包 H"><kbd>H</kbd>'+icon('heal')+'<b id="heals">2</b></button>'+
        '<button data-do="ball" title="快速投雷 G"><kbd>G</kbd>'+icon('orb')+'<b id="balls">3</b></button>'+
        '<button data-do="dash" title="闪避 Q"><kbd>Q</kbd>'+icon('jump')+'<b id="dashCD"></b></button>'+
      '</div>'+
      '<div id="loadout">'+
        '<div id="materialBar" hidden><button data-do="materials">'+icon('cube')+'<span id="materialName"></span><kbd>E</kbd> 材料</button><button class="sandboxOnly" data-do="brush"><kbd>Y</kbd> <span id="brushName"></span></button><button class="sandboxOnly" data-do="copy"><kbd>N</kbd><span id="copyLabel">复制</span></button><button data-do="undo" class="sandboxOnly editButton" aria-label="撤销">'+icon('back')+'</button><button data-do="redo" class="sandboxOnly editButton" aria-label="重做">'+icon('back')+'</button></div>'+
        '<div id="slots" aria-label="切换装备">'+labels()+'</div>'+
      '</div>'+
      '<div id="ammo"><div id="weaponTitle"></div><div class="ammoRow">'+icon('ammo')+'<b id="clip"></b><em id="divider">/</em><span id="reserve"></span></div>'+
        '<div id="ammoBar"><i></i></div></div>'+
    '</section>'+
    '<div id="intro">'+
      '<button id="deploy" class="primary" data-do="start">'+icon('play')+'<span>进入战场</span></button>'+
      '<div id="entryOpts"><button data-do="mode"><span id="modeSwitch">切换模式</span>'+icon('down')+'</button><b></b><button data-do="help">操作指南</button></div>'+
    '</div>'+
    '<div id="coach" hidden></div><div id="alert" role="status" hidden></div>'+
    '<div id="touch" hidden></div><div id="screens" hidden></div>'
    this.overlay=$('overlay');this.ctx=this.overlay.getContext('2d')
    this.slots=[...document.querySelectorAll('.slot')]
    this.resize()
  }
  resize(){
    const w=innerWidth,h=innerHeight
    this.overlay.width=w;this.overlay.height=h
    this.factor=clamp(Math.min(w/1360,h/836),.66,1.48)
    document.documentElement.style.setProperty('--u',this.factor+'px')
    document.documentElement.style.setProperty('--h',h+'px')
    document.body.classList.toggle('narrow',w<770||w/h<1.06)
    document.body.classList.toggle('shallow',h<575)
    document.body.classList.toggle('touch',this.app.touch)
  }
  clear(){
    this.float=[];this.toasts=[];this.frags=[];this.message=null;this.prevSlot=-1
    $('banner').hidden=true
    $('toastQueue').replaceChildren()
    $('context').hidden=true
    $('coach').hidden=true
    this.lastCoach=''
    this.lastToast=''
    this.alertTime=0;$('alert').hidden=true
    this.prevMode=null
  }
  notify(msg){
    $('alert').hidden=false;write('alert',msg)
    this.alertTime=performance.now()+2550
  }
  add(e){
    const now=this.app.sim.time
    const key=code=>keyName(code,this.app.settings)
    const label=text=>text.replace(/\{(Key[A-Z]|Space)\}/g,(_,k)=>key(k))
    switch(e.kind){
      case 'number':
        if(this.app.settings.numbers)this.float.push({...e,start:now,dx:(Math.random()-.5)*39})
        break
      case 'frag':
        this.frags.push({...e,start:now});this.frags=this.frags.slice(-3)
        break
      case 'toast':{
        e.msg=label(e.msg)
        if(this.app.touch&&e.msg.includes('飞行开启'))e.msg='飞行开启，跳跃上升，下蹲下降'
        if(this.app.touch&&e.msg.includes('晶片足够'))e.msg='点击晶片强化装备'
        const item=this.toasts.find(t=>e.msg===t.msg)
        if(item)item.start=now
        else this.toasts.push({...e,start:now})
        this.toasts=this.toasts.slice(-3)
        break
      }
      case 'banner':{
        this.message={...e,start:now}
        $('banner').hidden=false;$('banner').children[0].textContent=e.title;$('banner').children[1].textContent=label(e.detail)
        break
      }
    }
  }
  modeInfo(sim){
    const mode=sim.mode,p=sim.p,s=this.app.settings
    if(this.prevMode!==mode){
      this.prevMode=mode
      write('modeLabel',sim.drill!==undefined?'首领演练':sim.trial?mode===0?'自定义突袭':'沙盒试战':MODES[mode].name)
      $('objective').querySelector('.objective-row img').src=iconUrl(['flag','wave','cube'][mode])
      $('area').textContent=REGIONS[sim.region]
      $('progress').hidden=mode===2
    }
    if(mode===0){
      write('order',sim.extraction?'到达撤离点':'摧毁信标')
      write('count',sim.extraction?Math.round(dist(p,sim.exit))+' m':sim.count+' / 3')
      const a=sim.count
      if($('progress').dataset.n!==String(a)){
        $('progress').innerHTML=Array.from({length:3},(_,j)=>'<i class="'+(j<a?'lit':'')+'"></i>').join('')
        $('progress').dataset.n=a
      }
    }else if(mode===1){
      const a=sim.wave
      const cycle=a.number>0&&a.number%REBUILD===0
      write('order',a.boss?'首领战 · '+a.number:a.rebuild?'重构倒计时':a.incoming>0?'第 '+(a.number+1)+' 波来袭':'第 '+a.number+' 波'+(cycle?' · 重构前哨':''))
      write('count',a.boss?'BOSS':a.incoming>0?Math.ceil(a.incoming-(a.rebuild?6:0))+' s':a.remaining+' 敌')
      if($('progress').dataset.n!=='')$('progress').innerHTML='<i class="lit"></i>'
      $('progress').firstElementChild.style.width=clamp(a.boss?100*(sim.units[0]?.hp||0)/(sim.units[0]?.max||1):a.incoming>0?100*(1-(a.incoming-(a.rebuild?6:0))/(a.rebuild?6:cycle?6:a.number?9:4.5)):100-100*a.remaining/population(a.number),0,100)+'%'
      $('progress').dataset.n=''
    }else{
      write('order',p.fly?'自由飞行':'无限建造');write('count','∞')
    }
    $('navigator').hidden=!s.radar
    $('fps').hidden=!s.fps
    if(s.fps)write('fps',Math.round(this.app.fps)+' FPS')
    write('elapsed',timer(sim.time));write('kills',sim.stats.kills);write('shards',sim.sandbox?'∞':p.shards)
    if(s.radar)this.radar.draw($('map'),sim)
  }
  vitals(sim){
    const p=sim.p,k=p.slot,g=sim.gear
    const switched=this.prevSlot!==k
    if(switched){
      this.prevSlot=k
      $('tp-aim')?.setAttribute('aria-label',k===6?'重击':'瞄准')
      $('tp-KeyR')?.setAttribute('aria-label',k>=6?'检视':'换能')
      this.slots.forEach((el,i)=>{el.classList.toggle('selected',HOTBAR[i]===k);el.setAttribute('aria-pressed',String(HOTBAR[i]===k))})
      $('materialBar').hidden=k!==5
      $('ammo').querySelector('img').src=iconUrl(k>=4?g.icon:'ammo')
      $('divider').hidden=k>=4
      $('reserve').hidden=k>=4
    }
    const pct=(id,n)=>{const q=$(id);if(q.dataset.pct!==String(n)){q.style.transform='scaleX('+n+')';q.dataset.pct=n}}
    pct('hpBar',p.hp/100);pct('armorBar',p.shield/sim.shieldMax);pct('staminaBar',p.stamina/100)
    write('hp',Math.ceil(p.hp));write('armor',Math.ceil(p.shield))
    $('vitals').classList.toggle('low',p.hp<30)
    $('sprinting').hidden=!p.sprint||this.app.state!=='playing'
    const skin=this.app.settings.blade||0
    if(this.lastBlade!==skin||(switched&&k===6)){
      this.lastBlade=skin
      const url=iconUrl('blade'+skin)
      const img=this.slots[HOTBAR.indexOf(6)]?.querySelector('img')
      if(img&&img.src!==url)img.src=url
      if(k===6&&$('ammo').querySelector('img').src!==url)$('ammo').querySelector('img').src=url
    }
    write('weaponTitle',k===6?BLADES[skin].name:p.reload>0?'换能中…':g.name)
    const qty=k<4?p.ammo[k]:k===4||k===6||sim.sandbox?'∞':k===7?p.balls:p.blocks
    write('clip',qty==='∞'||k>=4?qty:pad(qty))
    write('reserve',sim.sandbox?'∞':p.stock[k])
    $('clip').classList.toggle('empty',qty!=='∞'&&qty<=(g.mag||0)*.2)
    $('ammoBar').firstElementChild.style.transform='scaleX('+(p.reload>0?1-p.reload/p.reloadTotal:k===7?1-p.ballCD/.85:k>=4?1:p.ammo[k]/g.mag)+')'
    write('heals',sim.sandbox?'∞':p.heal)
    write('balls',sim.sandbox?'∞':p.balls)
    write('dashCD',p.dashCD>0?p.dashCD.toFixed(1):'')
    if(k===5){
      write('materialName',sim.stamping?'':BLOCKS[sim.available[p.material]][0])
      write('brushName',sim.stamping?'蓝图 '+sim.angle*90+'°':BRUSHES[p.brush])
      write('copyLabel',sim.stamping?'收起':sim.copyFrom?'取点':'复制')
    }
    const cross=$('cross')
    cross.className='look-'+this.app.settings.cross+(p.zoom>.75?' ads':'')
    cross.style.setProperty('--gap',(p.zoom>.65?3:7+p.spread*3+p.walk*1.49)+'px')
    cross.hidden=p.zoom>.72&&k===2
  }
  drawCompass(sim){
    const ctx=this.ctx,w=this.overlay.width,h=this.overlay.height
    if(!this.app.settings.compass||w<545||h<370)return
    const cx=w*.5,b=clamp(this.factor,.73,1.29),start=Math.round(20*b)
    const deg=sim.p.yaw*180/PI
    const step=4.08*b
    ctx.save()
    ctx.translate(cx,start)
    const len=Math.min(207*b,w*.238)
    for(let i=Math.round(deg/5)-12;i<=Math.round(deg/5)+12;i++){
      const d=i*5,x=(d-deg)*step
      if(Math.abs(x)>len)continue
      const f=(d%360+360)%360,major=f%45===0
      const label=['N','NE','E','SE','S','SW','W','NW'][f/45]
      ctx.globalAlpha=clamp((len-Math.abs(x))/(len*.24),0,1)
      ctx.fillStyle='#13223a9e'
      const m=Math.floor(major?13*b:f%15?5*b:9*b)
      ctx.fillRect(Math.round(x)-1,1,3,m+1)
      ctx.fillStyle=major?'#ffe495':'#fffbea'
      ctx.fillRect(Math.round(x)-1,0,2,m)
      if(major||f%15===0&&Math.abs(x)>23*b){
        const text=major?label:String(f)
        ctx.textAlign='center';ctx.textBaseline='middle'
        ctx.font=(major?Math.round(20*b)+'px Digits':Math.round(15*b)+'px Pixel')+',monospace'
        ctx.strokeStyle='#17283b';ctx.lineWidth=major?4:3;ctx.lineJoin='round'
        ctx.strokeText(text,x,27*b)
        ctx.fillStyle=major&&Math.abs(x)<25*b?'#ffc548':'#fff8e1'
        ctx.fillText(text,x,27*b)
      }
    }
    ctx.globalAlpha=1
    for(let j=0;j<2;j++){
      ctx.fillStyle=j?'#ffbe3b':black
      ctx.beginPath();ctx.moveTo(-7*b+j*1.5,39*b+j);ctx.lineTo(7*b-j*1.5,39*b+j)
      ctx.lineTo(0,48*b-j*2);ctx.closePath();ctx.fill()
    }
    ctx.restore()
  }
  text(str,x,y,col='#fff9eb',size=18,alpha=1,number=false){
    const c=this.ctx
    c.save()
    c.globalAlpha=alpha;c.font=Math.round(size*clamp(this.factor,.76,1.36))+'px '+(number?'Digits':'Pixel')+',sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
    c.lineWidth=4;c.strokeStyle=black;c.strokeText(str,Math.round(x),Math.round(y))
    c.fillStyle=col;c.fillText(str,Math.round(x),Math.round(y));c.restore()
  }
  overlayEffects(sim,ready){
    const ctx=this.ctx,v=this.app.view,p=sim.p,t=sim.time
    const w=this.overlay.width,h=this.overlay.height,cx=w/2,cy=h/2,b=clamp(this.factor,.72,1.41)
    ctx.clearRect(0,0,w,h)
    const scan=sim.scanRadius
    if(scan>=0){
      const glow=Math.max(0,1-Math.sqrt(scan/32)*1.45)
      ctx.save()
      ctx.fillStyle='rgba(74,228,255,'+(.22*glow)+')'
      ctx.fillRect(0,0,w,h)
      ctx.fillStyle='rgba(171,255,254,'+(.28*glow)+')'
      for(let y=Math.floor(t*40)%7;y<h;y+=7)ctx.fillRect(0,y,w,2)
      ctx.restore()
    }
    const scope=p.slot===2&&p.zoom>.71
    if(scope){
      const r=Math.min(cx,cy)*.87
      ctx.save()
      ctx.fillStyle='#101724fb';ctx.beginPath();ctx.rect(0,0,w,h);ctx.arc(cx,cy,r,0,TAU,true);ctx.fill('evenodd')
      ctx.translate(cx,cy);ctx.strokeStyle='#112738';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,r-4,0,TAU);ctx.stroke()
      ctx.strokeStyle='#86f9fb';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,r+3,0,TAU);ctx.stroke()
      for(let i=0;i<4;i++){
        ctx.rotate(PI/2);ctx.fillStyle=black;ctx.fillRect(6,-1,r-6,2);ctx.fillRect(r*.63,-3,r*.37,6)
        for(let j=1;j<8;j++)ctx.fillRect(j*r*.067,-4,2,8)
      }
      ctx.fillStyle='#ff4540';ctx.fillRect(-2,-2,4,4)
      ctx.restore()
    }
    if(p.hurt>0){
      const a=p.hurt/.57,grad=ctx.createRadialGradient(cx,cy,h*.2,cx,cy,h*.9)
      grad.addColorStop(0,'#ff152600');grad.addColorStop(1,'rgba(246,29,54,'+(a*.63)+')')
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
      ctx.save();ctx.translate(cx,cy);ctx.rotate(p.hurtAngle-p.yaw)
      ctx.strokeStyle='#ff5045';ctx.lineWidth=6;ctx.globalAlpha=a;ctx.beginPath()
      ctx.arc(0,0,68*b,-1.95,-1.2);ctx.stroke();ctx.restore()
    }
    if(p.hit>0){
      ctx.save();ctx.translate(cx,cy);ctx.rotate(PI/4)
      ctx.fillStyle=p.crit?'#ff5743':'#fffce1'
      for(let i=0;i<4;i++){
        ctx.rotate(PI/2);ctx.fillRect(12,-1.65,8,3.3)
      }
      ctx.restore()
    }
    if(!scope)this.drawCompass(sim)
    if(ready)return
    const mark=({at:obj,x,y,label,vertical,side,distance:d,edge})=>{
      const col=label==='H'?'#6affcc':label==='+'?color.cyan:color.gold
      const size=edge?9*b:12*b
      ctx.save();ctx.translate(x,y);ctx.rotate(PI/4)
      ctx.fillStyle=black;ctx.fillRect(-size-2,-size-2,size*2+4,size*2+4)
      ctx.fillStyle=col;ctx.fillRect(-size,-size,size*2,size*2);ctx.restore()
      ctx.save();ctx.font=Math.round(17*b)+'px Pixel';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillStyle=black;ctx.fillText(label,x,y+1);ctx.restore()
      const arrow=(X,Y,angle)=>{
        ctx.save();ctx.translate(X,Y);ctx.rotate(angle)
        ctx.beginPath()
        ctx.moveTo(0,-5*b);ctx.lineTo(6*b,2*b);ctx.lineTo(-6*b,2*b);ctx.closePath()
        ctx.strokeStyle=black;ctx.lineWidth=3;ctx.stroke()
        ctx.fillStyle=col;ctx.fill();ctx.restore()
      }
      if(edge)arrow(x+side*19*b,y,side*PI/2)
      if(vertical)arrow(x+(edge?-side*19:24)*b,y,vertical===1?0:PI)
      if(!edge)this.text(d+'m',x,y+26*b,color.white,16)
      if(obj.hp>0&&obj.hp<obj.max&&!edge){
        ctx.fillStyle=black;ctx.fillRect(x-24,y-24,48,6);ctx.fillStyle=col;ctx.fillRect(x-23,y-23,46*obj.hp/obj.max,4)
      }
    }
    if(!scope){
      for(const tag of markerLayout(sim,(at,offset)=>v.project(at,offset),w,h,b))mark(tag)
    }
    if(sim.wave.boss){
      const e=sim.units.find(isTitan)
      if(e){
        const k=TITANS[e.titan],c='#'+k.tint.toString(16),width=Math.min(435*b,w*.45),left=cx-width/2
        const top=Math.round((h<460?48:59)*b)
        ctx.fillStyle='#080e20dc';ctx.fillRect(left-7,top-2,width+14,41*b)
        ctx.fillStyle='#3d3751';ctx.fillRect(left,top+24*b,width,8*b)
        ctx.fillStyle=c;ctx.fillRect(left,top+24*b,width*e.hp/e.max,8*b)
        ctx.fillStyle='#fff5d9';ctx.fillRect(left,top+24*b,width*e.hp/e.max,2*b)
        for(let j=1;j<10;j++){ctx.fillStyle='#080e20';ctx.fillRect(left+width*j/10,top+24*b,2,8*b)}
        this.text(k.name+(e.rage?' · 过载':'')+'   '+Math.ceil(100*e.hp/e.max)+'%',cx,top+12*b,color.white,18)
        if(e.state==='windup'){
          this.text(k.skills[e.skill],cx,top+58*b,color.gold,21)
          ctx.fillStyle='#ffb83e';ctx.fillRect(cx-width*.32,top+72*b,width*.64*phase(e),3*b)
        }
        const a=Math.atan2(e.x-p.x,p.z-e.z)-p.yaw
        if(Math.abs(Math.sin(a/2))>.38)this.text(Math.sin(a)>0?'▶':'◀',cx+Math.sign(Math.sin(a))*(width*.5+18),top+16*b,c,21)
      }
    }
    for(const e of sim.units){
      if(isTitan(e)||e.hurt<=0||e.hp<=0)continue
      const q=v.project(e,KINDS[e.kind].reach+.29)
      if(!q.visible)continue
      const d=dist(p,e)
      if(d>45)continue
      const m=clamp(620/(d+2),22,73)*b
      ctx.fillStyle=black;ctx.fillRect(q.x-m/2-1,q.y-1,m+2,6);ctx.fillStyle='#ff5742';ctx.fillRect(q.x-m/2,q.y,m*e.hp/e.max,4)
    }
    this.float=this.float.filter(o=>t-o.start<.66)
    for(const f of this.float){
      const a=v.project(f.at),u=(t-f.start)/.66
      if(!a.visible)continue
      this.text(f.damage,a.x+f.dx,a.y-28-51*u,f.critical?'#ffcf45':'#fff7d4',f.critical?22:17,clamp((1-u)*3,0,1),true)
    }
    this.frags=this.frags.filter(o=>t-o.start<1.75)
    this.frags.forEach((e,i)=>{
      this.text((e.critical?'暴击  ':'')+e.name+'  +'+(e.n||2)+(e.streak>=2?'    ×'+e.streak:''),cx,h*.68+i*23*b,e.critical?color.gold:color.white,20,clamp((1.75-t+e.start)*3,0,1))
    })
    if(p.reload>0){
      const width=Math.round(100*b)
      ctx.fillStyle=black;ctx.fillRect(cx-width/2-1,cy+41,width+2,6)
      ctx.fillStyle=color.gold;ctx.fillRect(cx-width/2,cy+42,width*(1-p.reload/p.reloadTotal),4)
    }
  }
  syncIcons(){
    const muted=this.app.settings.volume===0
    for(const i of [6,7]){
      const btn=this.slots[i]
      if(!btn)continue
      const label=keyName('Digit'+(i+1),this.app.settings)
      btn.querySelector('span').textContent=label
      btn.title=label+'  '+GEAR[HOTBAR[i]].name
    }
    for(const [action,code,label] of [['map','KeyM','战术地图'],['upgrades','KeyU','强化装备'],['heal','KeyH','修复包'],
      ['ball','KeyG','快速投雷'],['dash','KeyQ','闪避'],['materials','KeyE','选择建材'],['brush','KeyY','切换笔刷'],['copy','KeyN','蓝图取点']]){
      const btn=$('hud').querySelector('[data-do="'+action+'"]')
      const title=keyName(code,this.app.settings)
      btn.querySelector('kbd').textContent=title
      btn.title=label+' '+title
      btn.setAttribute('aria-label',btn.title)
    }
    const full=this.app.desktop?this.app.desktopFull:!!document.fullscreenElement
    const sound=document.querySelector('#actions [data-do="audio"]')
    sound.querySelector('img').src=iconUrl(muted?'muted':'sound')
    sound.setAttribute('aria-pressed',String(!muted))
    const fs=document.querySelector('#actions [data-do="fullscreen"]')
    fs.querySelector('img').src=iconUrl(full?'exitFull':'full')
    fs.title=full?'退出全屏':'全屏'
  }
  update(){
    const {sim,state,screen}=this.app,ready=state==='ready',p=sim.p
    const show=(!screen||ready)&&!['down','won','dead'].includes(sim.status)
    $('hud').hidden=!show
    $('intro').hidden=!ready||!!screen
    $('touch').hidden=!this.app.touch||state!=='playing'||!!screen
    $('coach').hidden=!!screen||ready
    $('overlay').hidden=!show
    if(this.alertTime&&performance.now()>this.alertTime){$('alert').hidden=true;this.alertTime=0}
    if(!show)return
    this.modeInfo(sim)
    this.vitals(sim)
    this.overlayEffects(sim,ready)
    const now=sim.time
    this.toasts=this.toasts.filter(t=>now-t.start<2.45)
    const list=this.toasts.map(t=>t.msg).join('|')
    if(list!==this.lastToast){
      $('toastQueue').replaceChildren()
      for(const t of this.toasts){
        const el=document.createElement('span')
        el.textContent=t.msg;el.style.color=color[t.color]||color.white
        $('toastQueue').append(el)
      }
      this.lastToast=list
    }
    if(this.message&&now-this.message.start>2.68){this.message=null;$('banner').hidden=true}
    if(ready)return
    let context=''
    const key=k=>keyName(k,this.app.settings)
    if(p.slot===6&&this.app.settings.hints&&!sim.inspect&&!sim.slash&&!sim.wave.boss)context=this.app.touch?'瞄准键重击 · 换能键检视':'右键重击  ·  '+key('KeyF')+' 检视  ·  '+key('KeyO')+' 换款'
    else if(p.slot===5&&sim.copyFrom){
      const {w,h,d,ok}=sim.copyBounds()
      context=w+'×'+h+'×'+d+(ok?'  选另一角':'  超出选区限制')
    }else if(p.slot===5&&sim.stamping){
      context=sim.blueprint.cells.length+' 块  ·  '+(this.app.touch?'换能键':key('KeyR'))+' 旋转'
    }else if(p.slot===4||p.slot===5){
      const h=sim.trace(sim.eye,sim.aimDir,sim.sandbox?16:p.slot===4?6.5:8)
      if(h?.block)context=BLOCKS[h.block.tile][0]
    }else if(!p.reload&&sim.gear.mag&&p.ammo[p.slot]===0)context=p.stock[p.slot]>0?key('KeyR')+'  换能':'储备耗尽'
    if(sim.mode===0&&!sim.extraction&&this.app.settings.hints&&!p.reload&&p.slot!==5){
      const block=sim.w.trace(sim.eye,sim.aimDir,12)
      const base=block&&sim.targets.find(b=>b.hp>0&&block.y===b.y-1&&Math.abs(block.x+.5-b.x)<=1&&Math.abs(block.z+.5-b.z)<=1)
      if(base)context=base.label+' 信标底座  ·  剩余 '+sim.foundation(base)+' 块支撑'
    }
    if(!context&&sim.sandbox&&sim.region===5&&this.app.settings.hints&&sim.time<14&&p.slot<4&&
      sim.w.trace(sim.eye,sim.aimDir,30)?.tile===B.charge){
      context=this.app.touch?'点开火键引爆能量罐':'左键引爆能量罐'
    }
    if(!context&&sim.w.ladder(p)&&!p.fly)context=p.climbing?'攀爬中':this.app.touch?'向前攀爬':'面向梯子按 '+key('KeyW')+' 攀爬'
    if(!context&&this.app.settings.hints&&p.onGround&&!p.fly&&p.slot<4&&Math.hypot(p.vx,p.vz)>3.2&&
      sim.w.get(Math.floor(p.x),Math.floor(p.y-.03),Math.floor(p.z))===B.frozen){
      context=this.app.touch?'冰面滑行  ·  按住下蹲减速':'冰面滑行  ·  按住 '+key('KeyC')+' 减速'
    }
    if(!context&&p.hp<35&&p.heal)context=(this.app.touch?'':key('KeyH')+'  ')+'使用修复包'
    $('context').hidden=!context
    write('context',context)
    const guide=$('coach')
    const msg=this.app.touch?'':this.app.dragLook?'按住拖动转向   ·   方向键微调   ·   回车射击':
      sim.time<7&&this.app.settings.hints?(sim.sandbox?key('KeyV')+' 飞行   ·   '+key('KeyB')+' 建造   ·   '+key('KeyK')+' 蓝图库   ·   '+key('KeyT')+' 召唤守卫':
      movementLabel(this.app.settings)+' 移动   ·   '+key('ShiftLeft')+' 疾跑   ·   右键瞄准   ·   '+key('KeyB')+' 建造   ·   Esc 暂停'):''
    if(this.lastCoach!==msg){guide.textContent=msg;this.lastCoach=msg}
    guide.hidden=!msg||!!screen||p.slot>=5||p.aim
  }
}

