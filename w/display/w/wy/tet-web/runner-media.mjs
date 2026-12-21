/* A browser GIF of native TET RGB frames, with the original 24 Hz cadence.
 * This is not a reproduction of FFmpeg's 512px Lanczos scaling or palette. */
export const NATIVE_FPS=24;
const MAX_INPUT=48*1024**2, MAX_OUTPUT=64*1024**2, MAX_FRAMES=2000;
const ascii=str=>Uint8Array.from(str,c=>c.charCodeAt(0));
const le=n=>[n&255,n>>>8&255];
const isSpace=x=>x===32||(x>=9&&x<=13);
const asBytes=raw=>{
  if(raw instanceof Uint8Array)return raw;
  if(raw instanceof ArrayBuffer)return new Uint8Array(raw);
  throw Error('Binäre Bilddaten erwartet.');
};
export function readPpm(raw){
  const data=asBytes(raw);
  let p=0;
  function token(){
    for(;;){
      while(isSpace(data[p]))p++;
      if(data[p]!==35)break;
      while(p<data.length&&data[p]!==10)p++;
    }
    const start=p;
    while(p<data.length&&!isSpace(data[p])&&data[p]!==35){
      if(++p-start>10)throw Error('Ungültiger PPM-Kopf.');
    }
    return String.fromCharCode(...data.subarray(start,p));
  }
  if(token()!=='P6')throw Error('Nativer RGB24-Frame (P6) erwartet.');
  function number(){const x=token();if(!/^\d+$/.test(x))throw Error('Ungültiger PPM-Kopf.');return Number(x)}
  const width=number(),height=number(),max=number();
  if(!width||!height||width>1024||height>1024||max!==255||!isSpace(data[p]))throw Error('Ungültige Framegröße oder Farbtiefe.');
  // The byte after the one required header separator may itself be whitespace.
  p+=data[p]===13&&data[p+1]===10?2:1;
  if(data.length!==p+width*height*3)throw Error('RGB-Frame unvollständig oder zu lang.');
  return {width,height,rgb:data.subarray(p)};
}
export function nativePpmPaths(files){
  return Object.keys(files).filter(n=>/^tmp\/frames\/frame_\d+\.ppm$/.test(n)).sort((a,b)=>
    Number(a.match(/(\d+)\.ppm$/)[1])-Number(b.match(/(\d+)\.ppm$/)[1]));
}
export function observedRasterFrames(raw,plan,line,onlyBody=null){
  const data=asBytes(raw), view=new DataView(data.buffer,data.byteOffset,data.byteLength);
  if(data.length<8||data.length>96*1024**2||String.fromCharCode(...data.subarray(0,8))!=='TETMED1\0')throw Error('Unbekannter nativer Projektionsmitschnitt.');
  const prepLines=new Map(), slots=new Map(Object.values(plan.slots).map(s=>[s.line,s.parts.length]));
  const sourceLines=plan.source.split('\n').length;
  let prepared=0;
  for(let i=1;i<=sourceLines;i++){
    prepared+=1+(slots.get(i)||0);
    prepLines.set(prepared,i);
  }
  if(prepared!==plan.prepared.split('\n').length)throw Error('Quellzeilen und Messplan stimmen nicht überein.');
  const result=[];
  for(let p=8;p<data.length;){
    if(p+40>data.length)throw Error('Unvollständiger Projektionskopf.');
    const w=i=>view.getUint32(p+i*4,true);
    const n=w(0),preparedLine=w(1),body=w(2),kind=w(3),tick=Number(view.getBigInt64(p+16,true)),width=w(6),height=w(7),flags=w(8),seq=w(9);
    p+=40;
    if(n>data.length-p||kind>3||!preparedLine||!Number.isSafeInteger(tick))throw Error('Ungültiges Projektionsereignis.');
    if(kind===2&&prepLines.get(preparedLine)===line&&(onlyBody===null||onlyBody===body)){
      if(!width||!height||width>1024||height>1024||n!==width*height*3)throw Error('Ungültiger RGB-Projektionsframe.');
      result.push({width,height,rgb:data.subarray(p,p+n),tick,body,flags,seq});
      if(result.length>MAX_FRAMES)throw Error('Zu viele Frames für einen GIF-Export.');
    }
    p+=n;
  }
  return result;
}
function indexPixels(rgb){
  const index=new Uint8Array(rgb.length/3),palette=new Uint8Array(768), colors=new Map();
  for(let p=0,i=0;p<rgb.length;p+=3,i++){
    const c=(rgb[p]<<16)|(rgb[p+1]<<8)|rgb[p+2];
    let j=colors.get(c);
    if(j===undefined){
      if(colors.size===256){
        // Keep bytewise exact frames when possible. A full-range frame needs
        // a palette; use a fixed, deterministic 3:3:2 palette, no dithering.
        for(let q=0,k=0;q<rgb.length;q+=3,k++)index[k]=(rgb[q]&224)|(rgb[q+1]>>3&28)|(rgb[q+2]>>6);
        for(let k=0;k<256;k++)palette.set([Math.round((k>>5)*255/7),Math.round((k>>2&7)*255/7),(k&3)*85],k*3);
        return {index,palette,quantized:true};
      }
      j=colors.size;colors.set(c,j);palette.set(rgb.subarray(p,p+3),j*3);
    }
    index[i]=j;
  }
  return {index,palette,quantized:false};
}
function lzw(index){
  // GIF LZW with table clears before the decoder would need ten-bit codes.
  // A bounded 253-entry table keeps the encoder compact. It still compresses
  // repeated runs and arbitrary repeated color sequences.
  const dict=new Map(),out=new Uint8Array(Math.ceil((index.length*1.004+3)*9/8));
  let p=0, bits=0, acc=0, next=258;
  function emit(code){
    acc|=code<<bits;bits+=9;
    while(bits>=8){out[p++]=acc&255;acc>>>=8;bits-=8}
  }
  emit(256);
  let prefix=index[0];
  for(let i=1;i<index.length;i++){
    const value=index[i],key=prefix*256+value,match=dict.get(key);
    if(match!==undefined){prefix=match;continue}
    emit(prefix);
    if(next===511){emit(256);dict.clear();next=258}
    else dict.set(key,next++);
    prefix=value;
  }
  emit(prefix);emit(257);
  if(bits)out[p++]=acc&255;
  if(p>out.length)throw Error('LZW-Puffer erschöpft.');
  return out.subarray(0,p);
}
function packedBlocks(data){
  const buf=new Uint8Array(data.length+Math.ceil(data.length/255)+2);
  buf[0]=8; // Minimum LZW code size. Last 0 byte terminates the sub-blocks.
  let p=1;
  for(let i=0;i<data.length;i+=255){
    const block=data.subarray(i,i+255);buf[p++]=block.length;buf.set(block,p);p+=block.length;
  }
  return buf;
}
export async function encodeGif(input,{fps=NATIVE_FPS,signal}={}){
  if(!Array.isArray(input)||!input.length||input.length>MAX_FRAMES||!Number.isFinite(fps)||fps<1||fps>50)
    throw Error('Ungültige Anzahl Bilder oder GIF-Geschwindigkeit.');
  const frames=input.map(raw=>raw instanceof Uint8Array||raw instanceof ArrayBuffer?readPpm(raw):raw);
  const {width:w,height:h}=frames[0], pixelCount=w*h;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>1024||h>1024||pixelCount*3*frames.length>MAX_INPUT||
    frames.some(f=>f.width!==w||f.height!==h||!(f.rgb instanceof Uint8Array)||f.rgb.length!==pixelCount*3))
    throw Error('GIF benötigt gleich große RGB-Bilder (höchstens 1024 × 1024 und 48 MiB).');
  const chunks=[ascii('GIF89a'),Uint8Array.of(...le(w),...le(h),0xf0,0,0,0,0,0,255,255,255),
    Uint8Array.of(0x21,0xff,11,...ascii('NETSCAPE2.0'),3,1,0,0,0)];
  let total=chunks.reduce((n,a)=>n+a.length,0),quantized=false;
  for(const [i,frame] of frames.entries()){
    if(signal?.aborted)throw new DOMException('Abgebrochen','AbortError');
    const {index,palette,quantized:q}=indexPixels(frame.rgb);
    quantized||=q;
    // At 24fps this is 4 or 5 centiseconds, no accumulated drift.
    const delay=Math.round((i+1)*100/fps)-Math.round(i*100/fps);
    const ctl=Uint8Array.of(0x21,0xf9,4,0x04,...le(delay),0,0,0x2c,0,0,0,0,...le(w),...le(h),0x87);
    const packed=packedBlocks(lzw(index));
    total+=ctl.length+palette.length+packed.length;
    if(total+1>MAX_OUTPUT)throw Error('GIF überschreitet 64 MiB.');
    chunks.push(ctl,palette,packed);
    if((i&7)===7)await new Promise(r=>setTimeout(r,0));
  }
  chunks.push(Uint8Array.of(0x3b));
  return {blob:new Blob(chunks,{type:'image/gif'}),quantized,frames:frames.length,width:w,height:h,fps};
}
