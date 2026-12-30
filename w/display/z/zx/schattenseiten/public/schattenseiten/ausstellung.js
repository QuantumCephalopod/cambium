/* Local exhibition. Display owns the active address, language and ascent.
   A single instance keeps the selected shadow, pose and playhead between views. */
import { SchattenWerk } from './werk.js';
import { SchattenLicht } from './licht.js';
import { SchattenRaum } from './raum.js';
import { SchattenFilm } from './film.js';

const mark = {
  up:'M5 19 19 5M6 5h13v13',
  down:'M5 5l14 14m0-13v13H6',
  left:'M21 12H3m8-8-8 8 8 8',
  right:'M3 12h18m-8-8 8 8-8 8',
  close:'M4 4l16 16M4 20 20 4',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  small:'M9 3v6H3m12-6v6h6m-6 12v-6h6M9 21v-6H3',
  sheet:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  space:'M12 2 2 19h20ZM12 2v12L2 19m10-5 10 5',
  reset:'M4 4v6h6M4 10a8.25 8.25 0 1 1 1 7',
  book:'M2 5c4-1.6 7-1 10 1 3-2 6-2.6 10-1v14c-4-1.6-7-1-10 1-3-2-6-2.6-10-1Zm10 1v14',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6M12 7v.5',
  keyboard:'M1.5 5h21v14h-21zM5 9h.5m4 0h.5m4 0h.5m4 0h.5M5 12h.5m4 0h.5m4 0h.5m4 0h.5M8 15h8',
  single:'M3 3h18v18H3z',
  play:'M6 3.5v17L20 12z',
  pause:'M7 4v16M17 4v16',
  compare:'M3 5h5m8 0h5v14h-5m-8 0H3V5m9-3v20',
  pair:'M2 4h8v16H2ZM14 4h8v16h-8Z',
  grip:'M8 7l-5 5 5 5m8-10 5 5-5 5',
  expand:'M10 10 3 3m0 6V3h6m5 11 7 7m0-6v6h-6',
  cursor:'m4 3 16 10-7 1-4 6Z',
  layers:'m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  photo:'M3 7h4l2-3h6l2 3h4v13H3Zm13 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  plus:'M12 2v20M2 12h20'
};
const icon = name => '<svg class="icon i-' + name + '" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="' + mark[name] + '"/></svg>';
const roman = ['', 'I', 'II', 'III'];
const two = n => String(n).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function mount(host, P, opts) {
  const m = SchattenWerk(P, opts.owner);
  const media = SchattenLicht(m, opts.source, opts.prioritize);
  const scrollport = host.parentElement;
  let path = opts.path || 'blatt', returnWork = null;
  let lang = opts.lang === 'en' ? 'en' : 'de';
  let state, origin='blatt', last='', pose=null, space=null, film=null, viewEvents;
  let wipe = 50, large = false, focusRestore = null, lost = false, folding = false;
  const lifecycle = new AbortController();
  const listen = (el, ev, fn, signal = lifecycle.signal) => el.addEventListener(ev,fn,{signal});
  const $ = sel => host.querySelector(sel);
  const $$ = sel => [...host.querySelectorAll(sel)];
  const tr = (de,en) => lang === 'en' ? en : de;
  const rankLabel = r => tr('Rang ', 'Rank ') + roman[r];
  const rowLabel = r => tr('Reihe ', 'Row ') + two(r);
  const workLabel = w => tr('Schatten ', 'Shadow ') + two(m.number(w.id));
  const arrangement = row => tr('Anordnung ', 'Arrangement ') + two(m.cluster(row));
  const rankName = r => ['',tr('Waldspaziergang','A forest walk'),tr('Die ersten sieben','The first seven'),tr('Die ersten 28','The first 28')][r];
  const bookLabel = () => tr('Stickerheft','Sticker book');
  const notebook = {};
  const workTitle = (w) => workLabel(w) + ' · ' + rowLabel(w.row) + ' · ' + w.id;
  const img = (key, alt='', priority=false) => '<img draggable="false" alt="' + esc(alt) + '" data-art="' + esc(key) + '"' + (priority ? ' data-focus' : '') + '>';
  function action(act, content, cls='', label='', attrs='') {
    return '<button type="button" class="' + cls + '" data-act="' + esc(act) + '"' +
      (label?' aria-label="' + esc(label) + '" title="' + esc(label) + '"':'') + attrs + '>' + content + '</button>';
  }
  const link = (to,content,cls='',label='',attrs='') => action('go:'+to, content,cls,label,attrs);
  const pressed = active => ' aria-pressed="' + active + '"';
  const home = () => state.page === 'home';
  const back = () => returnWork && state.page==='row' && state.mode==='paar'
    ? returnWork.id : m.back(state,origin);
  const expandLabel = () => document.fullscreenElement ? tr('Vollbild verlassen','Exit fullscreen') : tr('Vollbild','Fullscreen');
  const pageTitle = () => state.page==='heft' ? bookLabel() : state.work ? workLabel(state.work) : state.row ? rowLabel(state.row) : state.rank ? rankLabel(state.rank) : P.title;
  const overviewLabel = () => tr('Übersicht','Overview');
  function header() {
    const current = home() ? 'blatt' : origin;
    return '<header class="mast"><div class="brand">' +
      action('exit',icon('left')+'<span class="sss">SSS</span>','brand-back',tr('Zurück zum SSS-Kompass','Back to the SSS compass'))+
      '<span class="mast-line"></span>'+
      link(current,'<span class="wordmark">Schattenseiten</span>','brand-link',tr('Schattenseiten · Übersicht','Schattenseiten · Overview'))+
      '</div><nav class="utilities" aria-label="'+tr('Werk und Ansicht','Exhibition and display')+'">'+
      action('about',icon('info')+'<span>'+tr('Über die Arbeit','About the work')+'</span>','text-btn about-btn',tr('Über die Arbeit','About the work'))+
      '<div class="lang" role="group" aria-label="'+tr('Sprache','Language')+'">'+
      action('de','DE','switch','Deutsch',pressed(lang==='de')+' lang="de"')+'<span>/</span>'+
      action('en','EN','switch','English',pressed(lang==='en')+' lang="en"')+'</div>'+
      (document.fullscreenEnabled?action('screen',icon(document.fullscreenElement?'small':'full'),'icon-btn',expandLabel()):'')+
      '</nav></header>';
  }
  function footer() {
    const text = home() ? tr('49 Schatten','49 shadows') : P.title;
    return '<footer class="foot"><div class="foot-start">'+
      (home() ? '<span>'+text+'</span><i></i><span>'+tr('7 Reihen','7 rows')+'</span><i></i><span>'+tr('3 Ränge','3 ranks')+'</span>' :
        link(origin,icon('sheet')+'<em lang="de">'+text+'</em>','all-link',overviewLabel()))+
      '</div>'+action('keys',icon('keyboard')+'<span>'+tr('Bedienung','Controls')+'</span>','text-btn keys-btn',tr('Bedienung','Controls'))+'</footer>';
  }
  function intro() {
    return '<section class="intro side"><div class="title-block">'+
      '<h1 class="title" lang="de"><span>gefallen,</span> <em>gefunden</em></h1>'+
      '</div>'+
      '<nav class="stages" aria-label="'+tr('Die drei Ränge','The three ranks')+'">'+
        m.ranks.map(({rank:r,rows})=>link('rang/'+r,
        '<small>'+roman[r]+'</small><span>'+rankName(r)+'</span><span class="range">'+(r===1?tr('Reihe 01','Row 01'):tr('Reihen ','Rows ')+two(rows[0])+'–'+two(rows.at(-1)))+'</span>'+icon('up'),
        'stage','', ' data-rank="'+r+'"')).join('')+'</nav>'+
      '<div class="entry-actions">'+link('heft',icon('book')+'<span>'+bookLabel()+'</span>','primary')+
      link('01004/vergleich',icon('compare')+'<span>'+tr('Foto & Bewegung','Still & motion')+'</span>','text-btn sample',tr('Foto und Bewegung von Schatten 04 vergleichen','Compare still and motion for shadow 04'))+'</div>'+
      '</section>';
  }
  function tileLabel(t) {
    return t.work ? workTitle(t.work) : arrangement(t.row)+' · '+rowLabel(t.row)+' · '+tr('Positiv und Negativ','Positive and negative');
  }
  function homePane() {
    const inSpace = state.mode === 'raum';
    const tabs = '<div class="tabs" role="group" aria-label="'+tr('Ansicht','View')+'">'+
      action('to:blatt',icon('sheet')+tr('Blatt','Sheet'),'tab','',pressed(!inSpace))+
      action('to:raum',icon('space')+tr('Raum','Space'),'tab','',pressed(inSpace))+'</div>';
    const numbers = '<div class="row-index" role="group" aria-label="'+tr('Reihen','Rows')+'">'+
      [1,2,3,4,5,6,7].map(n=>link('reihe/'+n,two(n),'row-no mono',rowLabel(n),' data-line="'+n+'"')).join('')+'</div>';
    const content = inSpace ?
      '<canvas tabindex="0" aria-label="'+tr('Tetraeder, mit den Pfeiltasten drehen, mit Eingabe auswählen.','Tetrahedron, rotate with the arrow keys, select with Enter.')+'"></canvas>' :
      numbers+'<div class="cells" role="group" aria-label="'+tr('49 Schatten und sechs Anordnungen','49 shadows and six arrangements')+'">'+
      media.tiles.map(t=>link(m.target(t),img(t.key),'tile '+t.kind+(last===t.id?' selected':''),tileLabel(t),
        ' data-tile="'+t.id+'" data-row="'+t.row+'" data-col="'+t.col+'" style="grid-area:'+(t.row+1)+'/'+t.col+'"'+
        (last===t.id?' aria-current="true"':'')+' tabindex="'+(t.id===(last||media.tiles[0].id)?'0':'-1')+'"')).join('')+'</div>';
    const hint = inSpace ? tr('Ziehen zum Drehen · Antippen zum Öffnen','Drag to rotate · Tap to open') : tr('Wähle einen Schatten','Choose a shadow');
    return '<section class="plate '+(inSpace?'spatial':'flat')+'" aria-label="'+overviewLabel()+'">'+
      '<div class="plate-bar">'+tabs+(inSpace?action('reset',icon('reset')+'<span>'+tr('Zurücksetzen','Reset')+'</span>','text-btn reset-btn'):'<span class="plate-index mono">01 <b></b> 49</span>')+'</div>'+
      '<div class="sheet">'+content+'</div>'+
      '<div class="caption"><div class="readout"><span class="pilot"></span><span id="hint" data-original="'+hint+'">'+hint+'</span></div>'+
      (inSpace?'':action('arrangements',tr('Anordnungen','Arrangements')+icon('up'),'explain'))+
      '</div></section>';
  }
  function crumb() {
    const separator = '<span class="sep">/</span>';
    const tail = state.work ? rowLabel(state.row) : rankLabel(state.rank);
    const parent = state.work ? 'reihe/'+state.row : state.page === 'row' && state.rank>1 ? 'rang/'+state.rank : '';
    return '<nav class="crumb" aria-label="'+tr('Weg zum Bild','Path to image')+'">'+
      link(origin,icon('left')+overviewLabel(),'crumb-link')+separator+
      (state.work && state.rank>1 ? link('rang/'+state.rank,rankLabel(state.rank),'crumb-link')+separator:'')+
      (parent?link(parent,tail,'crumb-link'):'<span>'+tail+'</span>')+'</nav>';
  }
  function pager() {
    const {page, index, row, rank} = state;
    const pos = page==='work' ? index+1 : page==='row' ? row : rank;
    const total = page==='work' ? 49 : page==='row' ? 7 : 3;
    const label = page==='work' ? [tr('Voriger Schatten','Previous shadow'),tr('Nächster Schatten','Next shadow')] :
      page==='row' ? [tr('Vorige Reihe','Previous row'),tr('Nächste Reihe','Next row')] : [tr('Voriger Rang','Previous rank'),tr('Nächster Rang','Next rank')];
    const arrow = dir => action(dir===-1?'prev':'next',icon(dir===-1?'left':'right'),'round',label[dir===-1?0:1],m.step(state,dir)?'':' disabled');
    return '<div class="pager">'+arrow(-1)+'<span class="counter"><strong>'+two(pos)+'</strong><span> / </span>'+two(total)+'</span>'+arrow(1)+'</div>';
  }
  function thumbs(list, cls='') {
    return '<div class="thumbs '+cls+'">'+list.map(w=>
      link(w.id,img(w.still),'thumb',workTitle(w),w===state.work?' aria-current="true"':'')).join('')+'</div>';
  }
  function rankPage() {
    const r = state.rank;
    const inputs = m.input(r);
    const rows = m.rank(r).rows;
    return '<section class="side interior">'+crumb()+
      '<div class="details"><h1>'+rankName(r)+'</h1></div>'+
      '<div class="family"><h2 class="micro">'+tr('Auf dem Projektor','On the projector')+
      '<span class="mono">'+inputs.length+tr(' Bilder',' images')+'</span></h2>'+thumbs(inputs,'inputs')+'</div>'+
      pager()+'</section>'+
      '<section class="rank-plate" aria-label="'+tr('Drei Anordnungen','Three arrangements')+'">'+
      rows.map(row=>{
        const list = m.siblings(row);
        return '<article class="rank-line">'+link('reihe/'+row,
          img(list[0].cluster_positive,arrangement(row),true),'portrait',arrangement(row))+
          '<div>'+link('reihe/'+row,'<span>'+rowLabel(row)+'</span><span class="line-muted">'+arrangement(row)+'</span>'+icon('up'),'rank-name')+
          thumbs(list)+'</div></article>';
      }).join('')+'</section>';
  }
  function rowPage() {
    const {rank:r,row=1,mode} = state;
    const forest = r===1;
    const list = m.siblings(row);
    const title = forest ? rankName(1) : arrangement(row);
    const left = '<section class="side interior">'+crumb()+
      '<div class="details"><div class="overline">'+rowLabel(row)+(forest?' <span>·</span> 11.11.2023':'')+
      '</div><h1>'+title+'</h1></div>'+
      (forest?link('rang/2',tr('Weiter auf den Projektor','Onto the projector')+icon('right'),'arrow-link'):
      '<div class="family"><h2 class="micro">'+tr('Die sieben Ausschnitte','The seven selections')+'</h2>'+thumbs(list)+
        link('heft/'+row,icon('book')+tr('Selbst finden','Find your own'),'arrow-link')+
        link('rang/'+r,icon('layers')+tr('Ausgangsbilder ansehen','See the source images'),'arrow-link')+'</div>')+
      pager()+'</section>';
    if(forest) return left+'<section class="forest-plate" aria-label="'+rowLabel(1)+'">'+list.map((w,i)=>
      link(w.id,img(w.still,'',true)+'<span class="mono">'+two(i+1)+'</span>','forest-tile',workTitle(w))).join('')+'</section>';
    const modes = [['paar',tr('Paar','Pair')],['positiv',tr('Positiv','Positive')],['negativ',tr('Negativ','Negative')]];
    const cards = modes.slice(1).filter(([key])=>mode==='paar'||key===mode).map(([key,title])=>
      action('to:reihe/'+row+'/'+(mode==='paar'?key:'paar'),
        img(key==='positiv'?list[0].cluster_positive:list[0].cluster_negative, arrangement(row)+' · '+title, true)+
        '<span class="pic-label">'+title+icon(mode==='paar'?'expand':'pair')+'</span>',
        'pair-pic', mode==='paar'?title+' · '+tr('Vergrößern','Enlarge'):tr('Beide ansehen','Show both'))
    ).join('');
    return left+'<section class="docs-plate" aria-label="'+title+'">'+
      '<div class="tabs">'+modes.map(([key,title])=>action('to:reihe/'+row+'/'+key,(key==='paar'?icon('pair'):'')+title,'tab','',pressed(mode===key))).join('')+'</div>'+
      '<div class="pair '+mode+'">'+cards+'</div></section>';
  }
  function workPage() {
    const {work:w, rank:r, row, mode} = state;
    const num=two(m.number(w.id));
    const title=tr('Schatten ','Shadow ');
    const source = row>1?arrangement(row):rankName(1);
    const hasMotion = Boolean(w.animation);
    const left = '<section class="side interior work-side">'+crumb()+
      '<div class="details"><div class="overline">'+rankLabel(r)+' <span>·</span> '+rowLabel(row)+'</div>'+
      '<h1>'+title+'<em>'+num+'</em></h1>'+
      action(row>1?'source':'go:reihe/'+row,(row>1?icon('pair'):icon('layers'))+'<span>'+source+(row>1?' · '+tr('Positiv und Negativ','Positive and negative'):'')+'</span>'+icon('up'),'arrow-link')+
      '</div><div class="family"><h2 class="micro">'+tr('In dieser Reihe','In this row')+
      '<span class="mono">'+(state.index%7+1)+' / 7</span></h2>'+thumbs(m.siblings(row))+'</div>'+pager()+'</section>';
    const modes = [['bild',tr('Foto','Still'),'single'],['bewegung',tr('Bewegung','Motion'),'play'],['vergleich',tr('Vergleich','Compare'),'compare']];
    const buttons = modes.filter(([name])=>name==='bild'||hasMotion).map(([name,label,symbol])=>
      action('to:'+w.id+(name==='bild'?'':'/'+name),icon(symbol)+label,'tab','',pressed(mode===name))).join('');
    const still = img(w.still, workTitle(w),true);
    const moving = hasMotion && mode!=='bild' ? img(w.animation, tr('Bewegungsaufnahme','Recorded movement')+' · '+workLabel(w),true)+
      '<canvas class="film-frame" hidden aria-label="'+workLabel(w)+' · '+tr('Bewegung','Motion')+'"></canvas>' : '';
    const timeline = !moving ? '' : '<div class="film" hidden><button type="button" class="icon-btn transport" aria-label="Pause">'+
      icon('pause')+icon('play')+'</button><input type="range" min="1" max="32" value="1" step="1" class="scrub" aria-label="'+
      tr('Einzelbild der Aufnahme','Recording frame')+'"><output class="mono" aria-hidden="true"></output></div>';
    const base = mode==='bild' ? '' : '<div class="underlay" aria-hidden="true">'+img(w.still)+'</div>';
    const image = mode === 'bewegung' ? base+moving : mode==='bild' ? still :
      base+moving+'<div class="still-cut">'+still+'</div>'+
      '<div class="wipe-line" aria-hidden="true"><span>'+icon('grip')+'</span></div>'+
      '<input type="range" min="0" max="100" step="1" value="'+wipe+'" class="wipe" aria-label="'+
      tr('Anteil des Fotos links. Rechts bewegt sich der Schatten.','Amount of still image on the left. The right side moves.')+'">';
    const label = mode==='bild' ? (hasMotion?tr('Fotografie','Photograph'):tr('Fotografie · ohne Bewegungsaufnahme','Photograph · no recorded movement')) :
      mode==='bewegung' ? tr('Aufgezeichnete Bewegung','Recorded movement') : tr('Foto links · Bewegung rechts','Still on left · Motion on right');
    const fullscreen = large?tr('Vergrößerung schließen','Exit close-up'):tr('Bild vergrößern','Enlarge image');
    return left+'<section class="work-plate" aria-label="'+workLabel(w)+'">'+
      '<div class="image-bar"><div class="tabs" role="group" aria-label="'+tr('Bildmodus','Image mode')+'">'+buttons+'</div>'+
      action('large',icon(large?'close':'expand'),'icon-btn zoom',fullscreen,pressed(large))+'</div>'+
      '<div class="print '+mode+'" style="--wipe:'+wipe+'%">'+image+'</div>'+
      '<div class="caption"><div class="readout"><span class="pilot"></span>'+label+'</div>'+timeline+'<span class="mono code">'+w.id+'</span></div>'+
      (large ? pager():'')+'</section>';
  }
  function about() {
    const paras = [
      tr('Am 11. November 2023 gehen zwei Menschen durch den Wald zum Schwarzenbergturm. Philipp bittet seine Begleiterin, unterwegs sieben Dinge mitzunehmen, die ihr gefallen.',
         'On 11 November 2023, two people walk through the woods to the Schwarzenbergturm. Philipp asks his companion to pick up seven things she likes along the way.'),
      tr('Am Turm sind es sechs. Sie hat sich verzählt. Im Licht der Lampe wird ihr eigener Schatten zum siebten Bild.',
         'At the tower there are six. She has miscounted. In the lamplight, her own shadow becomes the seventh image.'),
      tr('Später legt Philipp die sieben Fotos auf einen Overheadprojektor. Jetzt ist er dran, sich sieben auszusuchen. Dreimal ordnet er die Bilder neu, dreimal sucht er sieben Ausschnitte. Dann noch einmal mit allen 28 Bildern.',
         'Later, Philipp lays the seven photographs on an overhead projector. Now it’s his turn to choose seven. Three arrangements, seven selections from each. Then he does it again with all 28 images.'),
      tr('In der Ausstellung gab es alle 49 Schatten als Sticker, in Schwarz und in Weiß. Dazu ein Heft.',
         'In the exhibition, all 49 shadows came as stickers, in black and in white. And there was a book to stick them in.')
    ];
    return '<div class="overline">'+tr('Über die Arbeit','About the work')+'</div><h2 id="modal-title" lang="de">'+esc(P.title)+'</h2>'+
      paras.map(p=>'<p>'+p+'</p>').join('')+
      '<section class="work-words"><div class="couplet" lang="de">'+
      P.words.slice(0,2).map(s=>'<p>'+esc(s)+'</p>').join('')+'</div>'+
      link('heft',icon('book')+bookLabel(),'arrow-link')+'</section>';
  }
  function controls() {
    if(state.page==='heft') return '<h2 id="modal-title">'+bookLabel()+'</h2><p>'+
      tr('Zieh einen Sticker aufs Blatt oder tippe ihn an. Mit zwei Fingern oder den Reglern kannst du ihn drehen und vergrößern. Die Pfeiltasten verschieben ihn.',
         'Drag a sticker onto the page or tap it. Use two fingers or the sliders to rotate and resize it. Arrow keys move it.')+'</p><p>'+
      tr('Unter „finden“ kannst du dein Blatt, eine Seite im Heft oder eine Projektion von Philipp durchsuchen. Wähle sieben Ausschnitte und leg sie übereinander.',
         'In “find”, explore your sheet, a book page or one of Philipp’s projections. Choose seven details and layer them together.')+'</p><p>'+
      tr('„da lassen.“ speichert die Seite mit ihren Vorlagen in diesem Browser. Entwürfe verschwinden beim Schließen der Ausstellung.',
         '“leave a page.” saves the page and its sources in this browser. Drafts disappear when you close the exhibition.')+'</p>';
    const keys = [
      ['← →',tr('Schatten oder Reihen durchblättern','Browse shadows or rows')],
      ['← ↑ ↓ →',tr('Auf dem Blatt wählen, im Raum drehen','Move on the sheet or rotate in space')],
      ['Enter',tr('Auswahl öffnen','Open selection')],
      ['Q E',tr('Den Raum um die Blickachse drehen','Roll the tetrahedron')],
      ['Home',tr('Die Drehung zurücksetzen','Reset rotation')],
      ['Esc',tr('Eine Ebene zurück','Go back one level')]
    ];
    return '<h2 id="modal-title">'+tr('Bedienung','Controls')+'</h2>'+
      '<p>'+tr('Auf dem Blatt öffnet jeder Schatten ein einzelnes Bild. Die schmalen Fotos rechts zeigen die zugehörigen Anordnungen. Im Raum kannst du das Blatt mit der Maus oder einem Finger drehen.',
      'Open any shadow on the sheet to see it individually. The narrow photographs on the right show the arrangements. In space, drag with the mouse or one finger to rotate the sheet.')+'</p>'+
      '<p>'+tr('Streiche im Einzelbild nach links oder rechts, um zu blättern. Bei 33 Schatten gibt es eine Bewegung. Im Vergleich verschiebst du die Kante zwischen Foto und Aufnahme durch Ziehen oder mit den Pfeiltasten.',
       'Swipe left or right over an image to browse. 33 shadows have a recording. In Compare, drag the edge between photograph and movement or use the arrow keys.')+'</p>'+
      (typeof ImageDecoder==='function'?'<p>'+tr(
      'Mit der Leiste unter einer Aufnahme kannst du ein Einzelbild festhalten. Die Vergleichskante bleibt auch in der Pause beweglich.',
      'Use the bar below a recording to hold a frame. You can still slide the divider while paused.')+'</p>':'')+
      '<dl>'+keys.map(([k,d])=>'<div><dt>'+k.split(' ').map(key=>'<kbd>'+key+'</kbd>').join(' ')+'</dt><dd>'+d+'</dd></div>').join('')+'</dl>';
  }
  function arrangements() {
    return '<h2 id="modal-title">'+tr('Anordnungen','Arrangements')+'</h2><p>'+
      tr('Jedes Paar zeigt dieselbe Projektion als Positiv und Negativ. Die sieben Bilder einer Reihe sind Ausschnitte aus dem gemeinsamen Schatten.',
         'Each pair shows the same projection in positive and negative. The seven images in each row are sections of one shared shadow.')+'</p>'+
      '<div class="all-pairs">'+[2,3,4,5,6,7].map(row=>{
        const w=m.siblings(row)[0];
        return link('reihe/'+row,'<span>'+img(w.cluster_positive)+img(w.cluster_negative)+'</span><span>'+rowLabel(row)+icon('up')+'</span>','pair-link',rowLabel(row)+' · '+arrangement(row));
      }).join('')+'</div>';
  }
  function open(which) {
    focusRestore=host.getRootNode().activeElement;
    const dialog=$('dialog');
    dialog.innerHTML='<div class="dialog-body">'+action('close',icon('close'),'round dismiss',tr('Schließen','Close'))+
      ({about,keys:controls,arrangements})[which]()+'</div>';
    dialog.dataset.which=which;
    if(which==='arrangements')media.bind(host);
    dialog.showModal();
    scrollport.classList.add('reading');
    dialog.scrollTop=0;
  }
  function close() {
    const dialog=$('dialog');
    if(!dialog?.open)return;
    dialog.close();
    dialog.replaceChildren();
    scrollport.classList.remove('reading');
    if(dialog.dataset.which==='arrangements')media.bind(host);
    if(focusRestore?.isConnected) focusRestore.focus({preventScroll:true});
    focusRestore=null;
  }
  function hint(t) {
    const el=$('#hint');
    if(el)el.textContent = t ? (t.work?workLabel(t.work):arrangement(t.row))+' · '+rowLabel(t.row) : el.dataset.original;
    for(const row of $$('.row-no'))row.classList.toggle('lit',t?.row===+row.dataset.line);
  }
  function markRank(r,row) {
    const sheet=$('.sheet');
    if(!sheet)return;
    const rows = row?[row]:r?m.rank(r).rows:[];
    for(const tile of $$('.tile')) tile.classList.toggle('dim',rows.length>0 && !rows.includes(+tile.dataset.row));
    for(const number of $$('.row-no'))number.classList.toggle('lit',rows.includes(+number.dataset.line));
    space?.highlight(rows.length?rows:null);
    const el=$('#hint');
    if(el)el.textContent = row?rowLabel(row)+' · '+(row===1?rankName(1):arrangement(row)):
      r?rankLabel(r)+' · '+m.group(r).length+tr(' Schatten',' shadows'):el.dataset.original;
  }
  function nav(next, focus='') {
    if(!next || lost || folding)return;
    close();
    if(next===path)return;
    const commit=()=>{
      if(lost)return;
      const dest=m.route(next);
      if(dest.page!=='row' || dest.row!==returnWork?.row)returnWork=null;
      path=next;
      paint(focus);
    };
    if(space && next==='blatt'){
      pose=space.getPose();
      folding=true;
      space.toSheet(commit);
    }else commit();
  }
  function follow(dir,focus='') {
    nav(m.step(state,dir),focus);
  }
  function leave() {
    if(lost)return false;
    if($('dialog')?.open){close();return true;}
    if(large){large=false;paint('large');return true;}
    const path=back();
    if(!path)return false;
    nav(path,(path==='blatt'||path==='raum')?'sheet':'');
    return true;
  }
  function setWipe(el) {
    wipe=+el.value;
    el.parentElement.style.setProperty('--wipe',wipe+'%');
    el.setAttribute('aria-valuetext',wipe+tr(' Prozent Foto',' percent still')+', '+(100-wipe)+tr(' Prozent Bewegung',' percent movement'));
  }
  function bindView(previous) {
    const on=(el,ev,fn)=>listen(el,ev,fn,viewEvents.signal);
    on($('dialog'),'cancel',e=>{e.preventDefault();close();});
    if(home()) {
      for(const node of $$('.stage,.row-no')) {
        for(const ev of ['pointerenter','focus'])on(node,ev,()=>markRank(+node.dataset.rank,+node.dataset.line));
        for(const ev of ['pointerleave','blur'])on(node,ev,()=>markRank(null));
      }
      for(const node of $$('.tile')) {
        const t=media.tiles.find(tile=>tile.id===node.dataset.tile);
        for(const ev of ['pointerenter','focus'])on(node,ev,()=>hint(t));
        for(const ev of ['pointerleave','blur'])on(node,ev,()=>hint(null));
        on(node,'focus',()=>{
          for(const tile of $$('.tile'))tile.tabIndex=tile===node?0:-1;
        });
      }
      if(state.mode==='raum') {
        space=SchattenRaum($('canvas'),media.tiles,{
          pose, sheetCanvas:true, fromSheet:previous?.mode==='blatt',
          onSelect(t){last=t.id;nav(m.target(t));},onHover:hint
        });
      }
    }
    const recording = state.work && state.mode!=='bild' && state.work.animation;
    if(film && recording!==film.key){film.destroy();film=null;}
    if(recording){
      film??=SchattenFilm(recording);
      film.attach($('.work-plate'),{
        play:tr('Aufnahme fortsetzen','Resume recording'), pause:tr('Aufnahme anhalten','Pause recording'),
        frame:tr('Einzelbild','Frame')
      },viewEvents.signal);
    }
    if(state.work) {
      const input=$('.wipe');
      if(input){
        setWipe(input);
        on(input,'input',()=>setWipe(input));
      } else {
        const print=$('.print');
        let start=null;
        on(print,'pointerdown',e=>{
          if(!e.isPrimary || e.button!==0){start=null;return;}
          start={id:e.pointerId,x:e.clientX,y:e.clientY};
          print.setPointerCapture(e.pointerId);
        });
        on(print,'pointercancel',()=>start=null);
        on(print,'pointerup',e=>{
          if(!start||start.id!==e.pointerId)return;
          const x=e.clientX-start.x, y=e.clientY-start.y;
          start=null;
          if(Math.abs(x)>Math.min(print.clientWidth*.19,90) && Math.abs(x)>2*Math.abs(y))follow(x<0?1:-1);
        });
      }
    }
  }
  function restore(focus) {
    let target;
    if(focus==='sheet')target=$('.tile[tabindex="0"],canvas');
    else if(focus)target=$$('button:not(:disabled)').find(b=>b.dataset.act===focus && b.getClientRects().length);
    else if(large)target=$('.zoom');
    if(!target && (focus==='next'||focus==='prev'))target=$$('.pager button:enabled').find(b=>b.getClientRects().length);
    (target||$('main')).focus({preventScroll:true});
  }
  function paint(focus='', first=false, preserve=false) {
    const previous=state;
    const scroll=scrollport.scrollTop;
    if(space){
      if(!folding)pose=space.getPose();
      space.destroy();
      space=null;
    }
    folding=false;
    viewEvents?.abort();
    viewEvents=new AbortController();
    close();
    state=m.route(path);
    if(home())origin=state.mode;
    if(state.work)last=state.work.id;
    if(!state.work)large=false;
    if(previous?.work!==state.work)wipe=50;
    opts.changed(path);
    host.lang=lang;
    host.className='exhibition page-'+state.page+(large?' close-up':'')+(previous?.page===state.page?' within':'');
    const book = state.page==='heft';
    const body=book ? '<section id="ss-heft" aria-label="'+bookLabel()+'">'+
      '<p class="book-loading">'+tr('Das Heft öffnet sich …','Opening the book …')+'</p></section>' : home()?intro()+homePane():state.page==='rank'&&state.rank!==1?rankPage():state.work?workPage():rowPage();
    host.innerHTML=header()+'<main tabindex="-1" aria-label="'+esc(pageTitle())+'">'+body+'</main>'+footer()+
      '<dialog aria-labelledby="modal-title"></dialog><div class="visually-hidden" role="status" aria-live="polite"></div>';
    media.bind(host);
    bindView(previous);
    if(book) {
      const signal=viewEvents.signal, root=$('#ss-heft'), row=state.projection;
      Promise.all([import('./heft.js'), media.originals(signal)]).then(([mod,images])=>{
        if(!signal.aborted)mod.mountBook(root, {images, tr, signal, notebook,
          row:previous?.page==='heft'?null:row, words:P.words, back:back()});
      }).catch(error=>{
        if(signal.aborted)return;
        root.textContent=tr('Das Heft konnte nicht geladen werden. Öffne die Ausstellung erneut.',
          'Could not load the book. Please reopen the exhibition.');
        console.warn('Stickerheft',error);
      });
    }
    if(!first){
      restore(focus);
      const same = previous?.page===state.page;
      const keep = preserve || same && (state.work && !large || home());
      scrollport.scrollTop=keep?scroll:0;
    }
    if(!home())$('[role=status]').textContent=pageTitle();
  }
  function keydown(e) {
    if(e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||(e.shiftKey&&e.key!=='?')||lost)return;
    const target=e.target;
    if(e.key==='Escape')return; // Display delegates to the owner's escape().
    if(!host.contains(target))return;
    if($('dialog')?.open || target.matches('input,textarea,select,canvas,[contenteditable=true]'))return;
    if(state.page==='heft')return;
    const tile=target.closest('.tile');
    if(tile && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)) {
      e.preventDefault();
      const row=+tile.dataset.row,col=+tile.dataset.col;
      const destRow=row+({ArrowUp:-1,ArrowDown:1}[e.key]||0);
      const destCol=({Home:1,End:row===1?7:8}[e.key] || col+({ArrowLeft:-1,ArrowRight:1}[e.key]||0));
      const dest=$('.tile[data-row="'+destRow+'"][data-col="'+Math.min(destCol,destRow===1?7:8)+'"]');
      if(dest)dest.focus();
      return;
    }
    if(!home() && ['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      follow(e.key==='ArrowRight'?1:-1,target.closest('.pager')?target.dataset.act:'');
    }else if(e.key==='?')open('keys');
  }
  async function click(e) {
    if(e.target===$('dialog')) {
      const rect=e.target.getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)close();
      return;
    }
    const node=e.target.closest('button[data-act]');
    if(!node || node.disabled || folding || !host.contains(node))return;
    const act=node.dataset.act;
    if(node.dataset.tile)last=node.dataset.tile;
    if(act.startsWith('go:'))return nav(act.slice(3));
    if(act.startsWith('to:'))return nav(act.slice(3),act);
    switch(act){
      case 'about': case 'keys': case 'arrangements':open(act); break;
      case 'close':close(); break;
      case 'exit': opts.exit(); break;
      case 'source':
        returnWork=state.work;
        nav('reihe/'+state.row);
        break;
      case 'de': case 'en':
        if(lang!==act)opts.language(act);
        break;
      case 'next': case 'prev': follow(act==='next'?1:-1,act);break;
      case 'reset':space?.reset();break;
      case 'large':large=!large;paint('large');break;
      case 'screen':
        try {
          if(document.fullscreenElement) await document.exitFullscreen();
          else await scrollport.requestFullscreen();
        } catch {
          const error=tr('Vollbild ist hier nicht verfügbar.','Fullscreen is unavailable here.');
          node.title=error;
          $('[role=status]').textContent=error;
        }
        break;
    }
  }
  function unmount(){
    if(lost)return;
    lost=true;close();viewEvents?.abort();lifecycle.abort();space?.destroy();film?.destroy();media.destroy();
    host.replaceChildren();host.removeAttribute('class');
  }
  function setLanguage(next) {
    if(lost || next===lang)return;
    lang=next;
    paint(next,false,true);
  }
  listen(host,'click',click);
  listen(host,'keydown',keydown);
  listen(document,'fullscreenchange',()=>{
    const b=$('[data-act=screen]');
    if(!b)return;
    b.innerHTML=icon(document.fullscreenElement?'small':'full');
    b.title=expandLabel();b.setAttribute('aria-label',expandLabel());
  });
  try {
    paint('',true);
  } catch(error) {
    unmount();
    throw error;
  }
  return {
    unmount, escape:leave, setLanguage,
    fieldProjection:()=>m.field, get state(){return {...state};},
    activateFieldPoint(value){
      const point=value?.point??value;
      const t=media.tiles.find(t=>t.path===point?.path);
      if(!t || lost)return false;
      last=t.id;
      nav(m.target(t));return true;
    }
  };
}
