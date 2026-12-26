// The Runner lends measured values; the Siteholon lends its exact draw frame.
// This layer does not own a canvas, a render loop or an orientation.
import { decorateAtlas } from './cmrl.mjs';
import { TET } from './runner-format.mjs';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const TAU = 2 * Math.PI;
const MAX_VERTICES = 1024, MAX_EDGES = 640, MAX_FACES = 480, MAX_RING_DOTS = 2200;
const MODES = new Set(['particles','band','orbits','feld']);

// Integer C3 transforms used in the Drive Vortex; retain the handedness of each axis.
export function vortexOrbits(mesh, sites, axis = 'w') {
  const n=mesh.n,rotate=([x,y,z])=>axis==='x'?[n-z,x,n-y]:
    axis==='y'?[z,n-x,n-y]:axis==='z'?[n-y,z,n-x]:[y,z,x];
  const byCoordinate=new Map(Array.from(sites,i=>[mesh.coords(i).join(','),i]));
  const used=new Set(),orbits=[];
  for(const a of sites){
    if(used.has(a))continue;
    const r=rotate(mesh.coords(a)),b=byCoordinate.get(r.join(',')),c=byCoordinate.get(rotate(r).join(','));
    if(b===undefined||c===undefined||a===b||a===c||b===c)continue;
    used.add(a);used.add(b);used.add(c);orbits.push([a,b,c]);
  }
  return orbits;
}
export function vortexChirality([a,b,c]){
  const R=-.5,I=Math.sqrt(3)/2;
  const plus=Math.hypot(a[0]+R*(b[0]+c[0])+I*(b[1]-c[1]),a[1]+R*(b[1]+c[1])+I*(c[0]-b[0]))/3;
  const minus=Math.hypot(a[0]+R*(b[0]+c[0])+I*(c[1]-b[1]),a[1]+R*(b[1]+c[1])+I*(b[0]-c[0]))/3;
  return {plus,minus};
}
function topology(mesh,level){
  const indices=new Set(),edges=[],faces=[],seenEdges=new Set(),seenFaces=new Set();
  const top=mesh.cells.length-1, levels=level===top?[top]:[level,top];
  for(const lv of levels){
    const l=mesh.cells[lv];
    for(let k=0;k<l.raw.length;k+=4){
      const ids=[...new Set(l.raw.subarray(k,k+4))];
      if(indices.size+ids.filter(i=>!indices.has(i)).length>MAX_VERTICES)break;
      for(const i of ids)indices.add(i);
      for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){
        const [i,j]=[ids[a],ids[b]], key=[i,j].sort((a,b)=>a-b).join(',');
        if(edges.length<MAX_EDGES&&!seenEdges.has(key)){seenEdges.add(key);edges.push([i,j]);}
        for(let c=b+1;c<ids.length;c++){
          const tri=[i,j,ids[c]],f=tri.slice().sort((a,b)=>a-b).join(',');
          if(faces.length<MAX_FACES&&!seenFaces.has(f)){seenFaces.add(f);faces.push(tri);}
        }
      }
      if(edges.length>=MAX_EDGES&&faces.length>=MAX_FACES)break;
    }
  }
  return {indices,edges,faces};
}
const mix = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);
const mul = (m, v) => v.map((_, i) => v.reduce((s, x, j) => s + x * m[4 * j + i], 0));
const phase = (a, p, mode) => {
  if (mode === 'presence') return p > 0 ? [.41,.98,.87] : [.18,.26,.33];
  if (mode === 'level') return [.21+.61*p,.46+.52*p,.61+.29*p];
  if (!p) return [.17,.29,.34];
  const h = a / TAU;
  const rgb = [5,3,1].map(n => {const k=((n + h * 6) % 6 + 6) % 6;return 1-clamp(Math.min(k,4-k),0,1)});
  return rgb.map((v,i) => mode === 'native' ? v*p : [.19,.32,.38][i]+v*(.22+.39*p));
};

