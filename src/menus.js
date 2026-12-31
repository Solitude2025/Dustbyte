import {fields,levels,options} from './lighting-options.js'
import {TITANS} from './titans.js'
import {BLADES,ACTIONS,MODES,TRAITS,LEVELS,REGIONS,point,clamp,keyName,movementLabel,ARENAS,BUILD_MAPS} from './core.js'
import {B,BLOCKS,W,D} from './world.js'
import {icon} from './icons.js'
import {button,timer} from './hud.js'
import {css,GRID} from './textures.js'
import {slots,manualSlots,storeImport,read,records,savePrefs,importSave,plans,importPlan} from './storage.js'
import {templates,thumbnail} from './plans.js'
import {ROLES,FORCES,BADGES,badgeColor,moveSite,missionIssue} from './mission.js'
import {MAX_RANK,REBUILD,rankCost,rankChange,rankText} from './progression.js'
import {sprintLabel} from './controls.js'

const $=id=>document.getElementById(id)
const btn=(action,txt,glyph='',extra='')=>'<button type="button" class="action '+extra+'" data-do="'+action+'">'+(glyph?icon(glyph):'')+'<span>'+txt+'</span></button>'
const primary=(action,txt,glyph='play')=>btn(action,txt,glyph,'go')
const row=(left,content)=>'<div class="setting-row"><span>'+left+'</span>'+content+'</div>'
const fmtTime=ts=>new Date(ts).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
const families=[
  ['全部',[]],
  ['建筑',[B.plank,B.wall,B.steel,B.glass,B.brick,B.slab,B.grate,B.trim,B.asphalt,B.pale,B.carbon,B.panel,B.moss,B.ivy,B.slate,B.limestone,B.roof]],
  ['地形',[B.sand,B.dirt,B.red,B.mesa,B.brown,B.basalt,B.grass,B.coral,B.amethyst,B.lawn,B.wood,B.cactus,B.leaf,B.petal,B.crown,B.bark,B.snow,B.spruce]],
  ['装饰',[B.cyan,B.yellow,B.white,B.rust,B.crate,B.hazard,B.carpet,B.blue,B.teal,B.gold,B.jade]],
  ['功能',[B.lamp,B.charge,B.signal,B.ore,B.ice,B.rune,B.spring,B.frozen]]
]
function modeLine(m){
  return m.mode===0?'信标 '+m.count+'/3':m.mode===1?'第 '+m.wave+' 波':'建造 '+m.built+' 块'
}

