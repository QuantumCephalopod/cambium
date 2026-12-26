// Display lends its camera and TET's actual mesh. Keep a word, its path and
// the shared physical site separate, even when two words have equal traces.
import {TET} from './runner-format.mjs';
import {moleculeLens} from './cmrl-lens.mjs';
const genes='wxyz', id=n=>String(n).padStart(3,'0');
const path=p=>[6,4,2,0].map(shift=>genes[p>>shift&3]).join('.');
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
const element=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el};
const press=(b,on)=>b.setAttribute('aria-pressed',String(on));
const hues=[[.47,.93,.8],[.53,.72,1],[1,.75,.49],[.84,.65,1]];
const css=c=>'rgb('+c.map(v=>Math.round(v*255)).join(',')+')';

export async function readAtlas(response){
  // Some static hosts already unwrap the gzip transport.
  const data=await response.arrayBuffer();
  const stream=new Blob([data]).stream();
  return new Response(new Uint8Array(data)[0]===31?stream.pipeThrough(new DecompressionStream('gzip')):stream).json();
}

export function addresses(mesh,sites) {
  const owners=Array.from({length:mesh.sites},()=>[]);
  if(mesh.sites!==130||sites.length!==256)throw Error('T₄ fehlt');
  sites.forEach((v,p)=>{
    if(mesh.paths[3][p]!==v||mesh.resolve(path(p))!==v)throw Error('Adresse '+path(p));
    owners[v].push(p);
  });
  if(owners.filter(a=>a.length===2).length!==126||owners.some(a=>!a.length))throw Error('Adressbuch unvollständig');
  return owners;
}

function ink(a,m) {
  if(!m)return [.13,.2,.26];
  const h=a*3/Math.PI;
  return [5,3,1].map(n=>{
    const k=((n+h)%6+6)%6;
    return .13+(.41+.46*m)*(1-Math.max(0,Math.min(1,k,4-k)));
  });
}

function samples(env,side,plane,mode) {
  const tracks=env.decoded??=env.tracks.map(t=>TET.file(bytes(t)).values);
  let peak=0;
  const cache=new Map();
  const view=env.rows.map(row=>{
    const a=row[1+side],b=row[3+side],key=a+':'+b;
    if(!cache.has(key))cache.set(key,tracks[a].map((frame,t)=>{
      const control=tracks[b][t];
      return Array.from({length:10},(_,i)=>{
        let [x,y]=TET.pair(mode===1?control:frame,plane,i);
        if(mode===2){const [u,v]=TET.pair(control,plane,i);x-=u;y-=v}
        const mag=Math.hypot(x,y);
        peak=Math.max(peak,mag);
        return {mag,angle:Math.atan2(y,x)};
      });
    }));
    return cache.get(key);
  });
  for(const ticks of cache.values())for(const row of ticks)for(const d of row){
    d.size=Math.sqrt(d.mag/(peak||1));d.color=ink(d.angle,d.size);
  }
  return view;
}

