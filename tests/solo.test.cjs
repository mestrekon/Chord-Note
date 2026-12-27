const {test} = require('node:test');
const assert = require('node:assert/strict');
const Generator = require('../solo.js');
const Audio = require('../solo-audio.js');
const makePlayer = options => Audio.createPlayer({instrument:require('../audio.js'),...options});
const Scales = require('../scales.js');
const tuning = [64,59,55,50,45,40];
const chord = (pitches=[0,4,7],root=pitches[0]) => ({root,pitchClasses:[...pitches],notes:pitches.map((pitch,index)=>({midi:60+pitch,stringNumber:index+1})),label:'Fixture'});
const input = extra => ({steps:[chord()],scale:[0,2,4,5,7,9,11],tuning:[...tuning],bars:4,seed:42,...extra});
const expectCode = (fn,code) => assert.throws(fn,error=>error.code===code);

test('three distinct, deterministic original alternatives preserve inputs and exact 4/4 coverage',()=>{
  const data=input({steps:[chord(),chord([2,5,9])]});const before=JSON.stringify(data);
  const result=Generator.generate(data);
  assert.deepEqual(result,Generator.generate(data));assert.equal(JSON.stringify(data),before);
  assert.equal(new Set(result.variants.map(variant=>JSON.stringify(variant.events))).size,3);
  for(const variant of result.variants){
    let next=0;
    for(const event of variant.events){assert.equal(event.tick,next);assert.ok(event.durationTicks>0);next+=event.durationTicks;}
    assert.equal(next,32);assert.deepEqual(variant.backing.map(bar=>bar.stepIndex),[0,1,0,1]);
  }
  assert.notDeepEqual(result.variants,Generator.generate(input({seed:43})).variants);
  result.variants[0].backing[0].notes[0].midi=1;
  assert.notEqual(result.variants[1].backing[0].notes[0].midi,1);assert.equal(JSON.stringify(data),before);
});

test('all 336 scales keep pitches in the chosen scale and strong beats in actual chord/scale intersections',()=>{
  for(const scale of Scales.scales){
    const pitches=scale.pitchClasses.filter((_,index)=>[0,2,4].includes(index));
    const result=Generator.generate(input({steps:[chord(pitches,scale.root)],scale:[...scale.pitchClasses],seed:scale.root}));
    for(const variant of result.variants)for(const event of variant.events){
      if(event.midi===null){assert.equal(event.fret,null);continue;}
      assert.ok(scale.pitchClasses.includes(event.midi%12));
      assert.equal(event.midi,tuning[event.stringNumber-1]+event.fret);
      assert.ok(event.fret>=2&&event.fret<=19);assert.ok(event.stringNumber>=1&&event.stringNumber<=6);
      if(event.tick%2===0)assert.ok(pitches.includes(event.midi%12));
      if(event===variant.events.filter(e=>e.midi!==null).at(-1))assert.equal(event.midi%12,scale.root);
    }
  }
});

test('TAB positions follow eight alternate tunings and generated eight-bar timelines',()=>{
  const tunings=[tuning,[64,59,55,50,45,38],[62,59,55,50,45,38],[62,57,55,50,45,38],[62,57,54,50,45,38],[62,59,55,50,43,38],[63,58,54,49,44,39],[62,57,53,48,43,38]];
  for(const open of tunings){
    const result=Generator.generate(input({tuning:open,bars:8}));
    for(const variant of result.variants){assert.equal(variant.totalTicks,64);for(const event of variant.events)if(event.midi!==null)assert.equal(event.midi,open[event.stringNumber-1]+event.fret);}
  }
});

test('conflicting gam/chord tones are reported without adding outside notes or completing backing chords',()=>{
  const data=input({scale:[0,2,5,7,9]});const result=Generator.generate(data);
  assert.deepEqual(result.warnings,[{index:0,outside:[4]}]);
  for(const variant of result.variants){assert.deepEqual(variant.backing[0].notes,data.steps[0].notes);for(const event of variant.events)if(event.midi!==null)assert.ok(data.scale.includes(event.midi%12));}
  expectCode(()=>Generator.generate(input({scale:[1,3,6,8,10]})),'overlap');
});

