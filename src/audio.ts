// D pentatonic, in Hz. The same tuning underlies all five orchestral colours.
const scale = [146.83, 164.81, 220, 246.94, 293.66, 369.99, 440, 493.88, 587.33]
const unit = (x:number) => Math.max(0,Math.min(1,x))
type Voice = { volume: AudioParam, tone: AudioParam, pan: AudioParam }

/** Built on first opt-in. All continuous sources are looped once and
 * filtered in place. Only the occasional bells and plucks are transient. */
class Valley {
  readonly ctx = new AudioContext()
  readonly master = this.ctx.createGain()
  readonly hall = this.ctx.createDelay()
  readonly wind: Voice
  readonly lake: Voice
  readonly leaves: Voice
  readonly silk: Voice
  readonly brush: Voice
  readonly drones: AudioParam[]
  nextNote = 1
  lastUpdate = -1
  lastStroke = -1
  step = 0

  constructor() {
    const ctx = this.ctx
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    // A soft, low-passed echo across the water.
    const bounce = ctx.createGain(), stone = ctx.createBiquadFilter()
    this.hall.delayTime.value = .374
    stone.frequency.value = 1600
    bounce.gain.value = .31
    this.hall.connect(stone).connect(bounce)
    bounce.connect(this.hall)
    bounce.connect(this.master)

    const hiss = ctx.createBuffer(1,ctx.sampleRate*7,ctx.sampleRate)
    const samples = hiss.getChannelData(0)
    for(let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1
    const wash = (hz:number, q:number, rate:number):Voice => {
      const src=ctx.createBufferSource(), filter=ctx.createBiquadFilter()
      const amp=ctx.createGain(), pan=ctx.createStereoPanner()
      src.buffer = hiss
      src.loop = true
      src.playbackRate.value = rate
      filter.type = 'bandpass'
      filter.frequency.value = hz
      filter.Q.value = q
      amp.gain.value = 0
      src.connect(filter).connect(amp).connect(pan).connect(this.master)
      src.start(0,Math.random()*6)
      return {volume:amp.gain, tone:filter.frequency, pan:pan.pan}
    }
    this.wind = wash(192,1.2,.93)
    this.lake = wash(620,.68,.84)
    this.leaves = wash(4700,1.4,1.04)
    this.silk = wash(1410,.8,.76)
    this.brush = wash(2600,.76,1.12)
    this.drones = [73.415,110,147.16,220.22].map((frequency,i)=>{
      const osc = ctx.createOscillator(), amp = ctx.createGain(), pan = ctx.createStereoPanner()
      osc.frequency.value = frequency
      amp.gain.value = 0
      pan.pan.value = i%2===0 ? -.26 : .26
      osc.connect(amp).connect(pan).connect(this.master)
      osc.start()
      return amp.gain
    })
  }

  /** Different decay times for the fundamental and its overtones. The
   * bowed pitch release on the string contrasts with inharmonic bronze. */
  strike(hz:number, when:number, level:number, position:number, bell=true) {
    const ctx=this.ctx, pan=ctx.createStereoPanner()
    pan.pan.value=position
    pan.connect(this.master)
    pan.connect(this.hall)
    const attack = bell ? .052 : .009
    const partials = bell ? [1,2.015,2.768,4.19,5.4] : [1,2,3,4.003,5.01]
    partials.forEach((ratio,i)=>{
      const tone=ctx.createOscillator(), envelope=ctx.createGain()
      const length = (bell ? 5.7 : 3.3)/(1+i*.6)
      tone.frequency.setValueAtTime(hz*ratio*(bell ? 1 : 1.017),when)
      tone.frequency.setTargetAtTime(hz*ratio,when+.005,.038)
      envelope.gain.setValueAtTime(0,when)
      envelope.gain.linearRampToValueAtTime(level/(1+i*i),when+attack)
      envelope.gain.exponentialRampToValueAtTime(.00001,when+length)
      tone.connect(envelope).connect(pan)
      tone.start(when)
      tone.stop(when+length+.02)
    })
  }

  update(phase:number) {
    const t=this.ctx.currentTime
    if(t-this.lastUpdate < .07) return
    this.lastUpdate=t
    const weight=(i:number)=>unit(1-Math.abs(phase-i))
    const blue=weight(1), red=weight(2), dark=weight(3), gold=weight(4)
    const breeze=.48+.32*Math.sin(t*.48)+.16*Math.sin(t*1.32)
    const set=(p:AudioParam,n:number)=>p.setTargetAtTime(n,t,.24)
    set(this.wind.volume,.105+.106*breeze+.145*red)
    set(this.wind.tone,146+126*breeze+80*red)
    set(this.wind.pan,.55*Math.sin(t*.21))
    set(this.lake.volume,.052+.016*Math.sin(t*1.57)-.024*dark)
    set(this.lake.tone,531+166*Math.sin(t*1.11)+60*Math.cos(t*3.65))
    set(this.lake.pan,-.43+.17*Math.cos(t*.64))
    set(this.leaves.volume,.022*breeze*breeze*(1-.77*dark))
    set(this.leaves.pan,.68)
    set(this.silk.volume,.027*Math.pow(Math.max(0,Math.sin(t*.93)),6))
    set(this.silk.pan,-.19)
    set(this.drones[0],.019+.015*dark+.009*red)
    set(this.drones[1],.007+.014*blue)
    set(this.drones[2],.009+.003*Math.sin(t*.31)+.01*gold)
    set(this.drones[3],.002+.006*blue+.005*gold)
    if (t>=this.nextNote) {
      const tone=[2,4,5,3,1,0,2,4,8,6,5,4][this.step++%12]
      const bell=this.step%4===0 || blue>.65
      const octave=dark>.45 || red>.55 ? .5 : gold>.58 ? 2 : 1
      this.strike(scale[tone]*octave,t+.01,.024-.011*dark,Math.sin(t)*.6,bell)
      this.nextNote=t+(bell ? 5.3 : 2.1)+Math.random()*2+dark*3-gold*.77
    }
  }

  tip(x:number,pressure:number,speed:number,down:boolean) {
    const t=this.ctx.currentTime, v=unit(speed/1360), p=unit(pressure)
    const b=this.brush
    if(down && t-this.lastStroke < .009) return
    this.lastStroke=down ? t : -1
    b.pan.setTargetAtTime((unit(x)-.5)*1.45,t,.036)
    b.tone.setTargetAtTime(1360+2990*v-540*p,t,.022)
    // Decay even when the pen is held motionless and no move events arrive.
    b.volume.cancelScheduledValues(t)
    b.volume.setTargetAtTime(down ? (.027+.075*v)*(.45+p) : 0,t,down ? .008 : .036)
    if(down) b.volume.setTargetAtTime(0,t+.038,.062)
  }
}

export class Sound {
  private valley?: Valley
  private enabled = false
  private fade?: number

  toggle():boolean {
    if (typeof AudioContext==='undefined') return false
    const v=this.valley ??= new Valley()
    this.enabled=!this.enabled
    window.clearTimeout(this.fade)
    if (this.enabled) void v.ctx.resume()
    else this.fade=window.setTimeout(()=>{ void v.ctx.suspend() },350)
    v.master.gain.setTargetAtTime(this.enabled ? .82 : 0,v.ctx.currentTime,this.enabled ? .26 : .044)
    return this.enabled
  }

  update(phase:number) {
    if(this.enabled) this.valley?.update(phase)
  }
  tip(x:number,pressure:number,speed:number,down:boolean) {
    if(this.enabled) this.valley?.tip(x,pressure,speed,down)
  }
  chime() {
    const v=this.valley
    if(!this.enabled || !v) return
    const t=v.ctx.currentTime
    v.strike(scale[0],t,.037,0)
    v.strike(scale[4],t+.19,.034,-.32)
    v.strike(scale[6],t+.56,.03,.39)
    v.strike(scale[8],t+1.12,.022,.14)
    v.nextNote=t+7.6
  }
  dispose() {
    window.clearTimeout(this.fade)
    void this.valley?.ctx.close()
    this.valley=undefined
    this.enabled=false
  }
}
