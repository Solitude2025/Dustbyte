import {clamp,dist,TAU} from './core.js'

// Original procedural chiptune score and positional effects. No network, audio files
// or autoplay. The context starts on the first user gesture.
export class Sound {
  constructor(settings){
    this.settings=settings;this.ctx=null;this.master=null;this.last={};this.running=false
    this.step=0;this.next=0;this.voices=0
  }
  now(){return this.ctx.currentTime}
  unlock(){
    if(!this.ctx){
      try{
        const A=window.AudioContext||window.webkitAudioContext
        if(!A)return
        this.ctx=new A()
        const c=this.ctx,limiter=c.createDynamicsCompressor()
        limiter.threshold.value=-17;limiter.ratio.value=6
        this.master=c.createGain();this.music=c.createGain();this.sounds=c.createGain()
        this.sounds.gain.value=.73
        this.music.connect(this.master);this.sounds.connect(this.master)
        this.master.connect(limiter);limiter.connect(c.destination)
        this.noise=c.createBuffer(1,c.sampleRate*1.6,c.sampleRate)
        const a=this.noise.getChannelData(0)
        for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
        this.sync()
      }catch{this.ctx=null;return}
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
  }
  sync(){
    if(!this.ctx)return
    this.master.gain.setTargetAtTime(this.settings.volume/100,this.now(),.023)
    this.music.gain.setTargetAtTime(this.settings.music*.004*(this.running?1:0),this.now(),.046)
  }
  setPlaying(value){
    this.running=value
    if(value&&this.ctx)this.next=this.now()+.08
    this.sync()
  }
  route(node,vol,length,when,pan,bus=false,attack=.005){
    const c=this.ctx,g=c.createGain()
    g.gain.setValueAtTime(.0001,when)
    g.gain.exponentialRampToValueAtTime(Math.max(.0001,vol),when+attack)
    g.gain.exponentialRampToValueAtTime(.0001,when+length)
    node.connect(g)
    if(bus)g.connect(this.music)
    else if(Math.abs(pan)>.04&&c.createStereoPanner){
      const p=c.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(this.sounds)
    }else g.connect(this.sounds)
  }
  tone(start,end,len,vol,wave,when,pan=0,bus=false){
    if(this.voices>80||!this.ctx||vol<.0005)return
    const c=this.ctx,o=c.createOscillator()
    o.type=wave;o.frequency.setValueAtTime(start,when)
    o.frequency.exponentialRampToValueAtTime(Math.max(1,end),when+len)
    this.route(o,vol,len,when,pan,bus)
    this.voices++;o.onended=()=>this.voices--
    o.start(when);o.stop(when+len+.01)
  }
  noiseAt(hz,len,vol,when,pan=0,band='lowpass',bus=false){
    if(this.voices>80||!this.ctx||vol<.0005)return
    const c=this.ctx,o=c.createBufferSource(),f=c.createBiquadFilter()
    o.buffer=this.noise;f.type=band;f.frequency.value=hz;f.Q.value=.82
    o.connect(f);this.route(f,vol,len,when,pan,bus,.002)
    this.voices++;o.onended=()=>this.voices--
    o.start(when,Math.random()*.28);o.stop(when+len+.01)
  }
  effect(name,at=null,p=null){
    if(!this.ctx||!this.settings.volume)return
    const now=this.now()
    if(this.last[name]&&now-this.last[name]<(name==='step'?.104:.028))return
    this.last[name]=now
    let pan=0,amp=1
    if(at&&p){
      const d=dist(at,p)
      amp=clamp(1/(1+.082*Math.max(0,d-2)),.04,1)
      pan=clamp(((at.x-p.x)*Math.cos(p.yaw)+(at.z-p.z)*Math.sin(p.yaw))/(d+.2)*.81,-1,1)
    }
    const o=(a,b,l,v,w='triangle',delay=0)=>this.tone(a,b,l,v*amp,w,now+delay,pan)
    const n=(f,l,v,delay=0,band)=>this.noiseAt(f,l,v*amp,now+delay,pan,band)
    const chime=(notes,v=.21,l=.25)=>notes.forEach((a,i)=>o(a,a*.999,l,v,'sine',i*.078))
    switch(name){
      case 'pulse':o(183,48,.128,.54);o(1170,140,.11,.156,'square');n(5400,.059,.41);n(1260,.22,.35,.008);break
      case 'burst':o(143,22,.36,.95);n(5000,.17,.64);n(1170,.58,.82);n(2800,.16,.21,.11);o(517,202,.09,.12,'square',.26);break
      case 'rail':o(1600,220,.47,.25,'sawtooth');o(458,42,.27,.47);n(8600,.138,.64);o(998,172,.41,.13,'sine',.12);break
      case 'nova':n(1630,.53,.8);o(87,22,.47,.98);o(270,62,.48,.35,'square');o(146,764,.27,.14,'sine',.04);break
      case 'dig':n(1780,.15,.53);o(129+Math.random()*38,54,.144,.43);o(556,319,.063,.085,'square');break
      case 'break':n(740,.17,.51);n(3400,.104,.23,.041);o(173,47,.102,.29);break
      case 'glass':n(6320,.21,.4,0,'highpass');chime([1840,2190,1260,2450],.13,.29);break
      case 'place':o(295,141,.14,.38,'square');n(1330,.14,.32);o(540,440,.16,.19,'sine',.037);break
      case 'collapse':n(497,.86,.75);n(1360,.48,.45,.13);o(62,24,.64,.35);break
      case 'clank':o(627,517,.17,.088,'sine');o(1395,1137,.13,.037,'sine',.012);n(2710,.126,.25);o(201,83,.13,.15);break
      case 'tinkle':o(3256,3104,.105,.062,'sine');o(4602,4368,.091,.048,'sine',.043);n(6700,.05,.115,0,'highpass');break
      case 'splinter':n(1310,.135,.31);n(3850,.07,.14,.024);o(248,152,.076,.15);break
      case 'grit':n(730,.16,.24);n(2850,.085,.13,.04);o(124,57,.12,.19);break
      case 'rupture':o(116,34,.39,.64);n(4900,.19,.47);n(990,.48,.52,.03);o(1755,86,.25,.10,'sawtooth',.016);break
      case 'boom':o(125,20,.67,1,'sine');n(1290,.99,.85);n(5670,.15,.71);n(351,.89,.83,.18);o(69,30,.95,.44,'sine',.09);break
      case 'crit':o(1150,2307,.148,.54,'sine');n(5900,.073,.42);break
      case 'hit':n(3450,.14,.53);o(748,457,.067,.36,'square');break
      case 'kill':chime([524,784,1048],.29,.23);n(800,.41,.51);break
      case 'enemy':o(648,100,.37,.36,'sawtooth');n(2460,.13,.27);break
      case 'lock':o(447,567,.136,.088,'square');break
      case 'shieldHit':o(630,220,.25,.28,'sine');o(960,520,.23,.21);n(5300,.19,.26);break
      case 'hurt':o(154,60,.37,.54,'sawtooth');n(2540,.17,.51);break
      case 'dash':n(2090,.29,.48);o(78,411,.21,.24);break
      case 'slide':n(1650,.41,.28);break
      case 'jump':o(105,283,.17,.22);n(876,.13,.27);break
      case 'spring':o(89,815,.41,.39);o(190,1390,.35,.095,'square',.03);n(2045,.37,.23);break
      case 'step':n(720+Math.random()*550,.142,.32);o(84,43,.076,.2);break
      case 'skate':n(3680,.25,.11,0,'bandpass');o(1352,1100,.17,.04,'sine');break
      case 'crunch':n(1700,.19,.22);n(5140,.12,.08,.016);o(125,43,.13,.12);break
      case 'land':o(80,34,.2,.45);n(1100,.29,.39);break
      case 'equip':o(367,148,.067,.14,'square');n(4880,.093,.18);break
      case 'reload':n(3213,.13,.36);o(460,123,.15,.23,'square');n(3520,.14,.33,.19);o(281,313,.09,.21,'square',.39);break
      case 'ready':o(550,740,.075,.14,'square');n(3210,.07,.22);break
      case 'empty':o(114,59,.09,.11,'square');break
      case 'pickup':chime([830,987,1245],.18,.18);break
      case 'heal':chime([330,495,660,880]);break
      case 'throw':case 'swing':n(2170,.22,.33);o(372,82,.13,.18);break
      case 'bounce':o(498,393,.114,.21,'square');break
      case 'ping':chime([937,1244],.18,.22);break
      case 'chargeGrid':o(67,218,2.2,.24);chime([294,440,588,880],.19,.47);break
      case 'restore':o(108,46,1.2,.44);n(1560,1.1,.24);chime([392,494,587,784,988,1175],.23,.63);break
      case 'titan':o(110,27,1.8,.65,'sawtooth');n(380,1.3,.52);chime([220,165,110],.29,.82);break
      case 'alarm':chime([554,554,831],.23,.19);o(140,520,.87,.15);break
      case 'inspect':o(590,1320,.18,.12);n(4600,.09,.14);n(5100,.085,.17,.31);o(972,730,.24,.1,'sine',.52);break
      case 'pin':o(1450,740,.085,.14,'square');n(5200,.095,.15,.055);break
      case 'drawHeavy':o(110,410,.25,.18);n(870,.19,.21);break
      case 'cleave':n(1300,.23,.6);o(276,44,.29,.47);n(4440,.15,.27,.034);break
      case 'slice':n(1860,.16,.48);o(520,68,.21,.25);n(5500,.12,.2,.04);break
      case 'edge':o(1500,620,.26,.17);n(3820,.08,.32);break
      case 'wave':chime([197,294,196,392],.38,.64);break
      case 'goal':case 'upgrade':chime([523,659,784,1046,1318],.21,.47);break
      case 'dead':chime([392,330,261,196,131],.26,.92);break
      case 'win':chime([262,330,392,523,659,783,1047,1319],.29,.78);break
      case 'click':o(624,851,.094,.115,'square');break
      case 'start':chime([330,494,660],.21,.33);break
    }
  }
  score(intense=false){
    if(!this.running||!this.ctx||!this.settings.music||!this.settings.volume)return
    const time=this.now()
    if(this.next<time-.22)this.next=time
    while(this.next<time+.135){
      const tick=this.next,i=this.step%32,beat=i%8
      const root=[110,130.813,98,82.407][Math.floor(i/8)]
      const tones=[0,7,12,14,19,15,12,7]
      const high=root*2**((tones[(i+Math.floor(this.step/32)*3)%8]+12)/12)
      if(i%2===0)this.tone(root,root,.32,.27,'triangle',tick,0,true)
      if(beat===0||beat===5&&intense)this.tone(119,30,.26,.51,'sine',tick,0,true)
      if(beat===4)this.noiseAt(2133,.24,.19,tick,0,'bandpass',true)
      if(i%2||intense)this.noiseAt(7610,.078,.073,tick,0,'highpass',true)
      if(beat%3!==2)this.tone(high,high,.27,.057,'square',tick,0,true)
      this.next+=intense?.123:.154;this.step++
    }
  }
}