test('empty, oversized, malformed, and inconsistent inputs fail explicitly',()=>{
  expectCode(()=>Generator.generate(input({steps:[]})),'empty');
  expectCode(()=>Generator.generate(input({steps:Array(5).fill(chord())})),'length');
  expectCode(()=>Generator.generate(input({bars:16})),'length');
  expectCode(()=>Generator.generate(input({scale:[0,0]})),'scale');
  expectCode(()=>Generator.generate(input({scale:[0,NaN]})),'scale');
  expectCode(()=>Generator.generate(input({seed:-1})),'seed');
  expectCode(()=>Generator.generate(input({tuning:[64]})),'tuning');
  expectCode(()=>Generator.generate(input({steps:[{...chord(),pitchClasses:[0]}]})),'chord');
  expectCode(()=>Generator.generate(input({steps:[{...chord(),notes:[{midi:60,stringNumber:1},{midi:64,stringNumber:1}]}]})),'chord');
});

test('playback rendering mixes only captured notes, preserves rests and tempo, and bounds output',async()=>{
  const variant=Generator.generate(input()).variants[2],calls=[];
  const synthesize=(midi,rate)=>{calls.push(midi);return Float32Array.from({length:rate},(_,index)=>Math.sin(index*.1)*.8);};
  const result=await Audio.render(variant,{bpm:200,backing:false,sampleRate:8000,synthesize,yieldTask:async()=>{}});
  assert.equal(result.duration,4.8);assert.equal(result.samples.length,Math.ceil(4.88*8000));
  assert.deepEqual(new Set(calls),new Set(variant.events.filter(event=>event.midi!==null).map(event=>event.midi)));assert.equal(calls.length,new Set(calls).size);
  const rest=variant.events.find(e=>e.midi===null);
  assert.ok(rest);
  const restStart=Math.round(rest.tick*.15*8000),restEnd=Math.round((rest.tick+rest.durationTicks)*.15*8000);
  assert.ok(result.samples.slice(restStart,restEnd).every(value=>value===0));
  assert.ok(result.samples.some(value=>value!==0));assert.ok(result.samples.every(value=>Number.isFinite(value)&&Math.abs(value)<=.850001));
  const backingCalls=[];
  await Audio.render(variant,{bpm:200,backing:true,sampleRate:8000,synthesize:(midi,rate)=>{backingCalls.push(midi);return new Float32Array(rate);},yieldTask:async()=>{}});
  for(const note of variant.backing[0].notes)assert.ok(backingCalls.includes(note.midi));
  assert.equal(await Audio.render(variant,{bpm:90,synthesize,cancelled:()=>true}),null);
  for(const bpm of [39,201,90.5,NaN])assert.throws(()=>Audio.secondsPerTick(bpm),RangeError);
});

function context({suspended=false,deferred=false}={}){
  let accept,reject;const wait=new Promise((yes,no)=>{accept=yes;reject=no;});
  const ctx={state:suspended?'suspended':'running',currentTime:10,sources:[],destination:{},
    createGain:()=>({gain:{value:1,setTargetAtTime(){}},connect(){}}),
    createBuffer:(channels,length,rate)=>{const data=new Float32Array(length);return{getChannelData:()=>data,length,sampleRate:rate};},
    createBufferSource(){const source={connect(){},disconnect(){},start(time){this.started=time;},stop(){this.stopped=true;},finish(){this.onended?.();}};ctx.sources.push(source);return source;},
    async resume(){if(deferred)await wait;this.state='running';},async close(){this.state='closed';},accept,reject};return ctx;
}
const quickRender=async()=>({samples:new Float32Array(100),sampleRate:22050,duration:1});
test('solo player is lazy, uses one audio-clock buffer, and completes without stale timers',async()=>{
  const ctx=context(),timers=new Map();let next=0,created=0;
  const player=makePlayer({createContext:()=>{created++;return ctx;},renderer:quickRender,schedule:fn=>{timers.set(++next,fn);return next;},cancel:id=>timers.delete(id)});
  assert.equal(created,0);const variant=Generator.generate(input()).variants[0];
  assert.equal(await player.play(variant,90,true),true);assert.equal(ctx.sources.length,1);assert.equal(ctx.sources[0].started,10.03);
  ctx.currentTime=11;const callback=[...timers.values()][0];callback();assert.ok(player.status().tick>0);
  ctx.sources[0].finish();assert.equal(player.status().state,'complete');assert.equal(player.active(),false);
  player.dispose();assert.equal(ctx.state,'closed');
});

