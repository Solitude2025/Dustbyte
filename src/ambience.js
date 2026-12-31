// Caesar, Rain and thunder (public domain). Embedded by the single-page build.
const rain='__DUSTBYTE_RAIN_MP3__'

// Continuous beds and one-shot sounds have their own bus, so pausing or
// switching maps also silences scheduled echoes. All timing uses audio time.
export class Ambience{
  constructor(sound){
    this.sound=sound
    const c=this.ctx=sound.ctx
    this.out=c.createGain()
    this.out.gain.value=0
    this.out.connect(sound.sounds)
    this.sources=new Set()
    if(c.decodeAudioData&&rain[0]!=='_'&&typeof atob==='function'){
      const bytes=Uint8Array.from(atob(rain),x=>x.charCodeAt(0))
      c.decodeAudioData(bytes.buffer,clip=>{this.clip=clip},()=>{})
    }
  }
  stop(){
    const t=this.sound.now()
    this.out.gain.setTargetAtTime(0,t,.018)
    for(const node of this.sources)node.stop(t+.081)
    this.sources.clear()
    this.world=null
  }
  play(node,when,vol,attack,end,pan=0,offset=0,filter=null){
    const c=this.ctx,g=c.createGain()
    g.gain.setValueAtTime(.00001,when)
    g.gain.linearRampToValueAtTime(vol,when+attack)
    if(end)g.gain.exponentialRampToValueAtTime(.00001,when+end)
    if(filter){node.connect(filter);filter.connect(g)}else node.connect(g)
    if(pan&&c.createStereoPanner){
      const stereo=c.createStereoPanner()
      stereo.pan.value=pan;g.connect(stereo);stereo.connect(this.out)
    }else g.connect(this.out)
    this.sources.add(node);node.onended=()=>this.sources.delete(node)
    if(node.buffer)node.start(when,offset)
    else node.start(when)
    if(end)node.stop(when+end+.02)
    return g.gain
  }
  note(time,hz,to,len,gain,pan,wave='sine'){
    const osc=this.ctx.createOscillator()
    osc.type=wave;osc.frequency.setValueAtTime(hz,time)
    osc.frequency.exponentialRampToValueAtTime(to,time+len)
    this.play(osc,time,gain,Math.min(.032,len*.22),len,pan)
  }
  wind(time,hz,vol,pan,lasting=0){
    const c=this.ctx,node=c.createBufferSource(),filter=c.createBiquadFilter()
    node.buffer=this.sound.noise;node.loop=true;node.playbackRate.value=.66+Math.random()*.36
    filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.84
    return this.play(node,time,vol,lasting?Math.min(.13,lasting*.14):.49,lasting,pan,.16,filter)
  }
  sample(t,offset,duration,gain,pan,rate=1){
    const node=this.ctx.createBufferSource()
    node.buffer=this.clip;node.playbackRate.value=rate
    const len=duration/rate
    const level=this.play(node,t,gain,.09,0,pan,offset)
    level.setValueAtTime(gain,t+len-.53)
    level.linearRampToValueAtTime(0,t+len)
    node.stop(t+len)
  }
  update(g,view,amount,indoor,t){
    const r=g.region,k=amount*(indoor?.31:1)
    if(!amount||r===3){
      if(this.world)this.stop()
      return
    }
    if(this.world!==g.w){
      if(this.world)this.stop()
      this.world=g.w;this.event=t+3+Math.random()*3
      this.nextRain=t;this.strike=view.weather.strike
      this.bed=this.wind(t,[342,243,168,0,550,172,274][r],.08,-.25)
      this.air=this.wind(t,[1660,1150,3650,0,4800,870,2200][r],.026,.34)
      if(r===6)this.wind(t,652,.054,-.52)
    }
    this.out.gain.setTargetAtTime(k,t,.13)
    const gust=view.pal.common.weather.value.y
    this.bed.setTargetAtTime(.043+.014*gust,t,.24)
    this.air.setTargetAtTime((r===4?.024:r===2?.032:.011)+.003*gust,t,.32)
    if((r===2||r===4)&&t>=this.nextRain&&this.clip){
      const rate=r===4?1.13:.94
      // Crossfade only the quiet rain from the end of the field recording.
      this.sample(t,13.12,4.9,r===4?.96:1.15,Math.sin(t)*.21,rate)
      this.nextRain=t+4.9/rate-.48
    }
    if(r===2&&view.weather.strike!==this.strike){
      this.strike=view.weather.strike
      const pan=Math.sin(view.pal.common.boltX.value-g.p.yaw)*.59
      if(this.clip)this.sample(t,2.28,7.2,.63,pan,.91+Math.random()*.16)
      else this.wind(t+.38,98,.39,pan,3.3)
      this.note(t+.43,71,35,2.7,.079,pan,'triangle')
    }
    if(g.w.modern&&t>=(this.localAt||0)){
      this.localAt=t+.84
      const p=g.p,sites=g.w.machines
      for(const o of sites){
        const dx=o.x-p.x,dz=o.z-p.z,d=Math.hypot(dx,dz,o.y-p.y)
        if(d>55)continue
        const pan=(dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw))/(d+.1)
        const gain=.15*(1-d/55)**2
        if(o.kind==='falls')this.wind(t,2600,gain,pan,1.7)
        else{
          this.wind(t,390,gain*.54,pan,1.15)
          this.note(t,72,63,.65,gain*.36,pan,'triangle')
        }
      }
    }
    if(t<this.event)return
    const pan=(Math.random()-.5)*1.68
    this.event=t+7+Math.random()*12
    if(r===4){
      // A pulsed two-formant croak and a more distant reply.
      for(let i=0;i<3;i++)for(let j=0;j<8;j++){
        const when=t+[0,.38,1.24][i]+.028*j,f=(i===2?531:424)+65*Math.sin(j*.44)
        const volume=(i===2?.014:.027)*Math.sin((j+1)*.34)
        this.note(when,f,f*.76,.064,volume,i===2?-pan:pan,'triangle')
        this.note(when,2.39*f,1.82*f,.053,volume*.63,pan)
      }
    }else if(r===5){
      this.note(t,57,104,3.2,.084,pan,'triangle')
      this.wind(t+.23,690,.061,pan,2.8)
      for(let i=0;i<6;i++){
        this.wind(t+i*.32,217,.132,pan,.24)
        this.note(t+i*.32,282,124,.142,.036,pan,'triangle')
      }
      this.wind(t+1.94,2150,.061,pan,.82)
    }else if(r!==2){
      this.wind(t,r===6?570:920,.07,pan,2.7)
      this.wind(t+.21,r===6?1390:3320,.036,-pan,1.92)
    }
  }
}
