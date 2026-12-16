/**
 * Procedural sound engine via WebAudio — no asset downloads, instant load.
 * Crackle of a wooden piece, soft capture, check chime, and UI ticks.
 */
(function(global){
  'use strict';
  class SoundKit{
    constructor(){ this.ctx=null; this.enabled=true; this.volume=.5; }
    _ctx(){
      if(!this.ctx){
        const C=window.AudioContext||window.webkitAudioContext;
        if(C) this.ctx=new C();
      }
      if(this.ctx && this.ctx.state==='suspended') this.ctx.resume();
      return this.ctx;
    }
    _noiseBuffer(ctx,dur){
      const len=Math.floor(ctx.sampleRate*dur);
      const buf=ctx.createBuffer(1,len,ctx.sampleRate);
      const d=buf.getChannelData(0);
      for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2);
      return buf;
    }
    _tone(freq,dur,type='sine',gainVal=.12,delay=0){
      const ctx=this._ctx(); if(!ctx||!this.enabled) return;
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.type=type;o.frequency.value=freq;
      g.gain.setValueAtTime(0,ctx.currentTime+delay);
      g.gain.linearRampToValueAtTime(gainVal*this.volume,ctx.currentTime+delay+.012);
      g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+delay+dur);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime+delay);o.stop(ctx.currentTime+delay+dur+.02);
    }
    _click(hardness=.5){
      const ctx=this._ctx(); if(!ctx||!this.enabled) return;
      const src=ctx.createBufferSource();src.buffer=this._noiseBuffer(ctx,.07);
      const filt=ctx.createBiquadFilter();filt.type='lowpass';filt.frequency.value=900+hardness*1400;
      const g=ctx.createGain();g.gain.value=.22*this.volume;
      src.connect(filt).connect(g).connect(ctx.destination);
      src.start();
      this._tone(150+hardness*80,.05,'triangle',.07);
    }
    move(){ this._click(.42); this._tone(420,.04,'sine',.035,.01); }
    capture(){ this._click(.8); this._tone(240,.1,'triangle',.08,.01); this._tone(160,.14,'sine',.06,.03); }
    check(){ this._tone(660,.18,'sine',.09); this._tone(880,.22,'sine',.07,.06); }
    castle(){ this._click(.4); setTimeout(()=>this._click(.5),110); }
    select(){ this._tone(620,.045,'sine',.035); }
    success(){ [523,659,784,1046].forEach((f,i)=>this._tone(f,.22,'sine',.07,i*.08)); }
    error(){ this._tone(180,.16,'sawtooth',.05); this._tone(140,.2,'sawtooth',.04,.07); }
    ui(){ this._tone(520,.03,'sine',.025); }
    gameEnd(){ [392,523,659,784,1046].forEach((f,i)=>this._tone(f,.35,'triangle',.06,i*.1)); }
    toggle(){ this.enabled=!this.enabled; if(this.enabled) this.ui(); return this.enabled; }
  }
  global.SoundKit=SoundKit;
})(window);