test('Stop, mute, zero volume, and disposal invalidate a pending activation',async()=>{
  const variant=Generator.generate(input()).variants[0];
  for(const stop of [p=>p.stop(),p=>p.setMuted(true),p=>p.setVolume(0),p=>p.dispose()]){
    const ctx=context({suspended:true,deferred:true});const player=makePlayer({createContext:()=>ctx,renderer:quickRender});
    const pending=player.play(variant,90,true);assert.equal(player.status().state,'preparing');stop(player);ctx.accept();
    assert.equal(await pending,false);assert.equal(ctx.sources.length,0);assert.equal(player.active(),false);
  }
});

test('cancelling rendering and obsolete failures cannot replace newer playback',async()=>{
  const ctx=context();let finishOld,rejectOld,calls=0;
  const old=new Promise((resolve,reject)=>{finishOld=resolve;rejectOld=reject;});
  const player=makePlayer({createContext:()=>ctx,renderer:()=>++calls===1?old:quickRender()});
  const variants=Generator.generate(input()).variants;
  const first=player.play(variants[0],90,false);await Promise.resolve();player.stop();
  assert.equal(await player.play(variants[1],90,false),true);rejectOld(new Error('old failure'));
  assert.equal(await first,false);assert.equal(player.status().variantId,'flowing');assert.equal(player.active(),true);assert.equal(ctx.sources.length,1);player.dispose();
});

test('technique toggles preserve the plain phrase, backing and timing', () => {
  const data = Generator.generate(input());
  const before = JSON.stringify(data);
  for (const variant of data.variants) {
    assert.deepEqual(Generator.articulate(variant, data.scale, []), variant);
    for (const id of Generator.techniques) {
      const result = Generator.articulate(variant, data.scale, [id]);
      assert.deepEqual(result.backing, variant.backing);
      result.events.forEach(({technique, fromFret, ...note}, i) => {
        assert.deepEqual(note, variant.events[i]);
        if (technique) assert.equal(technique, id);
      });
    }
  }
  assert.equal(JSON.stringify(data), before);
});

test('gestures respect strings, rests, fret distances and bend endpoints', () => {
  const seen = new Set();
  for (let seed = 0; seed < 64; seed++) {
    const data = Generator.generate(input({seed}));
    for (const variant of data.variants) {
      const {events} = Generator.articulate(variant, data.scale, Generator.techniques);
      events.forEach(({technique:id, fret, fromFret, stringNumber, bar, durationTicks}, i) => {
        if (!id) return;
        seen.add(id);
        assert.ok(fret && fromFret >= 2);
        const delta = fret - fromFret;
        if (['hammer','pull','slide'].includes(id)) {
          const prev = events[i-1];
          assert.equal(prev.bar, bar);
          assert.equal(prev.stringNumber, stringNumber);
          assert.equal(prev.fret, fromFret);
          assert.ok(!['bend','mute'].includes(prev.technique));
          if (id === 'slide') assert.ok(Math.abs(delta)>=2 && Math.abs(delta)<=5);
          else assert.ok(Math.abs(delta)<=3 && (id === 'hammer' ? delta>0 : delta<0));
        } else if (id === 'bend') {
          assert.ok(durationTicks>=2 && stringNumber<=3 && [1,2].includes(delta));
          assert.ok(data.scale.includes((tuning[stringNumber-1]+fromFret)%12));
        } else assert.equal(durationTicks===1, id==='mute');
      });
    }
  }
  assert.deepEqual(seen, new Set(Generator.techniques));
});

test('each technique changes actual PCM, preserving buffer length and bounded samples', async () => {
  const data = Generator.generate(input());
  const opts = {bpm:120, backing:false, sampleRate:8000, synthesize:require('../audio.js').synthesize, yieldTask:async()=>{}};
  for (const id of Generator.techniques) {
    const variant = data.variants.find(v=>Generator.articulate(v,data.scale,[id]).events.some(e=>e.technique===id));
    assert.ok(variant, id);
    const plain = await Audio.render(variant,opts);
    const played = await Audio.render(Generator.articulate(variant,data.scale,[id]),opts);
    assert.equal(played.samples.length,plain.samples.length);
    assert.ok(played.samples.every(v=>Math.abs(v)<=.851));
    assert.ok(played.samples.some((v,i)=>Math.abs(v-plain.samples[i])>.01),id);
  }
});

