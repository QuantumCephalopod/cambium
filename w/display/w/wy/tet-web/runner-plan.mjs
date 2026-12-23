/* Browser port of tet-runner/runner_core.py at Runner source 9377077.
 * Observer windows are native ⊤ lines in a disposable copy, not a simulator. */
import { TET } from './runner-format.mjs';

const enc = new TextEncoder();
const byteLength = s => enc.encode(s).length;
export const MAX_BYTES = 96 * 1024 ** 2;
const MAX_INPUT = 32 * 1024 ** 2;
export const MAX_PROGRAM = 4 * 1024 ** 2;
export const programBytes = source => byteLength(source);
const MAX_CAPTURE = 3072, MAX_TICKS = 200000, MAX_FRAMES = 20000;
const MAX_AUTO_SLOTS = 24, MAX_AUTO_PROBE_BYTES = 192 * 1024;
const ROOT = /^(P|E|F|T|D\+?[0-9]+)(?:\.([^@\s(]+))?(?=[\s(@]|$)/;
const WINDOW = /^[+-]?(?:[0-9]+(?:,[0-9]*)?|,[0-9]+)(?:[eE][+-]?[0-9]+)?$/;
const RESERVED = /^(con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[0-9¹²³]) *(?:\.|$)/i;
const LITERAL = /"([^"\r\n]+)"/g;
const SUB_P = /^\/(?:\[(?:\{(?:[wxyz]|[0-9]+)(?:\.(?:[wxyz]|[0-9]+))*\}){1,4}\])?(?:[+-]?[0-9]+(?:,[0-9]+)?:[°∠]|:[°∠][+-]?[0-9]+(?:,[0-9]+)?)>[PEFT](?:@{1,2}[+-]?[0-9]+(?:\.[+-]?[0-9]+)?)?$/;
const extOf = n => n.slice(n.lastIndexOf('.')).toLowerCase();
const digit = (n, w=2) => String(n).padStart(w,'0');
const indentOf = line => line.slice(0,line.length-line.trimStart().length);
const escaped = s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function asInt(value,min,max,message){
  if(!Number.isInteger(value)||value<min||value>max)throw Error(message);
  return value;
}
function leaf(s){
  if(typeof s!=='string'||!s||s.length>200||/[\x00-\x1f<>:"/\\|?*]/.test(s)||s.startsWith('.')||/[. ]$/.test(s)||RESERVED.test(s))
    throw Error('Ungültiger Dateiname. Bitte einen einfachen Namen ohne Pfad verwenden.');
  return s;
}
function literalKey(s){
  const path=s.replaceAll('\\','/'), parts=[];
  for(const p of path.split('/')){
    if(!p||p==='.')continue;
    if(p==='..'&&parts.length&&parts.at(-1)!=='..')parts.pop();
    else if(p!=='..'||!path.startsWith('/'))parts.push(p);
  }
  return ((path.startsWith('/')?'/':'')+parts.join('/')).toLowerCase();
}
function sites(arity,rank){
  const n=2**(rank-1);
  if(arity===1&&rank<=24)return 1;
  if(arity===2&&rank<=15)return n+1;
  if(arity===3&&rank<=8)return (n+1)*(n+2)/2;
  if(arity===4&&rank<=8)return 2*n*n+2;
  throw Error('Keine geprüfte Geometrie für Arity '+arity+', Rang '+rank+'.');
}
function timing(head){
  let depth=0,start=0,end=null;
  for(let i=0;i<head.length;i++){
    const c=head[i];
    if(c==='(')depth++;
    else if(c===')'&&depth)depth--;
    else if(c==='@'&&!depth){
      const token=head.slice(i+1).match(/^[^ \t\r\n\v\f]*/)[0];
      const slots=token.replace(/^\(+|\)+$/g,'').split('.');
      if(slots.every(s=>WINDOW.test(s))){
        const numbers=slots.slice(0,2).map(s=>Number(s.replace(',','.')));
        if(numbers.some(n=>!Number.isFinite(n)||Math.abs(n)>MAX_TICKS))
          throw Error('Zeitfenster für den interaktiven Lauf zu groß.');
        [start,end=null]=numbers.map(Math.trunc);
      }else if(token.startsWith('@')||/^(?:[PEFT]|D\+?[0-9]+)\./.test(token)||/^[\p{L}\p{N}_-]+$/u.test(token)){
        start=0;end=null;
      }
      i+=token.length;
    }
  }
  return [start,end];
}
function rootPlan(source){
  const spans=[], stack=[];
  source.split('\n').forEach((raw,index)=>{
    const t=raw.trim();
    if(!t.endsWith(':'))return;
    const head=t.replace(/:+$/,'').trim(), m=ROOT.exec(head);
    if(!m)return;
    const [_,dim,name]=m, arity=dim.startsWith('D')?Number(dim.slice(1)):'PEFT'.indexOf(dim)+1;
    const line=index+1, indent=indentOf(raw), col=byteLength(indent);
    if(arity<1||arity>4)throw Error('Zeile '+line+': Nur P, E, F, T und D1–D4.');
    while(stack.length&&stack.at(-1)>=col)stack.pop();
    if(!stack.length){
      let [start,end]=timing(head);
      const reverse=end!==null&&start>end;
      if(reverse)[start,end]=[end,start];
      spans.push({line,indent,label:dim+(name?'.'+name:''),arity,rank:1,start,end,reverse,clock:dim==='E'&&!!name,nested:[]});
    }
    stack.push(col);
    if(stack.length>24)throw Error('Zeile '+line+': zu viele Verschachtelungen.');
    const r=spans.at(-1);r.rank=Math.max(r.rank,stack.length);
    r.nested.push([line,stack.length]);
  });
  for(const r of spans)if(r.clock&&new RegExp('^\\s*⊥(?!\\s*&)[^>\\n]*>\\s*'+escaped(r.label)+'(?=[@!¡\\s=;~+_-]|$)','m').test(source))r.clock=false;
  return spans;
}
const isEdge = s=> /^[⊤⊥\\/<>]/.test(s.trimStart());
function horizonRisk(plan,lines){
  const finite=plan.filter(r=>!r.clock&&r.end!==null);
  if(!finite.length)return [];
  const latest=Math.max(...finite.map(r=>r.end));
  if(finite.length===plan.length&&latest<=550&&(finite.length===1||!lines.some(isEdge)))return [];
  let guaranteed=-Infinity;
  for(let i=0;i<plan.length;i++){
    const r=plan[i];if(r.clock||r.end===null)continue;
    const following=plan[i+1], body=lines.slice(r.line,following?following.line-1:undefined).filter(s=>s.trim());
    if(following)while(body.length&&/^[⊤\\]/.test(body.at(-1).trimStart())&&byteLength(indentOf(body.at(-1)))<=byteLength(r.indent))body.pop();
    const front=[];
    for(const s of lines.slice(0,r.line-1).reverse()){
      if(!s.trim())continue;
      if(!/^[⊤\\]/.test(s.trimStart()))break;
      front.push(indentOf(s));
    }
    if((front.length&&front.every(s=>byteLength(s)===byteLength(r.indent)))||body.some(isEdge))guaranteed=Math.max(guaranteed,r.end);
  }
  return finite.filter(r=>r.end>guaranteed);
}
function windows(r,index,stop,step,budget){
  const stem='track'+digit(index), name=stem+'.tetra';
  budget=Math.max(1,Math.min(budget,Math.floor(MAX_AUTO_PROBE_BYTES/(byteLength(r.indent)+48))));
  if(step>1&&stop===r.end&&Math.ceil((stop-r.start+1)/step)>budget)
    return [name,[name],r.indent+'⊤>"'+name+'"@'+r.start+'@@'+(step-1)+'.1'];
  const span=step>1?1:Math.ceil((stop-r.start+1)/budget);
  const parts=[], taps=[];
  for(let start=r.start;start<=stop;start+=span*step){
    const part=stop-r.start<span*step?name:stem+'_'+digit(parts.length,4)+'.tetra';
    parts.push(part);
    taps.push(r.indent+'⊤>"'+part+'"@'+start+'.'+Math.min(start+span-1,stop));
  }
  return [name,parts,taps.join('\n')];
}
function bytes(data){
  if(data instanceof Uint8Array)return data;
  if(data instanceof ArrayBuffer)return new Uint8Array(data);
  if(typeof data==='string'&&data.length<=Math.ceil(MAX_INPUT/3)*4&&/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data))
    return Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  throw Error('Abweichendes Format der Eingabedatei.');
}
const ascii = (raw,n) => String.fromCharCode(...raw.subarray(0,n));
const signatures={
  '.png':d=>ascii(d,8)==='\x89PNG\r\n\x1a\n',
  '.jpg':d=>ascii(d,3)==='\xff\xd8\xff',
  '.jpeg':d=>ascii(d,3)==='\xff\xd8\xff',
  '.webp':d=>ascii(d,4)==='RIFF'&&ascii(d.subarray(8),4)==='WEBP',
  '.gif':d=>['GIF87a','GIF89a'].includes(ascii(d,6)),
  '.ppm':d=>/^P[36]$/.test(ascii(d,2)),
};
export async function planRun({source,inputs=[],probe=true,limit=240,stride=0,preserveHorizon=false,size=192}){
  if(typeof source!=='string'||!source.trim()||byteLength(source)>MAX_PROGRAM)throw Error('Leeres oder zu großes Programm (max. 4 MiB).');
  asInt(limit,1,MAX_CAPTURE,'Messlänge außerhalb des Bereichs.');
  asInt(stride,0,100000,'Schrittweite außerhalb des Bereichs.');
  asInt(size,16,1024,'Bildgröße außerhalb des Bereichs (16–1024).');
  source=source.replace(/^\ufeff+/,'').replace(/\r\n?/g,'\n');
  if(source.includes('\0'))throw Error('NUL im Quelltext.');
  const lines=source.split('\n');
  if(!Array.isArray(inputs)||inputs.length>32)throw Error('Bitte bis zu 32 Eingabedateien wählen.');
  const byName=new Map(), slots=Object.create(null), names=Object.create(null), output=new Map(), staged=new Map(), after=new Map();
  const notes=[], caveats=[];
  let used=0;
  for(const item of inputs){
    const name=leaf(item?.name), key=name.toLowerCase(), ext=extOf(name);
    if(byName.has(key)||(!Object.hasOwn(signatures,ext)&&!['.wav','.tetra','.txt','.abc'].includes(ext)))throw Error('Doppelte oder unbekannte Eingabedatei: '+name);
    const raw=bytes(item.data);
    used+=raw.length;if(used>MAX_INPUT)throw Error('Eingaben größer als 32 MiB.');
    if(signatures[ext]&&!signatures[ext](raw))throw Error('Bildkennung passt nicht zur Dateiendung: '+name);
    if(ext==='.tetra')scan(raw);
    byName.set(key,{name,ext,raw});
  }
  for(const [i,raw] of lines.entries())if(raw.trimStart().startsWith('⊤')){
    for(const [,original] of raw.matchAll(LITERAL)){
      const filename=leaf(original.split(/[\\/]/).at(-1)), key=filename.toLowerCase();
      if(!key.endsWith('.tetra'))throw Error('Zeile '+(i+1)+': ⊤ benötigt einen .tetra-Dateinamen.');
      if(byName.has(key))throw Error('Zeile '+(i+1)+': Ausgabe und Eingabe heißen beide '+filename+'.');
      const old=output.get(key);if(old&&old.original!==original)throw Error('Zeile '+(i+1)+': Für '+filename+' überall denselben Ausgabepfad verwenden.');
      if(!old)output.set(key,{alias:'export'+digit(output.size+1)+'.tetra',original});
    }
  }
  for(const [i,raw] of lines.entries()){
    const no=i+1, bare=raw.replace(LITERAL,'""');
    const deny=msg=>{throw Error('Zeile '+no+': '+msg)};
    if((bare.match(/"/g)||[]).length!==2*[...raw.matchAll(LITERAL)].length)deny('Dateiliteral nicht geschlossen oder leer.');
    let rest=bare.trim();
    if(rest.endsWith(':')&&ROOT.test(rest.slice(0,-1).trim()))rest=rest.slice(0,-1);
    rest=rest.replace(/^[\\/]/,'');
    if(SUB_P.test(bare.trim()))rest=rest.replace(':','');
    else if(!/[⊤/]/.test(bare))rest=rest.replace(/:(?=[°∠])/g,'');
    if(/[/\\:]|\.\./.test(rest))deny('Pfade nur in Anführungszeichen. Keine externen Ausgabepfade.');
    if(bare.trimStart().startsWith('⊤')&&[...bare.matchAll(/[.\[]([^\s@\]!¡]+)/g)].some(([,x])=>RESERVED.test(x.replace(/[=;~+_-]+$/,''))))deny('Ungültiger Zielname.');
    if(bare.length>8192||(bare.match(/\*/g)||[]).length>128||/(?:\*\.){9}/.test(bare))deny('Eingabe zu groß für den interaktiven Lauf.');
    lines[i]=raw.replace(LITERAL,(_,original)=>{
      const filename=leaf(original.split(/[\\/]/).at(-1)), key=filename.toLowerCase();
      let alias=output.get(key)?.alias;
      if(!alias){
        const item=byName.get(key);
        if(!item)deny(filename+' fehlt. Datei über „Öffnen“ hinzufügen oder zusammen mit .tet auswählen.');
        if(!staged.has(key))staged.set(key,{...item,alias:'in'+digit(staged.size+1)+(['.png','.jpg','.jpeg','.webp'].includes(item.ext)?'.ppm':item.ext)});
        alias=staged.get(key).alias;
      }
      if(names[alias]&&literalKey(names[alias])!==literalKey(original))deny('Zwei Pfade verwenden denselben Dateinamen '+filename+'.');
      names[alias]??=original;
      return '"'+alias+'"';
    });
  }
  const roots=rootPlan(source);
  if(probe&&roots.length>MAX_AUTO_SLOTS){
    probe=false;
    notes.push(roots.length+" Körper: ohne zusätzliche Messpunkte. Zu sehen ist, was das Programm selbst ausgibt.");
  }
  const risky=probe?horizonRisk(roots,lines):[], atRisk=new Set(risky);
  if(roots.length>256)notes.push(roots.length+' Körper: Große Netze können länger rechnen und mehr Speicher benötigen.');
  const namesOf=xs=>xs.slice(0,3).map(r=>r.label.slice(0,40)+' (Z. '+r.line+')').concat(xs.length>3?[xs.length-3+' weitere']:[]).join(', ');
  if(risky.length){
    if(preserveHorizon)caveats.push('Keine zusätzlichen Messpunkte für '+namesOf(risky)+', damit der gemeinsame Endtick von tet erhalten bleibt.');
    else{
      const others=roots.filter(r=>!r.clock&&!atRisk.has(r));
      caveats.push('Zusätzliche ⊤-Messpunkte bei '+namesOf(risky)+' können den gemeinsamen Endtick von tet ändern'+(others.length?', auch für '+namesOf(others):'')+'. „Messpunkte ergänzen“ ausschalten, um nur mit den eigenen Kanten zu laufen.');
    }
  }
  let reserved=0, observerBytes=0;
  for(const [j,r] of roots.entries()){
    if(r.clock){notes.push(r.label+' ist ein Zeitgeber. Kein eigener räumlicher Körper.');continue;}
    const size=sites(r.arity,r.rank)*81+48;
    if(!probe||(preserveHorizon&&atRisk.has(r)))continue;
    const stop=Math.min(r.start+limit-1,r.end??Infinity), width=stop-r.start+1;
    const cap=Math.max(1,Math.floor((MAX_BYTES-68)/size)), step=stride||Math.max(1,Math.ceil(width/cap));
    reserved+=68+Math.ceil(width/step)*size;
    if(reserved>MAX_BYTES)throw Error('Messungen zusammen größer als 96 MiB. Schrittweite erhöhen oder Messfenster verkleinern.');
    if(step>1)notes.push(r.label+': Jeder '+step+'. Tick ab '+r.start+' wird erfasst.');
    if(r.end===null||stop<r.end)notes.push(r.label+': Messfenster '+r.start+' … '+stop+'. Die Laufzeit bestimmt das Programm.');
    const [name,parts,taps]=windows(r,j+1,stop,step,Math.floor(MAX_CAPTURE/Math.max(1,roots.length)));
    observerBytes+=byteLength(taps);
    if(observerBytes>2*MAX_AUTO_PROBE_BYTES)throw Error('Zu viele Messpunkte für den interaktiven Lauf.');
    after.set(r.line,taps);
    slots[name]={label:r.label,line:r.line,rank:r.arity===1?1:r.rank,step,reverse:r.reverse,start:r.start,end:r.end,stop,opening:r.nested,parts};
  }
  if(probe&&!Object.keys(slots).length&&!(preserveHorizon&&risky.length))throw Error('Kein beobachtbarer Tensor. Beispiel: T@0.57: (E.name: ist ein Zeitgeber.)');
  if(Object.values(slots).some(s=>s.parts.length>1))notes.push('Getrennte ⊤-Zeitfenster je Spur. Der Runner fügt die vollständigen Frames von tet unverändert zusammen.');
  const prepared=lines.map((s,i)=>after.has(i+1)?after.get(i+1)+'\n'+s:s).join('\n');
  const files=new Map();
  let stagedBytes=0;
  for(const item of staged.values()){
    const data=await stageFile(item,notes);
    if((stagedBytes+=data.byteLength)>MAX_INPUT)throw Error('Dateien nach der Browser-Umwandlung größer als 32 MiB.');
    files.set(item.alias,data);
  }
  return {plan:{source,prepared,slots,roots,notes,caveats,names,probe}, files, size};
}

async function stageFile({name,ext,raw},notes){
  if(ext==='.gif')throw Error(name+': Animierter GIF-Import benötigt im aktuellen WASM-Build FFmpeg. PPM, WAV oder .tetra direkt laden.');
  if(!['.png','.jpg','.jpeg','.webp'].includes(ext))return raw;
  if(typeof createImageBitmap!=='function'||typeof OffscreenCanvas!=='function')throw Error('Für Bildimport in diesem Browser bitte PPM verwenden.');
  const bmp=await createImageBitmap(new Blob([raw],{type:ext==='.jpg'?'image/jpeg':'image/'+ext.slice(1)}),{imageOrientation:'none'});
  try{
    const {width:w,height:h}=bmp;
    if(!w||!h||w*h>1024*1024||Math.max(w,h)>1024)throw Error(name+': Bild ist größer als 1024 × 1024.');
    const ctx=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});
    ctx.drawImage(bmp,0,0);
    const rgba=ctx.getImageData(0,0,w,h).data, lines=['P3\n'+w+' '+h+'\n255\n'];
    for(let i=0;i<rgba.length;){
      const end=Math.min(rgba.length,i+1024);
      let chunk='';
      for(;i<end;i+=4){
        if(rgba[i+3]!==255)throw Error(name+': Transparenter Bildimport ist über PPM nicht verlustfrei; bitte .tetra oder lokalen Runner verwenden.');
        chunk+=rgba[i]+' '+rgba[i+1]+' '+rgba[i+2]+' ';
      }
      lines.push(chunk+'\n');
    }
    notes.push(name+' → PPM · im Browser dekodiert (RGB, ohne FFmpeg).');
    return enc.encode(lines.join(''));
  }finally{bmp.close()}
}

function scan(raw){
  const r=new TET.Reader(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
  if(r.str(8)!=='TETRA\x01\0\0'||r.short()!==3)throw Error('TETRA v3 erwartet.');
  const tag=r.byte();
  if(tag>4)throw Error('Ungültige Dimension.');
  if(tag===4)r.word();
  const rank=r.word(),arity=r.word(),n=sites(arity,rank);
  if(rank<1)throw Error('Ungültiger Rang.');
  for(let j=0;j<4;j++)if(!Number.isFinite(r.num()))throw Error('Ungültiger Kristallparameter.');
  const named=r.byte();
  if(named>1)throw Error('Unbekannte Namenskennung.');
  if(named)r.str(r.short());
  const count=r.word(), head=r.i;
  if(count<1||count>MAX_FRAMES||count*(48+65*n)>raw.length-head)throw Error('Ungültige oder unvollständige Framezahl.');
  for(let f=0;f<count;f++){
    r.word(true);
    for(let p=0;p<4;p++){
      if(r.word()!==n)throw Error('Abweichende Zahl der Gitterorte.');
      r.take(16*n);
    }
    if(r.word()!==n)throw Error('Abweichende Symbolzahl.');
    for(let p=0;p<n;p++){
      const flag=r.byte();if(flag>1)throw Error('Ungültige Symbolmarkierung.');
      if(flag)r.take(16);
    }
  }
  r.finish();return {count,head};
}
export function joinTracks(parts){
  if(!parts.length)return null;
  let ref,total=0,count=0;
  const payloads=[];
  for(const raw of parts){
    const parsed=scan(raw), head=raw.subarray(0,parsed.head-8), body=raw.subarray(parsed.head);
    if(!ref){ref=head;total=ref.length+8}
    if(head.length!==ref.length||!head.every((v,i)=>v===ref[i]))throw Error('Abweichender TETRA-Kopf im Messfenster.');
    count+=parsed.count;total+=body.length;
    if(count>MAX_FRAMES||total>MAX_BYTES)throw Error('Mehr als 20 000 Frames oder 96 MiB in einer Spur.');
    payloads.push(body);
  }
  if(parts.length===1)return parts[0];
  const result=new Uint8Array(total);
  result.set(ref);new DataView(result.buffer).setBigUint64(ref.length,BigInt(count),true);
  let p=ref.length+8;
  for(const raw of payloads){result.set(raw,p);p+=raw.length}
  return result;
}