// The same projected native vertices feed drawing and hit testing on both
// backends. Ring samples belong to the two T₂ records, never to a summed ψ.
export function decorateAtlas(atlas,{node,screen,rect,lines,dots,attach,projected}){
  const {owners,sites,active,fields,tick,mini}=atlas;
  const selected=sites[active], lanes=atlas.lanes;
  const offset=(v,dx,dy)=>[v[0]+2*dx*v[3]/rect.width,v[1]-2*dy*v[3]/rect.height,v[2],v[3]];
  const line=(a,b,c,alpha)=>lines.push(attach(a,c,alpha,1),attach(b,c,alpha,1));
  const dot=(p,c,size,alpha=1)=>dots.push(attach(p,c,alpha,size));
  const center=Array.from({length:64},(_,i)=>{
    const start=i*4,light=i===(active>>2);
    const group=sites.slice(start,start+4).map(node);
    for(let j=1;j<4;j++)for(let k=0;k<j;k++)line(group[j],group[k],light?[.91,1,.95]:hues[i>>4],light?1:.48);
    return group[0].map((_,k)=>group.reduce((sum,v)=>sum+v[k],0)/4);
  });
  const vertices=atlas.small.map(i=>screen(node(i)));
  const outer=vertices.slice(0,4);
  atlas.lens.begin(rect,vertices);
  const cx=outer.reduce((s,p)=>s+p[0]/4,0),cy=outer.reduce((s,p)=>s+p[1]/4,0);
  const span=Math.max(1,...outer.flatMap(([x,y])=>outer.map(([u,v])=>Math.hypot(x-u,y-v))));
  const radius=Math.min(23,Math.max(4,span*.0178));
  const angle=Math.PI/10;
  projected.sort((a,b)=>a.i===selected?1:b.i===selected?-1:b.pt[2]-a.pt[2]);
  lanes.length=0;
  for(const {i,pt:[x,y]} of projected){
    const paths=owners[i],v=node(i), r=radius;
    const solo=paths.length===1;
    if(!mini)dot(v,[.018,.04,.067],3*r);
    for(const p of paths){
      const on=p===active, first=p===paths[0], row=fields[p][tick];
      if(mini){
        // Move each miniature toward its own leaf. Keep the native contact.
        const [u,w]=screen(center[p>>2]), dx=(u-x)*.35,dy=(w-y)*.35;
        const c=offset(v,dx,dy);
        line(v,c,hues[p>>6],.95);dot(v,[.75,.85,.96],3);
        lanes.push({x:x+dx,y:y+dy,p});
        atlas.lens.contact(p,x+dx,y+dy,r);
        if(on)dot(c,hues[0],r*3.1);
        dot(c,[.025,.055,.08],r*2.7);
        for(let j=0;j<10;j++){
          const [sx,sy]=vertices[j];
          dot(offset(c,(sx-cx)*1.8*r/span,(sy-cy)*1.8*r/span),
            row[j].color,(.29+.48*row[j].size)*r);
        }
      }else{
        atlas.lens.contact(p,solo?x:x+(first?-1:1)*r/2,y,r);
        const start=first&&!solo?Math.PI/2:-Math.PI/2;
        for(let j=0;j<10;j++){
          const a=start+(j+.5)*angle*(solo?2:1),d=row[j];
          const rad=r*(.66+.32*d.size);
          if(on)dot(offset(v,Math.cos(a)*r*1.35,Math.sin(a)*r*1.35),hues[0],Math.max(2,r*.46));
          dot(offset(v,Math.cos(a)*rad,Math.sin(a)*rad),d.color,Math.max(1.7,r*(solo?.85:.57)));
        }
      }
    }
    if(!mini)dot(v,i===selected?[1,1,1]:[.57,.73,.81],i===selected?5:2.5);
  }
  atlas.labels(outer,screen(node(selected)),rect);
}

