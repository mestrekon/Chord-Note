const test=require('node:test');
const assert=require('node:assert/strict');
const Transfer=require('../workspace-transfer.js');
const Library=require('../library.js');
const draft=()=>({version:1,steps:[{selection:[0,1,0,2,3,null],tuningId:'standard',chordId:'0:major:0',contextId:null,accidental:'sharp',label:'C'}],tuningId:'dadgad',bpm:90,keyId:'0:major',scaleId:'0:ionian'});
function storage(){const entries=new Map();return {entries,getItem:key=>entries.get(key)??null,setItem:(key,value)=>entries.set(key,value)};}
test('tab-session handoff preserves ordered snapshots and never writes the saved library',()=>{
  const store=storage(),data=draft();store.setItem(Library.key,'existing library');
  const saved=Transfer.save(store,data);assert.deepEqual(Transfer.read(store),{value:data,error:null});
  saved.steps[0].selection[0]=12;data.steps[0].label='changed';
  assert.equal(Transfer.read(store).value.steps[0].selection[0],0);assert.equal(Transfer.read(store).value.steps[0].label,'C');assert.equal(store.getItem(Library.key),'existing library');
  const empty={...draft(),steps:[]};Transfer.save(store,empty);assert.deepEqual(Transfer.read(store).value.steps,[]);
});
test('malformed and future session data remain untouched and do not become a partial sequence',()=>{
  const store=storage();
  for(const raw of ['broken',JSON.stringify({...draft(),version:2}),JSON.stringify({...draft(),bpm:900}),JSON.stringify({...draft(),steps:[draft().steps[0],null]})]){
    store.setItem(Transfer.key,raw);assert.deepEqual(Transfer.read(store),{value:null,error:'format'});assert.equal(store.getItem(Transfer.key),raw);
  }
  for(const patch of [{steps:Array(17).fill(draft().steps[0])},{keyId:'bad'},{scaleId:'<script>'},{tuningId:''},{bpm:40.5}])assert.throws(()=>Transfer.save(store,{...draft(),...patch}));
});
test('blocked session reads and writes are explicit and leave existing saved data alone',()=>{
  assert.deepEqual(Transfer.read({getItem(){throw new Error('blocked');}}),{value:null,error:'read'});
  assert.throws(()=>Transfer.save({setItem(){throw new Error('blocked');}},draft()),/blocked/);
  assert.deepEqual(Transfer.read(storage()),{value:null,error:null});
});