export class Menus{
  constructor(app){
    this.app=app;this.root=$('screens')
    this.focus=null;this.capture=null;this.tab='play'
    this.selection={mode:0,region:0,difficulty:1}
    this.parent='';this.previous='';this.confirm=null
    this.root.addEventListener('input',e=>this.change(e.target))
    this.root.addEventListener('change',async e=>{
      if(e.target.dataset?.pref==='weather'&&this.refreshLevel){
        this.refreshLevel=false;this.draw();return
      }
      if(e.target.id==='import-plan'&&e.target.files.length){
        const file=e.target.files[0];e.target.value=''
        try{
          const plan=await importPlan(file)
          if(app.screen!=='plans'||!app.sim.sandbox)return
          this.ask('导入蓝图','共 '+plan.cells.length+' 块，尺寸为 '+plan.w+' × '+plan.h+' × '+plan.d+'。导入后会替换当前蓝图，收藏的建筑会保留。','使用蓝图',()=>app.usePlan(plan))
        }catch{app.hud.notify('无法读取蓝图，请选择导出的蓝图文件')}
        return
      }
      if(e.target.id!=='import-save'||!e.target.files.length)return
      const file=e.target.files[0];e.target.value=''
      try{
        const game=await importSave(file)
        if(app.screen!=='saves')return
        this.pendingSave=game
        const free=manualSlots.find(key=>!read(key))
        if(free)this.chooseSlot(free)
        else this.draw()
      }catch{app.hud.notify('文件损坏或与当前版本不兼容，原进度已保留')}
    })
    this.root.addEventListener('click',e=>{
      if(e.target.id==='chart'||e.target.id==='layoutMap'){
        const a=e.target.getBoundingClientRect(),sim=app.sim
        const {W,D}=sim.w
        const x=clamp((e.clientX-a.left)*W/a.width,0,W-.001),z=clamp((e.clientY-a.top)*D/a.height,0,D-.001)
        if(e.target.id==='layoutMap')return this.positionSite(x,z)
        sim.waypoint=point(x,sim.w.top(x,z)+1,z)
        this.drawMap();app.audio.effect('ping')
      }
    })
  }
  chooseSlot(key){
    const game=this.pendingSave
    if(!game||!manualSlots.includes(key))return
    const expected=read(key)
    this.ask((expected?'替换':'导入至')+'手动存档 '+key.slice(-1),REGIONS[game.region]+'　'+MODES[game.mode].name+'　'+timer(game.time),
      expected?'替换并继续':'导入并继续',()=>{
        const result=storeImport(game,key,expected)
        this.pendingSave=null
        if(!result){
          this.open('saves',this.prevParent)
          this.app.hud.notify('未能写入，原存档已保留')
          return
        }
        this.app.restore(game,key)
        if(result==='temporary')this.app.hud.notify('存储空间不足，导入的存档仅本次有效')
      })
  }
  open(name,from=null){
    const a=this.app
    if(name==='mode'&&from!=='confirm'){
      this.selection={mode:a.sim.mode,region:a.sim.region,difficulty:a.sim.difficulty}
    }
    if(name==='settings'&&a.screen!=='settings')this.tab='play'
    if(name==='materials')this.family=0
    if(name==='upgrades')this.batch=1
    if(a.state==='playing')a.pause(false)
    if(!a.screen)this.focus=document.activeElement
    this.capture=null
    this.parent=from??(a.state==='ready'?'':a.screen==='pause'?'pause':'game')
    a.screen=name
    a.classes();this.draw()
  }
  close(){
    const a=this.app,prev=this.parent
    if(a.screen==='result')return
    if(this.capture){this.capture=null;this.draw();return}
    if(a.screen==='saves'&&this.pendingSave){this.pendingSave=null;this.draw();return}
    if(a.screen==='confirm'){
      this.pendingSave=null
      this.confirm=null
      if(this.previous==='result')return this.open('result','')
      a.screen=this.previous;this.parent=this.prevParent
      if(a.screen){this.draw();return}
    }
    if(a.screen==='drills'){a.screen='mode';this.parent=a.state==='ready'?'':'pause';this.draw();return}
    if(prev==='mode'&&a.screen!=='mode')return this.open('mode',a.state==='ready'?'':'pause')
    if(prev==='materials'&&a.screen!=='materials')return this.open('materials',this.inventoryParent)
    if(prev==='trial'&&a.screen==='mission')return this.open('trial','pause')
    if(prev==='pause'&&a.screen!=='pause')return this.open('pause','game')
    if(a.state!=='ready')return a.play()
    a.screen='';this.hide();a.classes()
    if(this.focus&&document.contains(this.focus))this.focus.focus({preventScroll:true})
  }
  hide(){
    this.pendingSave=null;this.capture=null;this.root.hidden=true;this.root.replaceChildren()
    document.activeElement?.blur()
  }
  ask(title,detail,label,fn){
    this.confirm={title,detail,label,fn}
    this.previous=this.app.screen;this.prevParent=this.parent
    this.open('confirm',this.parent)
  }
  frame(title,html,foot='',cls='',canClose=true){
    const owner=this.app.screen+(this.app.screen==='settings'?this.tab:'')
    const active=document.activeElement
    const action=this.root.contains(active)&&this.app.screen===this.lastScreen?active.dataset.do:null
    this.lastScreen=this.app.screen
    const scroll=owner===this.lastOwner?this.root.querySelector('.menu-inner')?.scrollTop||0:0
    this.lastOwner=owner
    const panel='<section id="dialog" role="dialog" aria-modal="true" aria-label="'+title+'" class="'+cls+'">'+
      '<div class="menu-title"><h1>'+title+'</h1>'+(canClose?button('back','close','关闭  Esc'):'')+'</div>'+
      '<div class="menu-inner">'+html+'</div>'+(foot?'<footer>'+foot+'</footer>':'')+'</section>'
    this.root.innerHTML=panel;this.root.hidden=false
    if(scroll)this.root.querySelector('.menu-inner').scrollTop=scroll
    const retained=action&&this.root.querySelector('[data-do="'+action+'"]:not(:disabled)')
    const first=retained||this.root.querySelector('button.go:not([disabled])')||this.root.querySelector('button')
    first?.focus({preventScroll:true})
  }
  draw(){
    const a=this.app,sim=a.sim,p=sim.p,screen=a.screen
    switch(screen){
      case 'pause':{
        const current=REGIONS[sim.region]+'　'+(sim.drill!==undefined?'首领演练':sim.trial?sim.mode===0?'自定义突袭':'沙盒试战':MODES[sim.mode].name)+'　'+timer(sim.time)
        this.frame('游戏暂停',
          '<div class="summary">'+current+'</div><div class="pause-menu">'+
          primary('resume','继续游戏')+
          '<div class="pair">'+btn('map','战术地图','map')+btn('upgrades','装备强化','crystal')+'</div>'+
          '<div class="pair">'+btn('materials','建造材料','cube')+(sim.trial?btn('resetPosition','返回出生点','pin'):btn('saves','存档管理','save'))+'</div>'+
          '<div class="pair">'+btn('help','操作指南','help')+btn('settings','游戏设置','gear')+'</div>'+
          (sim.drill!==undefined?btn('home','退出演练，返回起始界面','back'):sim.trial?btn('leaveTrial','结束试战，返回沙盒','back'):
          '<div class="pair">'+btn('mode','新游戏','flag')+btn('resetPosition','返回出生点','pin')+'</div>'+
          (sim.sandbox?btn('trial','在此地图试战','wave','accent'):'')+btn('home','保存并返回起始界面','back'))+
          (a.desktop?'<div class="pair">'+btn('fullscreen','切换全屏','full')+btn('quit','退出游戏','close')+'</div>':'')+'</div>',
          '<div class="fine">'+(sim.drill!==undefined?'独立演练 · 不写入存档':sim.trial?'试战中的改动不会写入沙盒':a.saved?'已自动保存':'仅本次有效，请在存档管理中导出')+'</div>','small')
        break
      }
      case 'drills':{
        const cards=TITANS.map((k,i)=>'<button class="mode-card" data-do="practice-'+i+'">'+icon(['nova','rail','orb'][i])+'<div><b>'+k.name+'</b><p>'+k.skills.join('　/　')+'</p></div>'+icon('play')+'</button>').join('')
        this.frame('首领演练','<div class="summary">'+REGIONS[this.selection.region]+'　·　'+LEVELS[this.selection.difficulty]+'　·　第 '+REBUILD+' 波</div><p>演练使用预设强化，进度不写入存档。</p><div class="mode-cards">'+cards+'</div>',btn('back','返回','back')+'<p>打击头部核心 · 半血后提速</p>','medium')
        break
      }
      case 'trial':{
        const levels=LEVELS.map((n,i)=>'<button data-do="trialDiff-'+i+'" class="'+(i===this.trialDifficulty?'chosen':'')+'" aria-pressed="'+(i===this.trialDifficulty)+'">'+n+'</button>').join('')
        this.frame('沙盒试战','<div class="summary">'+REGIONS[sim.region]+'　·　无尽生存</div><p>从当前位置出发，使用初始装备。试战不会改动沙盒。</p><h2>难度</h2><div class="switcher">'+levels+'</div>'+
          '<div class="mission-link">'+btn('mission','自定义信标突袭','beacon','accent')+'<p>可调整出生点、信标和撤离点。</p></div>',btn('back','返回','back')+primary('launchTrial','开始试战'),'small')
        break
      }
      case 'mission':this.missionEditor();break
      case 'settings':this.settings();break
      case 'mode':this.modes();break
      case 'map':{
        const info='<div class="map-row"><canvas id="chart" width="512" height="512" aria-label="地图，点击放置标记"></canvas>'+
          '<div class="legend"><h2>'+REGIONS[sim.region]+'</h2><div class="summary">'+(sim.trial?'沙盒试战':MODES[sim.mode].name)+(sim.sandbox?'':'　'+LEVELS[sim.difficulty])+'</div>'+
          '<p>'+(sim.trial&&sim.mode===0?'摧毁三座信标，前往自定的 H 撤离点。':MODES[sim.mode].desc)+'</p><div class="keys">'+
          [['#68fbe3','你的位置'],['#ff5350','机械守卫'],['#ffca54','信标 / 补给'],['#85eeff','自定标记']].map(([c,n])=>'<span><i style="background:'+c+'"></i>'+n+'</span>').join('')+'</div>'+
          '<div id="coordinate"></div><p>点击地图放置标记</p>'+btn('clearPin','清除标记')+'</div></div>'
        this.frame('战术地图',info,btn('back','返回','back')+primary(a.state==='ready'?'start':'resume',a.state==='ready'?'进入战场':'继续游戏'),'wide')
        this.drawMap()
        break
      }
      case 'upgrades':{
        const list=TRAITS.map((g,i)=>{
          const v=p.mods[i],{count,next,cost}=sim.quote(i,this.batch)
          const full=v===MAX_RANK
          const gain=full?rankText(i,v):rankChange(i,v,count?next:v+1)
          const price=full?'已满级':sim.sandbox?'免费':icon('crystal')+(cost||rankCost(v))
          return '<button class="upgrade" data-do="up-'+i+'" '+(!count?'disabled':'')+'>'+
            icon(g.icon)+'<div><b>'+g.name+' <em>Lv.'+v+'</em></b><p>'+g.desc+' '+gain+'</p></div><div class="purchase">'+
            (count?'<strong>+'+count+' 级</strong>':'')+'<div class="price">'+price+'</div></div></button>'
        }).join('')
        const buttons=[1,10,100,MAX_RANK].map(n=>'<button data-do="batch-'+n+'" class="'+(this.batch===n?'chosen':'')+'" aria-pressed="'+(this.batch===n)+'">'+(n===MAX_RANK?'最大':'×'+n)+'</button>').join('')
        const w=sim.wave,scale=sim.waveScale
        const info=sim.mode===1&&w.number?'第 '+w.number+' 波　守卫生命 ×'+scale.hp.toFixed(2)+'　攻击 ×'+scale.attack.toFixed(2)+'　'+(w.rebuild?'阵列充能中':'第 '+(w.number+REBUILD-w.number%REBUILD)+' 波后重构'):''
        this.frame('装备强化','<div class="readout"><span>'+icon('crystal')+' 晶片 '+(sim.sandbox?'∞':p.shards)+'</span><div class="switcher">'+buttons+'</div></div><div class="upgrades">'+list+'</div>'+(info?'<p class="intel">'+info+'</p>':''),btn('back','返回','back')+'<p>上限 '+MAX_RANK+' 级 · 按余额购买</p>','medium forge')
        break
      }
      case 'materials':{
        const filter=this.family||0,available=sim.available
        const tabs=sim.sandbox?'<div class="switcher family">'+families.map(([title],k)=>'<button data-do="family-'+k+'" class="'+(filter===k?'chosen':'')+'" aria-pressed="'+(filter===k)+'">'+title+'</button>').join('')+'</div>':''
        // The inventory samples the same undamaged faces as the world mesh.
        this.atlasURL??=a.view.pal?.tex.image.toDataURL()
        const cells=available.map((t,i)=>{
          if(filter&&!families[filter][1].includes(t))return ''
          const pos=(t-1)*6,step=100/(GRID-1)
          const style='background-color:'+css(BLOCKS[t][1])+';background-position:'+(pos%GRID)*step+'% '+Math.floor(pos/GRID)*step+'%'
          return '<button data-do="mat-'+i+'" class="material '+(p.material===i?'chosen':'')+'" aria-pressed="'+(p.material===i)+'"><i style="'+style+'"></i><span>'+BLOCKS[t][0]+'</span></button>'
        }).join('')
        this.frame('建造材料','<div class="readout"><span>可用方块 '+(sim.sandbox?'∞':p.blocks)+'</span></div>'+tabs+'<div class="materials">'+cells+'</div>',
          (sim.sandbox?btn('plans','蓝图库','cube','accent'):'')+btn('back','返回','back'),'wide inventory')
        const grid=this.root.querySelector('.materials')
        if(this.atlasURL)grid.style.setProperty('--tiles','url("'+this.atlasURL+'")')
        grid.style.setProperty('--texture-size',GRID*100+'%')
        this.root.querySelector('.menu-inner').scrollTop=0
        break
      }
      case 'plans':this.drawPlans();break
      case 'saves':this.saves();break
      case 'confirm':{
        const c=this.confirm
        this.frame(c.title,'<p class="confirm-text">'+c.detail+'</p>',btn('back','取消')+primary('confirm',c.label,''),'small')
        break
      }
      case 'help':this.help();break
      case 'result':{
        const won=sim.status==='won',down=sim.status==='down',stats=sim.stats
        if(sim.drill!==undefined){
          this.frame(won?'首领击破':'演练结束','<div class="summary">'+TITANS[sim.drill].name+'　·　'+timer(sim.time)+'</div><p>原有游戏进度已保留。</p>',btn('home','返回起始界面')+primary('retryBoss','再次演练'),'medium',false)
          break
        }
        const title=won?'撤离成功':down?'机体离线':sim.trial?'试战结束':sim.mode===1?'防线失守':'行动结束'
        const scores=[['用时',timer(sim.time)],['击毁守卫',stats.kills],['命中率',stats.shots?Math.round(100*stats.hits/stats.shots)+'%':'—'],['摧毁方块',stats.broken],['搭建方块',stats.built],[sim.mode===0?'摧毁信标':'坚持波次',sim.mode===0?sim.count+' / 3':sim.wave.number]]
        const text=won?'三个信标已关闭，你已抵达撤离点。':down?'还可重返战场 '+sim.respawns+' 次，地图和任务进度会保留。':'本次行动已结束。'
        const rec=records(sim.mode)
        const best=sim.trial?'沙盒地图已保留':sim.mode===1?'最高波次 '+(rec.wave||0):rec.time?'最快撤离 '+timer(rec.time):'最高击毁 '+(rec.kills||0)
        this.frame(title,'<div class="summary">'+REGIONS[sim.region]+'　'+MODES[sim.mode].name+'　'+LEVELS[sim.difficulty]+'</div><p>'+text+'</p><div class="scores">'+scores.map(([n,v])=>'<div><span>'+n+'</span><b>'+v+'</b></div>').join('')+'</div><p>'+best+'</p>',
          (sim.trial?btn('returnToBuild','返回沙盒'):btn('home','返回起始界面'))+(down?primary('revive','重返战场'):primary('again','再来一局')),'result medium',false)
        break
      }
    }
  }
  missionEditor(){
    const g=this.app.sim,m=g.mission,issue=missionIssue(g)
    const pick=(options,action,active)=>'<div class="switcher">'+options.map((name,i)=>
      '<button data-do="'+action+'-'+i+'" class="'+(i===active?'chosen':'')+'" aria-pressed="'+(i===active)+'">'+name+'</button>').join('')+'</div>'
    const buttons=m.sites.map((p,i)=>'<button data-do="site-'+i+'" aria-pressed="'+(i===this.site)+'" class="site '+(i===this.site?'chosen':'')+'">'+
      '<b style="color:'+badgeColor(i)+'">'+BADGES[i]+'</b><span>'+ROLES[i]+'</span><small>'+Math.floor(p.x)+' / '+p.y+' / '+Math.floor(p.z)+'</small></button>').join('')
    const sidebar='<div class="sites"><div class="summary">点位 <small>X / Y / Z</small></div>'+buttons+
      btn('siteHere','使用脚下位置','pin','accent')+'<h2>守卫</h2>'+pick(FORCES,'guards',m.guards)+'<h2>难度</h2>'+pick(LEVELS,'trialDiff',this.trialDifficulty)+'</div>'
    const chart='<div><canvas id="layoutMap" width="512" height="512" aria-label="点击地图移动选中点位"></canvas>'+
      '<p class="'+(issue?'issue':'')+'">'+(issue||'选中点位，点击地图放在最上层。地下点位可使用脚下位置。')+'</p></div>'
    this.frame('自定义信标突袭','<div class="mission-layout">'+chart+sidebar+'</div>',
      btn('back','返回','back')+btn('resetSites','重置布局','reset')+primary('launchMission','突袭试战'),'wide mission-editor')
    this.root.querySelector('[data-do="launchMission"]').disabled=!!issue
    this.drawMissionMap()
  }
  drawMissionMap(){
    this.app.hud.radar.draw($('layoutMap'),this.app.sim,true,this.site)
  }
  positionSite(x,z,foot=false){
    const error=moveSite(this.app.sim,this.site,x,z,foot)
    if(error){this.app.hud.notify(error);return}
    this.app.audio.effect('ping')
    this.app.saveNow();this.draw()
  }
  drawPlans(){
    const current=this.app.sim.blueprint
    this.books=plans()
    this.designs=[...templates.map(t=>t.plan),...this.books.map(s=>s.plan),current]
    const art=b=>'<img src="'+thumbnail(b)+'" alt="">'
    const dim=b=>b.w+'×'+b.h+'×'+b.d+' · '+b.cells.length+' 块'
    const stock=templates.map(({name,plan},i)=>'<button class="design" data-do="applyPlan-'+i+'">'+art(plan)+'<b>'+name+'</b><small>'+dim(plan)+'</small></button>').join('')
    const mine=this.books.map(({plan:b,temporary},i)=>{
      const status=b?(temporary?'仅本次有效':dim(b)):'空位置'
      const label='收藏 '+(i+1)
      return '<div class="bookmark"><button class="design" data-do="applyPlan-'+(i+4)+'" '+(b?'':'disabled')+'>'+
        (b?art(b):'<i>＋</i>')+'<b>'+label+'</b><small>'+status+'</small></button>'+
        '<button class="keep" data-do="keepPlan-'+i+'" '+(current?'':'disabled')+'>'+(b?'替换':'存入当前蓝图')+'</button></div>'
    }).join('')
    const active=current?'<div class="current">'+art(current)+'<div><b>当前蓝图</b><small>'+dim(current)+'</small></div>'+btn('applyPlan-8','使用','','accent')+btn('exportPlan','导出')+'</div>':
      ''
    this.frame('蓝图库',active+
      '<input type="file" id="import-plan" accept=".json,application/json" hidden>'+
      '<h2>预制建筑</h2><div class="designs">'+stock+'</div><h2>跨地图收藏</h2><div class="designs">'+mine+'</div>',
      btn('back','返回','back')+btn('importPlan','导入蓝图','save','accent'),'wide library')
  }
  saves(){
    const {app:a}=this,active=a.state!=='ready'
    const replace=!!this.pendingSave
    const list=slots().map(({key,meta,temporary,occupied})=>{
      const auto=key.startsWith('auto'),manual=key.startsWith('slot')
      if(replace&&!manual)return ''
      if(!meta&&!occupied){
        if(!manual)return ''
        if(!active&&!replace)return '<div class="save empty"><b>手动存档 '+key.slice(-1)+'</b><span>空</span></div>'
        return '<button class="save empty" data-do="'+(replace?'replace-':'save-')+key+'"><b>手动存档 '+key.slice(-1)+'</b><span>'+(replace?'导入到这里':'保存到这里')+'</span></button>'
      }
      const title=manual?'手动存档 '+key.slice(-1):auto?(meta?MODES[meta.mode].name:'未知模式')+' · 自动':'上一次进度'
      const desc=!meta?'存档信息异常':REGIONS[meta.region]+'　'+modeLine(meta)+'　'+timer(meta.time)
      const stamp=temporary?'仅本次有效，请导出':meta?fmtTime(meta.saved):''
      if(replace)return '<button type="button" class="save slot-choice" data-do="replace-'+key+'"><div><b>'+title+'</b><p>'+desc+'</p><small>'+stamp+'</small></div><span>替换</span></button>'
      return '<div class="save"><div><b>'+title+'</b><p>'+desc+'</p><small>'+stamp+'</small></div><div>'+
        (active&&manual?btn('save-'+key,'覆盖存档'):'')+
        btn('export-'+key,'导出')+btn('load-'+key,'读取','','accent')+'</div></div>'
    }).join('')
    if(replace)return this.frame('存档已满，选择要替换的存档','<div class="saves replace-list">'+list+'</div>',btn('back','取消'),'medium save-dialog')
    this.frame('存档管理','<input type="file" id="import-save" accept=".json,application/json" hidden><div class="saves">'+(list||'<p>暂无存档</p>')+'</div>',btn('back','返回','back')+btn('import','导入文件')+(active?btn('saveNow','立即保存','save','go'):''),'medium save-dialog')
  }
  drawMap(){
    const sim=this.app.sim,p=sim.p
    this.app.hud.radar.draw($('chart'),sim,true)
    $('coordinate').textContent='X '+Math.floor(p.x)+'   Y '+Math.floor(p.y)+'   Z '+Math.floor(p.z)
    const btn=this.root.querySelector('[data-do="clearPin"]')
    if(btn)btn.disabled=!sim.waypoint
  }
  modes(){
    const {mode,region,difficulty}=this.selection
    const cards=MODES.map((m,i)=>'<button class="mode-card '+(i===mode?'chosen':'')+'" aria-pressed="'+(i===mode)+'" data-do="modeSel-'+i+'">'+icon(m.icon)+'<div><b>'+m.name+'</b><p>'+m.desc+'</p></div>'+(mode===i?icon('check'):'')+'</button>').join('')
    const maps=(mode===2?BUILD_MAPS:ARENAS).map(i=>'<button class="region r'+i+(i===region?' chosen':'')+'" data-do="region-'+i+'" aria-pressed="'+(i===region)+'"><div style="--row:'+(i*100/(REGIONS.length-1))+'%"></div><span>'+REGIONS[i]+'</span></button>').join('')
    const levels=LEVELS.map((n,i)=>'<button data-do="diff-'+i+'" class="'+(i===difficulty?'chosen':'')+'" aria-pressed="'+(i===difficulty)+'">'+n+'</button>').join('')
    const best=records(mode),tag=mode===1?'最高 '+(best.wave||0)+' 波':mode===0&&best.time?'最快 '+timer(best.time):mode===2?'最多破坏 '+(best.broken||0):'最高击毁 '+(best.kills||0)
    this.frame('选择战场','<div class="choice-layout"><div class="mode-cards">'+cards+'</div>'+
      '<div class="choose-right"><h2>区域</h2><div class="regions">'+maps+'</div>'+
      (mode===2?'<p>'+(['自由飞行，拆掉哨站或改造整座峡谷。','沿货运轨道建桥，探索矿井和厂房。','夜间可开照明，沿晶石天桥穿过盆地。','用网格对齐建筑，试试蓝图库中的预制小屋。','穿过林间遗迹，用弹跳板登上神殿。','入场后直接开火，观察高架控制室坍塌。','沿冰渠滑过拱桥，在钟楼和红瓦屋顶之间跳跃。'][region])+'</p>':'<h2>难度</h2><div class="switcher">'+levels+'</div><p>'+(mode===0?'重返战场次数 '+[5,3,1][difficulty]:['守卫伤害较低','标准强度','守卫火力更强'][difficulty])+'</p>')+
      ((mode===1?best.wave:mode===2?best.broken:best.time||best.kills)?'<div class="record">'+tag+'</div>':'')+'</div></div>',
      btn('saves','存档管理','save')+(mode===1?btn('drills','首领演练','','accent'):'')+primary('new','开始游戏'),'wide')
  }
  help(){
    const s=this.app.settings
    const key=x=>keyName(s.bindings[x]||x)
    const list=[
      [movementLabel(s,' '),'移动'],['鼠标','转向'],['左键 / 右键','射击 / 瞄准'],['1 – 8 / 滚轮','切换装备'],
      [key('KeyR'),'换能 / 切换材料'],[key('KeyJ'),'近战破拆'],['3','切刀 · 移速 +18%'],['4','手雷 · 按住捏雷，松开投掷'],['左键 / 右键','持刀轻击 / 重击'],[key('KeyF'),'检视装备'],[key('KeyO'),'换刀型'],[key('KeyI'),'按住瞄准 / 回收'],
      [key('Space'),'跳跃 / 二段跳'],[sprintLabel(s),'持续疾跑'],[key('KeyC'),'下蹲 / 疾跑时滑铲'],[key('KeyQ'),'闪避'],
      [key('KeyG'),'快速投雷'],[key('KeyH'),'修复机体'],[key('KeyB'),'建造 / 返回'],['右键 / 左键','构筑器回收 / 放置'],
      [key('KeyM'),'战术地图'],[key('KeyZ'),'标记位置'],[key('KeyU'),'装备强化'],[key('KeyL'),'切换照明'],
      [key('KeyV'),'沙盒飞行'],[key('KeyT'),'召唤守卫'],[key('KeyE'),'建材选择'],[key('KeyY'),'沙盒笔刷'],
      [key('KeyN'),'蓝图取点 / 收起'],[key('KeyR'),'旋转蓝图'],[key('KeyK'),'蓝图库 / 跨地图收藏'],['Ctrl + Z / Y','沙盒撤销 / 重做'],[key('KeyX'),'上次装备'],['Esc / Tab','暂停'],['P','切换声音']
    ]
    const text=this.app.touch?'左侧摇杆移动，右侧滑动转向。持刀时再次点刀具换款，瞄准键重击，换能键检视。':'移动中点按 '+sprintLabel(s)+' 开始疾跑。保持任意方向键就能持续疾跑，松开全部方向键结束。'
    this.frame('操作指南','<p>'+text+'</p><div class="controls">'+list.map(([k,t])=>'<div><kbd>'+k+'</kbd><span>'+t+'</span></div>').join('')+'</div>'+
      '<div class="tips"><p>命中守卫头部或蜂鸟核心，伤害为基础值的 1.86 倍，普通命中为 0.96 倍。无尽生存每 '+REBUILD+' 波重构一次，随机出现一名首领。半血后攻击加速。地图恢复到开局布局，强化与波次保留。</p><p>打碎绿色物资箱获取补给，击中红色能量罐会引发连锁爆炸。拆空信标底部 3×3 格内的支撑也能摧毁信标。</p><p>选 5 使用离子长弓，6 使用熔核发射器，'+key('Digit7')+' 拆除方块，'+key('Digit8')+' 搭建掩体。按住 '+key('KeyC')+' 可钻过一格高的通道。飞行时用 '+key('Space')+' 上升、'+key('KeyC')+' 下降。</p><p>复制建筑时，选中两个对角。选区每边最多 24 格，体积最多 4096 格。</p><p>沙盒中暂停后选「在此地图试战」，可挑战生存波次，或自定义信标、守卫和撤离点。</p></div>',
      btn('settings','自定义按键','gear')+primary(this.app.state==='ready'?'start':'resume',this.app.state==='ready'?'进入战场':'继续游戏'),'wide')
  }
  settings(){
    const a=this.app,s=a.settings
    const tabs=[['play','游戏'],['sound','声音与画面'],['light','光影'],['blades','刀具'],['keys','按键']]
    const tabHTML='<div class="switcher tabs">'+tabs.map(([k,t])=>'<button aria-pressed="'+(this.tab===k)+'" data-do="tab-'+k+'" class="'+(this.tab===k?'chosen':'')+'">'+t+'</button>').join('')+'</div>'
    const slider=(name,key,lo=0,hi=100,value=s[key])=>row(name,'<div class="slider"><input aria-label="'+name+'" type="range" data-pref="'+key+'" value="'+value+'" min="'+lo+'" max="'+hi+'"><output>'+value+'</output></div>')
    const toggle=(name,key)=>'<button role="switch" aria-label="'+name+'" aria-checked="'+!!s[key]+'" class="setting-row switch-row" data-do="toggle-'+key+'"><span>'+name+'</span><i class="toggle"></i></button>'
    const select=(name,key,names)=>row(name,'<div class="switcher">'+names.map((n,i)=>'<button class="'+(i===s[key]?'chosen':'')+'" aria-pressed="'+(i===s[key])+'" data-do="pick-'+key+'-'+i+'">'+n+'</button>').join('')+'</div>')
    let contents=''
    if(this.tab==='play')contents=slider('视角灵敏度','sens',1)+slider('垂直视野','fov',55,100)+select('准星','cross',['白色','青绿','红点'])+
      (a.desktop?'':toggle('进入游戏时全屏','immersive'))+toggle('原始鼠标输入','rawMouse')+toggle('反转纵向视角','invert')+toggle('小地图','radar')+toggle('方向刻度','compass')+toggle('伤害数字','numbers')+toggle('操作提示','hints')+toggle('触屏控制','touch')
    if(this.tab==='blades')contents='<p class="blade-info"><span>轻击 98　重击 224</span><span>距离 3.85 格　移速 +18%</span></p><div class="blade-list">'+BLADES.map((k,i)=>
      '<button data-do="pick-blade-'+i+'" class="action '+(s.blade===i?'chosen':'')+'" aria-pressed="'+(s.blade===i)+'">'+icon('blade'+i,'blade-art')+'<span>'+k.name+'<small>'+k.move+'</small></span></button>').join('')+'</div>'
    if(this.tab==='sound')contents=slider('主音量','volume')+slider('背景音乐','music')+select('渲染清晰度','detail',['流畅','标准','精细'])+
      select('碎块物理','fragments',['关闭','精简','丰富'])+toggle('镜头晃动','shake')+toggle('帧率显示','fps')
    if(this.tab==='light'){
      contents='<div class="light-level">'+select('光影档位','lighting',levels)+'</div>'
      contents+=slider('场景细节','weather',0,100,options(s).weather)
      if(s.lighting===5)contents+=fields.filter(([k])=>k!=='weather').map(([key,label,limit])=>Array.isArray(limit)?
        select(label,key,limit):slider(label,key,0,limit||100)).join('')
    }
    if(this.tab==='keys'){
      contents='<p>选中操作后按新键。按键冲突时自动互换，Esc 取消。</p><div class="controls keys-edit">'+
        ACTIONS.map(([name,code])=>'<button class="'+(this.capture===code?'binding':'')+'" data-do="bind-'+code+'"><span>'+name+'</span><kbd>'+(this.capture===code?'按键…':keyName(s.bindings[code]||code))+'</kbd></button>').join('')+'</div>'
    }
    this.frame('游戏设置',tabHTML+'<div class="settings-body">'+contents+'</div>',btn('resetPrefs','恢复默认','reset')+primary('back','完成','check'),'medium settings')
  }
  bind(event){
    const code=event.code,s=this.app.settings
    event.preventDefault()
    if(code==='Escape'){this.capture=null;this.draw();return}
    if(/^(Digit[1-6]|F\d+|Tab|Enter|Arrow\w+|Meta\w+|KeyP|ContextMenu)$/.test(code)||!code){
      this.app.hud.notify('此键已用于系统或固定操作');return
    }
    const shared=ACTIONS.find(([,a])=>(s.bindings[a]||a)===code)
    if(shared)s.bindings[shared[1]]=s.bindings[this.capture]||this.capture
    s.bindings[this.capture]=code;this.capture=null
    savePrefs(s);this.app.hud.syncIcons();this.draw()
  }
  change(el){
    if(!el.dataset.pref)return
    const name=el.dataset.pref
    if(name==='weather'&&this.app.settings.lighting!==5){
      Object.assign(this.app.settings,options(this.app.settings),{lighting:5})
      this.refreshLevel=true
    }
    this.app.settings[name]=+el.value
    el.nextElementSibling.textContent=el.value
    this.app.applyPrefs(name)
  }
}