test('genre blending is order independent, optional and changes pitch choices', () => {
  const run = genres => Generator.generate(input({genres}));
  assert.deepEqual(run([]), run(undefined));
  assert.deepEqual(run(['Metal','Jazz']), run(['Jazz','Metal']));
  const pitches = genres => run(genres).variants.flatMap(v => v.events.map(e => e.midi));
  for (const genre of Generator.genres) assert.notDeepEqual(pitches([genre]), pitches([]));
  assert.notDeepEqual(pitches(['Metal','Jazz']), pitches(['Metal']));
  assert.notDeepEqual(pitches(['Metal','Jazz']), pitches(['Jazz']));
  expectCode(()=>run(['invalid']), 'genre');
  expectCode(()=>Generator.generate(input({speed:'invalid'})), 'speed');
});

test('all 16 genre combinations and three speeds retain bar, scale and chord constraints', () => {
  for (let mask=0;mask<16;mask++) {
    const genres = Generator.genres.filter((_,i)=>mask & (1<<i));
    const counts = [];
    for (const speed of ['slow','medium','fast']) {
      const data = Generator.generate(input({genres,speed,bars:8,steps:[chord(),chord([2,5,9])]}));
      counts.push(data.variants.map(v=>v.events.filter(e=>e.midi!==null).length));
      for (const variant of data.variants) {
        let next = 0;
        for (const e of variant.events) {
          assert.equal(e.tick,next);
          next += e.durationTicks;
          assert.ok(Number.isInteger(next * (speed==='fast'?2:1)));
          if (e.midi===null) continue;
          assert.ok(data.scale.includes(e.midi%12));
          if(e.tick%2===0) assert.ok(variant.backing[e.bar].notes.some(n=>n.midi%12===e.midi%12));
        }
        assert.equal(next,64);
      }
    }
    for(let i=0;i<3;i++) assert.ok(counts[0][i]<counts[1][i] && counts[1][i]<counts[2][i]);
  }
});

test('fast sixteenths and slow phrases keep the same backing and audio clock', async () => {
  const opts = {bpm:200, sampleRate:8000, synthesize:require('../audio.js').synthesize, yieldTask:async()=>{}};
  const original = Generator.generate(input()).variants[1];
  for (const speed of ['slow','medium','fast']) {
    const data=Generator.generate(input({speed, genres:Generator.genres}));
    const v=Generator.articulate(data.variants[1],data.scale,Generator.techniques);
    assert.deepEqual(v.backing,original.backing);
    const audio=await Audio.render(v,opts);
    assert.equal(audio.duration,4.8);
    assert.ok(audio.samples.every(x=>Math.abs(x)<=.851));
  }
});

test('all six strings are available without a per-phrase quota', () => {
  const strings = new Set();
  const sizes = [];
  for (let seed=0; seed<80; seed++) {
    for (const v of Generator.generate(input({seed:seed*52721})).variants) {
      const used = new Set(v.events.map(e=>e.stringNumber).filter(Boolean));
      for (const n of used) strings.add(n);
      sizes.push(used.size);
    }
  }
  assert.deepEqual(strings, new Set([1,2,3,4,5,6]));
  assert.ok(sizes.some(n=>n<6));
  assert.ok(sizes.some(n=>n>=4));
});

test('transposition does not defeat contour matching and a recent duplicate is rerolled',()=>{
  const v=Generator.generate(input()).variants[0];
  const shifted={events:v.events.map(e=>({...e,midi:e.midi===null?null:e.midi+3}))};
  const sig=Generator.fingerprint(v);
  assert.equal(Generator.similarity(sig,Generator.fingerprint(shifted)),1);
  const replacement=Generator.generate(input({recent:[sig]})).variants[0];
  assert.ok(Generator.similarity(sig,Generator.fingerprint(replacement))<.9);
});

test('slow, medium and fast phrases vary attacks and internal resolutions',()=>{
  const frets=new Set();
  for(const speed of ['slow','medium','fast']) {
    const rhythms=[new Set(),new Set(),new Set()];
    let openEndings=0;
    for(let i=1;i<=24;i++){
      const data=Generator.generate(input({seed:i*155777,speed}));
      data.variants.forEach((v,index)=>{
        const notes=v.events.filter(e=>e.midi!==null);
        rhythms[index].add(notes.map(e=>e.tick).join(','));
        if(notes.filter(e=>e.bar===0).at(-1).midi%12!==0)openEndings++;
        assert.equal(notes.at(-1).midi%12,0);
        for(const n of notes)frets.add(n.fret);
      });
    }
    assert.ok(rhythms.every(set=>set.size>=20));
    assert.ok(openEndings>0);
  }
  assert.ok(Math.min(...frets)<5 && Math.max(...frets)>12);
});

