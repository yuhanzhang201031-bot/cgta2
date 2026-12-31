type Kind='jet'|'prop'|'rotor';
type Bus={ctx:AudioContext|null;noise:AudioBuffer;eng:GainNode};
const unit=(x:number)=>Number.isFinite(x)?Math.min(1,Math.max(0,x)):0;
/** Sound design values, not physical craft data. */
export function flightSoundMix(kind:Kind,command:number,speed:number,cabin:boolean,alive:boolean) {
 const p=unit(command),v=unit(speed/230);
 const tone=kind==='jet'?78+178*p:kind==='prop'?38+34*p:21+18*p;
 const cutoff=(kind==='jet'?1250+2350*p:kind==='prop'?860+860*p:620+700*p)*(cabin?.44:1);
 return {tone,cutoff,body:alive?(kind==='jet'?.020:.036)+p*(kind==='jet'?.026:.047):0,
   mass:alive?(kind==='jet'?.029:.051)+v*.032+p*(kind==='jet'?.060:.026):0};
}
type Voice={kind:Kind;ctx:AudioContext;a:OscillatorNode;b:OscillatorNode;n:AudioBufferSourceNode;f:BiquadFilterNode;dry:GainNode;bed:GainNode;mix:GainNode;last:number};

export class PracticeSound {
 private v?:Voice;
 constructor(private readonly audio:Bus){}
 // RAF can stop before a final hidden frame. Retire the voice from lifecycle
 // events themselves, and never synthesize audio in an inactive document.
 private onVisibility=()=>{if(document.hidden)this.stop();};
 private onPageHide=()=>this.stop();
 private onAudioState=()=>{if(this.v&&this.v.ctx.state!=='running')this.stop();};
 private start(c:AudioContext,kind:Kind,m:ReturnType<typeof flightSoundMix>){
   this.stop();
   const a=c.createOscillator(),b=c.createOscillator(),n=c.createBufferSource(),f=c.createBiquadFilter();
   const dry=c.createGain(),bed=c.createGain(),mix=c.createGain();
   a.type=kind==='jet'?'triangle':'sine';b.type=kind==='jet'?'sine':'triangle';
   // Start silently on the requested note; Web Audio's 440 Hz default
   // otherwise chirps down at every resume. Throttle changes after this
   // still glide on the same sources.
   a.frequency.value=m.tone;
   b.frequency.value=m.tone*(kind==='jet'?2.18:kind==='prop'?2.035:3.03);
   f.type='lowpass';f.frequency.value=m.cutoff;f.Q.value=.45;
   dry.gain.value=bed.gain.value=mix.gain.value=0;
   n.buffer=this.audio.noise;n.loop=true;n.connect(bed);bed.connect(f);
   a.connect(dry);b.connect(dry);dry.connect(f);
   f.connect(mix);mix.connect(this.audio.eng);
   a.start();b.start();n.start();
   this.v={ctx:c,kind,a,b,n,f,dry,bed,mix,last:-Infinity};
   if(typeof document!=='undefined')document.addEventListener('visibilitychange',this.onVisibility);
   if(typeof window!=='undefined')window.addEventListener('pagehide',this.onPageHide);
   c.addEventListener?.('statechange',this.onAudioState);
   return this.v;
 }
 frame(kind:Kind,command:number,speed:number,cabin:boolean,alive:boolean){
   const ctx=this.audio.ctx;
   if(!alive||!ctx||ctx.state!=='running'||(typeof document!=='undefined'&&document.hidden)){
     this.stop();return;
   }
   if(!this.audio.noise||!this.audio.eng)return;
   const current=this.v?.kind===kind&&this.v.ctx===ctx?this.v:undefined;
   const t=ctx.currentTime;
   if(current&&t-current.last<.055)return;
   const m=flightSoundMix(kind,command,speed,cabin,true);
   const v=current??this.start(ctx,kind,m);
   v.last=t;
   v.a.frequency.setTargetAtTime(m.tone,t,.09);
   v.b.frequency.setTargetAtTime(m.tone*(kind==='jet'?2.18:kind==='prop'?2.035:3.03),t,.11);
   v.f.frequency.setTargetAtTime(m.cutoff,t,.12);
   v.dry.gain.setTargetAtTime(m.body,t,.09);
   v.bed.gain.setTargetAtTime(m.mass,t,.10);
   v.mix.gain.setTargetAtTime(cabin?.52:.73,t,.08);
 }
 stop(){
   const v=this.v;if(!v)return;this.v=undefined;
   if(typeof document!=='undefined')document.removeEventListener('visibilitychange',this.onVisibility);
   if(typeof window!=='undefined')window.removeEventListener('pagehide',this.onPageHide);
   v.ctx.removeEventListener?.('statechange',this.onAudioState);
   const t=v.ctx.currentTime;
   // Preserve the instantaneous gain if a voice is stopped mid-ramp.
   if(typeof v.mix.gain.cancelAndHoldAtTime==='function')v.mix.gain.cancelAndHoldAtTime(t);
   else {const held=v.mix.gain.value;v.mix.gain.cancelScheduledValues(t);v.mix.gain.setValueAtTime(held,t);}
   v.mix.gain.setTargetAtTime(0,t,.025);
   for(const src of [v.a,v.b,v.n])try{src.stop(t+(v.ctx.state==='running'?.13:0));}catch{}
   const chain=[v.a,v.b,v.n,v.f,v.dry,v.bed,v.mix];
   const release=()=>{for(const n of chain)n.disconnect();};
   if(v.ctx.state==='running')setTimeout(release,230);else release();
 }
}
