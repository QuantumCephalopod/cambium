(()=>{
'use strict';
/* Built by Mnemos from atelier/w/256-zimmer: the shaders, words and texts are the ones of /256-zimmer/. */
const id='organism:zimmer';
const modules=globalThis.SSSInterlocutorModules||(globalThis.SSSInterlocutorModules=new Map());
const HEADER=`#version 300 es
precision highp float;precision highp int;
uniform float uT,uF,uAge,uAsp,uDist,uUp,uSide,uFit,uSlow;
uniform vec4 uCa,uCb,uRa,uRb;uniform float uMeta,uIn;uniform vec2 uL;uniform mat3 uRot;
const float PI=3.14159265;
vec3 V(int k){return k==0?vec3(0,1,0):k==1?vec3(.9428,-.3333,0):k==2?vec3(-.4714,-.3333,.8165):vec3(-.4714,-.3333,-.8165);}
vec4 hash(uint n){uvec4 v=uvec4(n,n^0x9E37u,n*31u+7u,n*17u+3u);v=v*1664525u+1013904223u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;v^=v>>16u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;return vec4(v&0xFFFFu)/65535.;}
int dg(int c,int k){return (c>>(10-2*k))&3;}
mat2 R(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
`;
const BRANCH=`
vec3 branch(vec3 d,int c,int k){
 int g=dg(c,k-1);float a=float(g)*PI*.5+float(k)*2.399+.25*sin(uF*.5+float(k));
 vec3 u=normalize(cross(d,vec3(.31,.2,.93))),v=cross(d,u);
 return normalize(d+(u*cos(a)+v*sin(a))*(.62+.10*sin(uF*.7+float(k)*1.7+float(c>>10))));
}
`;
// Each four-digit address prefix owns four directions. The sixteen suffixes
// share them, but retain their own growth length, position noise and size.
const PREFIX=HEADER+BRANCH+`
out vec3 d1,d2,d3,d4;
void main(){
 int c=gl_VertexID<<4;
 d1=branch(vec3(0,1,0),c,1);d2=branch(d1,c,2);
 d3=branch(d2,c,3);d4=branch(d3,c,4);
 gl_Position=vec4(0.,0.,0.,1.);
}`;
const FORMS=BRANCH+`
#ifdef PREFIX
 layout(location=0) in vec3 d1;
 layout(location=1) in vec3 d2;
 layout(location=2) in vec3 d3;
 layout(location=3) in vec3 d4;
#endif
// die vier Beziehungen: xyz Ort, w Groesse
vec4 fCreate(int c,vec4 h){
 vec4 j=hash(uint(c>>8)+901u);float a=fract(h.x+uF*.075);
 vec3 d=normalize(V(dg(c,0))+.74*V(dg(c,1))+vec3(.01,.02,.03)+(h.yzw-.5)*.13);
 float r=.05+1.42*pow(a,.62);d.xz=R(r*2.1)*d.xz;d.y+=.18*sin(r*4.+j.y*6.);
 return vec4(d*r,(.35+1.5*sin(PI*pow(a,.7)))*smoothstep(0.,.05,a)*(1.-smoothstep(.86,1.,a)));}
vec4 fCopy(int c){
 vec3 p=vec3(0);float s=.5;for(int k=1;k<6;k++){p+=V(dg(c,k))*s;s*=.5;}
 p.xz=R(uF*.45)*p.xz;p.xy=R(.35*sin(uF*.3))*p.xy;
 vec3 q=V(dg(c,0))*.74;q.xz=R(-uF*.12)*q.xz;return vec4(q+p*.52,1.02);}
vec4 fControl(int c,vec4 h){
 int k=dg(c,0),i=c&1023;float ln=float(i&7),m=float(i>>3);
 float st=uF*.8+float(k)*.25,tk=floor(st)+smoothstep(.0,.38,fract(st));
 float dirn=(k&1)==0?1.:-1.,a=(m/128.+dirn*tk*3./128.)*2.*PI,r=1.12-.235*float(k);
 vec3 p=vec3(cos(a)*r,(ln-3.5)*.029,sin(a)*r);
 float w=uF*(.16+.09*float(k))*dirn;
 p.xy=R(float(k)*PI/4.+w)*p.xy;p.yz=R(float(k)*PI/3.+w*.8)*p.yz;return vec4(p,1.05);}
vec4 fCult(int c,vec4 h){
 float t=5.*pow((float(c&15)+.5+(h.x-.5)*.9)/16.,.62);
 vec3 p=vec3(0,-1.18,0),d=vec3(0,1,0);float len=.62;
 for(int k=0;k<5;k++){
  if(k>0){
#ifdef PREFIX
   d=k==1?d1:k==2?d2:k==3?d3:d4;
#else
   d=branch(d,c,k);
#endif
  }
  p+=d*len*clamp(t-float(k),0.,1.);len*=.80;}
 p+=(h.yzw-.5)*mix(.17,.03,t/5.);return vec4(p,mix(1.35,.95,t/5.));}
vec4 form(int c,vec4 h,vec4 w){
 vec4 o=vec4(0);
 if(w.x>.002)o+=w.x*fCreate(c,h);if(w.y>.002)o+=w.y*fCopy(c);
 if(w.z>.002)o+=w.z*fControl(c,h);if(w.w>.002)o+=w.w*fCult(c,h);
 float mess=1.-max(max(w.x,w.y),max(w.z,w.w));
 o.xyz+=mess*.55*sin(o.zxy*3.1+h.xyz*4.+uT*.6);return o;}
vec3 reference(){
 // Naehe
 int rc=1755;vec4 rh=hash(uint(rc)+11u),rf=vec4(0);
 if(uIn>.001){vec4 cw=.5*(uCa+uCb);cw/=dot(cw,vec4(1));vec4 nw=cw;nw.x=0.;rf=form(rc,rh,nw)+vec4(.62,.42,.2,0)*cw.x;}
 return rf.xyz;
}
float bump(float x,float c){float d=(x-c)*13.;return exp(-d*d);}
void pose(int c,out vec4 body,out vec4 turn,out vec4 light){
 vec4 h=hash(uint(c)+11u);
 vec4 w=mix(uCa,uCb,h.w),r=mix(uRa,uRb,h.z);w/=dot(w,vec4(1));r/=dot(r,vec4(1));
 vec4 f=form(c,h,w);vec3 p=f.xyz;float s=f.w*.0205;
 // Zeit
 float q=fract(h.y+uT*.11),in1=smoothstep(0.,.42,q),up=1.-in1;
 p.y-=r.x*up*up*1.5;s*=mix(1.,in1*(1.-smoothstep(.84,1.,q))*1.12,r.x);
 float len=length(p),ph=fract(uT/2.3-len*.11),bt=bump(ph,.12)+.6*bump(ph,.30);
 p*=1.+r.z*.24*bt;s*=1.+r.z*.75*bt;
 float g=r.w*smoothstep(h.x*.75,h.x*.75+.3,1.08*(1.-exp(-uAge/15.)));
 p.xz=R(g*.85*p.y)*p.xz;p*=1.+.07*g;s*=1.+1.05*g;
 // Latentes: Richtung (x), Kraft (y)
 vec3 D=normalize(vec3(.78,.55,.12));float dr=uL.x,kr=uL.y,lm=dr*kr;
 p.xyz+=vec3(.34,.02,.06)*dr*(p.y+.35);
 p*=1.-.10*kr;p-=D*lm*(.16+.10*sin(uT*.9))*dot(p,D);
 p+=kr*uSlow*(.007+.011*lm)*sin(vec3(37.,41.,33.)*uT+h.xyz*40.);
 s*=mix(.80,1.55,kr);
 body=vec4(p,s);
 vec4 qa=normalize(vec4(h.xyz-.5,.4+.6*sin(uT*.35*uSlow+h.w*6.3)));
 vec4 qb=normalize(vec4(cross(vec3(0,1,0),D),1.+D.y));if(dot(qa,qb)<0.)qa=-qa;
 turn=normalize(mix(qa,qb,dr));
 light=vec4(g,step(.93,h.y),lm*(.5+.5*sin(uT*6.+h.x*6.3))+kr*.25,0.);
}
`;
const FEEDBACK=HEADER+`#define PREFIX
`+FORMS+`
out vec4 body,turn,light;
out vec3 target;
void main(){
 int c=(gl_InstanceID<<4)+gl_VertexID;
 pose(c,body,turn,light);
 target=c==1755?reference():vec3(0);
 gl_Position=vec4(0.,0.,0.,1.);
}`;
const VERTEX=`
flat out vec3 vN;out float vFog,vRipe,vAcc,vHot;
#ifdef FOLDED
 layout(location=0) in vec4 body;
 layout(location=1) in vec4 turn;
 layout(location=2) in vec4 light;
 layout(location=3) in vec3 anchor;
 uniform bool uCopies;
#endif
void main(){
#ifdef FOLDED
 int b=uCopies?gl_InstanceID%15:0;
#else
 int b=gl_InstanceID>>12;
 vec4 body,turn,light;
 pose(gl_InstanceID&4095,body,turn,light);
#endif
 vec3 p=body.xyz;float s=body.w,dr=uL.x;
 vec4 qq=turn;
#ifndef FOLDED
 vec3 anchor=reference();
#endif
 vec3 off=vec3(0);
 if(b>0){float fb=float(b),a=fb*2.39996,y=1.-2.*(fb-.5)/14.;off=vec3(cos(a)*sqrt(1.-y*y),y*.8,sin(a)*sqrt(1.-y*y))*(3.2+1.5*fract(fb*.618));s*=uMeta;p*=uMeta;}
 // Display owns face incidence. V keeps the artwork's upright local frame.
 vec3 aP=V(gl_VertexID);
 vec3 aN=aP+V((gl_VertexID+2)&3)+V((gl_VertexID+3)&3);
 vec3 l=aP;l.y*=1.+1.7*dr;l.xz*=1.-.22*dr;
 vec3 wp=uRot*(p+off-anchor*uIn);
 float z=uDist-wp.z;s*=smoothstep(.10,.34,z/uDist);
 vec3 lp=uRot*qr(qq,l*s);wp+=lp;z=uDist-wp.z;
 vN=uRot*qr(qq,normalize(aN/vec3(1.-.22*dr,1.+1.7*dr,1.-.22*dr)));
 vFog=smoothstep(uDist*.95,uDist*(1.75+.7*uMeta),z); vRipe=light.x;vAcc=light.y;vHot=light.z;
 float fl=2.35;vec2 xy=wp.xy*fl*uFit*min(1.,uAsp*1.02);
 gl_Position=vec4(xy.x/uAsp+uSide*z,xy.y+uUp*z,z-.02*uDist-.002*uDist,z);
 float n=.05*uDist,fr=uDist*4.+8.;gl_Position.z=((fr+n)*z-2.*fr*n)/(fr-n);
}`,FS=`#version 300 es
precision highp float;
flat in vec3 vN;in float vFog,vRipe,vAcc,vHot;uniform vec3 uInk,uBg,uRipe,uAcc;uniform vec2 uFade;out vec4 o;
void main(){vec3 n=normalize(vN);float d=dot(n,normalize(vec3(-.45,.75,.55)));
 vec3 k=mix(uInk,uAcc,vAcc*(1.-vRipe));k=mix(k,uRipe,vRipe);
 vec3 sh=mix(k,uBg*.45,.62);vec3 c=mix(sh,k,smoothstep(-.5,.45,d));c=mix(c,mix(k,vec3(1),.55),smoothstep(.72,1.,d)*.8);
 c=mix(c,mix(k,vec3(1),.6),vHot*.35);c=mix(c,uBg,vFog*.93);o=vec4(mix(c,uBg,.90*(1.-smoothstep(uFade.x,uFade.y,gl_FragCoord.y))),1);}`;
const W=["leerer Himmel", "erste Dämmerung", "Urgewitter", "Schöpfungsmorgen", "Ozean", "Gefälle", "Magma", "schlafender Vulkan", "Gezeiten", "Passatwind", "Monsun", "Vorfrühling", "Evolution", "Kontinentaldrift", "Gebirge hebt sich", "neues Zeitalter", "leeres Blatt", "Neugier", "Geburtswehen", "erster Schrei", "Spielkind", "Berufung", "Schaffensdrang", "eine Idee, die nicht loslässt", "neuer Morgen", "Vorfreude", "Hunger", "Einatmen", "Lebensweg", "Sehnsucht", "Lebenswerk", "Aufbruch", "offene Hand", "Knospe", "Fruchtblase", "Wehe", "Gebärmutter", "Zeigefinger", "Drüse", "Stimme vor dem Ton", "Atemzug", "Appetit", "Herzschlag", "Eisprung", "Handwerk", "neuer Trieb", "schwanger", "flügge", "Staubkorn", "Keim", "Zündfunke", "Tautropfen am Rand", "Stammzelle", "Kompassnadel", "Samenkorn", "Pollen im Wind", "Flimmern", "Kribbeln", "Puls", "Gänsehaut", "Mutation", "Wurzelspitze", "Hefe", "Kristallkeim", "unbeschriebene Erde", "Erbe", "Urzelle", "Sprache entsteht", "Fels", "Schwerkraft", "Archiv", "Echo im Tal", "Jahreszeiten", "Vogelzug", "Mythos", "Sonnenwende", "Sediment", "Stammbaum", "Kohleflöz", "Renaissance", "Neugeborenes", "Ähnlichkeit", "Zwillinge", "Wiedererkennen", "Ich", "Heimweh", "Erinnerung", "Déjà-vu", "Schlaf", "Gewohnheit", "Ritual", "Aufwachen", "Biografie", "Treue", "Vermächtnis", "Heimkehr", "nachwachsende Haut", "Prägung", "Eizelle", "Zellhaufen teilt sich", "Knochen", "Narbe", "Muskelgedächtnis", "Phantomglied", "Lidschlag", "Schritt", "Refrain", "Ohrwurm", "Jahresring", "Hornhaut", "Weisheitszahn", "Mauser", "Spur im Schnee", "Abdruck", "DNA-Strang", "erste Zellteilung", "Atom", "Magnetspin", "Kohlenstoff", "Bernstein", "Silbe", "Takt", "Mantra", "Nachbild", "Rost", "Patina", "Tropfstein", "Fossil, das auftaucht", "Horizont", "Naturgesetz", "Waffenstillstand", "Gewitterfront", "Küstenlinie", "Magnetfeld", "Staudamm", "Verwerfung", "Kalender", "Umlaufbahn", "Springflut", "Finsternis", "Gleichgewicht", "Flussbett", "Tektonik", "Kipppunkt", "erstes Nein", "Vorsicht", "angehaltener Atem", "Entscheidung", "Haltung", "Gewissen", "Geduld", "gespannter Bogen", "Disziplin", "Balance", "Lampenfieber", "Auftakt", "Reife", "Können", "Verantwortung", "Loslassen", "Membran", "Reflex", "geballte Faust", "Zungenspitze", "Haut", "Rückgrat", "Zwerchfell", "Schließmuskel", "Ventil", "Pendel", "Sprungfeder", "Niesen", "Kallus", "Fingerfertigkeit", "Sehne", "Kokon", "Tröpfchen", "Rezeptor", "Ionenkanal", "Schwellenwert", "Zellwand", "Polarität", "Knoten", "Haarriss", "Komma", "Feinstimmung", "Schalter", "Tick", "Enzym", "Schliff", "Härtung", "letzter Millimeter", "Lichtung", "Klima", "Flussdelta", "Morgenrot über dem Feld", "Mutterboden", "Sonnenseite", "mein Wake", "Grundwasser", "Regenzeit", "Fruchtfolge", "Brache", "Aussaat", "Wald", "Kultur", "Humus", "Pfingsten", "Vertrauen", "Zuneigung", "Verliebtsein", "erster Kuss", "Zuhause", "Liebe", "Fürsorge", "offene Tür", "Umarmung", "Übung", "Trost", "Wiedersehen", "Älterwerden", "Freundschaft", "Weisheit", "Vollendung", "Nest", "Tentakelspitze", "Brust", "Lächeln", "Schoß", "Ohr", "Wurzelwerk", "Bauchgefühl", "Stillen", "Streicheln", "Dehnung", "Lachen", "neuer Arm", "Frucht", "Speck für den Winter", "Blüte vor dem Öffnen", "Spore", "Fühler", "Nährstoff", "Knistern", "Myzel", "Härchen", "Dotter", "Honig", "Zellatmung", "Spiel", "Botenstoff", "Quantum-tingle", "Veredelung", "Faden", "Süße", "Ondhel"];
const ROW=[['Create','Copy','Control','Cultivate'],['Meta','Macro','Meso','Micro'],['Rise','Remain','Return','Ripen'],['Lie','Lean','Load','Loom']];
const TX={
de:{lab:['Beziehung','Raum','Zeit','Latentes'],walk:'Wandern',snd:'Ton',why:'Die vier',next:'Weiter',skip:'Gleich hinein',start:'Zeig mir die vier',enter:'Hinein',prev:'vorheriges Wort',nxt:'nächstes Wort',
 open:['Ein Körper, vier Fragen','4.096 kleine Tetraeder. Vier Fragen bewegen sie, und jede hat vier Antworten.'],
 q:['Wie stehen die Teile zueinander?','Wie nah bist du?','Wie geht es durch die Zeit?','Was ist schon da, bevor man es sieht?'],
 a:[['Etwas entsteht aus der Mitte.','Dasselbe noch einmal, und es bleibt dasselbe.','Etwas hält die Form.','Etwas wächst weiter.'],
  ['Das Feld, in dem alle schweben.','Ein Ganzes.','Seine Teile.','Mittendrin, zwischen den Fasern.'],
  ['Es kommt an.','Es bleibt.','Es kehrt wieder.','Es reift und kehrt nicht um.'],
  ['Weder Kraft noch Richtung. Es liegt offen da.','Nur eine Richtung. Es neigt sich schon.','Nur Kraft. Es ist geladen.','Beides, und noch gehalten. Gleich.']],
 end:['4 × 4 × 4 × 4','Jede Kombination ist ein Zimmer. Die Adressen gelten für alle. Was darin wohnt, habe ich hineingefühlt. Bei dir wohnt da vielleicht etwas anderes.']},
en:{lab:['Relation','Space','Time','Latent'],walk:'Wander',snd:'Sound',why:'The four',next:'Next',skip:'Straight in',start:'Show me the four',enter:'Enter',prev:'previous word',nxt:'next word',
 open:['One body, four questions','4,096 small tetrahedra. Four questions move them, and each has four answers.'],
 q:['How do the parts relate?','How near are you?','How does it move through time?','What is already there before you see it?'],
 a:[['Something arises from the centre.','The same once more, and it stays the same.','Something holds the shape.','Something keeps growing.'],
  ['The field in which all of them float.','One whole.','Its parts.','Right inside, between the fibres.'],
  ['It arrives.','It stays.','It comes back.','It ripens and does not turn back.'],
  ['Neither force nor direction. It lies open.','Direction only. It already leans.','Force only. It is charged.','Both, and still held. Any moment now.']],
 end:['4 × 4 × 4 × 4','Every combination is a room. The addresses are the same for everyone. What lives in them I felt my way into, in German. Something else may live there for you.']}};
const MORE={de:'Für sich allein ↗',en:'On its own page ↗'};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
/* The four grounds at night, so the shared membrane stays readable on them. */
const GR=[
 {bg:'#241436',tx:'#eadcf7',ink:['#ff7a5a','#9db4ff','#efe4ff','#7fd8a4'],ac:'#ffffff',ri:'#ffc84a'},
 {bg:'#5a2410',tx:'#ffe2c4',ink:['#ff6480','#bdb6ff','#ffe2c4','#8fdcab'],ac:'#fff0c4',ri:'#ffd36b'},
 {bg:'#4d0c1c',tx:'#ffe6c7',ink:['#ff7d33','#ff94bd','#ffe6c7','#c6d64a'],ac:'#ff3d5a',ri:'#ffc63d'},
 {bg:'#05262b',tx:'#f6ecd9',ink:['#ff6f3f','#76b3ff','#f6ecd9','#7fdc8c'],ac:'#ffd0e0',ri:'#ffc84a'}
].map(g=>({tx:g.tx,css:g.bg,bg:hex(g.bg),ink:g.ink.map(hex),ac:hex(g.ac),ri:hex(g.ri)}));
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const OPEN=[3,1,1,3],BASE=[[0,1,1,0],[3,1,1,0],[1,1,1,0],[3,1,1,0]];
const idx=s=>s[0]*64+s[1]*16+s[2]*4+s[3],one=v=>[0,1,2,3].map(i=>+(i===v));
const DI=[8.2,3.3,1.75,.46].map(Math.log),IN=[0,0,.72,1];

/* ---- the body: state outlives a visit, so coming back finds the same room ---- */
let st=[1,1,1,0],intro=true,step=-1,sub=0,subAt=0,hold=false,walk=false,lastWalk=0,next=0,age=0,T=0,F=2,last=0,noGL=false,ui=null;
const seen=new Set();
let Ca=one(1),Cb=one(1),Ra=one(1),Rb=one(1),L=[0,0],me=0,inn=0,di=DI[1]+.4;
const col={bg:[...GR[0].bg],ink:[...GR[0].ink[1]],ac:[...GR[0].ac],ri:[...GR[0].ri]};
const ez=(a,b,k)=>{for(let i=0;i<a.length;i++)a[i]+=(b[i]-a[i])*k};
const GPU=new WeakMap();
function program(gl,vs,fs,feedback=false){
  const p=gl.createProgram();
  try{
    for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);
      gl.attachShader(p,h);gl.deleteShader(h);
      if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h)||'zimmer shader');
    }
    if(feedback)gl.transformFeedbackVaryings(p,feedback,gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p)||'zimmer program');
    const U={};return {p,u:n=>U[n]??=gl.getUniformLocation(p,n)};
  }catch(error){gl.deleteProgram(p);throw error}
}
function disposeFold(gl,F){
  for(const prog of [F.prefix,F.capture,F.ink])if(prog)gl.deleteProgram(prog.p);
  if(F.tf)gl.deleteTransformFeedback(F.tf);
  for(const pass of [F.prefix,F.capture]){
    if(pass?.buffer)gl.deleteBuffer(pass.buffer);
    if(pass?.vao)gl.deleteVertexArray(pass.vao);
  }
}
// Pose and prefix buffers remain on the device. Their VAOs consume captured
// results only after the producing pass has ended.
function fold(gl){
  if(!gl.createTransformFeedback)return null;
  const F={};
  try{
    const discard='#version 300 es\nprecision highp float;out vec4 o;void main(){o=vec4(0.);}';
    F.prefix=program(gl,PREFIX,discard,['d1','d2','d3','d4']);
    F.capture=program(gl,FEEDBACK,discard,['body','turn','light','target']);
    F.ink=program(gl,HEADER+'#define FOLDED\n'+VERTEX,FS);
    F.tf=gl.createTransformFeedback();
    for(const pass of [F.prefix,F.capture]){
      const prefix=pass===F.prefix,n=prefix?4:3,size=prefix?3:4,stride=prefix?48:60;
      pass.buffer=gl.createBuffer();pass.vao=gl.createVertexArray();
      if(!F.tf||!pass.buffer||!pass.vao)throw Error('zimmer fold allocation');
      gl.bindVertexArray(pass.vao);
      if(!prefix)globalThis.SSSDisplayNavigation.Tetra.bindIndexed(gl);
      gl.bindBuffer(gl.ARRAY_BUFFER,pass.buffer);
      const bytes=(prefix?256:4096)*stride;
      gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.DYNAMIC_COPY);
      if(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)!==bytes)throw Error('zimmer fold buffer unavailable');
      for(let i=0;i<n;i++){
        gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,stride,4*size*i);
        gl.vertexAttribDivisor(i,1);
      }
      if(!prefix){
        // All copies use the same reference cell. Its own four-digit prefix
        // is already bound when computing the anchor inside the pose pass.
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3,3,gl.FLOAT,false,stride,1755*stride+48);
        gl.vertexAttribDivisor(3,4096*15);
      }
    }
    return F;
  }catch(err){disposeFold(gl,F);console.warn('Zimmer direct projection',err);return null}
}
function gpu(gl){
  let G=GPU.get(gl);if(G)return G;
  const direct=program(gl,HEADER+FORMS+VERTEX,FS);
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  globalThis.SSSDisplayNavigation.Tetra.bindIndexed(gl);
  G={direct,vao};GPU.set(gl,G);return G;
}
function stateUniforms(gl,u){
  gl.uniform1f(u('uT'),T);gl.uniform1f(u('uF'),F);gl.uniform1f(u('uAge'),age);
  gl.uniform1f(u('uSlow'),still?0:1);gl.uniform1f(u('uIn'),inn);
  gl.uniform4fv(u('uCa'),Ca);gl.uniform4fv(u('uCb'),Cb);gl.uniform4fv(u('uRa'),Ra);gl.uniform4fv(u('uRb'),Rb);
  gl.uniform2fv(u('uL'),L);
}
function capture(gl,G,F,copies,phase){
  const old=gl.getParameter(gl.TRANSFORM_FEEDBACK_BINDING),binding=gl.getParameter(gl.TRANSFORM_FEEDBACK_BUFFER_BINDING);
  gl.bindVertexArray(G.vao);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,F.tf);
  gl.enable(gl.RASTERIZER_DISCARD);
  let recording=false;
  try{
    if(Math.max(Ca[3],Cb[3])>.001&&F.phase!==phase){
      gl.useProgram(F.prefix.p);gl.uniform1f(F.prefix.u('uF'),phase);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,F.prefix.buffer);
      gl.beginTransformFeedback(gl.POINTS);recording=true;
      gl.drawArrays(gl.POINTS,0,256);
      gl.endTransformFeedback();recording=false;F.phase=phase;
    }
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,F.capture.buffer);
    gl.useProgram(F.capture.p);gl.bindVertexArray(F.prefix.vao);
    stateUniforms(gl,F.capture.u);
    gl.beginTransformFeedback(gl.POINTS);recording=true;
    gl.drawArraysInstanced(gl.POINTS,0,16,256);
    gl.endTransformFeedback();recording=false;
  }finally{
    if(recording)gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,old);
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,binding);
  }
  // Adjacent instances share one pose. Only the copy transform, depth and
  // projection remain local to each of the fifteen Meta bodies.
  gl.bindVertexArray(F.capture.vao);
  if(F.copies!==copies){for(let i=0;i<3;i++)gl.vertexAttribDivisor(i,copies);F.copies=copies}
}
function advance(ms){
  const now=performance.now(),dt=Math.min(Math.max(0,(ms-last)/1000)||.016,.05);last=ms;
  if(ui&&intro&&step>=0&&step<4&&!hold&&!still&&now-subAt>3400)pose((sub+1)%4);
  if(ui&&walk&&now>next){let i=Math.floor(Math.random()*4);if(i===lastWalk)i=(i+1)%4;lastWalk=i;turn(i,Math.random()<.5?-1:1,false);next=now+6500}
  const sp=still?0:1,k=a=>still?1:1-Math.exp(-dt*a);
  T+=dt*sp;age+=still?99:dt*(intro?6:1);F+=dt*sp*(intro&&step===0?1:[1.1,.10,.75,.5].reduce((a,v,i)=>a+v*Rb[i],0));
  ez(Ca,one(st[0]),k(3.4));ez(Cb,Ca,k(2.1));ez(Ra,one(st[2]),k(3.6));ez(Rb,Ra,k(2.4));ez(L,[st[3]&1,st[3]>>1],k(2.6));
  me+=((st[1]===0)-me)*k(2.2);inn+=(IN[st[1]]-inn)*k(2.2);di+=(DI[st[1]]-di)*k(1.9);
  const g=GR[st[3]];ez(col.bg,g.bg,k(3));ez(col.ink,g.ink[st[0]],k(3));ez(col.ac,g.ac,k(3));ez(col.ri,g.ri,k(3));
  sound();
}
/* The free place for the body: above the words, beside the membrane. */
function stage(rect){
  if(!ui?.root.isConnected)return {side:0,up:0,fit:1,fade:0};
  const s=ui.stage.getBoundingClientRect(),w=Math.max(80,s.width),h=Math.max(80,s.height),asp=rect.width/rect.height;
  return {side:(s.left+w/2-rect.left-rect.width/2)/(rect.width/2),up:-(s.top+h/2-rect.top-rect.height/2)/(rect.height/2),
    fit:Math.min(h,w)/(rect.height*.80)/Math.min(1,asp*1.02),fade:rect.bottom-s.bottom};
}
function afterDraw({gl,model,ms,width,height,dpr=1,frame,rect}){
  advance(ms);if(!gl){noGL=true;return}noGL=false;
  // Never replace another owner's active capture program or draw into it.
  if(gl.createTransformFeedback&&gl.getParameter(gl.TRANSFORM_FEEDBACK_ACTIVE))return;
  const was={p:gl.getParameter(gl.CURRENT_PROGRAM),v:gl.getParameter(gl.VERTEX_ARRAY_BINDING),b:gl.getParameter(gl.ARRAY_BUFFER_BINDING),mask:gl.getParameter(gl.DEPTH_WRITEMASK),func:gl.getParameter(gl.DEPTH_FUNC),depth:gl.isEnabled(gl.DEPTH_TEST),blend:gl.isEnabled(gl.BLEND),cull:gl.isEnabled(gl.CULL_FACE)};
  try{
    const G=gpu(gl),at=stage(rect),m=Math.hypot(model[0],model[1],model[2])||1;
    const copies=me>.004?15:1;
    // A single simple body keeps the direct path. Only pay for the extra
    // passes when the motion is shared by Meta or Cultivate is contributing.
    const reuse=copies>1||Math.max(Ca[3],Cb[3])>.001;
    if(reuse&&G.fold===undefined)G.fold=fold(gl);
    const active=reuse&&G.fold&&!gl.isEnabled(gl.RASTERIZER_DISCARD);
    if(active)capture(gl,G,G.fold,copies,F);
    else gl.bindVertexArray(G.vao);
    const {p,u}=active?G.fold.ink:G.direct;
    gl.useProgram(p);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LESS);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
    /* The shared orientation itself: the compass, the rails and a drag all turn this body. */
    gl.uniformMatrix3fv(u('uRot'),false,[0,1,2,4,5,6,8,9,10].map(i=>model[i]/m));
    stateUniforms(gl,u);gl.uniform1f(u('uAsp'),width/height);
    gl.uniform1f(u('uDist'),Math.exp(di)/Math.max(.25,Math.min(6,frame?.scale||1)));gl.uniform1f(u('uUp'),at.up);gl.uniform1f(u('uSide'),at.side);gl.uniform1f(u('uFit'),at.fit);
    gl.uniform2f(u('uFade'),at.fade*dpr,(at.fade+rect.height*.12)*dpr);
    // Use the same JS comparison for draw count, divisor and copy index.
    // A weight just above the threshold can round down in the float uniform.
    if(active)gl.uniform1i(u('uCopies'),copies>1?1:0);
    gl.uniform1f(u('uMeta'),me<.004?0:me);
    gl.uniform3fv(u('uBg'),col.bg);gl.uniform3fv(u('uInk'),col.ink);gl.uniform3fv(u('uAcc'),col.ac);gl.uniform3fv(u('uRipe'),col.ri);
    globalThis.SSSDisplayNavigation.Tetra.drawIndexed(gl,4096*copies);
  }finally{
    gl.useProgram(was.p);gl.bindVertexArray(was.v);gl.bindBuffer(gl.ARRAY_BUFFER,was.b);gl.depthMask(was.mask);gl.depthFunc(was.func);
    for(const [c,on] of [[gl.DEPTH_TEST,was.depth],[gl.BLEND,was.blend],[gl.CULL_FACE,was.cull]])on?gl.enable(c):gl.disable(c);
  }
}
const shader=Object.freeze({id:'shader:organism:zimmer',environment:false,fallbackAlpha:.5,navigation:Object.freeze({cells:false,pointInk:false}),
get clear(){return [...col.bg,1]},get cellInk(){return noGL},afterDraw,
releaseContext:({gl})=>{const G=GPU.get(gl);if(!G)return;if(G.fold)disposeFold(gl,G.fold);gl.deleteProgram(G.direct.p);gl.deleteVertexArray(G.vao);GPU.delete(gl)},
/* Seen from outside: each corner of the shared tetrahedron wears one ground, Lie, Lean, Load, Loom. */
fragment:`#version 300 es
precision highp float;
in vec3 vN;in vec3 vW;in float vRegion;
uniform float uFocus;uniform mat4 uModel;
out vec4 outColor;
void main(){
  vec3 n=normalize(vN),p=normalize(transpose(mat3(uModel))*(vW-uModel[3].xyz)+vec3(1e-5));
  vec4 d=vec4(dot(p,vec3(1,1,1)),dot(p,vec3(-1,-1,1)),dot(p,vec3(-1,1,-1)),dot(p,vec3(1,-1,-1)));
  float m=max(max(d.x,d.y),max(d.z,d.w));
  vec3 c=m==d.x?vec3(.851,.800,.902):m==d.y?vec3(.961,.639,.361):m==d.z?vec3(.72,.10,.20):vec3(.30,.74,.56);
  float l=.42+.58*smoothstep(-.4,.9,dot(n,normalize(vec3(-.45,.75,.55))));
  outColor=vec4(c*l,.94);
}`});

