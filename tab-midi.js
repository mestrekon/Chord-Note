"use strict";

// A single SMF track with a channel per string keeps unisons and bends independent.
const TabMidi = (() => {
  const ppq=480;
  const programs={steel:25,nylon:24,drive:29,dist:30,bass:33,synth:27};
  function encode(steps,{bpm,tone}) {
    if(!Number.isInteger(bpm) || bpm<40 || bpm>200)throw RangeError("tempo");
    const strings=Array.from({length:6},()=>[]);
    let tick=0;
    for(const step of steps) {
      for(const voice of step.voices) {
        const line=strings[voice.stringNumber-1];
        // Re-fretting a string ends its previous vibration.
        if(line.length)line.at(-1).end=Math.min(tick,line.at(-1).end);
        line.push({...voice,start:tick,end:tick+Math.round(voice.beats*ppq)});
      }
      tick+=Math.round(step.beats*ppq);
    }
    const tempo=Math.round(60000000/bpm);
    const events=[[0,255,81,3,tempo>>16,(tempo>>8)&255,tempo&255]];
    const ticksPerSecond=ppq*bpm/60;
    strings.forEach((line,ch)=>{
      if(!line.length)return;
      events.push([0,192+ch,programs[tone]??25]);
      let range=2;
      for(const n of line) {
        if(n.technique==="slide")range=Math.max(range,Math.abs(n.delta));
      }
      // Set pitch wheel sensitivity via the standard MIDI RPN 0.
      if(range!==2)for(const [cc,v] of [[101,0],[100,0],[6,range],[38,0],[101,127],[100,127]])
        events.push([0,176+ch,cc,v]);
      function bend(time,semitones) {
        const value=Math.max(0,Math.min(16383,8192+Math.round(semitones*8192/range)));
        events.push([time,224+ch,value&127,value>>7]);
      }
      for(const n of line) {
        const {start,technique:t}=n;
        const midi=n.midi-(tone==="bass"?12:0);
        const length=n.end-start;
        const slide=t==="slide";
        const muted=t==="mute";
        const end=muted ? start+Math.max(1,Math.round(Math.min(.14*ticksPerSecond,length*.68))) : n.end;
        if(slide) bend(start,-n.delta);
        events.push([start,144+ch,midi,muted ? 64 : t==="hammer" ? 76 : t==="pull" ? 88 : 96]);
        if(slide || t==="bend") {
          const delay=t==="bend"?Math.round(length*.12):0;
          const ticks=slide && n.slidePercent ? length*n.slidePercent/100 :
            Math.min(length*.52,(slide ? .17 : .28)*ticksPerSecond);
          const span=Math.max(1,Math.round(ticks));
          const count=Math.min(slide && n.slidePercent ? 128 : 24,span);
          for(let j=1;j<=count;j++) {
            const fraction=j/count;
            bend(start+delay+Math.round(span*fraction),t==="bend"?2*fraction:-n.delta*(1-fraction));
          }
        } else if(t==="vibrato") {
          const count=Math.ceil(length/ticksPerSecond*60);
          for(let j=1;j<count;j++) {
            const offset=Math.round(j*length/count);
            bend(start+offset,.26*Math.sin(34*offset/ticksPerSecond)*Math.min(1,5*j/count));
          }
        }
        events.push([end,128+ch,midi,0]);
        if(slide || t==="bend" || t==="vibrato")bend(end,0);
      }
    });
    // Stable order at a shared tick: release, reset wheel, then next attack.
    events.sort((a,b)=>a[0]-b[0]);
    events.push([Math.max(tick,events.at(-1)[0]),255,47,0]);
    const track=[];
    let last=0;
    for(const [at,...message] of events) {
      let delta=at-last;
      const bytes=[delta&127];
      while((delta>>>=7))bytes.unshift(128|(delta&127));
      track.push(...bytes,...message);
      last=at;
    }
    const length=track.length;
    const result=new Uint8Array(22+length);
    result.set([77,84,104,100,0,0,0,6,0,0,0,1,ppq>>8,ppq&255,
      77,84,114,107,length>>>24,length>>>16,length>>>8,length]);
    result.set(track,22);
    return result;
  }
  return {encode};
})();
if(typeof module!=="undefined")module.exports=TabMidi;
