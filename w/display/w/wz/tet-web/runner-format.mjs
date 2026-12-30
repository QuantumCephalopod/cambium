/* TETRA v3 readout. No dynamics, no interpolation, no rank inference from file size. */
'use strict';
const TET=(()=>{
  const little=new Uint8Array(new Uint16Array([1]).buffer)[0]===1;
  const labels=['ψ','ψ · Material','ψ · Fluss','^','^ · Material','^ · Fluss','Symbol'];
  const abbr=['ψ','ψ!','ψ~','^','^!','^~','S'];
  const LANG='wxyz';
  // Match runner_core.scan and the shipped geometry catalog for local replay.
  const maxSites=32770,maxRank=[0,24,15,8,8];
  function checkShape(arity,rank){
    if(!(rank>=1&&rank<=maxRank[arity]))throw Error('Nicht unterstützte Gittergeometrie.')
  }
  class Reader{
    constructor(b){
      if(b.byteLength>96*1024**2)throw Error('Spur größer als 96 MiB.');
      this.v=new DataView(b);this.i=0
    }
    take(n){
      const p=this.i;this.i+=n;
      if(!Number.isSafeInteger(n)||n<0||this.i>this.v.byteLength)throw Error('Unvollständige .tetra-Daten.');
      return p
    }
    byte(){return this.v.getUint8(this.take(1))}
    short(){return this.v.getUint16(this.take(2),true)}
    word(signed=false){
      const v=Number(signed?this.v.getBigInt64(this.take(8),true):this.v.getBigUint64(this.take(8),true));
      if(!Number.isSafeInteger(v))throw Error('64-Bit-Wert überschreitet die exakte Anzeigegrenze.');
      return v;
    }
    num(){return this.v.getFloat64(this.take(8),true)}
    // Rust String::from_utf8 preserves a leading U+FEFF in a counted name.
    str(n){return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(new Uint8Array(this.v.buffer,this.take(n),n))}
    vec(n){
      if(this.word()!==n)throw Error('Abweichende Zahl der Gitterorte.');
      if(!little)return Float64Array.from({length:2*n},()=>this.num());
      const i=this.take(n*16);
      return new Float64Array(this.v.buffer.slice(i,i+n*16))
    }
    finish(){if(this.i!==this.v.byteLength)throw Error('Überzählige Daten in der Spur.')}
  }
  function frames(reader,count,sites){
    if(!Number.isInteger(count)||!Number.isInteger(sites)||count<0||count>20000||sites<1||sites>maxSites)throw Error('Spur außerhalb des Messbereichs.');
    // Tick, five vector lengths, four complex planes and a presence byte per site.
    if(count*(48+65*sites)>reader.v.byteLength-reader.i)throw Error('Unvollständige .tetra-Daten.');
    const result=[];
    for(let i=0;i<count;i++){
      const tick=reader.word(true);
      const fields=[reader.vec(sites),reader.vec(sites),reader.vec(sites),reader.vec(sites)];
      if(reader.word()!==sites)throw Error('Symbolzahl weicht vom Gitter ab.');
      const symbols=new Map();
      for(let j=0;j<sites;j++){
        const flag=reader.byte();
        if(flag===1) symbols.set(j,[reader.num(),reader.num()]);
        else if(flag!==0) throw Error('Ungültige Symbolmarkierung.');
      }
      result.push({tick,fields,symbols})
    }
    reader.finish();
    return result;
  }
  function file(buf){
    const r=new Reader(buf);
    if(r.str(8)!=='TETRA\x01\0\0'||r.short()!==3)throw Error('Erwartet wird eine .tetra-Datei mit Formatversion 3.');
    const tag=r.byte(),dim=tag===4?'D'+r.word():'PEFT'[tag];
    if(!dim)throw Error('Unbekannte Dimension.');
    const rank=r.word(),arity=r.word(),params=[r.num(),r.num(),r.num(),r.num()];
    checkShape(arity,rank);
    if(!params.every(Number.isFinite))throw Error('Ungültige Kristallparameter.');
    const present=r.byte();if(present>1)throw Error('Ungültige Namenskennung.');
    const body=present?r.str(r.short()):'';
    const count=r.word();if(count===0)throw Error('Leere Spur.');
    r.word(true);const sites=r.word();r.i-=16;
    const values=frames(r,count,sites);
    // Keep original order (including duplicates) while exposing the full tick window.
    let first=values[0].tick,last=first;
    for(const f of values){first=Math.min(first,f.tick);last=Math.max(last,f.tick)}
    return {dim,rank,arity,params,body,sites,mesh:arity+'-'+(arity===1?1:rank),values,first,last}
  }
  function mesh(buf){
    let p=0;const words=new Uint32Array(buf);
    function slice(n){if(!Number.isInteger(n)||n<=0||p+n>words.length)throw Error('Unvollständiges Gitter.');p+=n;return words.subarray(p-n,p)}
    if(words[p++]!==0x4d544554||words[p++]!==1)throw Error('Gitterversion unbekannt.');
    const arity=words[p++],rank=words[p++],n=words[p++],sites=words[p++],count=words[p++];
    checkShape(arity,rank);
    if(count!==rank||!n||!sites||sites>maxSites)throw Error('Ungültiger Gitterkopf.');
    const xyz=slice(sites*3),levels=[],paths=[],aliases=Array.from({length:sites},()=>[]);
    if(xyz.some(v=>v>n))throw Error('Ungültige Gitterkoordinaten.');
    for(let i=0;i<count;i++){
      const raw=slice(words[p++]*4);
      if(raw.some(v=>v>=sites))throw Error('Ungültige Zellenecke.');
      levels.push(raw)
    }
    for(let i=0;i<rank;i++){
      const list=slice(words[p++]);
      if(list.length!==arity**(i+1))throw Error('Unvollständige Adresstabelle.');
      paths.push(list);
      for(let j=0;j<list.length;j++){
        const v=list[j];if(v>=sites)throw Error('Ungültiger Adressverweis.');
        let a=j,letters=[];
        for(let l=0;l<=i;l++){letters.unshift(LANG[a%arity]);a=Math.floor(a/arity)}
        const names=aliases[v];
        if(!names.length||names[0].length===2*i+1)names.push(letters.join('.'));
      }
    }
    if(p!==words.length)throw Error('Beschädigter Geometriekatalog.');
    function resolve(s){
      const k=s.trim().toLowerCase();
      if(/^#\d+$/.test(k))return Number(k.slice(1))<sites?Number(k.slice(1)):-1;
      const letters=k.split('.');
      if(letters.length>rank||letters.some(x=>x.length!==1||!LANG.slice(0,arity).includes(x)))return -1;
      const index=letters.reduce((m,x)=>arity*m+LANG.indexOf(x),0);
      return paths[letters.length-1][index]??-1
    }
    const coords=i=>[xyz[3*i],xyz[3*i+1],xyz[3*i+2]];
    const title=i=>aliases[i].join(' ≡ ')||'#'+i;
    const cells=levels.map((a,level)=>{
      const edges=[],seen=new Set(),nodes=new Set(),faces=[];
      for(let j=0;j<a.length;j+=4){
        const vs=Array.from(new Set(a.subarray(j,j+4)));
        for(let k=0;k<vs.length;k++){
          const v=vs[k];nodes.add(v);
          for(let l=k+1;l<vs.length;l++){
            const t=vs[l],key=Math.min(v,t)*sites+Math.max(v,t);
            if(!seen.has(key)){seen.add(key);edges.push(v,t)}
            if(a.length<=1024)for(let m=l+1;m<vs.length;m++)faces.push([v,t,vs[m]]);
          }
        }
      }
      return {level,raw:a,edges:Uint32Array.from(edges),faces,indices:Uint32Array.from(nodes)}
    });
    return {arity,rank,n,xyz,sites,cells,paths,aliases,coords,title,resolve};
  }
  function pair(frame,plane,v){
    if(!frame)return [NaN,NaN];
    const j=v*2,F=frame.fields;
    if(plane===6){
      const s=frame.symbols.get(v);
      return s?[s[0]*Math.cos(s[1]*Math.PI/180),s[0]*Math.sin(s[1]*Math.PI/180)]:[0,0]
    }
    const start=plane<3?0:2,k=plane%3;
    if(k===0)return [F[start][j]+F[start+1][j],F[start][j+1]+F[start+1][j+1]];
    const a=F[start+k-1];return [a[j],a[j+1]];
  }
  function polar(frame,plane,v){
    const [re,im]=pair(frame,plane,v),mag=Math.hypot(re,im);
    return {re,im,mag,angle:mag?Math.atan2(im,re)*180/Math.PI:NaN}
  }
  function field(frame,plane,sites){
    const mag=new Float64Array(sites),ang=new Float64Array(sites);
    let hi=0,hot=0,mean=0,valid=0;
    for(let i=0;i<sites;i++){
      const [x,y]=pair(frame,plane,i),m=Math.hypot(x,y);
      if(!Number.isFinite(m))continue;
      valid++;mag[i]=m;ang[i]=m?Math.atan2(y,x):0;
      if(m>hi){hi=m;hot=i}
      mean+=(m-mean)/valid;
    }
    return {mag,ang,hi,hot,mean:valid?mean:NaN,invalid:sites-valid}
  }
  function at(values,t){
    // Last complete sample at or before t. The caller labels gaps explicitly.
    let a=0,b=values.length;
    while(a<b){const m=(a+b)>>1;if(values[m].tick<=t)a=m+1;else b=m}
    return a-1
  }
  function ordered(values){
    const out=values.slice();
    if(out.some((f,i)=>i>0&&out[i-1].tick>f.tick))out.sort((a,b)=>a.tick-b.tick);
    return out;
  }
  return {Reader,frames,file,mesh,pair,polar,field,at,ordered,labels,abbr};
})();
if(typeof module!=='undefined')module.exports=TET;


export { TET };
