import {layout} from './heft-layout.js';
import {edition,readAlbum,writeAlbum,key,W,H,N} from './album.js';

export function mountBook(root,{images,tr,signal,notebook,row,words,back}) {
  const q=name=>root.querySelector('.'+name);
  root.innerHTML=layout(tr,back);
  const R=Math.PI/180,art=q('art'),board=q('surface'),sample=q('result');
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), round=Math.round;
  const wrap=a=>round(((a+540)%360+360)%360-180);
  const pad=n=>String(n).padStart(2,'0'), label=s=>q('message').textContent=s;
  const newCanvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
  const box=c=>c.getBoundingClientRect(), near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const set=(c,k)=>c.setAttribute('aria-pressed',String(k));
  const ctx=c=>c.getContext('2d',{willReadFrequently:true});
  const {snapshots=[],forward=[]}=notebook;
  const masks=[],wall=[],thumbs=[],foundCache=new Map();
  let active=false,gesture=null,peel=null,ref=null,expanded=false,slide=null,token='',live=null,proof=null,raf=0;
  // Two example pages and an editable first sheet.
  const start=()=>({
    v:5,mode:0,ix:0,arc:-1,negative:0,ink:0,row:0,sel:-1,
    opened:0,bound:false,parents:[],
    book:[
      [0,[[2,475,545,852,25,1],[1,391,617,793,-24,1],[3,407,470,591,65,0],[4,717,994,535,7,1]]],
      [1,[[6,415,564,1120,0,0],[6,463,609,1100,180,0],[2,534,409,446,19,1],[2,327,784,446,-161,1],[3,434,568,408,30,0]]]
    ],
    pages:[[1,[[6,388,448,962,0,0],[3,529,778,746,-12,0],[2,126,687,513,-15,1]]]],
    shots:[],library:[],chosen:[],lens:[-1,489,563,419,-18]
  });
  let w=notebook.session||start();
  function warning() {
    const box=q('capacity');
    box.hidden=false;
    box.textContent=tr('Änderungen bleiben nur bis zum Schließen der Ausstellung erhalten.',
      'Changes will only last until you close the exhibition.');
  }
  if(!notebook.session){
    try {
      const saved=readAlbum(localStorage);
      if(saved){
        const {book,shots,library,parents}=saved;
        Object.assign(w,{book,shots,library,parents,opened:book.length-1,mode:2});
      }
    } catch { warning(); }
  }
  if(row){
    w.mode=1;w.arc=row-2;w.bound=false;w.negative=0;
  }
  signal.addEventListener('abort',()=>{
    active=false;
    cancelAnimationFrame(raf);
    Object.assign(notebook,{session:w,snapshots,forward});
  },{once:true});
  const page=()=>w.pages[w.ix], layers=()=>page()[1],focus=()=>w.mode?w.lens:layers()[w.sel];
  const archival=()=>w.mode===1&&w.arc>=0;
  const reading=()=>w.mode===2,bookFind=()=>w.mode===1&&w.bound&&!archival();
  function reversed(sheet){return [sheet[0]^1,sheet[1].map(p=>[...p.slice(0,5),p[5]^1])]}
  function source(){
    if(archival())return [2,w.arc,w.negative];
    if(bookFind())return w.negative?reversed(w.book[w.opened]):w.book[w.opened];
    return page();
  }
  const state=()=>JSON.stringify(w);
  function persist() {
    try {
      writeAlbum(localStorage,edition(w));
      q('capacity').hidden=true;
    } catch { warning(); }
  }
  function commit(old){
    if(old&&old!==state()){snapshots.push(old);if(snapshots.length>75)snapshots.shift();forward.length=0}
    buttons();
  }
  function change(fn){
    if(!active||gesture||peel)return;
    finishSlide();
    const old=state();ref=null;fn();render();commit(old);
  }
  function undo(stack,dest){
    finishSlide();
    if(!stack.length||gesture||peel)return;
    const previous=w.book.length;
    dest.push(state());
    w=JSON.parse(stack.pop());
    ref=null;expanded=false;token='';foundCache.clear();
    if(previous!==w.book.length)persist();
    render();
  }
  // Only the view thumbnails are resampled. The underlying paper is a bit per pixel.
  function paint(canvas,data,width,height,mask=false,white=false){
    const surf=canvas.width===width&&canvas.height===height?canvas:newCanvas(width,height);
    const c=ctx(surf),im=c.createImageData(width,height),out=new Uint32Array(im.data.buffer);
    if(mask){const ink=white?0xffffffff:0xff000000;for(let i=0;i<out.length;i++)out[i]=data[i]?ink:0}
    else{for(let i=0;i<out.length;i++)out[i]=data[i]?0xffffffff:0xff000000}
    c.putImageData(im,0,0);
    if(surf!==canvas){const d=ctx(canvas);d.clearRect(0,0,canvas.width,canvas.height);d.imageSmoothingQuality='high';d.drawImage(surf,0,0,canvas.width,canvas.height)}
  }
  function luminance(img,wide,high,pad=false){
    const s=newCanvas(wide,high),d=ctx(s);
    let dw=wide,dh=high;
    if(pad){
      const f=Math.min(wide/img.width,high/img.height);dw=round(img.width*f);dh=round(img.height*f);
      d.fillStyle='white';d.fillRect(0,0,wide,high);
    }
    d.drawImage(img,round((wide-dw)/2),round((high-dh)/2),dw,dh);
    const rgb=d.getImageData(0,0,wide,high).data,bin=new Uint8Array(wide*high);
    for(let i=0,j=0;i<bin.length;i++,j+=4)bin[i]=rgb[j]*299+rgb[j+1]*587+rgb[j+2]*114<128000?1:0;
    return bin;
  }
  function maskFor(id){
    if(id<49)return masks[id];
    const slot=id-49;if(foundCache.has(slot))return foundCache.get(slot);
    const c=w.shots[slot],a=sampleArea(compose(w.library[c[0]]),c);
    for(let i=0;i<a.length;i++)a[i]^=1;
    foundCache.set(slot,a);return a;
  }
  function stamp(dst,p){
    const [id,x,y,d,a,color]=p,m=maskFor(id),u=Math.cos(a*R)*N/d,v=Math.sin(a*R)*N/d;
    const h=d*.5*(Math.abs(Math.cos(a*R))+Math.abs(Math.sin(a*R)));
    const x0=Math.max(0,Math.floor(x-h)),x1=Math.min(W,Math.ceil(x+h));
    const y0=Math.max(0,Math.floor(y-h)),y1=Math.min(H,Math.ceil(y+h));
    for(let j=y0;j<y1;j++){
      let s=(x0+.5-x)*u+(j+.5-y)*v+N/2,t=-(x0+.5-x)*v+(j+.5-y)*u+N/2;
      for(let i=x0;i<x1;i++,s+=u,t-=v)if(s>=0&&t>=0&&s<N&&t<N&&m[(t|0)*N+(s|0)])dst[j*W+i]=color;
    }
  }
  function compose(sheet){
    const b=new Uint8Array(W*H);
    if(sheet[0]===2){
      const m=wall[sheet[1]],z=sheet[2]^1;for(let i=0;i<b.length;i++)b[i]=m[i]^z;
    }else{
      b.fill(sheet[0]);for(const p of sheet[1])stamp(b,p);
    }
    return b;
  }
  function sampleArea(field,p){
    const [,x,y,d,a]=p,u=Math.cos(a*R)*d/N,v=Math.sin(a*R)*d/N;
    const out=new Uint8Array(N*N);
    for(let j=0,k=0;j<N;j++){
      let sx=x+(.5-N/2)*u-(j+.5-N/2)*v,sy=y+(.5-N/2)*v+(j+.5-N/2)*u;
      for(let i=0;i<N;i++,k++,sx+=u,sy+=v)out[k]=field[clamp(sy|0,0,H-1)*W+clamp(sx|0,0,W-1)];
    }
    return out;
  }
  function restrict(p){
    if(!p)return;
    p[4]=clamp(round(p[4]),-180,180);
    p[3]=clamp(round(p[3]),60,w.mode?Math.floor(W*.70):round(W*1.35));
    const r=w.mode?Math.ceil(p[3]/2*(Math.abs(Math.sin(p[4]*R))+Math.abs(Math.cos(p[4]*R)))):0;
    p[1]=clamp(round(p[1]),r,W-r);p[2]=clamp(round(p[2]),r,H-r);
  }
  function hit(p,x,y){
    const u=Math.cos(p[4]*R),v=Math.sin(p[4]*R),dx=x-p[1],dy=y-p[2];
    const sx=N/2+(dx*u+dy*v)*N/p[3],sy=N/2+(dy*u-dx*v)*N/p[3];
    if(sx<0||sx>=N||sy<0||sy>=N)return 0;
    return maskFor(p[0])[(sy|0)*N+(sx|0)]?2:1;
  }
  function sticker(id,x,y,side,angle=0,color=w.ink){
    const p=[id,round(x),round(y),round(side),round(angle),color];
    layers().push(p);w.sel=layers().length-1;w.row=Math.floor(Math.min(48,id)/7);expanded=false;
    restrict(p);
  }
  function flip(){
    if(archival()||bookFind())w.negative^=1;
    else{page()[0]^=1;layers().forEach(p=>p[5]^=1);w.ink^=1}
  }
  function refresh(){
    const key=JSON.stringify(source());
    if(key!==token){token=key;live=compose(source());paint(board,live,W,H)}
  }
  function isDuplicate(){
    if(!w.chosen.length)return false;
    return w.chosen.some(n=>{const s=w.shots[n];return JSON.stringify(w.library[s[0]])===token&&s.slice(1).every((x,i)=>x===w.lens[i+1])});
  }
  function sameOrigin(c){return JSON.stringify(w.library[c[0]])===token}
  // The frame and the proof share the exact same transform.
  function updateFrame(){
    const p=focus(),target=q('target');
    let f=p;
    if(ref){
      const c=ref[0]==='own'?w.shots[w.chosen[ref[1]]]:null;
      f=c&&sameOrigin(c)?c:null;
    }
    target.hidden=!f;
    if(f)Object.assign(target.style,{left:100*(f[1]-f[3]/2)/W+'%',top:100*(f[2]-f[3]/2)/H+'%',width:100*f[3]/W+'%',height:100*f[3]/H+'%',transform:'rotate('+f[4]+'deg)'});
    q('size').max=w.mode?70:135;
    q('angle').disabled=q('size').disabled=!p||!!ref;
    const cur=f||p;
    q('angle').value=cur?cur[4]:0;q('size').value=cur?round(cur[3]/W*100):44;
    q('deg').textContent=f?f[4]+'°':'—';q('pct').textContent=f?round(f[3]/W*100)+'%':'—';
    if(!w.mode)return;
    if(ref){
      const id=ref[0]==='own'?49+w.chosen[ref[1]]:7*(w.arc+1)+ref[1],m=maskFor(id);
      proof=new Uint8Array(m.length);for(let i=0;i<m.length;i++)proof[i]=m[i]^1;
    }else proof=sampleArea(live,w.lens);
    paint(sample,proof,N,N);
    const complete=w.chosen.length===7,dup=isDuplicate(),flat=proof.indexOf(0)===-1||proof.indexOf(1)===-1;
    const block=!complete&&!ref&&(dup||flat);
    q('words').disabled=q('proof').disabled=block;
    q('word').lang=ref||complete?tr('de','en'):'de';
    q('word').textContent=ref?tr('zurück','back'):complete?tr('überlagern','layer'):dup?words[1]:flat?'…':words[0];
    q('add').hidden=!!ref||complete||block;q('combine').hidden=!!ref||!complete;
    q('proof').setAttribute('aria-label',ref?tr('Zurück zum Sucher','Back to viewfinder'):complete?tr('Die sieben Funde überlagern','Layer the seven details'):flat?tr('Der Ausschnitt ist einfarbig','The detail is a single colour'):dup?tr('Schon gewählt','Already chosen'):tr('Ausschnitt behalten','Keep detail'));
    sample.setAttribute('aria-label',ref?tr('Ausgewähltes Bild','Selected image'):tr('Ausschnitt, gedreht um ','Detail rotated by ')+w.lens[4]+'°');
    const next=slots.own[w.chosen.length];
    if(next){next.b.disabled=!!ref||block;next.plus.hidden=next.b.disabled}
  }
  const slots={};
  for(const name of ['archive','own']){
    slots[name]=Array.from({length:7},(_,i)=>{
      const b=document.createElement('button'),c=newCanvas(160,160),plus=document.createElement('span');
      b.type='button';b.className='slot';c.setAttribute('aria-hidden','true');plus.textContent='+';
      b.append(c,plus);q(name).append(b);
      b.onclick=()=>{
        if(name==='own'&&i===w.chosen.length){take();return}
        if(!w.mode){change(()=>sticker(49+w.chosen[i],W*.5,H*.5,400));return}
        ref=ref&&ref[0]===name&&ref[1]===i?null:[name,i];render();
      };
      return {b,c,plus};
    });
  }
  function ribbons(){
    q('reference').hidden=!archival();
    q('binding').hidden=!w.mode&&!w.chosen.length;
    q('unpick').disabled=!w.chosen.length;
    for(const name of ['archive','own']){
      if(name==='archive'&&!archival())continue;
      slots[name].forEach(({b,c,plus},i)=>{
        const id=name==='archive'?7*(w.arc+1)+i:i<w.chosen.length?49+w.chosen[i]:null;
        const empty=id===null;
        b.classList.toggle('empty',empty);c.hidden=empty;plus.hidden=true;
        b.disabled=empty;
        b.setAttribute('aria-label',name==='archive'?tr('Philipp · Schatten ','Philipp · Shadow ')+pad(id+1):empty?tr('Platz ','Slot ')+(i+1):(w.mode?tr('Fund ','Detail '):tr('Aufkleben · Fund ','Stick detail '))+(i+1));
        if(!empty){
          const m=maskFor(id);
          if(m!==c.mask){const a=new Uint8Array(m.length);for(let j=0;j<a.length;j++)a[j]=m[j]^1;paint(c,a,N,N);c.mask=m}
          set(b,!!ref&&ref[0]===name&&ref[1]===i);
        }else b.removeAttribute('aria-pressed');
      });
    }
  }
  function palette(){
    q('palette').classList.toggle('neg',!!w.ink);q('palette').classList.toggle('expanded',expanded);
    set(q('dark'),!w.ink);set(q('light'),!!w.ink);
    q('expand').setAttribute('aria-expanded',String(expanded));
    q('expand').setAttribute('aria-label',expanded?tr('Stickerauswahl schließen','Close sticker selection'):tr('Alle 49 Sticker anzeigen','Show all 49 stickers'));
    q('expand').querySelector('span').textContent=expanded?tr('zurück','back'):tr('Alle 49','All 49');
    thumbs.forEach(({b,c},i)=>{
      if(c.tone!==w.ink){paint(c,masks[i],N,N,true,w.ink);c.tone=w.ink}
      b.classList.toggle('row',Math.floor(i/7)===w.row);set(b,layers()[w.sel]?.[0]===i);
    });
  }
  function buttons(){
    q('leave').disabled=!!w.mode||!live||!live.includes(1)||!live.includes(0)||expanded;
    q('undo').disabled=!snapshots.length;q('redo').disabled=!forward.length;
    q('del').disabled=q('dye').disabled=w.sel<0;
    q('cycle').disabled=!layers().length;q('top').disabled=w.sel<0||w.sel===layers().length-1;
  }
  function openFind(n,crop=null,negative=0){
    w.opened=n;w.mode=1;w.arc=-1;w.bound=true;w.negative=negative;ref=null;expanded=false;
    if(crop)w.lens=[-1,...crop.slice(1)];
    render();
  }
  function miniature(sheet){
    const c=newCanvas(144,192);
    paint(c,compose(sheet),W,H);
    c.setAttribute('aria-hidden','true');return c;
  }
  // Return to a saved parent in the polarity used for this cut.
  function provenance(){
    const row=q('lineage');row.replaceChildren();
    const seen=new Set();
    for(const [id] of w.book[w.opened][1]){
      if(id<49||seen.has(id))continue;
      seen.add(id);
      const crop=w.shots[id-49],parent=w.library[crop[0]];
      const idx=w.parents[id-49];
      if(idx<0)continue;
      const b=document.createElement('button'),small=miniature(parent),detail=newCanvas(128,128);
      const d=ctx(small);
      d.save();d.translate(crop[1]/6,crop[2]/6);d.rotate(crop[4]*R);d.lineWidth=5;d.strokeStyle='#f4ad52';d.strokeRect(-crop[3]/12,-crop[3]/12,crop[3]/6,crop[3]/6);d.restore();
      paint(detail,sampleArea(compose(parent),crop),N,N);
      detail.setAttribute('aria-hidden','true');b.type='button';
      b.setAttribute('aria-label',tr('Ausschnitt '+seen.size+' auf Seite '+(idx+1)+' wiederfinden','Find detail '+seen.size+' on page '+(idx+1)));
      b.append(small,detail);b.onclick=()=>openFind(idx,crop,parent[0]^w.book[idx][0]);row.append(b);
    }
    row.hidden=!row.childElementCount;
  }
  function displayBook(){
    for(const [k,name] of ['verso','recto'].entries()){
      const n=w.opened+k,sheet=w.book[n],btn=q(name),canvas=btn.querySelector('canvas'),link=q(k?'seekright':'seekleft');
      const caption=q(k?'rightnote':'leftnote');
      if(k)q('blank').hidden=!!sheet;
      canvas.hidden=link.hidden=!sheet;
      caption.textContent=sheet?pad(n+1)+'  ·  '+(n<2?tr('Beispiel','Example'):tr('von dir','Your page')):'';
      if(sheet){
        paint(canvas,compose(sheet),W,H);
        btn.setAttribute('aria-label',tr('Auf Seite '+(n+1)+' finden','Find on page '+(n+1)));
        link.setAttribute('aria-label',tr('Auf Seite '+(n+1)+' einen Ausschnitt suchen','Choose a detail on page '+(n+1)));
        btn.onclick=link.onclick=()=>openFind(n);
      }else{
        btn.setAttribute('aria-label',tr('Auf leerem Blatt weiterkleben','Continue on a blank sheet'));
        btn.onclick=()=>{
          if(layers().length)change(()=>addPage([1,[]]));else selectMode(0);
        };
      }
    }
    const shelf=q('shelf');
    if(shelf.book!==w.book||shelf.children.length!==w.book.length){
      shelf.replaceChildren();shelf.book=w.book;
      w.book.forEach((s,i)=>{
        const b=document.createElement('button');b.type='button';b.className='folio';
        b.setAttribute('aria-label',tr('Seite '+(i+1)+' aufschlagen','Open page '+(i+1)));
        b.append(miniature(s),pad(i+1));
        b.onclick=()=>{w.opened=i;render();};shelf.append(b);
      });
    }
    Array.from(shelf.children).forEach((el,i)=>set(el,i===w.opened));
    provenance();
  }
  function leave(){
    if(!active||w.mode||gesture||peel)return;
    refresh();buttons();if(q('leave').disabled)return;
    const c=newCanvas(W,H);ctx(c).drawImage(board,0,0);
    change(()=>{
      w.opened=w.book.push(JSON.parse(JSON.stringify(page())))-1;
      addPage([1,[]]);w.mode=2;w.bound=false;w.negative=0;
    });
    persist();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&c.animate){
      c.className='turnleaf';c.setAttribute('aria-hidden','true');q('book').append(c);
      const a=c.animate([{transform:'perspective(1400px) rotateY(0)'},{transform:'perspective(1400px) rotateY(-89deg)',offset:.49,filter:'brightness(.7)'},{transform:'perspective(1400px) rotateY(-91deg) scaleX(-1)',offset:.51,filter:'brightness(.7)'},{transform:'perspective(1400px) rotateY(-180deg) scaleX(-1)'}],{duration:570,easing:'ease-in-out'});
      a.onfinish=a.oncancel=()=>c.remove();
    }
    label(tr('Seite '+(w.opened+1)+' im Heft.','Page '+(w.opened+1)+' in the book.'));
  }
  function render(){
    if(!active)return;
    root.dataset.mode=['kleben','finden','lesen'][w.mode];
    set(q('stick'),!w.mode);set(q('find'),w.mode===1);set(q('read'),reading());
    const orig=archival(),bound=reading()||bookFind(),n=orig?w.arc:bound?w.opened:w.ix,total=orig?6:bound?w.book.length:w.pages.length;
    q('counter').textContent=pad(n+1)+' / '+pad(total);
    q('prev').disabled=n===0;q('next').disabled=n===total-1;
    q('erase').hidden=w.book.length<=2;
    if(reading()){displayBook();buttons();return}
    q('origin').querySelector('span').textContent=orig?'Philipp':bound?tr('Heft','Book'):tr('Blatt','Sheet');
    set(q('flip'),orig?!!w.negative:!source()[0]);
    if(!w.mode)palette();
    art.setAttribute('aria-label',w.mode?tr('Ausschnitt wählen','Choose detail'):tr('Sticker auf dem Blatt bewegen','Move stickers on the sheet'));
    board.setAttribute('aria-label',orig?tr('Projektion ','Projection ')+(n+1)+' · Philipp':tr('Blatt ','Sheet ')+(w.ix+1)+' · '+layers().length+tr(' Sticker',' stickers'));
    if(bound)board.setAttribute('aria-label',tr('Seite ','Page ')+(n+1));
    refresh();ribbons();updateFrame();buttons();
  }
  function schedule(){
    if(active&&!raf)raf=requestAnimationFrame(()=>{raf=0;if(!reading()){refresh();updateFrame();buttons()}});
  }
  function animate(photo,rect,end,rotation=0,delay=0){
    if(!rect.width||!end.width||!root.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const c=newCanvas(180,180),r=box(root);ctx(c).drawImage(photo,0,0,180,180);
    c.className='float';c.setAttribute('aria-hidden','true');
    Object.assign(c.style,{width:rect.width+'px',height:rect.width+'px',left:rect.left-r.left+'px',top:rect.top-r.top+'px'});
    const dx=end.left-rect.left+(end.width-rect.width)/2,dy=end.top-rect.top+(end.width-rect.width)/2;
    root.append(c);
    const a=c.animate([{transform:'none',opacity:.93},{transform:'translate('+dx+'px,'+dy+'px) rotate('+rotation+'deg) scale('+end.width/rect.width+')',opacity:.06}],{duration:480,delay,easing:'cubic-bezier(.25,.68,.28,1)',fill:'both'});
    a.onfinish=a.oncancel=()=>c.remove();
  }
  function addPage(sheet){
    w.bound=false;w.negative=0;
    w.pages.push(sheet);w.ix=w.pages.length-1;w.mode=0;w.arc=-1;w.sel=-1;w.ink=sheet[0]^1;
    expanded=false;
  }
  // Seven selections become movable stickers on a fresh sheet.
  function take(){
    if(!active||w.mode!==1)return;
    if(ref){ref=null;render();return}
    refresh();updateFrame();if(q('words').disabled)return;
    if(w.chosen.length===7){
      const old=slots.own.map(o=>[o.c,box(o.c)]),layout=[[265,260,391,-27],[556,307,365,23],[310,515,395,61],[565,574,372,-38],[242,766,365,21],[542,865,409,31],[475,559,314,16]];
      change(()=>{
        const items=layout.map((v,i)=>[49+w.chosen[i],...v,i===6?1:0]);
        addPage([1,items]);w.chosen=[];w.sel=6;
      });
      const b=box(board),k=b.width/W;
      old.forEach(([c,r],i)=>{const [x,y,d,a]=layout[i];animate(c,r,{width:k*d,left:b.left+(x-d/2)*k,top:b.top+(y-d/2)*k},a,40*i)});
      label(tr('Sieben bewegliche Sticker auf einem neuen Blatt.','Seven movable stickers on a new sheet.'));return;
    }
    const i=w.chosen.length,from=box(sample);
    change(()=>{
      let position=w.library.findIndex(a=>JSON.stringify(a)===token);
      if(position<0)position=w.library.push(JSON.parse(token))-1;
      const slot=w.shots.push([position,...w.lens.slice(1)])-1;
      w.parents.push(bookFind()?w.opened:-1);
      foundCache.delete(slot);w.chosen.push(slot);
    });
    animate(sample,from,box(slots.own[i].b));label(w.chosen.length+tr(' von sieben gewählt.',' of seven selected.'));
  }
  function selectMode(m){
    if(!active||gesture||peel||m===w.mode)return;
    finishSlide();w.bound=m===1&&reading();w.mode=m;ref=null;expanded=false;
    w.arc=-1;w.negative=0;
    render();
  }
  q('stick').onclick=()=>selectMode(0);q('find').onclick=()=>selectMode(1);
  q('read').onclick=()=>selectMode(2);q('leave').onclick=leave;
  q('erase').onclick=()=>{
    if(!confirm(tr('Alle eigenen Seiten und Entwürfe in diesem Browser löschen?',
      'Delete all your pages and drafts in this browser?')))return;
    try { localStorage.removeItem(key); }
    catch {
      q('capacity').hidden=false;
      q('capacity').textContent=tr('Löschen nicht möglich.','Unable to delete pages.');
      return;
    }
    w=start();w.mode=2;ref=null;token='';expanded=false;
    forward.length=snapshots.length=0;foundCache.clear();
    q('capacity').hidden=true;
    render();
  };
  q('new').onclick=()=>change(()=>addPage([1,[]]));
  q('flip').onclick=()=>change(flip);
  q('undo').onclick=()=>undo(snapshots,forward);q('redo').onclick=()=>undo(forward,snapshots);
  q('origin').onclick=()=>{if(gesture||peel)return;w.arc=archival()?-1:0;w.negative=0;ref=null;render();};
  for(const [name,step] of [['prev',-1],['next',1]])q(name).onclick=()=>{
    if(gesture||peel)return;
    if(archival())w.arc=clamp(w.arc+step,0,5);
    else if(reading()||bookFind()){w.opened=clamp(w.opened+step,0,w.book.length-1);w.negative=0}
    else{w.ix=clamp(w.ix+step,0,w.pages.length-1);w.sel=-1;w.ink=page()[0]^1}
    ref=null;expanded=false;render();
  };
  q('proof').onclick=q('words').onclick=take;
  q('unpick').onclick=()=>{const i=ref?.[0]==='own'?ref[1]:w.chosen.length-1;if(i>=0)change(()=>w.chosen.splice(i,1))};
  q('cycle').onclick=()=>{if(layers().length){w.sel=w.sel<0?layers().length-1:(w.sel+layers().length-1)%layers().length;render();}};
  q('dye').onclick=()=>change(()=>{focus()[5]^=1});
  q('del').onclick=()=>change(()=>{layers().splice(w.sel,1);w.sel=-1});
  q('top').onclick=()=>change(()=>{layers().push(...layers().splice(w.sel,1));w.sel=layers().length-1});
  q('expand').onclick=()=>{expanded=!expanded;palette();buttons()};
  for(const [tone,name] of ['dark','light'].entries())q(name).onclick=()=>{w.ink=tone;palette();};
  function finishSlide(){if(slide!==null){const old=slide;slide=null;commit(old)}}
  for(const name of ['size','angle']){
    const el=q(name);
    el.oninput=()=>{
      const f=focus();if(!f||ref)return;
      if(slide===null)slide=state();
      if(name==='size')f[3]=+el.value*W/100;else f[4]=+el.value;
      restrict(f);schedule();
    };
    el.onchange=el.onblur=finishSlide;
  }
  function local(x,y){
    const b=box(art);return {x:(x-b.left)*W/b.width,y:(y-b.top)*H/b.height};
  }
  function thumb(i){
    const b=document.createElement('button'),c=newCanvas(120,120);
    c.setAttribute('aria-hidden','true');b.type='button';b.className='sticker';b.setAttribute('aria-label',tr('Schatten '+pad(i+1)+' aufkleben','Stick shadow '+pad(i+1)));
    b.append(c);q('library').append(b);
    function auto(){
      const k=layers().length,angle=k*2.4,r=k?Math.min(218,95+k*15):0;
      change(()=>sticker(i,W/2+r*Math.sin(angle),H/2+r*Math.cos(angle),397));
      label(tr('Schatten '+(i+1)+' aufgeklebt.','Shadow '+(i+1)+' added.'));
    }
    b.onclick=e=>{if(e.detail===0)auto()};
    b.onpointerdown=e=>{
      if(e.button!==0||peel||gesture)return;
      peel={id:e.pointerId,x:e.clientX,y:e.clientY,node:null};
      b.setPointerCapture(e.pointerId);
    };
    b.onpointermove=e=>{
      if(e.pointerId!==peel?.id)return;
      if(!peel.node&&Math.hypot(peel.x-e.clientX,peel.y-e.clientY)>5){
        const g=newCanvas(256,256);paint(g,masks[i],N,N,true,w.ink);
        g.className='ghost';g.setAttribute('aria-hidden','true');root.append(g);peel.node=g;
      }
      if(peel.node){
        const r=box(root);Object.assign(peel.node.style,{width:(box(art).width||box(q('palette')).width)*.46+'px',left:e.clientX-r.left+'px',top:e.clientY-r.top+'px'});
      }
    };
    b.onpointerup=e=>{
      if(e.pointerId!==peel?.id)return;
      const ghost=peel.node;peel=null;ghost?.remove();
      if(!ghost||!box(art).width){auto();return}
      const p=local(e.clientX,e.clientY);
      if(p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H)change(()=>sticker(i,p.x,p.y,397));
    };
    b.onlostpointercapture=e=>{if(e.pointerId===peel?.id){peel.node?.remove();peel=null}};
    return {b,c};
  }
  // Pointer capture lets a second finger scale and rotate the same selection.
  function pair(){
    const [a,b]=Array.from(gesture.points.values());
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,near(a,b)),a:Math.atan2(b.y-a.y,b.x-a.x)/R};
  }
  art.onpointerdown=e=>{
    if(!active||e.button!==0||peel)return;
    const pt=local(e.clientX,e.clientY);
    if(gesture){
      if(gesture.points.size!==1||!focus())return;
      art.setPointerCapture(e.pointerId);gesture.points.set(e.pointerId,pt);gesture.start=pair();gesture.pose=focus().slice();return;
    }
    finishSlide();const old=state();
    if(!w.mode){
      let pick=-1;
      for(let i=layers().length-1;i>=0;i--)if(hit(layers()[i],pt.x,pt.y)===2){pick=i;break}
      if(pick===-1&&focus()&&hit(focus(),pt.x,pt.y))pick=w.sel;
      w.sel=pick;
      if(pick<0){render();return}
    }
    const f=focus();
    if(w.mode&&(ref||!hitInside(f,pt))){f[1]=pt.x;f[2]=pt.y;restrict(f)}
    ref=null;
    art.setPointerCapture(e.pointerId);
    gesture={old,base:f.slice(),points:new Map([[e.pointerId,pt]]),dx:pt.x-f[1],dy:pt.y-f[2]};
    render();
  };
  function hitInside(p,pt){
    const u=Math.cos(p[4]*R),v=Math.sin(p[4]*R),x=pt.x-p[1],y=pt.y-p[2];
    return Math.max(Math.abs(x*u+y*v),Math.abs(y*u-x*v))<=p[3]*.5;
  }
  art.onpointermove=e=>{
    if(!gesture?.points.has(e.pointerId))return;
    const p=local(e.clientX,e.clientY),f=focus();
    gesture.points.set(e.pointerId,p);
    if(gesture.points.size===2){
      const t=pair(),s=gesture.start,v=gesture.pose;
      f[1]=v[1]+t.x-s.x;f[2]=v[2]+t.y-s.y;f[3]=v[3]*t.d/s.d;f[4]=wrap(v[4]+t.a-s.a);
    }else{f[1]=p.x-gesture.dx;f[2]=p.y-gesture.dy}
    restrict(f);schedule();
  };
  art.onlostpointercapture=e=>{
    if(!gesture?.points.has(e.pointerId))return;
    gesture.points.delete(e.pointerId);
    if(gesture.points.size){
      const p=Array.from(gesture.points.values())[0];gesture.dx=p.x-focus()[1];gesture.dy=p.y-focus()[2];return;
    }
    const g=gesture;gesture=null;render();
    if(!w.mode&&String(g.base)!==String(focus()))commit(g.old);
  };
  art.onclick=e=>{if(e.detail===0){if(w.mode)take();else q('cycle').click()}};
  art.onkeydown=e=>{
    if(gesture||peel)return;
    if(!w.mode&&e.key==='Delete'&&focus()){q('del').click();return}
    const n=e.shiftKey?30:6,delta={ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,-n],ArrowDown:[0,n]}[e.key];
    if(!delta||!focus())return;
    e.preventDefault();const p=focus(),old=state();ref=null;p[1]+=delta[0];p[2]+=delta[1];restrict(p);render();
    if(!w.mode)commit(old);
  };
  root.addEventListener('keydown',e=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();q(e.shiftKey?'redo':'undo').click()}
  });
  images.forEach((img,i)=>{
    if(i<49)masks.push(luminance(img,N,N));
    else wall.push(luminance(img,W,H,true));
  });
  for(let i=0;i<49;i++)thumbs.push(thumb(i));
  active=true;
  render();
}
