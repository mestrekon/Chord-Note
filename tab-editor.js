"use strict";

function createTabEditor({input,tuning,clear,tr}) {
  const $ = id => document.getElementById(id);
  const grid = $("tab-grid"), keys = $("fret-keys");
  const blank = () => Array.from({length:6},()=>[]);
  const history = [], width = 16, limit = 656;
  let rows = blank(), row = 0, col = 0, page = 0, high = false;
  const cell = (r,c) => grid.querySelector('[data-pos="'+r+":"+c+'"]');
  const current = () => cell(row,col);

  function remember() {
    history.push({rows:rows.map(r=>r.slice()),row,col,source:input.value,tuning:tuning.value});
    if (history.length>50) history.shift();
    $("undo-tab").disabled=false;
  }
  function sync() {
    input.value=TabAnalysis.serialize(rows);
    clear();
  }
  function highlight() {
    grid.querySelector(".selected")?.classList.remove("selected");
    current()?.classList.add("selected");
    grid.querySelector(".here")?.classList.remove("here");
    grid.querySelector('[data-step="'+col+'"]')?.classList.add("here");
  }
  function move(r,c,focus=true) {
    row=Math.max(0,Math.min(5,r));
    col=Math.max(0,Math.min(Math.max(limit,...rows.map(r=>r.length))-1,c));
    if (page!==Math.floor(col/width)) render();
    highlight();
    const target=current();
    if(focus) { target.focus({preventScroll:true}); target.select(); }
    const frame=$("strings"), box=frame.getBoundingClientRect(), rect=target.getBoundingClientRect();
    if(rect.left<box.left+48) frame.scrollLeft+=rect.left-box.left-48;
    if(rect.right>box.right-4) frame.scrollLeft+=rect.right-box.right+4;
  }
  function put(value,advance=true) {
    const target=current();
    if (value!==null && (!Number.isInteger(value) || value<0 || value>24)) {
      target.value=rows[row][col]??"";
      target.select();
      $("status").textContent=tr("0–24 arasında bir perde seç.","Choose a fret from 0 to 24.");
      return;
    }
    if ((rows[row][col]??null)!==value) {
      remember();
      rows[row][col]=value;
      sync();
    }
    target.value=value??"";
    target.classList.toggle("filled",value!==null);
    if (advance) move(row,col+1);
  }
  function keypad() {
    keys.replaceChildren();
    function key(label,action) {
      const b=document.createElement("button");
      b.type="button"; b.textContent=label;
      b.onclick=action;
      keys.append(b);
    }
    for(let fret=high?13:0;fret<=(high?24:12);fret++) key(fret,()=>put(fret));
    key(high?"0–12":"13–24",()=>{high=!high;keypad();});
    key(tr("Sil","Erase"),()=>{
      if(rows[row][col]==null && col>0) move(row,col-1);
      put(null,false);
    });
  }
  function render() {
    page=Math.floor(col/width);
    const start=page*width;
    const frag=document.createDocumentFragment();
    function caption(text,cls) {
      const el=document.createElement("span");
      el.textContent=text;el.className=cls;frag.append(el);
      return el;
    }
    caption(tr("Tel","String"),"string-id step");
    for(let i=start;i<start+width;i++) caption(i+1,"step").dataset.step=i;
    getTuning(tuning.value || "standard").midi.forEach((pitch,r)=>{
      const name=TabAnalysis.note(pitch);
      caption((r+1)+" "+name,"string-id");
      for(let c=start;c<start+width;c++) {
        const el=document.createElement("input");
        el.type="text";el.inputMode="none";el.autocomplete="off";el.maxLength=2;
        el.dataset.pos=r+":"+c;
        el.value=rows[r][c]??"";
        el.className="tab-slot"+(el.value!==""?" filled":"");
        el.setAttribute("aria-label",tr((r+1)+". tel "+name+", "+(c+1)+". konum","String "+(r+1)+" "+name+", step "+(c+1)));
        el.onfocus=()=>{row=r;col=c;highlight();el.select();};
        el.onclick=()=>el.select();
        el.oninput=()=>{
          if(!el.value) put(null,false);
          else put(/^\d{1,2}$/.test(el.value)?Number(el.value):NaN,!/^[12]$/.test(el.value));
        };
        el.onpaste=e=>{
          const text=e.clipboardData.getData("text").trim();
          e.preventDefault();
          if (!/^\d{1,2}(?:[ ,;-]+\d{1,2})*$/.test(text)) {
            $("status").textContent=tr("Tek tel için perde numaralarını boşlukla ayır.","Separate frets on one string with spaces.");
            return;
          }
          const frets=text.split(/[ ,;-]+/).map(Number);
          if (frets.some(n=>n>24) || col+frets.length>limit) {
            $("status").textContent=tr("0–24 arasında perde gir. En fazla 656 konum kullanabilirsin.","Enter frets 0–24, up to 656 positions.");
            return;
          }
          remember();
          frets.forEach((n,i)=>rows[row][col+i]=n);
          sync();render();move(row,col+frets.length);
        };
        el.onkeydown=e=>{
          const moves={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]," ":[0,1],Enter:[0,1],"-":[0,1]};
          if(Object.hasOwn(moves,e.key)) {
            e.preventDefault();const [dr,dc]=moves[e.key];move(row+dr,col+dc);
          } else if(e.key==="Backspace" || e.key==="Delete") {
            e.preventDefault();
            if(e.key==="Backspace" && rows[row][col]==null && col>0) move(row,col-1);
            put(null,false);
          } else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z") {
            e.preventDefault();$("undo-tab").click();
          }
        };
        frag.append(el);
      }
    });
    grid.replaceChildren(frag);
    $("step-range").textContent=(start+1)+" – "+(start+width);
    $("prev-step").disabled=page===0;
    $("next-step").disabled=start+width>=Math.max(limit,...rows.map(r=>r.length));
    $("prev-step").title=tr("Önceki 16 konum","Previous 16 steps");
    $("next-step").title=tr("Sonraki 16 konum","Next 16 steps");
    for(const id of ["prev-step","next-step"]) $(id).setAttribute("aria-label",$(id).title);
    $("undo-tab").disabled=!history.length;
    highlight();keypad();
  }
  function load(text,standard=false) {
    const next=TabAnalysis.grid(text);
    remember();
    if(standard) tuning.value="standard";
    rows=next;input.value=text;row=col=0;clear();render();$("strings").scrollLeft=0;
  }
  $("prev-step").onclick=()=>move(row,(page-1)*width);
  $("next-step").onclick=()=>move(row,(page+1)*width);
  $("reset-tab").onclick=()=>{
    remember();rows=blank();row=col=0;sync();render();$("strings").scrollLeft=0;
  };
  $("undo-tab").onclick=()=>{
    const prev=history.pop();
    if(!prev)return;
    ({rows,row,col}=prev);
    input.value=prev.source;tuning.value=prev.tuning;
    clear();render();move(row,col,false);
  };
  $("import-tab").onclick=()=>{
    try {
      load($("source-tab").value);
      $("paste-tab").open=false;
    } catch {
      $("status").textContent=tr("Altı tel satırını ve 0–24 arasındaki perde numaralarını kontrol et.","Check all six rows and fret numbers from 0 to 24.");
    }
  };
  input.value=TabAnalysis.serialize(rows);
  function mark(index) {
    grid.querySelectorAll(".tab-sounding").forEach(el=>el.classList.remove("tab-sounding"));
    if (index===null) return;
    move(row,index,false);
    grid.querySelector('[data-step="'+index+'"]').classList.add("tab-sounding");
    for(let r=0;r<6;r++) cell(r,index).classList.add("tab-sounding");
  }
  return {render,load,mark,position:()=>col,restore:c=>move(row,c,false),
    snapshot:()=>rows.map(r=>r.slice()),hasNotes:()=>rows.some(r=>r.some(n=>n!=null))};
}