test('moods change note choices and expression without moving the backing',()=>{
  const pitches=new Set();
  for(const mood of ['neutral','aggressive','romantic','energetic','melancholy']){
    const v=Generator.generate(input({mood})).variants[1];
    pitches.add(v.events.map(e=>e.midi).join(','));
    assert.deepEqual(v.backing.map(b=>b.tick),[0,8,16,24]);
    for(const e of v.events.filter(e=>e.midi!==null)){
      assert.ok(e.delayMs>=0 && e.delayMs<=11);
      assert.ok(e.accent>0 && e.accent<2);
    }
  }
  assert.equal(pitches.size,5);
  expectCode(()=>Generator.generate(input({mood:'invalid'})),'mood');
});

const Feedback=require('../solo-feedback.js');
test('ratings update one take, persist independently and clear on a second click',()=>{
  let raw=null;
  const store={getItem:()=>raw,setItem:(k,v)=>{raw=v;}};
  const data=Generator.generate(input());
  const take=Feedback.take(data.variants[0],data,{bpm:90,tuning:{id:'standard'},steps:input().steps},true,'steel');
  assert.ok(take.features.notesPerBar>0);
  assert.ok(!JSON.stringify(take).includes('Fixture'));
  let row=Feedback.change(null,take,'vote',1,0);
  row=Feedback.change(row,take,'stars',4,1);
  row=Feedback.change(row,take,'vote',-1,1);
  store.setItem(Feedback.key,JSON.stringify({version:1,rows:[row]}));
  const rows=Feedback.read(store);
  assert.equal(rows.length,1);
  assert.equal(rows[0].stars,4);
  assert.equal(rows[0].vote,-1);
  row=Feedback.change(rows[0],take,'stars',4,1);
  assert.equal(Feedback.change(row,take,'vote',-1,1),null);
  assert.throws(()=>Feedback.change(null,take,'stars',6,0));
});

test('broken and future feedback stores are never overwritten',()=>{
  for(const raw of ['{','{"version":2,"rows":[]}']){
    let writes=0;
    const storage={getItem:()=>raw,setItem:()=>writes++};
    assert.throws(()=>Feedback.read(storage));
    assert.equal(writes,0);
  }
});

const Features=require('../solo-features.js');
test('entropy uses bits and returns zero for empty or constant sequences',()=>{
  assert.equal(Features.entropy([]),0);
  assert.equal(Features.entropy([3,3,3]),0);
  assert.equal(Features.entropy([1,2,2,1]),1);
  assert.equal(Features.entropy([0,1,2,3]),2);
});