// Native mesh coordinates are the integer tetrahedron
// w=(0,0,0), x=(n,n,0), y=(n,0,n), z=(0,n,n), not XYZ points in the site camera.
export function sitePoints(mesh, navigation) {
  const corner = [...'wxyz'].map(g => navigation.V0[navigation.GENES.indexOf(g)]);
  return Array.from({length:mesh.sites}, (_, i) => {
    const [x,y,z] = mesh.coords(i).map(v => v / (2 * mesh.n));
    const b = [1-x-y-z,x+y-z,x-y+z,-x+y+z];
    return corner[0].map((_,k) => b.reduce((sum,w,j) => sum+w*corner[j][k],0));
  });
}

function compile(gl) {
  const shaders=[];
  const program=gl.createProgram(), vao=gl.createVertexArray(), buffer=gl.createBuffer();
  const sources=[
    [gl.VERTEX_SHADER,`#version 300 es
      layout(location=0) in vec4 aClip;
      layout(location=1) in vec4 aColor;
      layout(location=2) in float aSize;
      out vec4 color;
      void main(){gl_Position=aClip;gl_PointSize=aSize;color=aColor;}`],
    [gl.FRAGMENT_SHADER,`#version 300 es
      precision mediump float;
      in vec4 color;
      uniform int uMode;
      uniform float uTime;
      out vec4 ink;
      void main(){
        if(uMode==2){
          float m=length(color.xy), phi=m>1e-8?atan(color.y,color.x):0.;
          float pulse=.4+.6*cos(10.*m+phi-uTime);
          vec3 rgb=.54+.42*cos(phi+vec3(0.,2.0944,4.1888));
          ink=vec4(rgb,clamp(sqrt(m)*(.14+.24*pulse),0.,.39));return;
        }
        float fade = uMode==1 ? 1.-smoothstep(.31,.5,length(gl_PointCoord-.5)) : 1.;
        if(fade<=0.)discard;
        ink=vec4(color.rgb,color.a*fade);
      }`]
  ];
  try {
    for(const [type, source] of sources){
      const s=gl.createShader(type);shaders.push(s);
      gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    [4,4,1].forEach((size,i)=>{
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,36,[0,16,32][i]);
    });
    return {program,vao,buffer,mode:gl.getUniformLocation(program,'uMode'),time:gl.getUniformLocation(program,'uTime')};
  } catch(e) {gl.deleteVertexArray(vao);gl.deleteBuffer(buffer);gl.deleteProgram(program);throw e;}
  finally {for(const s of shaders)gl.deleteShader(s)}
}

