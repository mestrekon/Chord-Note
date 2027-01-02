"use strict";

function createTabEditor({input,tuning,clear,tr}) {
  const $ = id => document.getElementById(id);
  const grid = $("tab-grid"), keys = $("fret-keys");
  const blank = () => Array.from({length:6},()=>[]);
  const history = [], width = 16, limit = 656;
  let rows = blank(), row = 0, col = 0, page = 0, high = false;
  const cell = (r,c) => grid.querySelector('[data-pos="'+r+":"+c+'"]');
  const current = () => cell(row,col);

  const tech=$("tab-tech"), lengths=[...document.querySelectorAll("[data-length]")];
  const slideLength=$("slide-length"), bpm=$("tab-bpm");
  let pendingSlide=0;
  const lengthKeys="qwerty";
  const techniqueKeys={h:"hammer",p:"pull",s:"slide",b:"bend",v:"vibrato",m:"mute",n:""};
  const applyAll=$("all-lengths"), feedback=$("edit-feedback");
  const symbols={hammer:"H",pull:"P",slide:"S",vibrato:"~",bend:"B",mute:"PM"};
  let attrs=new Map(), duration=8, technique="", following=false;
  const key=(r,c)=>r+":"+c;
  const expression=()=>Array.from(attrs.values());
  function assign(r,c,d,t,slide=0) {
    if(rows[r][c]==null || (d===8 && !t)) attrs.delete(key(r,c));
    else attrs.set(key(r,c),t==="slide" && slide ? [r,c,d,t,slide] : [r,c,d,t]);
  }
  function decorate(el,r,c) {
    const spec=attrs.get(key(r,c));
    const text=el.value ? "1/"+(spec?.[2]??8)+(spec?.[3]?" "+symbols[spec[3]]:"") : "";
    el.parentElement.dataset.label=isLink(spec?.[3]) ? text.split(" ")[0] : text;
    el.title=text;
  }
  const isLink=t=>["hammer","pull","slide"].includes(t);
  // Saved links belong to their destination. Draw them in the gap instead.
  function links(r) {
    const start=page*width, line=rows[r];
    let prev=line.slice(0,start).findLastIndex(n=>n!=null);
    for(let c=start;c<start+width;c++) {
      const wrap=cell(r,c).parentElement;
      wrap.querySelector(".tab-link")?.remove();
      if(line[c]==null)continue;
      const from=prev;
      prev=c;
      const t=attrs.get(key(r,c))?.[3]??"";
      if(from<0 || line[from]===line[c] || (t && !isLink(t)))continue;
      const finger=line[from]<line[c]?"hammer":"pull";
      const active=t===finger || t==="slide";
      const next=!active ? finger : t==="slide" ? "" : "slide";
      const names={hammer:"Hammer-on",pull:"Pull-off",slide:"Slide","":"Normal"};
      const button=document.createElement("button");
      button.type="button";
      button.className="tab-link"+(active?" linked":"")+(c===start?" incoming":"");
      button.textContent=active?symbols[t]:"+";
      button.title=tr((r+1)+". tel","String "+(r+1))+" · "+line[from]+" → "+line[c]+" · "+
        names[active?t:""]+tr(" · Değiştir → "," · Change to ")+names[next];
      button.setAttribute("aria-label",button.title);
      button.onclick=()=>{
        move(r,c);
        change(selectedLength(),next);
        audition();
      };
      wrap.append(button);
    }
  }
  function slideTime() {
    const seconds=240/(selectedLength()*bpm.valueAsNumber);
    $("slide-time").textContent=bpm.validity.valid ? Math.round(1000*slideSeconds(seconds,+slideLength.value))+" ms" : "";
  }
  bpm.addEventListener("input",slideTime);
  slideLength.onchange=()=>{
    change(selectedLength(),"slide",+slideLength.value);
    if(rows[row][col]!=null)audition();
  };
  function tools() {
    feedback.textContent="";
    applyAll.disabled=!rows.some(r=>r.some(n=>n!=null));
    const existing=rows[row][col]!=null;
    const spec=attrs.get(key(row,col));
    const d=existing ? spec?.[2]??8 : duration;
    applyAll.title=tr("Tüm notaları 1/"+d+" yap (A)","Set all notes to 1/"+d+" (A)");
    tech.value=existing ? spec?.[3]??"" : technique;
    for(const b of lengths)b.setAttribute("aria-pressed",String(+b.dataset.length===d));
    $("slide-controls").hidden=tech.value!=="slide";
    slideLength.options[0].textContent=tr("Otomatik","Auto");
    slideLength.value=existing ? spec?.[4]??0 : pendingSlide;
    if(tech.value==="slide")slideTime();
    $("edit-hint").textContent=tr((row+1)+". tel · "+(col+1)+". konum · ","String "+(row+1)+" · Step "+(col+1)+" · ")+
      (existing?tr("Seçili notayı düzenle","Edit selected note"):tr("Sonraki nota","Next note"));
    const prev=rows[row].slice(0,col).findLast(n=>n!=null);
    const delta=rows[row][col]-prev;
    if(isLink(tech.value)) {
      const hint={
        hammer:tr("Aynı telde daha yüksek perdeye geç.","Move to a higher fret on the same string."),
        pull:tr("Aynı telde daha düşük perdeye geç.","Move to a lower fret on the same string."),
        slide:tr("Aynı telde farklı bir perdeye geç.","Move to another fret on the same string.")
      };
      if(!existing || prev==null || delta===0 || (tech.value==="hammer" && delta<0) || (tech.value==="pull" && delta>0))
        $("edit-hint").textContent=hint[tech.value];
    }
  }
  function selectedLength() {
    return +lengths.find(b=>b.getAttribute("aria-pressed")==="true").dataset.length;
  }
  function change(d,t,slide=t==="slide" ? +slideLength.value : 0) {
    following=false;
    if(!current())render();
    const spec=attrs.get(key(row,col));
    if(rows[row][col]!=null) {
      if ((spec?.[2]??8)!==d || (spec?.[3]??"")!==t || (spec?.[4]??0)!==slide) {
        remember();
        assign(row,col,d,t,slide);
        decorate(current(),row,col);
        links(row);
        $("notice").textContent="";
      }
    } else if(duration!==d || technique!==t || pendingSlide!==slide) {
      remember();
      duration=d;technique=t;pendingSlide=slide;
    }
    tools();focusCell();
  }
  lengths.forEach((b,i)=>{
    const shortcut=lengthKeys[i].toUpperCase();
    const kbd=document.createElement("kbd");
    kbd.textContent=shortcut;
    b.setAttribute("aria-keyshortcuts",shortcut);
    b.append(kbd);
    b.onclick=()=>change(+b.dataset.length,tech.value);
  });
  for(const [shortcut,value] of Object.entries(techniqueKeys)) {
    const option=tech.querySelector('[value="'+value+'"]');
    option.textContent+=" · "+shortcut.toUpperCase();
    option.setAttribute("aria-keyshortcuts",shortcut.toUpperCase());
  }
  tech.onchange=()=>change(selectedLength(),tech.value);
  applyAll.onclick=()=>{
    following=false;
    const d=selectedLength();
    let count=0;
    rows.forEach((line,r)=>line.forEach((fret,c)=>{
      if(fret==null)return;
      const spec=attrs.get(key(r,c));
      if((spec?.[2]??8)===d)return;
      if(!count)remember();
      assign(r,c,d,spec?.[3]??"",spec?.[4]);
      count++;
    }));
    if(!count && duration!==d)remember();
    duration=d;
    $("notice").textContent="";
    render();focusCell();reveal(current());
    feedback.textContent=tr("Tüm notalar 1/"+d+" · "+count+" nota değişti.","All notes set to 1/"+d+" · "+count+" changed.");
  };
  function focusCell() {
    if(!current())render();
    if(document.activeElement!==current()) {
      current().focus({preventScroll:true});
      current().select();
    }
  }
  // Preserve the edit position independently of the sounding column.
  document.addEventListener("click",e=>{
    if (e.target.closest("input,textarea,select,option,label,summary,a,#quick-save,#tab-volume,[contenteditable=true]")) return;
    if (e.detail && !window.getSelection()?.toString()) focusCell();
  });
  for(const id of ["guitar-type","tab-tone","tuning","scales"]) {
    $(id).addEventListener("change",()=>queueMicrotask(focusCell));
  }
  $("tab-bpm").addEventListener("keydown",e=>{
    if(e.key==="Enter" && e.target.reportValidity()) { e.preventDefault();focusCell(); }
  });
  document.addEventListener("keydown",e=>{
    if(e.defaultPrevented || e.altKey || e.isComposing)return;
    const slot=e.target.matches(".tab-slot");
    if(!slot && e.target.closest("input,textarea,select,[contenteditable=true]"))return;
    const letter=e.key.toLowerCase();
    if(e.ctrlKey || e.metaKey) {
      if(letter==="z" && !e.shiftKey) {
        e.preventDefault();
        if(!e.repeat)$("undo-tab").click();
      }
      return;
    }
    if(!slot && /^[0-9]$/.test(e.key)) {
      e.preventDefault();focusCell();put(+e.key,!/^[12]$/.test(e.key));
      return;
    }
    if(letter.length!==1)return;
    const index=lengthKeys.indexOf(letter);
    if(index<0 && letter!=="a" && !Object.hasOwn(techniqueKeys,letter))return;
    e.preventDefault();
    if(e.repeat)return;
    if(index>=0) change(+lengths[index].dataset.length,tech.value);
    else if(letter==="a")applyAll.click();
    else change(selectedLength(),techniqueKeys[letter]);
  });
  document.addEventListener("pointerdown",e=>{
    if(e.target.closest("#tab-grid,#fret-keys,#expression,.edit-tools"))following=false;
  },true);
  function remember() {
    history.push({attrs:new Map(attrs),duration,technique,pendingSlide,rows:rows.map(r=>r.slice()),row,col,source:input.value,tuning:tuning.value});
    if (history.length>50) history.shift();
    $("undo-tab").disabled=false;
  }
  function sync() {
    input.value=TabAnalysis.serialize(rows);
    clear();
  }
  function highlight() {
    tools();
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
    reveal(target);
  }
  function reveal(target) {
    const frame=$("strings"), box=frame.getBoundingClientRect(), rect=target.getBoundingClientRect();
    if(rect.left<box.left+48) frame.scrollLeft+=rect.left-box.left-48;
    if(rect.right>box.right-4) frame.scrollLeft+=rect.right-box.right+4;
  }
  function audition(pending=false) {
    grid.dispatchEvent(new CustomEvent("tab-preview",{detail:{row,col,fret:rows[row][col],pending}}));
  }
  function put(value,advance=true,continueFret=false) {
    following=false;
    if(!current())render();
    const target=current();
    if (value!==null && (!Number.isInteger(value) || value<0 || value>24)) {
      target.value=rows[row][col]??"";
      target.select();
      $("status").textContent=tr("0–24 arasında bir perde seç.","Choose a fret from 0 to 24.");
      return;
    }
    if ((rows[row][col]??null)!==value) {
      if (!continueFret) remember();
      const empty=rows[row][col]==null;
      rows[row][col]=value;
      if(empty || value===null)assign(row,col,duration,technique,pendingSlide);
      technique="";pendingSlide=0;
      sync();
    }
    target.value=value??"";
    target.classList.toggle("filled",value!==null);
    decorate(target,row,col);links(row);tools();
    audition(!advance && (value===1 || value===2));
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
  function render(view=col) {
    page=Math.floor(view/width);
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
        let firstDigit=false;
        el.onfocus=()=>{row=r;col=c;highlight();el.select();};
        el.onblur=()=>{firstDigit=false;};
        el.onclick=()=>el.select();
        el.oninput=()=>{
          // Treat both digits of a typed fret as one undoable edit.
          const second=firstDigit && el.value.length===2;
          firstDigit=/^[12]$/.test(el.value) && rows[r][c]!==Number(el.value);
          if(!el.value) put(null,false);
          else put(/^\d{1,2}$/.test(el.value)?Number(el.value):NaN,!/^[12]$/.test(el.value),second);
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
          frets.forEach((n,i)=>{rows[row][col+i]=n;assign(row,col+i,duration,i===0?technique:"",pendingSlide);});
          technique="";pendingSlide=0;
          sync();render();move(row,col+frets.length);
        };
        el.onkeydown=e=>{
          if(!/^[0-9]$/.test(e.key))firstDigit=false;
          if(e.code!=="Space")following=false;
          const moves={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0],Enter:[0,1],"-":[0,1]};
          if(Object.hasOwn(moves,e.key)) {
            e.preventDefault();
            const [dr,dc]=moves[e.key], oldRow=row, oldCol=col;
            move(row+dr,col+dc);
            if(e.key.startsWith("Arrow") && (oldRow!==row || oldCol!==col)) {
              audition();
            }
          } else if(e.key==="Backspace" || e.key==="Delete") {
            e.preventDefault();
            if(e.key==="Backspace" && rows[row][col]==null && col>0) move(row,col-1);
            put(null,false);
          }
        };
        const wrapper=document.createElement("div");
        wrapper.className="slot-wrap";
        wrapper.append(el);
        decorate(el,r,c);
        frag.append(wrapper);
      }
    });
    grid.replaceChildren(frag);
    rows.forEach((_,r)=>links(r));
    $("step-range").textContent=(start+1)+" – "+(start+width);
    $("prev-step").disabled=page===0;
    $("next-step").disabled=start+width>=Math.max(limit,...rows.map(r=>r.length));
    $("prev-step").title=tr("Önceki 16 konum","Previous 16 steps");
    $("next-step").title=tr("Sonraki 16 konum","Next 16 steps");
    for(const id of ["prev-step","next-step"]) $(id).setAttribute("aria-label",$(id).title);
    $("undo-tab").disabled=!history.length;
    highlight();keypad();
  }
  function load(text,standard=false,saved=[]) {
    const next=TabAnalysis.grid(text);
    remember();
    if(standard) tuning.value="standard";
    rows=next;attrs=new Map();duration=8;technique="";pendingSlide=0;
    for(const entry of saved)assign(...entry);
    input.value=text;row=col=0;clear();render();$("strings").scrollLeft=0;
  }
  $("prev-step").onclick=()=>move(row,(page-1)*width);
  $("next-step").onclick=()=>move(row,(page+1)*width);
  $("reset-tab").onclick=()=>{
    remember();attrs=new Map();duration=8;technique="";pendingSlide=0;rows=blank();row=col=0;sync();render();$("strings").scrollLeft=0;
  };
  $("undo-tab").onclick=()=>{
    const prev=history.pop();
    if(!prev)return;
    following=false;
    const contentChanged=input.value!==prev.source || tuning.value!==prev.tuning;
    ({rows,row,col,attrs,duration,technique,pendingSlide}=prev);
    input.value=prev.source;tuning.value=prev.tuning;
    if(contentChanged)clear();
    else $("notice").textContent="";
    render();move(row,col);
    feedback.textContent=tr("Son işlem geri alındı.","Last action undone.");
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
    if(index===null) {
      if(following)move(row,col,document.activeElement===document.body);
      following=false;
      return;
    }
    if(following && Math.floor(index/width)!==page)render(index);
    const step=grid.querySelector('[data-step="'+index+'"]');
    if(!step)return;
    if(following)reveal(step);
    step.classList.add("tab-sounding");
    for(let r=0;r<6;r++)cell(r,index).classList.add("tab-sounding");
  }
  return {render,load,mark,expression,focusCell,follow:()=>{following=true;},
    snapshot:()=>rows.map(r=>r.slice()),hasNotes:()=>rows.some(r=>r.some(n=>n!=null))};
}