export function mountAtlas({host,mesh,small,data,inspect,editor,kairos,show,save}){
  const {sites,words,probes}=data,owners=addresses(mesh,sites);
  const el=document.createElement('section');
  el.className='runner cmrl';el.hidden=true;host.append(el);
  el.innerHTML=`
    <div class="bar">
      <b>CMRL <em>256</em></b>
      <select id="environment" aria-label="Umwelt"><option>Einig</option><option>Zerstreut</option><option selected>Dauerstreuung</option><option>Still</option></select>
      <button id="aboutCMRL" aria-label="Lesehilfe">?</button>
      <span class="spacer"></span><button id="kairos">Kairos</button><button id="editorCMRL">Editor</button>
    </div>
    <div class="atlasMain">
      <div id="cmrlLane">
        <div class="toolsCMRL"><button id="places">Orte</button><button id="mini">Moleküle</button></div>
        <div class="cardinal"></div>
        <small>T₄ · 256 Pfade · 130 Orte</small>
      </div>
      <div class="infoCMRL">
        <div class="pickCMRL"><button id="pPrev" aria-label="Voriges Molekül">‹</button>
          <button id="findCMRL" title="Pfad finden"></button>
          <button id="pNext" aria-label="Nächstes Molekül">›</button></div>
        <div id="branchesCMRL"></div>
        <div class="historyCMRL">
          <div class="rowCMRL"><b>10 Orte · 12 Takte</b><span id="detailCMRL"></span></div>
          <div id="heatCMRL"></div>
        </div>
        <div class="actionsCMRL"><button id="probeCMRL">T₄ · Adressprobe</button><button class="primary" id="openCMRL">T₂ im Runner</button></div>
      </div>
    </div>
    <div class="bar transportCMRL">
      <button id="playCMRL"></button><span id="timeCMRL"></span><div id="ticksCMRL"></div>
      <div class="mix"><select id="sideCMRL" aria-label="Kristall"><option>k</option><option>n</option></select>
      <select id="planeCMRL" aria-label="Ebene"></select>
      <select id="modeCMRL" aria-label="Akt"><option>Mit Akt</option><option>Ohne Akt</option><option>Δ Akt</option></select></div>
    </div>
    <dialog id="cmrlDialog"><div class="rowCMRL"><b id="cmrlTitle"></b><button id="cmrlClose">Schließen</button></div><div id="cmrlContent"></div></dialog>`;
  const $=s=>el.querySelector('#'+s), dialog=$('cmrlDialog');
  let active=21,tick=5,env=2,side=0,plane=0,mode=0,vertex=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,timer=null;
  let fields;
  const name=p=>words[p].join(' · ');
  const card=el.querySelector('.cardinal');
  const corners=[...genes].map((g,j)=>{
    const b=element('span',g+' '+words[j*64][0]);b.style.color=css(hues[j]);card.append(b);return b;
  });
  const marker=element('span','');card.append(marker);
  const atlas={owners,sites,lanes:[],mini:false,
    small:Array.from({length:small.sites},(_,i)=>mesh.resolve(small.aliases[i][0])),
    labels(points,focus,rect){
      const r=card.getBoundingClientRect();
      const drop=globalThis.SSSDisplayLens?.snapshot()?.lens;
      const locked=drop?.lock?.id.startsWith('organism:tet|cmrl|');
      [...points,focus].forEach(([x,y],j)=>{
        const tag=j===4?marker:corners[j];
        const left=Math.max(42,Math.min(r.width-42,x+rect.left-r.left));
        const top=Math.max(34,Math.min(r.height-34,y+rect.top-r.top));
        tag.hidden=!!locked&&Math.hypot(x+rect.left-drop.x,y+rect.top-drop.y)<drop.hx+32;
        tag.style.transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px) translate(-50%,'+(top>r.height/2?'11px':'calc(-100% - 11px)')+')';
      });
    }
  };
  atlas.lens=moleculeLens(atlas,small,$('cmrlLane'),path);
  const buttons=(n,fn)=>Array.from({length:n},(_,i)=>{
    const b=element('button',i);b.onclick=()=>fn(i);return b;
  });
  const ticks=buttons(12,i=>{toggle(false);seek(i)});$('ticksCMRL').append(...ticks);
  const cells=buttons(120,i=>{vertex=Math.floor(i/12);toggle(false);seek(i%12)});
  for(let i=0;i<10;i++){
    $('heatCMRL').append(element('span',small.title(i).split(' ≡ ')[0]),...cells.slice(i*12,i*12+12));
  }
  function seek(t){
    atlas.tick=tick=t;
    $('timeCMRL').textContent='Takt '+String(t).padStart(2,'0');
    ticks.forEach((b,j)=>press(b,j===t));
    const d=fields[active][t][vertex];
    $('detailCMRL').textContent=small.title(vertex).split(' ≡ ')[0]+'   '+d.mag.toFixed(3)+'  '+(d.mag?(d.angle*180/Math.PI).toFixed(1)+'°':'—');
    cells.forEach((b,i)=>b.classList.toggle('marked',i%12===tick));
    show({mesh,atlas,selected:sites[active],tick:t});
  }
  function select(p){
    atlas.active=active=(p+256)%256;
    marker.textContent=path(active);
    const site=sites[active];
    $('findCMRL').textContent='⌕  '+id(active)+'   /   Ort #'+site;
    $('branchesCMRL').replaceChildren(...owners[site].map(q=>{
      const b=element('button','');
      b.append(element('b',path(q)+'   ·   '+id(q)),element('span',name(q)));
      b.onclick=()=>select(q);press(b,q===active);return b;
    }));
    cells.forEach((b,i)=>{
      const j=Math.floor(i/12),t=i%12,d=fields[active][t][j];
      b.textContent='';b.style.background=css(d.color);
      b.title=small.title(j)+' · Takt '+t+' · '+d.mag.toFixed(5);
      b.setAttribute('aria-label',b.title);
    });
    seek(tick);
  }
  function recalc(){
    env=$('environment').selectedIndex;side=$('sideCMRL').selectedIndex;plane=$('planeCMRL').selectedIndex;mode=$('modeCMRL').selectedIndex;
    $('openCMRL').textContent=mode?'T₂ mit Akt':'T₂ im Runner';
    atlas.channel=$('sideCMRL').value+' '+$('planeCMRL').value;
    atlas.fields=fields=samples(data.env[env],side,plane,mode);
    select(active);
  }
  function toggle(value){
    clearInterval(timer);timer=null;playing=value;
    $('playCMRL').innerHTML=playing?'<svg aria-hidden="true"><use href="#i-pause"/></svg>':'<svg aria-hidden="true"><use href="#i-play"/></svg>';
    $('playCMRL').setAttribute('aria-label',playing?'Pause':'Abspielen');
    if(playing&&!el.hidden&&!dialog.open)timer=setInterval(()=>seek((tick+1)%12),500);
  }
  function modal(title,...content){
    $('cmrlTitle').textContent=title;$('cmrlContent').replaceChildren(...content);
    dialog.showModal();toggle(playing);
  }
  $('cmrlClose').onclick=()=>dialog.close();
  dialog.onclose=()=>toggle(playing);
  $('findCMRL').onclick=()=>{
    const input=element('input',''),list=element('div','');
    input.type='search';input.placeholder='w.x.x.x, #4, 021, Copy Micro …';input.setAttribute('aria-label','Pfad finden');
    list.className='resultsCMRL';
    input.oninput=()=>{
      const terms=input.value.toLowerCase().trim().split(/[ ,·]+/);
      const ids=words.map((_,p)=>p).filter(p=>terms.every(t=>!t||(/^#\d+$/.test(t)?sites[p]===+t.slice(1):/^\d+$/.test(t)?p===+t:/^[wxyz.]+$/.test(t)?path(p).replaceAll('.','').startsWith(t.replaceAll('.','')):name(p).toLowerCase().includes(t))));
      list.replaceChildren(...ids.map(p=>{
        const b=element('button','');b.append(element('b',id(p)+'  '+path(p)+'   #'+sites[p]),element('span',name(p)));
        b.onclick=()=>{select(p);dialog.close()};return b;
      }));
      if(!ids.length)list.textContent='Kein Treffer';
    };
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();list.querySelector('button')?.click()}};
    input.oninput();modal('Pfad finden',input,list);input.focus();
  };
  $('aboutCMRL').onclick=()=>{
    const exportBtn=element('button','↓ 256 Pfade als TSV');
    exportBtn.onclick=()=>save('TET-CMRL-T4.tsv','\ufeff'+['Index\tC\tM\tR\tL\tPfad\tOrt\tZweiter Pfad',...words.map((w,p)=>[id(p),...w,path(p),sites[p],owners[sites[p]].filter(i=>i!==p).map(path).join('')].join('\t'))].join('\r\n'),'text/tab-separated-values');
    modal('CMRL im T₄',...[
      'Drehe den T₄ mit dem Kompass oder ziehe ihn im freien Feld. Tippe auf einen Ort oder suche über die Nummer im Detailfeld.',
      'Ziehe die Glaslinse auf ein Molekül und lass los. Im Tropfen läuft dessen T₂ im selben Takt. Deine Auswahl rechts bleibt erhalten.',
      'An 126 Orten teilen sich zwei Wege einen Kreis. Der erste Weg steht links, der zweite rechts. Die vier Ecken haben je einen Weg. Jede Hälfte zeigt die zehn Messwerte eines T₂. Farbe folgt der Phase, Helligkeit dem Betrag.',
      'Die vier Umwelten enthalten je 256 einzelne Aufnahmen über zwölf Takte. Δ Akt vergleicht mit einer eigenen Messung ohne Akt. Im Runner öffnet sich die Originalaufnahme mit Akt. Die Adressprobe setzt nur einen Marker im T₄.',
      'Die Pfade folgen w, x, y, z. C folgt dem Kernel. M, R und L verwenden die Reihenfolge der Tafel als vorläufige Zuordnung.',
      ...[0,1,2,3].map((i)=>'CMRL'[i]+'   '+[0,1,2,3].map(n=>words[n<<(6-2*i)][i]).join(' · '))
    ].map(t=>element('p',t)),exportBtn);
  };
  $('pNext').onclick=()=>select(active+1);$('pPrev').onclick=()=>select(active-1);
  $('playCMRL').onclick=()=>toggle(!playing);
  $('planeCMRL').replaceChildren(...TET.labels.slice(0,6).map(s=>new Option(s)));
  for(const k of ['sideCMRL','planeCMRL','modeCMRL','environment'])$(k).onchange=recalc;
  function geometry(mini){atlas.mini=mini;press($('mini'),mini);press($('places'),!mini)}
  $('mini').onclick=()=>geometry(true);$('places').onclick=()=>geometry(false);geometry(false);
  $('editorCMRL').onclick=editor;$('kairos').onclick=kairos;
  function load(probe){
    const [src,k,n]=data.env[env].rows[active], [marker,trace]=probes[active];
    const records=probe?[['probe',trace]]:[['k',data.env[env].tracks[k]],['n',data.env[env].tracks[n]]];
    inspect({source:probe?marker:src,name:(probe?'T4-'+path(active):'CMRL-'+id(active)+'-'+env)+'.tet',
      files:new Map(records.map(([key,b])=>['out/tetra/'+key+'.tetra',bytes(b)])),
      index:probe?sites[active]:vertex,side:probe?0:side,tick:probe?0:tick,plane:probe?1:plane});
  }
  $('openCMRL').onclick=()=>load(false);$('probeCMRL').onclick=()=>load(true);
  return {
    get visual(){return {mesh,atlas,selected:sites[active]}},
    get visible(){return !el.hidden},
    fieldBounds:()=>$('cmrlLane').getBoundingClientRect(),
    resume(){el.hidden=false;recalc();atlas.lens.resume();toggle(playing)},
    hide(){atlas.lens.hide();el.hidden=true;if(dialog.open)dialog.close();toggle(playing)},
    dispose(){atlas.lens.hide();el.hidden=true;toggle(false);dialog.onclose=null;el.remove()},
    pick(i,x,y,dx){
      if(atlas.mini){
        let near=13,best;
        for(const lane of atlas.lanes){const d=Math.hypot(lane.x-x,lane.y-y);if(d<near){best=lane.p;near=d}}
        if(best!=null){select(best);return}
      }
      if(i>=0){const group=owners[i];select(group[dx<0?0:group.length-1])}
    }
  };
}