export function createSiteField(){
  let meshCache,points,projected=[],sampleCache,planeCache,field,ctxGl,resources;
  let cache,axisCache,orbits=[],lastMs,angles=[],report={};
  let packed=new Float32Array(4096);
  const release=()=>{
    if(resources){ctxGl.deleteProgram(resources.program);ctxGl.deleteVertexArray(resources.vao);ctxGl.deleteBuffer(resources.buffer);}
    resources=ctxGl=null;
  };
  return {
    draw(args,{mesh,frame,atlas,selected=-1,plane=0,vortex=false,grid=1,mode='phase',level=mesh?.rank,vortexMode='particles',axis='w'} = {}){
      const raw=frame?.raw ?? frame;
      const nav=globalThis.SSSDisplayNavigation;
      if((!atlas&&!raw?.fields)||!mesh||mesh.arity!==4||!nav){projected=[];return;}
      if(mesh!==meshCache){meshCache=mesh;points=sitePoints(mesh,nav);sampleCache=cache=null;}
      if(!atlas&&(sampleCache!==raw||planeCache!==plane)){
        sampleCache=raw;planeCache=plane;field=TET.field(raw,plane,mesh.sites);
      }
      const {gl,context2D:ctx,model,view,proj,rect,dpr=1,ms=0}=args;
      const mvp=[0,1,2,3].flatMap(j=>mul(proj,mul(view,Array.from(model.slice(j*4,j*4+4)))));
      const nodes=[];
      const node=i=>nodes[i]??=(mul(mvp,[...points[i],1]));
      const layer=mesh.cells[clamp((level|0)-1,0,mesh.cells.length-1)];
      axis='wxyz'.includes(axis)&&axis.length===1?axis:'w';
      vortexMode=MODES.has(vortexMode)?vortexMode:'particles';
      if(vortex&&cache?.level!==layer.level){cache={...topology(mesh,layer.level),level:layer.level};axisCache=null;}
      if(vortex&&vortexMode==='orbits'&&axisCache!==axis){
        axisCache=axis;orbits=vortexOrbits(mesh,cache.indices,axis);angles=new Float64Array(orbits.length);
      }
      report={mode:vortex?vortexMode:null,axis,edges:vortex?cache.edges.length:0,faces:vortex?cache.faces.length:0,orbits:vortex&&vortexMode==='orbits'?orbits.length:0,particles:0};
      const norm=i=> Math.sqrt(clamp(field.mag[i] / (field.hi || 1),0,1));
      const colors=[];
      const color=i=>colors[i]??=phase(field.ang[i],norm(i),mode);
      const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      projected=[];
      const screen=([x,y,z,w])=>[(1+x/w)*rect.width/2,(1-y/w)*rect.height/2,z/w];
      const isVisible=p=>p[3]>0 && p.every(Number.isFinite) && Math.abs(p[2])<=p[3];
      const lines=[],dots=[],bands=[],faces=[];
      const attach=(p,c,a,size)=>({p,c,a,size});
      const addEdge=(i,j)=>{
        if(grid>0)lines.push(attach(node(i),color(i),grid*(.61+.28*norm(i)),1),attach(node(j),color(j),grid*(.61+.28*norm(j)),1));
      };
      if(!atlas)for(let j=0;j<Math.min(layer.edges.length,2*MAX_EDGES);j+=2)addEdge(layer.edges[j],layer.edges[j+1]);
      if(vortex&&vortexMode==='particles')for(const [i,j] of cache.edges){
        const a=node(i),b=node(j),strength=(norm(i)+norm(j))*.5;
        if(!strength)continue;
        const delta=field.ang[j]-field.ang[i],drift=Math.sin(delta),short=Math.atan2(drift,Math.cos(delta));
        for(let q=0;q<3;q++){
          const t=((q/3+(i*19+j*11)%23/23+(reduced?0:ms*.0007*drift))%1+1)%1;
          const pc=mix(a,b,t);
          if(isVisible(pc)){dots.push(attach(pc,phase(field.ang[i]+short*t,strength,mode),.62,1.4+3.1*strength));report.particles++;}
        }
      }
      if(vortex&&vortexMode==='band')for(const [i,j] of cache.edges){
        const a=node(i),b=node(j),str=(norm(i)+norm(j))*.5;
        if(!str||!isVisible(a)||!isVisible(b))continue;
        const [x,y]=screen(a),[u,v]=screen(b),d=Math.hypot(u-x,v-y);if(d<.1)continue;
        const signed=Math.sin(field.ang[j]-field.ang[i]);
        const flutter=reduced?1:.82+.18*Math.cos(ms*.008*signed + i*.4);
        const width=(.7+4.4*str)*flutter;
        const dx=(v-y)/d*width/rect.width,dy=(u-x)/d*width/rect.height;
        const colorA=phase(field.ang[i],norm(i),mode),colorB=phase(field.ang[j],norm(j),mode);
        const move=(p,s)=>[p[0]+p[3]*dx*s,p[1]+p[3]*dy*s,p[2],p[3]];
        const l=attach(move(a,-1),colorA,.16+.55*str,1),r=attach(move(a,1),colorA,.16+.55*str,1);
        const m=attach(move(b,-1),colorB,.16+.55*str,1),n=attach(move(b,1),colorB,.16+.55*str,1);
        bands.push(l,r,m,m,r,n);
      }
      if(vortex&&vortexMode==='feld'){
        const peak=field.hi||1;
        for(const tri of cache.faces){
          if(!tri.some(i=>field.mag[i]>1e-9))continue;
          for(const i of tri){
            const m=field.mag[i]/peak,a=field.ang[i];
            faces.push(attach(node(i),[m*Math.cos(a),m*Math.sin(a),0],1,1));
          }
        }
      }
      if(vortex&&vortexMode==='orbits'){
        const dt=reduced||lastMs===undefined?0:clamp(ms-lastMs,0,64)/1000;
        for(let k=0;k<orbits.length&&dots.length<MAX_RING_DOTS-24;k++){
          const [i,j,l]=orbits[k];
          const {plus,minus}=vortexChirality([i,j,l].map(n=>TET.pair(raw,plane,n)));
          const net=(plus-minus)/(field.hi||1),s=Math.max(plus,minus)/(field.hi||1);
          if(s<=1e-8)continue;
          const standing=Math.abs(net)<.025,dir=standing||net>0?1:-1;
          angles[k]=(angles[k]+net*2.4*dt)%TAU;
          const [a,b,c]=[points[i],points[j],points[l]];
          const center=a.map((v,n)=>(v+b[n]+c[n])/3);
          const e1=a.map((v,n)=>v-center[n]),e2=b.map((v,n)=>(v-c[n])/Math.sqrt(3));
          for(let q=0;q<24;q++){
            const t=q/24,theta=angles[k]+dir*t*TAU*(standing?1:.88);
            const world=center.map((v,n)=>v+.72*(e1[n]*Math.cos(theta)+e2[n]*Math.sin(theta)));
            const pc=mul(mvp,[...world,1]);
            if(!isVisible(pc))continue;
            const c=standing?[.83,.88,.86]:dir>0?mix([.23,.9,.72],[.99,.87,.48],t):mix([.65,.53,.98],[.94,.42,.38],t);
            dots.push(attach(pc,c,clamp(s*(standing?.46:.15+.85*t*t),.05,1),2.2+5*s));
          }
        }
      }
      lastMs=ms;
      const drawSites=layer.indices.length>MAX_VERTICES?Array.from(layer.indices.subarray(0,MAX_VERTICES)):layer.indices;
      const visibleSites=drawSites.includes(selected)||selected<0||selected>=mesh.sites?drawSites:[...drawSites,selected];
      for(const i of visibleSites){
        if(!isVisible(node(i)))continue;
        const pt=screen(node(i));
        projected.push({i,pt});
        if(!atlas&&(grid>0 || i===selected))dots.push(attach(node(i),i===selected?[.94,1,.93]:color(i),i===selected?1:grid*(.55+.45*norm(i)),i===selected?11:3+5*norm(i)));
      }
      if(atlas)decorateAtlas(atlas,{node,screen,rect,lines,dots,attach,projected});
      if(gl){
        // No framebuffer or viewport change: the carrier pass owns both.
        const prev={
          program:gl.getParameter(gl.CURRENT_PROGRAM),vao:gl.getParameter(gl.VERTEX_ARRAY_BINDING),buffer:gl.getParameter(gl.ARRAY_BUFFER_BINDING),
          blend:gl.isEnabled(gl.BLEND),depth:gl.isEnabled(gl.DEPTH_TEST),write:gl.getParameter(gl.DEPTH_WRITEMASK),
          srcRGB:gl.getParameter(gl.BLEND_SRC_RGB),dstRGB:gl.getParameter(gl.BLEND_DST_RGB),
          srcA:gl.getParameter(gl.BLEND_SRC_ALPHA),dstA:gl.getParameter(gl.BLEND_DST_ALPHA)
        };
        try {
          if(ctxGl!==gl){release();ctxGl=gl;}
          if(!resources||!gl.isProgram(resources.program)){release();ctxGl=gl;resources=compile(gl);}
          gl.useProgram(resources.program);gl.bindVertexArray(resources.vao);gl.bindBuffer(gl.ARRAY_BUFFER,resources.buffer);
          gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
          gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
          const paint=(list,type,kind)=>{
            if(!list.length)return;
            const len=list.length*9;
            if(packed.length<len)packed=new Float32Array(2**Math.ceil(Math.log2(len)));
            for(let i=0;i<list.length;i++){
              const {p,c,a,size}=list[i],j=i*9;
              packed.set(p,j);packed.set(c,j+4);packed[j+7]=a;packed[j+8]=size*dpr;
            }
            gl.bufferData(gl.ARRAY_BUFFER,packed.subarray(0,len),gl.STREAM_DRAW);
            gl.uniform1i(resources.mode,kind);gl.uniform1f(resources.time,reduced?0:ms*.003);gl.drawArrays(type,0,list.length);
          };
          paint(faces,gl.TRIANGLES,2);paint(bands,gl.TRIANGLES,0);paint(lines,gl.LINES,0);paint(dots,gl.POINTS,1);
        }finally{
          gl.depthMask(prev.write);gl.blendFuncSeparate(prev.srcRGB,prev.dstRGB,prev.srcA,prev.dstA);
          (prev.blend?gl.enable:gl.disable).call(gl,gl.BLEND);(prev.depth?gl.enable:gl.disable).call(gl,gl.DEPTH_TEST);
          gl.useProgram(prev.program);gl.bindVertexArray(prev.vao);gl.bindBuffer(gl.ARRAY_BUFFER,prev.buffer);
        }
      } else if(ctx){
        const css=({c,a})=>'rgba('+c.map(v=>Math.round(v*255)).join(',')+','+a+')';
        ctx.save();
        ctx.lineWidth=1;
        for(const [list,isField] of [[faces,true],[bands,false]])for(let j=0;j<list.length;j+=3){
          const a=list[j],b=list[j+1],c=list[j+2];
          if(![a,b,c].every(x=>isVisible(x.p)))continue;
          const c0=mix(mix(a.c,b.c,.5),c.c,1/3);
          const m=Math.hypot(c0[0],c0[1]);
          ctx.fillStyle=isField ? css({c:phase(Math.atan2(c0[1],c0[0]),Math.sqrt(m),mode),a:.3*Math.sqrt(m)}) :
            css({c:c0,a:(a.a+b.a+c.a)/3});
          ctx.beginPath();for(const [i,x] of [a,b,c].entries()){const [u,v]=screen(x.p);if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v);}ctx.closePath();ctx.fill();
        }
        for(let j=0;j<lines.length;j+=2){
          const a=lines[j],b=lines[j+1];if(!isVisible(a.p)||!isVisible(b.p))continue;
          const [x,y]=screen(a.p),[u,v]=screen(b.p);
          const ink=ctx.createLinearGradient(x,y,u,v);ink.addColorStop(0,css(a));ink.addColorStop(1,css(b));
          ctx.strokeStyle=ink;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
        }
        for(const v of dots){const [x,y]=screen(v.p);ctx.fillStyle=css(v);ctx.beginPath();ctx.arc(x,y,v.size/2,0,TAU);ctx.fill();}
        atlas?.lens.draw2D(ctx);
        ctx.restore();
      }
    },
    pick(x,y){
      let picked=-1,best=Infinity,depth=Infinity;
      for(const {i,pt:[px,py,z]} of projected){
        const d=Math.hypot(x-px,y-py);
        if(d>15||d>best+.75)continue;
        if(d<best-.75||z<depth){picked=i;best=d;depth=z;}
      }
      return picked;
    },
    dx(i,x){return x-(projected.find(v=>v.i===i)?.pt[0]??x)},
    stats(){return {...report};},
    dispose(){release();meshCache=sampleCache=points=field=cache=null;projected=[];angles=[];lastMs=undefined;report={};}
  };
}