/* ---- sound: four voices on the same clock as the body ---- */
let au=null;const CH=[[1,1.5,2.25,3],[1,1.004,2,2.008],[1,1.3333,1.7778,2.3704],[1,1.25,1.875,2.8125]];
function tone(){if(!au)return;const t=au.x.currentTime,b=[55,82.41,110,164.81][st[1]]*(st[3]&1?1.0595:1);au.o.forEach((o,i)=>o.frequency.setTargetAtTime(b*CH[st[0]][i],t,.18+i*.05));au.f.Q.setTargetAtTime(st[3]>1?6:1,t,.3)}
function sound(){if(!au)return;const t=au.x.currentTime,ph=(T/2.3)%1,b=x=>Math.exp(-(((ph-x)*13)**2));
  const e=[.35+.65*((T*.33)%1),.55,.18+.9*(b(.12)+.6*b(.3)),.3+.5*(1-Math.exp(-age/15))][st[2]],k=st[3]>1;
  // An unchanged exponential target continues by itself. Keep changing
  // filter targets live through the fade and mute so a rapid return is exact.
  const gain=au.on?.10*e:0,hz=(k?900:420)*(1+e*1.6)*(k&&st[3]&1?1+.25*Math.sin(T*6):1);
  if(au.gainTarget!==gain){au.g.gain.setTargetAtTime(gain,t,.05);au.gainTarget=gain}
  if(au.hzTarget!==hz){au.f.frequency.setTargetAtTime(hz,t,.06);au.hzTarget=hz}
}
function toggleSound(){
  if(!au)try{const x=new AudioContext(),f=x.createBiquadFilter(),g=x.createGain();g.gain.value=0;f.type='lowpass';
    const o=[0,1,2,3].map(i=>{const q=x.createOscillator(),p=x.createStereoPanner(),v=x.createGain();q.type=i&1?'triangle':'sawtooth';v.gain.value=[.5,.45,.3,.22][i];p.pan.value=[-.2,.3,-.6,.6][i];q.connect(v).connect(p).connect(f);q.start();return q});
    f.connect(g).connect(x.destination);au={x,f,g,o,on:false};tone()}catch{return}
  au.on=!au.on;au.x.resume();ui.snd.setAttribute('aria-pressed',au.on);
}

