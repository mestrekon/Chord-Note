"use strict";

// Render from the same sampled notes for playback and aligned stem exports.
const StudioAudio = (() => {
  const rate = 44100;
  const stereo = size => [new Float32Array(size), new Float32Array(size)];
  const smooth = x => x<=0 ? 0 : x>=1 ? 1 : x*x*(3-2*x);
  const pole = hz => 1-Math.exp(-2*Math.PI*hz/rate);

  function arrangement(step, bar, variant, metal) {
    const pitches = step.notes.map(n=>n.midi).sort((a,b)=>a-b);
    const styles = variant.genres ?? [];
    const out = [];
    function add(at,index,length,gain,pan,mute=false) {
      out.push({tick:step.tick+at, midi:pitches[index%pitches.length],
        durationTicks:length, gain, pan, technique:mute?"mute":null});
    }
    if (metal) {
      const hits = bar===variant.bars-1 ? [[0,3.5],[4,4]] : bar%2 ?
        [[0,2.7],[3,.5],[3.5,.5],[4,1.5],[6,.5],[7,.6]] :
        [[0,1.5],[2,.5],[2.5,.5],[3,.5],[4,1],[5.5,.5],[6,1.8]];
      for (const side of [-1,1]) for (const [at,d] of hits) {
        const count=d<=1 ? 1 : pitches.length;
        for(let j=0;j<count;j++) add(at+.023*j+(side>0?.038:0),j,d,.78/(1+.24*j),side*.89,d<=1);
      }
    } else if (styles.includes("Funk") || styles.includes("Flamenco")) {
      const funk=styles.includes("Funk");
      add(0,0,funk?.85:2.5,.85,-.22);
      add(4,1,funk?.85:2,.72,-.18);
      for(const at of funk?[1,2.5,5,7]:[0,3,6]) {
        for(let i=1;i<pitches.length;i++) add(at+.029*i,i,funk?.52:1.25,.46,.31);
      }
    } else {
      const swing = styles.includes("Jazz") || styles.includes("Blues");
      const order = swing ? [0,1.28,4,6.24] : [0,1,2,3,4,5,6];
      order.forEach((at,i)=>{
        const bass=at===0 || at===4;
        const part=bass ? (at===0?0:1) : (i+bar)%pitches.length;
        add(at,part,bass?3.75:1.86,bass?.82:.48,bass?-.26:.26);
        if (swing && !bass) add(at+.045,pitches.length-1,1.44,.39,.33);
      });
    }
    return out;
  }

  function voice(track, note, source, tick, metal, index) {
    const articulation = note.technique;
    const hammer=articulation==="hammer", pull=articulation==="pull", slide=articulation==="slide";
    const muted = articulation==="mute";
    const time = note.tick*tick+(note.delayMs||0)/1000;
    const start = Math.round(time*rate);
    const duration = note.durationTicks*tick;
    const length = Math.min(track[0].length-start,Math.round(rate*(muted ?
      Math.min(.165,duration*.79) : duration+.046)));
    const pan = note.pan ?? 0;
    const gain = note.gain ?? note.accent ?? 1;
    const left=gain*Math.sqrt((1-pan)/2), right=gain*Math.sqrt((1+pan)/2);
    const glide = Math.min(length*.58,rate*(articulation==="bend"?.245:.14));
    const release = Math.min(length*.32,rate*.135);
    const attack = rate*(hammer ? .003 : pull ? .0015 : slide ? .015 : .002);
    const variation = Math.sin(index*13.3+note.midi+pan*3);
    const detune = 2**((variation*.023+pan*.043)/12);
    let pos = rate*(hammer ? .042 : pull ? .014 : slide ? (metal?.037:.015) : 0);
    let low=0;
    const cutoff=pole(hammer ? 1850 : pull ? 3700 : muted?1050:metal?4600:7300+variation*1350);
    for(let i=0;i<length && pos<source.length-1;i++){
      const k=Math.floor(pos);
      low+=cutoff*(source[k]+(pos-k)*(source[k+1]-source[k])-low);
      const t=i/rate;
      let delta=0;
      if (slide || articulation==="bend") {
        delta=(note.fromFret-note.fret)*(1-smooth((i-(articulation==="bend"?rate*.035:0))/glide));
      }
      if (articulation==="vibrato" || articulation==="bend" || metal && duration>.75) {
        delta+=smooth((t-.19)/.38)*(metal?.185:.105)*Math.sin(2*Math.PI*(5.1+variation*.36)*t);
      }
      const finger=hammer ? .76*(1+.17*Math.exp(-t/.009)) : pull ? .86*(1+.32*Math.exp(-t/.016)) : 1;
      const sample=low*finger*smooth(i/attack)*smooth((length-i-1)/release)*
        (muted ? Math.exp(-20*t) : metal ? Math.exp(-.44*t) : 1);
      track[0][start+i]+=sample*left;
      track[1][start+i]+=sample*right;
      pos+=detune*(delta===0?1:2**(delta/12));
    }
  }

  // DC blocking, cabinet filtering, mild compression and stereo reflections.
  function process(track, tone, tick, lead) {
    const metal=tone==="dist", warm=tone==="drive";
    const bass=tone==="bass";
    const hp=pole(bass?26:lead?96:61), lp=pole(bass?4600:metal?4350:warm?3700:9200);
    let energy=0;
    for (let c=0;c<2;c++) {
      const x=track[c];
      const echo=Math.round(rate*(.75*tick+c*.013));
      const early=Math.round(rate*(c?.029:.039)), late=Math.round(rate*(c?.113:.091));
      let dc=0,a=0,b=0,env=0,mid=0;
      for(let i=0;i<x.length;i++){
        dc+=hp*(x[i]-dc);
        let y=x[i]-dc;
        mid+=.095*(y-mid);
        if(metal) y=Math.tanh((y+.34*(y-mid))*(lead?6.5:8));
        if(warm){
          env+=.0017*(Math.abs(y)-env);
          y*=Math.sqrt(.085/(.02+env));
          y=.85*y+.08*Math.tanh(4*y);
        }
        a+=lp*(y-a); b+=lp*(a-b);
        y=b;
        if (i>=early) y+=x[i-early]*(c?.083:.11);
        if (i>=late) y+=x[i-late]*(metal?.072:.118);
        if (lead && (metal || warm) && i>=echo) y+=x[i-echo]*.135;
        x[i]=y;
        energy+=y*y;
      }
    }
    return Math.sqrt(energy/(2*track[0].length));
  }

  async function render(variant,{bpm,backing=true,synthesize,cancelled=()=>false,
      yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0)),part="mix"}) {
    const tick=30/bpm, duration=variant.totalTicks*tick;
    const size=Math.ceil((duration+1.8)*rate);
    const tone=synthesize.studioTone, metal=tone==="dist";
    const lead=stereo(size), rhythm=stereo(size);
    const swing=(variant.genres??[]).some(g=>g==="Blues" || g==="Jazz");
    const cache=new Map();
    let index=0;
    function place(track,note){
      if (!cache.has(note.midi)){
        const wave=(synthesize.raw ?? synthesize)(note.midi,rate);
        let power=0;
        const n=Math.min(wave.length,Math.floor(.19*rate));
        for(let i=0;i<n;i++)power+=wave[i]*wave[i];
        const factor=Math.min(6,.12/(.002+Math.sqrt(power/n)));
        cache.set(note.midi,wave.map(v=>v*factor));
      }
      voice(track,note,cache.get(note.midi),tick,metal,index++);
    }
    for(let bar=0;bar<variant.bars;bar++){
      if(cancelled()) return null;
      for(const e of variant.events) if(e.midi!==null && Math.floor(e.tick/8)===bar) {
        const offset=swing && e.tick%2===1 ? .21 : 0;
        place(lead,{...e,tick:e.tick+offset,durationTicks:e.durationTicks-offset});
      }
      for(const note of arrangement(variant.backing[bar],bar,variant,metal)) place(rhythm,note);
      await yieldTask();
    }
    if(cancelled()) return null;
    const rms=process(lead,tone,tick,true);
    await yieldTask();
    if(cancelled()) return null;
    const ratio=(metal?.91:.62)*rms/Math.max(.0001,process(rhythm,tone,tick,false));
    let peak=.0001;
    for(let c=0;c<2;c++)for(let i=0;i<size;i++){
      const a=lead[c][i], b=rhythm[c][i]*ratio;
      peak=Math.max(peak,Math.abs(a+b),Math.abs(a),Math.abs(b));
    }
    const gain=Math.min(.89/peak,.12/Math.max(rms,.0001));
    for(let c=0;c<2;c++)for(let i=0;i<size;i++){
      const a=lead[c][i],b=rhythm[c][i]*ratio;
      lead[c][i]=gain*(part==="backing"?b:part==="lead"||!backing?a:a+b);
    }
    return {samples:lead[0],right:lead[1],duration,sampleRate:rate};
  }

  function wav({samples,right,sampleRate}) {
    const bytes=new ArrayBuffer(44+samples.length*4);
    const view=new DataView(bytes);
    function label(i,s){for(const char of s)view.setUint8(i++,char.charCodeAt(0));}
    const int=(at,v)=>view.setUint32(at,v,true);
    label(0,"RIFF");int(4,bytes.byteLength-8);label(8,"WAVEfmt ");int(16,16);
    view.setUint16(20,1,true);view.setUint16(22,2,true);int(24,sampleRate);int(28,sampleRate*4);
    view.setUint16(32,4,true);view.setUint16(34,16,true);label(36,"data");int(40,bytes.byteLength-44);
    for(let i=0;i<samples.length;i++){
      view.setInt16(44+4*i,Math.round(samples[i]*32767),true);
      view.setInt16(46+4*i,Math.round((right??samples)[i]*32767),true);
    }
    return bytes;
  }
  return Object.freeze({render,wav});
})();
if(typeof module!=="undefined" && module.exports) module.exports=StudioAudio;