const exampleTake = {
  seed:42,bars:4,chords:[{midi:[60,64,67]},{midi:[62,65,69]}],
  events:Array.from({length:16},(_,i)=>({midi:60+2*(i%2),tick:i*2,durationTicks:2,
    stringNumber:3,...(i%4===0?{technique:'slide'}:{})}))
};
test('constant rhythm, repeating motifs, pitch and technique distributions are distinct',()=>{
  const f=Features.extract(exampleTake);
  assert.equal(f.rhythmEntropy,0);
  assert.equal(f.pitchClassEntropy,1);
  assert.equal(f.pitchClassDistribution[0],.5);
  assert.equal(f.pitchClassDistribution[2],.5);
  assert.equal(f.techniqueRate,.25);
  assert.equal(f.techniqueRates.slide,.25);
  assert.equal(f.techniqueRates.bend,0);
  assert.equal(f.motifRepeatRate,1-2/13);
  assert.equal(f.chordToneFraction,.5);
  assert.equal(f.strongBeatChordRate,.5);
  assert.equal(f.repeatedNoteRate,0);
});
test('chord tone fraction weights durations, cycles chords and excludes rests',()=>{
  const events=[];
  for(let i=0;i<4;i++){
    events.push({tick:i*8,midi:null,durationTicks:1},
      {tick:i*8+1,midi:i%2?62:60,durationTicks:5,stringNumber:3},
      {tick:i*8+6,midi:61,durationTicks:2,stringNumber:3});
  }
  const f=Features.extract({...exampleTake,events});
  assert.equal(f.chordToneFraction,5/7);
  assert.equal(f.strongBeatChordRate,0);
  assert.equal(f.restFraction,1/8);
  assert.equal(f.offbeatRate,.5);
  assert.equal(f.durationEntropy,1);
});
test('v0.7.0 rows gain features without mutating the legacy JSON or splitting ratings',()=>{
  const old={...exampleTake,engine:'0.7.0',features:{notesPerBar:4}};
  const raw=JSON.stringify({version:1,rows:[{take:old,vote:null,stars:5,updatedAt:'2026-01-01'}]});
  const rows=Feedback.read({getItem:()=>raw});
  assert.equal(rows[0].take.engine,'0.7.0');
  assert.equal(rows[0].take.features.pitchClassEntropy,1);
  assert.equal(Feedback.find(rows,{...old,engine:'0.7.1'}).stars,5);
  assert.equal(rows[0].updatedAt,'2026-01-01');
  assert.throws(()=>Feedback.read({getItem:()=>raw.replace('"events"','"bad"')}));
});
test('the expanded limit accepts rating 301 and allows editing at capacity',()=>{
  const row=Feedback.change(null,exampleTake,'stars',4,300);
  assert.equal(row.stars,4);
  assert.equal(Feedback.limit,2000);
  assert.throws(()=>Feedback.change(null,exampleTake,'stars',3,2000),/limit/);
  assert.equal(Feedback.change(row,exampleTake,'stars',5,2000).stars,5);
});
test('all speeds and profiles export finite distributions and preserve chord constraints',()=>{
  for(const speed of ['slow','medium','fast']){
    const data=Generator.generate(input({speed}));
    for(const v of data.variants){
      const variant=Generator.articulate(v,data.scale,Generator.techniques);
      const {features:f}=Feedback.take(variant,data,{bpm:90,tuning:{id:'standard'},steps:input().steps},false,'steel');
      assert.ok(Math.abs(f.pitchClassDistribution.reduce((a,b)=>a+b)-1)<1e-9);
      assert.ok(Math.abs(Object.values(f.techniqueRates).reduce((a,b)=>a+b)-f.techniqueRate)<1e-9);
      assert.ok(f.strongBeatChordRate===1 || f.strongBeatChordRate===null);
      assert.ok(f.chordToneFraction>=0 && f.chordToneFraction<=1);
    }
  }
});

test('GuitarJam probabilities are normalized and held-out loss beats the independent baseline',()=>{
  const model=require('../guitarjam-model.js');
  const stats=require('../training/guitarjam/metrics.json');
  assert.equal(stats.train.clips+stats.val.clips+stats.test.clips,579);
  assert.ok(stats.modelBits < stats.baselineBits);
  assert.equal(model.next.length,6);
  for(const row of [model.base,...model.next]){
    assert.equal(row.length,6);
    assert.ok(row.every(p=>p>0 && p<1));
    assert.ok(Math.abs(row.reduce((s,p)=>s+p,0)-1)<1e-6);
  }
});

test('GuitarJam can change pitches reproducibly without bypassing harmony or fretboard rules',()=>{
  const settings=input({steps:[chord(),chord([2,5,9])],bars:8});
  const rules=Generator.generate(settings);
  const assisted=Generator.generate({...settings,guitarJam:true});
  assert.deepEqual(assisted,Generator.generate({...settings,guitarJam:true}));
  assert.deepEqual(rules,Generator.generate({...settings,guitarJam:false}));
  const pitches=r=>r.variants.map(v=>v.events.map(e=>e.midi));
  assert.notDeepEqual(pitches(rules),pitches(assisted));
  for(const variant of assisted.variants){
    for(const e of variant.events){
      if(e.midi===null)continue;
      assert.ok(settings.scale.includes(e.midi%12));
      assert.equal(tuning[e.stringNumber-1]+e.fret,e.midi);
      if(e.tick%2===0) assert.ok(settings.steps[e.bar%2].pitchClasses.includes(e.midi%12));
    }
    const take=Feedback.take(variant,assisted,{...settings,tuning:{id:'standard'},bpm:90},true,'steel');
    assert.equal(take.model,'guitarjam-v1');
    assert.equal(Feedback.find([{take}],{...take,model:'rules'}),undefined);
  }
});