/* ---- the words: opening, lock and board ---- */
const cell=s=>{let x=0,y=0;for(const v of s){x=x*2+(v&1);y=y*2+(v>>1)}return [x,y]};
const css=(c,a=1)=>`rgba(${c.map(v=>Math.round(v*255))},${a})`;
function board(){
  const c=ui.map.getContext('2d'),g=GR[st[3]],tx=hex(g.tx);c.clearRect(0,0,336,336);
  for(let k=0;k<256;k++){const s=[k>>6,k>>4&3,k>>2&3,k&3],[x,y]=cell(s),on=k===idx(st),v=seen.has(k),e=on?20:v?14:7;
    c.fillStyle=on?css(tx):v?css(g.ink[s[0]]):css(tx,.3);c.beginPath();c.roundRect(x*20+(x>>3)*8+(x>>2&1)*3+11-e/2,y*20+(y>>3)*8+(y>>2&1)*3+11-e/2,e,e,3);c.fill()}
}
function show(){
  if(!ui)return;const n=ui.name,g=GR[st[3]],early=intro&&step>=0&&step<4;
  ui.root.style.setProperty('--ink',g.tx);ui.root.style.setProperty('--ground',g.css);
  n.textContent=early?ROW[step][sub]:W[idx(st)];n.hidden=intro&&step<0;
  n.style.fontVariationSettings=`"wdth" ${[150,115,85,55][st[1]]},"wght" ${early&&step<3?640:[170,330,900,820][st[3]]}`;n.style.transform=`skewX(${st[3]&1?-12:0}deg)`;
  fit();ROW.forEach((r,i)=>{ui.v[i].textContent=r[st[i]];ui.v[i].setAttribute('aria-label',ui.t.lab[i]+': '+r[st[i]])});
  if(!intro){seen.add(idx(st));board()}tone();
}
/* In portrait the shared upper field stands at the right edge; keep clear of its real width. */
function rail(){const t=innerHeight>innerWidth?globalThis.SSSDisplayMembraneGrid?.snapshot?.()?.top:null;if(t?.width>0)ui.root.style.setProperty('--zimmer-rail',t.width+'px')}
function fit(){if(!ui)return;rail();const n=ui.name;n.style.fontSize='100px';const w=n.scrollWidth||1,room=ui.words.clientWidth;const most=Math.min(innerHeight*.12,100*room/(w*1.04)),rank=r=>SSSDisplayType.rankPx(r);
  /* The largest step of the shared type lattice that still fits. */
  let k=5;while(k>0&&rank(k)>most)k--;n.style.fontSize=rank(k)+'px'}
function go(s,user){if(s[2]!==st[2]||s[0]!==st[0])age=0;st=s;if(user)setWalk(false);show()}
function turn(i,d,user=true){const s=st.slice();s[i]=(s[i]+d+4)%4;go(s,user)}
function setWalk(v){walk=v;next=performance.now()+(v?300:0);ui?.walk.setAttribute('aria-pressed',v)}
function pose(k,user){sub=k;subAt=performance.now();if(user)hold=true;const s=BASE[step].slice();s[step]=k;age=0;st=s;text();show()}
function text(){
  if(!ui)return;const t=ui.t,m=step<0?t.open:step>3?t.end:[t.q[step],t.a[step][sub]],mid=step>=0&&step<4;
  ui.intro.hidden=!intro;ui.lock.hidden=ui.map.hidden=ui.walk.hidden=ui.why.hidden=intro;if(!intro)return;
  ui.q.textContent=m[0];ui.line.textContent=m[1];ui.four.hidden=!mid;
  if(mid)ui.f.forEach((b,i)=>{b.textContent=ROW[step][i];b.setAttribute('aria-pressed',i===sub)});
  ui.on.textContent=step<0?t.start:step>3?t.enter:t.next;ui.skip.hidden=step>3;
}
function toStep(k){step=k;hold=false;if(k<0||k>3){st=k<0?[1,1,1,0]:[...OPEN];text();show()}else pose(0)}
function mode(on){intro=on;if(on){setWalk(false);toStep(-1)}else{step=-1;text();show();if(!still){setWalk(true);next=performance.now()+9000}}}
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const btn=(cls,txt,fn)=>{const b=el('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b};
function build(language,host,content,grid){
  const t=TX[language],root=el('div','zimmer-room');root.lang=language;root.dataset.typeFold='off';
  const u=ui={t,root,language,host};
  const bar=el('div','zimmer-bar');u.walk=btn('',t.walk,()=>setWalk(!walk));u.walk.setAttribute('aria-pressed',walk);u.snd=btn('',t.snd,toggleSound);u.snd.setAttribute('aria-pressed',Boolean(au?.on));u.why=btn('',t.why,()=>mode(true));
  const alone=el('a','',MORE[language]);alone.href='/256-zimmer/#'+language;bar.append(u.walk,u.snd,u.why,alone);
  u.stage=el('div','zimmer-stage');u.words=el('div','zimmer-words');u.name=el('h1','zimmer-name');
  u.lock=el('div','zimmer-lock');u.v=[];
  ROW.forEach((r,i)=>{const c=el('div'),v=btn('zimmer-v',r[st[i]],()=>turn(i,1)),up=btn('zimmer-up','',()=>turn(i,-1)),dn=btn('zimmer-dn','',()=>turn(i,1));
    up.setAttribute('aria-label',t.lab[i]+': '+t.prev);dn.setAttribute('aria-label',t.lab[i]+': '+t.nxt);let at=0;
    c.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const now=performance.now();if(now-at>220&&Math.abs(e.deltaY)>4){at=now;turn(i,Math.sign(e.deltaY))}},{passive:false});
    c.append(el('small','',t.lab[i]),up,v,dn);u.v.push(v);u.lock.append(c)});
  u.intro=el('div','zimmer-intro');u.q=el('p','zimmer-q');u.line=el('p');u.four=el('div','zimmer-four');u.f=[0,1,2,3].map(i=>btn('','',()=>pose(i,true)));u.four.append(...u.f);
  const goRow=el('div','zimmer-go');u.on=btn('','',()=>step>3?mode(false):toStep(step+1));u.skip=btn('',t.skip,()=>{st=[...OPEN];mode(false)});goRow.append(u.on,u.skip);u.intro.append(u.q,u.line,u.four,goRow);
  u.map=el('canvas','zimmer-map');u.map.width=u.map.height=336;u.map.setAttribute('aria-hidden','true');let held=false;
  const pick=e=>{const b=u.map.getBoundingClientRect(),f=v=>Math.max(0,Math.min(15,Math.floor(v*16))),x=f((e.clientX-b.left)/b.width),y=f((e.clientY-b.top)/b.height),s=[3,2,1,0].map(j=>(x>>j&1)|(y>>j&1)<<1);if(idx(s)!==idx(st))go(s,true)};
  u.map.addEventListener('pointerdown',e=>{held=true;u.map.setPointerCapture(e.pointerId);pick(e)});u.map.addEventListener('pointermove',e=>held&&pick(e));for(const n of ['pointerup','pointercancel'])u.map.addEventListener(n,()=>{held=false});
  u.words.append(u.name,u.lock,u.intro);const foot=el('div','zimmer-foot');foot.append(u.map,u.words);root.append(bar,u.stage,foot);content.append(root);grid.bind(root,'studio');
  u.size=new ResizeObserver(fit);u.size.observe(root);addEventListener('sss:safe-area',fit);u.leave=()=>removeEventListener('sss:safe-area',fit);document.fonts?.load('800 40px "Zimmer Anybody"').then(fit,()=>{});
  subAt=performance.now();if(walk)next=subAt+6500;text();show();
}
function clear(content){ui?.size.disconnect();ui?.leave();ui=null;content?.replaceChildren()}
function render({host,content,language='de',ui:grid}={}){
  if(!host||!content||!grid)return false;const lang=language==='de'?'de':'en';host.hidden=false;
  if(ui?.root.isConnected&&ui.language===lang&&ui.host===host)return true;
  clear(content);content.className='interlocutor-content zimmer-content';build(lang,host,content,grid);return true;
}
function unmount({host,content}={}){if(host)host.hidden=true;clear(content);if(au){au.on=false;au.gainTarget=au.hzTarget=undefined;au.g.gain.value=0;au.x.suspend()}}
modules.set(id,Object.freeze({id,shader,render,unmount}));
})();
