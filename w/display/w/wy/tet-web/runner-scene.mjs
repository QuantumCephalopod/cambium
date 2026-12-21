/* Coordinates and cells are supplied by Rust. Only the camera and optics live here. */
'use strict';
const Optics=(()=>{
  const {sin,cos,hypot,min,max,abs,sqrt,PI}=Math, TAU=2*PI;
  const clamp=(a,b,c)=>min(c,max(b,a)),lerp=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*(3-2*t);
  function color(angle,m,scale,mode){
    if(mode==='presence')return Number.isFinite(m)&&m>0?[104,250,222]:[46,65,84];
    if(!Number.isFinite(m)||m<=1e-10)return [60,85,104];
    const h=(angle*180/PI+360)%360,t=h/60,x=1-abs(t%2-1);
    const rgb=t<1?[1,x,0]:t<2?[x,1,0]:t<3?[0,1,x]:t<4?[0,x,1]:t<5?[x,0,1]:[1,0,x];
    if(mode==='native'){
      return rgb.map(v=>Math.round(m<=1?Math.round(v*255)*m:lerp(Math.round(v*255),255,min(1,(m-1)/9))))
    }
    const a=clamp(sqrt(m/(scale||1)),0,1);
    if(mode==='level')return [Math.round(54+154*a),Math.round(118+132*a),Math.round(155+75*a)];
    // Lift dark blues in phase view. The optional native exposure uses the TET codec.
    return rgb.map((v,i)=>Math.round(lerp([51,76,108][i],[65,88,103][i]+v*[190,167,152][i],.29+.71*a)))
  }
  const css=c=>'rgb('+c[0]+','+c[1]+','+c[2]+')';
  function disk(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
  function project(p,arity,yaw,pitch,square){
    let [x,y,z]=p;
    let r,u,d;
    if(arity===4&&!square){
      r=(z-y)*Math.SQRT1_2;u=-(x+y+z)/sqrt(3);d=(-2*x+y+z)/sqrt(6)
    }else{
      r=x;u=-y;d=z;
    }
    const x0=cos(yaw)*r-sin(yaw)*d,z0=sin(yaw)*r+cos(yaw)*d;
    return [x0,cos(pitch)*u-sin(pitch)*z0,cos(pitch)*z0+sin(pitch)*u]
  }
  function geometry(m){
    if(m.scene)return m.scene;
    const origin=m.arity===4?[.5,.5,.5]:m.arity===3?[.5,.5,0]:m.arity===2?[.5,0,0]:[0,0,0];
    const points=Array.from({length:m.sites},(_,i)=>m.coords(i).map((v,k)=>v/m.n-origin[k]));
    // Rust IDs are not issued in level order. Preserve existing points during each split.
    const born=new Uint8Array(m.sites).fill(255);
    const cells=m.cells.map((level,depth)=>{
      for(const i of level.indices)if(born[i]===255)born[i]=depth;
      const anchors=[];
      for(let i=0;i<level.raw.length;i+=4){
        const ids=Array.from(new Set(level.raw.subarray(i,i+4)));
        const c=origin.map((_,k)=>ids.reduce((sum,id)=>sum+points[id][k],0)/ids.length);
        anchors.push({ids,c,depth,index:i/4})
      }
      return anchors
    });
    m.scene={points,cells,born};
    return m.scene
  }
  const startView=(arity)=>arity===4?[-.32,.37]:arity===3?[.1,.08]:[0,0];
  const reduced=()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Basis columns are projected once per camera change, independent of rank.
  const basis=(arity,yaw,pitch,square)=>[[1,0,0],[0,1,0],[0,0,1]].map(p=>project(p,arity,yaw,pitch,square));
  const distance=3.85;
  function transform(matrix,p,f,square,out){
    const x=p[0]-f[0],y=p[1]-f[1],z=p[2]-f[2];
    const a=matrix[0],b=matrix[1],c=matrix[2];
    const depth=a[2]*x+b[2]*y+c[2]*z;
    const k=square?1:distance/(distance-depth);
    out[0]=k*(a[0]*x+b[0]*y+c[0]*z);
    out[1]=-k*(a[1]*x+b[1]*y+c[1]*z);
    out[2]=depth;out[3]=k;
    return out
  }
  // Barycentric weights in screen space require perspective correction. At
  // overlapping faces the nearest intersection has the greatest camera Z.
  function faceDepth(a,b,c,x,y,square){
    const ax=a[0]-c[0],ay=a[1]-c[1],bx=b[0]-c[0],by=b[1]-c[1];
    const det=ax*by-ay*bx;
    if(abs(det)<1e-6)return -Infinity;
    const u=((x-c[0])*by-(y-c[1])*bx)/det;
    const v=((y-c[1])*ax-(x-c[0])*ay)/det,w=1-u-v;
    if(min(u,v,w)<-1e-7)return -Infinity;
    if(square)return u*a[2]+v*b[2]+w*c[2];
    return distance*(1-1/(u*a[3]+v*b[3]+w*c[3]))
  }
  const radixC0=new Int32Array(2048),radixC1=new Int32Array(2048),radixTmp=new Int32Array(32770),radixOut=new Int32Array(32770);
  function depthOrder(ids,nodes,scratch){
    const len=ids.length;
    if(len<2048){ids.sort((a,b)=>nodes[a][2]-nodes[b][2]);return}
    // Two-pass 11-bit O(N) radix sort over quantized Z in [-2, 2], then exact tie pass.
    radixC0.fill(0);radixC1.fill(0);
    for(let i=0;i<len;i++){
      const id=ids[i],q=min(4194303,max(0,Math.floor((nodes[id][2]+2)*1048576)));
      radixC0[q&2047]++;radixC1[(q>>>11)&2047]++;
    }
    let s0=0,s1=0;
    for(let b=0;b<2048;b++){const t0=radixC0[b];radixC0[b]=s0;s0+=t0;const t1=radixC1[b];radixC1[b]=s1;s1+=t1}
    for(let i=0;i<len;i++){
      const id=ids[i],q=min(4194303,max(0,Math.floor((nodes[id][2]+2)*1048576)));
      radixTmp[radixC0[q&2047]++]=id;
    }
    for(let i=0;i<len;i++){
      const id=radixTmp[i],q=min(4194303,max(0,Math.floor((nodes[id][2]+2)*1048576)));
      radixOut[radixC1[(q>>>11)&2047]++]=id;
    }
    for(let i=0;i<len;i++){
      const id=radixOut[i],depth=nodes[id][2];
      let j=i;
      while(j>0&&nodes[ids[j-1]][2]>depth){ids[j]=ids[j-1];j--}
      ids[j]=id;
    }
  }
  const topControls=['.stageTop','#meshInfo','#pairHUD','#pairButtons'];
  const bottomControls=['.stageBottom','.phaseKey','#measure'];
  const controls=[...topControls,...bottomControls,'.tools','#return'];
  function freeSpace(root,b){
    let top=0,bottom=b.height,right=b.width;
    const boxes=[];
    for(const name of controls){
      const el=root?.querySelector(name),r=el?.getBoundingClientRect();
      if(!r?.width||!r.height||r.right<=b.left||r.left>=b.right||r.top>=b.bottom||r.bottom<=b.top)continue;
      const box={left:r.left-b.left,top:r.top-b.top,right:r.right-b.left,bottom:r.bottom-b.top};
      boxes.push(box);
      if(name==='.tools')right=min(right,box.left);
      else if(bottomControls.includes(name))bottom=min(bottom,box.top);
      else if(name!=='#return'||box.right>right/2-24)top=max(top,box.bottom)
    }
    return {top,bottom,right,boxes}
  }
  // The output body has its own canvas already inset by its transport.
  // It must never inherit the hidden comparison's split or control margins.
  const viewportRoot=canvas=>canvas.closest?.('#projection')?null:canvas.closest?.('#viewport');
  function viewport(canvas,b){
    const root=viewportRoot(canvas);
    let {top,bottom,right,boxes}=freeSpace(root,b);
    let width=right,height=bottom-top;
    // Both halves of a comparison use the same physical scale, including
    // when the toolbar intersects only B or the two canvases are stacked.
    if(root?.classList?.contains('duo')){
      const peer=root.querySelector(canvas.id==='space'?'#spaceB':'#space')?.getBoundingClientRect();
      if(peer?.width&&peer.height){
        const other=freeSpace(root,peer);
        if(abs(peer.top-b.top)<1){top=max(top,other.top);bottom=min(bottom,other.bottom)}
        if(abs(peer.left-b.left)<1)right=min(right,other.right);
        width=min(right,other.right);height=min(bottom-top,other.bottom-other.top)
      }
    }
    // Leave room for selection rings and labels even on a split or short stage.
    const span=max(1,min(width,height)),pad=clamp(span*.10,min(29,span*.17),46);
    return {top,bottom,right,boxes,pad,cx:right/2,cy:(top+bottom)/2,
      width:max(1,width-2*pad),height:max(1,height-2*pad)}
  }
  class Scene{
    constructor(canvas,tip,events={}){
      this.el=canvas;this.c=canvas.getContext('2d');this.tip=tip;this.ev=events.passive?{}:events;
      this.pressed=new Map();this.spin=false;this.faces=true;this.labels=true;this.mode='phase';
      this.selected=0;this.hover=-1;this.openStart=null;this.revision=0;this.cascade=0;
      this.home();if(!events.passive)this.connect();
      this.resize=new ResizeObserver(()=>this.fit());this.resize.observe(canvas);
      const root=viewportRoot(canvas);
      if(root){
        this.resize.observe(root);
        for(const hud of root.querySelectorAll(controls.join(',')))this.resize.observe(hud)
      }
      this.fit()
    }
    fit(){
      const b=this.el.getBoundingClientRect();
      const oldScale=this.m?this.baseScale():0;
      this.w=max(1,b.width);this.h=max(1,b.height);this.frame=viewport(this.el,b);
      this.pixel=min(window.devicePixelRatio||1,3,sqrt(10000000/(this.w*this.h)));
      const width=max(1,Math.round(this.w*this.pixel)),height=max(1,Math.round(this.h*this.pixel));
      if(this.el.width!==width)this.el.width=width;
      if(this.el.height!==height)this.el.height=height;
      const {cx,cy,width:usableW,height:usableH}=this.frame;
      const layout=[this.w,this.h,this.pixel,cx,cy,usableW,usableH].join('/');
      if(layout===this.layout)return;
      this.layout=layout;this.viewKey=null;this.dirty=true;
      // Pan is stored in CSS pixels. Preserve its world displacement when
      // entering/leaving a comparison, including the camera waiting on Back.
      if(oldScale){
        const ratio=this.baseScale()/oldScale;
        const resizePan=p=>p.map(x=>x*ratio);
        this.offset=resizePan(this.offset);
        for(const view of this.stack)view.offset=resizePan(view.offset);
        if(this.flight){
          this.flight.offset=resizePan(this.flight.offset);
          this.flight.pan=resizePan(this.flight.pan)
        }
      }
    }
    stopSpin(){
      if(this.spin){this.spin=false;this.ev.spin?.(false)}
    }
    home(square=false){
      this.square=square;this.ev.square?.(square);
      [this.yaw,this.pitch]=square?[0,0]:startView(this.m?.arity);
      this.focus=[0,0,0];this.offset=[0,0];this.zoom=1;this.stack=[];this.flight=null;this.cell=null;
      this.cycle=null;this.hideTip();this.ev.depth?.(0)
    }
    setMesh(m,animate=true){
      if(this.m===m){this.setCascade(0);return}
      this.cascade=0;this.cascadeSites=null;
      const keep=this.m?.arity===m.arity&&!this.stack.length&&!this.flight;
      this.m=m;this.geo=geometry(m);this.pickable=null;this.hideTip();
      this.nodes=new Array(m.sites);this.radii=new Float32Array(m.sites);this.viewKey=null;
      this.depthKeys=new Float64Array(m.sites);
      this.field=null;this.cycle=null;
      if(!keep)this.home();
      this.level=m.rank;
      this.openStart=animate&&!reduced()?performance.now():null;
      this.dirty=true
    }
    setField(f,sel,scale){
      this.field=f;this.selected=sel;this.scale=scale;this.dirty=true;
      if(this.hover>=0&&this.tip&&!this.tip.hidden)this.tip.textContent=this.ev.describe(this.hover)+this.tipSuffix
    }
    clear(){
      this.m=null;this.field=null;this.flight=null;this.openStart=null;this.pickable=null;
      this.cascade=0;this.cascadeSites=null;
      this.cell=null;this.stack=[];this.lines=null;this.ink=null;this.lastField=null;
      this.ev.depth?.(0);this.hideTip()
    }
    open(){
      if(!this.m)return;
      if(this.cascade){this.dirty=true;return}
      this.home(this.square);this.level=this.m.rank;this.openStart=reduced()?null:performance.now()
    }
    setLevel(n){
      this.openStart=null;this.level=clamp(n,1,this.m.rank);
      while(!this.cascade&&this.cell&&this.cell.depth>=this.level)this.back();
      this.hideTip()
    }
    // Display order is root first. The caller supplies the measured field
    // and current stage separately; no step, clock or field is inferred here.
    setCascade(level){
      const next=Number.isInteger(level)&&level>=1&&level<=this.m?.rank?level:0;
      if(next===this.cascade)return;
      this.cascade=next;this.openStart=null;this.cascadeSites=null;
      if(next){
        this.cascadeSites=new Uint8Array(this.m.sites);
        for(const id of this.m.cells[next-1].indices)this.cascadeSites[id]=1;
        this.hideTip()
      }else if(this.m)this.setLevel(this.level)
    }
    hideTip(){if(this.tip)this.tip.hidden=true;this.hover=-1;this.hoverCell=null;this.dirty=true}
    // Called after the interactive scene's track(). A comparison never advances
    // a separate flight, spin, selection, or clock.
    syncFrom(other){
      if(!this.m||!other.m||(!this.dirty&&this.synced===other.revision))return;
      this.synced=other.revision;
      this.moving=other.spin||!!other.flight||!!other.pressed.size;
      for(const k of ['square','yaw','pitch','zoom','level','cascade','cascadeSites','openStart','mode','faces','labels','cell','hover','hoverCell'])this[k]=other[k];
      this.focus=other.focus.slice();
      const ratio=this.baseScale()/other.baseScale();
      this.offset=other.offset.map(v=>v*ratio);this.dirty=true
    }
    track(now){
      const dt=clamp((now-(this.last??now))/1000,0,.08);this.last=now;
      if(this.spin&&this.m&&!this.pressed.size&&this.hover===-1&&!this.hoverCell){
        if(this.square)this.home(false);
        this.yaw+=dt*.23;this.dirty=true
      }
      if(this.flight){
        const a=this.flight,t=clamp((now-a.start)/480,0,1),v=smooth(t);
        // Logarithmic zoom; interpolate translation in screen space so the target
        // does not shoot past the centre at deep levels.
        this.zoom=a.zoom*(a.target/a.zoom)**v;
        const u=(this.zoom===a.zoom||a.target===a.zoom)?v:(1-a.zoom/this.zoom)/(1-a.zoom/a.target);
        this.focus=a.f.map((value,i)=>lerp(value,a.to[i],u));
        this.offset=a.offset.map((x,i)=>lerp(x,a.pan[i],v));
        if(t===1){this.flight=null;this.zoom=a.target;this.focus=a.to.slice()}
        this.dirty=true
      }
      if(this.openStart!==null&&this.m)this.dirty=true;
      if(this.dirty){this.dirty=false;this.paint(now);this.revision++}
    }
    baseScale(){
      const {width,height}=this.frame,{arity}=this.m;
      if(arity<=1)return min(width,height);
      if(this.square)return arity===2?width:min(width,height);
      // The corners bound the entire projected simplex. Limit changes in
      // magnification as the silhouette contracts during an orbit.
      const matrix=basis(arity,this.yaw,this.pitch,false),p=[],origin=[0,0,0];
      let rx=arity===4?.72:.5,ry=arity===4?.72:arity===2?0:.5;
      for(let i=0;i<arity;i++){
        transform(matrix,this.geo.points[i],origin,false,p);
        const k=min(1,p[3]);
        rx=max(rx,abs(p[0])/k);ry=max(ry,abs(p[1])/k)
      }
      return min(width/(2*rx),height/(2*ry))
    }
    camera(point,out=[]){
      transform(this.matrix,point,this.focus,this.square,out);
      out[0]=this.frame.cx+this.offset[0]+this.scalePx*out[0];
      out[1]=this.frame.cy+this.offset[1]+this.scalePx*out[1];
      return out
    }
    projectLevel(end){
      const key=[end,this.square,this.yaw,this.pitch,this.zoom,...this.focus,...this.offset].join('/');
      if(this.viewKey===key)return;
      this.viewKey=key;this.matrix=basis(this.m.arity,this.yaw,this.pitch,this.square);
      this.scalePx=this.baseScale()*this.zoom;
      const {nodes,w,h,geo}=this,pts=geo.points,mat=this.matrix,f=this.focus,sq=this.square;
      const a0=mat[0][0],a1=mat[0][1],a2=mat[0][2];
      const b0=mat[1][0],b1=mat[1][1],b2=mat[1][2];
      const c0=mat[2][0],c1=mat[2][1],c2=mat[2][2];
      const fx=f[0],fy=f[1],fz=f[2];
      const ox=this.frame.cx+this.offset[0],oy=this.frame.cy+this.offset[1],sp=this.scalePx;
      const limX=w+30,limY=h+30,idx=this.m.cells[end].indices,visible=[];
      for(let ii=0;ii<idx.length;ii++){
        const i=idx[ii],pt=pts[i];
        const x=pt[0]-fx,y=pt[1]-fy,z=pt[2]-fz;
        const depth=a2*x+b2*y+c2*z;
        const k=sq?1:distance/(distance-depth);
        const sx=ox+sp*k*(a0*x+b0*y+c0*z);
        const sy=oy-sp*k*(a1*x+b1*y+c1*z);
        let out=nodes[i];
        if(!out){out=[sx,sy,depth,k];nodes[i]=out}
        else{out[0]=sx;out[1]=sy;out[2]=depth;out[3]=k}
        if(sx>-30&&sx<limX&&sy>-30&&sy<limY)visible.push(i);
      }
      depthOrder(visible,nodes,this.depthKeys);
      this.visible=visible;this.lines=null
    }
    paint(now){
      const {c,w,h,m,geo,field,nodes}=this;
      c.setTransform(this.pixel,0,0,this.pixel,0,0);c.clearRect(0,0,w,h);
      if(!m||!field)return;
      const {mag,ang}=field;
      const active=m.cells[this.cascade-1];
      let end=(active?m.rank:this.level)-1,progress=1;
      if(this.openStart!==null){
        const interval=m.rank<6?890:m.rank<10?680:445;
        const passed=max(0,(now-this.openStart)/interval);
        end=min(end,Math.floor(passed));progress=min(1,(passed-end)*1.31);
        if(passed>=this.level){this.openStart=null;progress=1}
      }
      if(end!==this.shown||this.lastMesh!==m){
        this.shown=end;this.lastMesh=m;this.ev.level?.(end+1,m.cells[end]);
      }
      this.projectLevel(end);
      const accentSites=active&&active.indices.length<900&&this.scalePx/2**(this.cascade-1)>10;
      if(this.lastField!==field||this.lastMode!==this.mode||this.lastScale!==this.scale){
        this.ink=new Array(m.sites);this.lastField=field;this.lastMode=this.mode;this.lastScale=this.scale
      }
      const presence=this.mode==='presence',col=i=>color(ang[i],mag[i],this.scale,this.mode);
      const ink=this.ink,shade=i=>ink[i]??(ink[i]=presence||mag[i]>1e-10?css(col(i)):'rgb(60,85,104)');
      const large=this.visible.length>3000,huge=this.visible.length>11000;
      const branch=this.branch(end),inFocus=i=>!branch||branch[i];
      const {top,bottom}=this.frame;
      c.save();c.beginPath();c.rect(0,top,w,max(0,bottom-top));c.clip();
      // Projected facets sorted by actual depth. All edges terminate at Rust vertex ids.
      const layer=(level,opacity,growing)=>{
        if(opacity<=0)return;
        const e=level.edges;
        if(this.faces&&level.faces.length){
          let facets=level.faces.map(([i,j,k])=>[i,j,k,nodes[i][2]+nodes[j][2]+nodes[k][2]]);
          facets.sort((a,b)=>a[3]-b[3]);
          for(const [i,j,k,d] of facets){
            const a=nodes[i],b=nodes[j],q=nodes[k];
            const det=(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]);
            if(abs(det)<2)continue;
            c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(q[0],q[1]);c.closePath();
            const top=mag[i]>=mag[j]&&mag[i]>=mag[k]?i:mag[j]>=mag[k]?j:k;
            const hot=nodes[top];
            const grad=c.createLinearGradient(hot[0],hot[1],(a[0]+b[0]+q[0]-hot[0])*.5,(a[1]+b[1]+q[1]-hot[1])*.5);
            grad.addColorStop(0,presence?'#659ab8':shade(top));grad.addColorStop(1,'#236787');c.fillStyle=grad;
            c.globalAlpha=opacity*clamp(.071+d*.033,.016,.15)*(inFocus(i)&&inFocus(k)&&inFocus(j)?1:.15);c.fill();
          }
        }
        if(active===level)return; // The highlight already traces every edge.
        let length=1-(1-growing)**3;
        if(e.length>4800){
          this.wires(e,opacity,length,branch);
        }else{
          for(let j=0;j<e.length;j+=2){
            const i=e[j],k=e[j+1],a=nodes[i],b=nodes[k],z=clamp((a[2]+b[2])*.34+.58,.14,1);
            const emphasis=i===this.selected||k===this.selected||i===this.hover||k===this.hover;
            const alpha=opacity*(inFocus(i)&&inFocus(k)?1:.19);
            c.globalAlpha=alpha*(emphasis?.94:.11+.61*z);
            c.lineWidth=(emphasis?1.45:.66+.55*z)*(end<=1?1.15:1);
            c.strokeStyle=emphasis?'#aaf4e5':'#75a2bf';
            c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(lerp(a[0],b[0],length),lerp(a[1],b[1],length));c.stroke();
            if(!presence&&!active&&e.length<3400&&max(mag[i],mag[k])>1e-10){
              const gradient=c.createLinearGradient(a[0],a[1],b[0],b[1]);
              gradient.addColorStop(0,shade(i));gradient.addColorStop(1,shade(k));
              c.strokeStyle=gradient;c.lineWidth=emphasis?2.45:1.55;
              c.globalAlpha=alpha*(.06+.34*z);c.stroke()
            }
          }
        }
      };
      c.lineCap='round';c.lineJoin='round';
      if(end>0&&!active)layer(m.cells[0],.17,1);
      const arrival=end===0?1:smooth(clamp((progress-.27)/.23,0,1));
      if(end>0&&progress<1){
        const previous=m.cells[end-1],nowCells=m.cells[end];
        layer(previous,1-smooth(progress),1);
        // A previous corner lights both incident half-edges up to their shared site.
        // These are a reveal mask over static Rust locations, never extra sampled values.
        const phase=smooth(min(1,progress/.46));
        const e=nowCells.edges;
        c.globalAlpha=(large?.37:.89)*(1-progress);c.lineWidth=large?.8:1.75;c.strokeStyle='#a5ffeb';
        c.beginPath();
        for(let j=0;j<e.length;j+=2){
          const x=e[j],y=e[j+1];
          const old=geo.born[x]<end;
          if(old===(geo.born[y]<end))continue;
          const a=nodes[old?x:y],b=nodes[old?y:x];
          c.moveTo(a[0],a[1]);c.lineTo(lerp(a[0],b[0],phase),lerp(a[1],b[1],phase))
        }
        c.stroke();const closing=smooth(clamp((progress-.46)/.54,0,1));
        layer(nowCells,closing,closing)
      }else layer(m.cells[end],active?.26:.25+.75*progress,progress);
      if(active){
        const mask=this.cell&&this.cell.depth>=this.cascade?null:branch;
        this.wires(active.edges,1,1,mask,true)
      }else if(this.cell)this.outline(this.cell,false);
      if(this.hoverCell)this.outline(this.hoverCell,true);
      const ids=arrival?this.visible:this.visible.filter(i=>geo.born[i]<end);
      this.pickable=ids;
      const unit=clamp(this.scalePx/2**(end?end-1+smooth(progress):0)*.084,1.8,m.arity===1?19:10);
      let focusDots=[];
      for(const i of ids){
        const [x,y,z,persp]=nodes[i],v=mag[i];
        // Test the native value before any exposure, scale or visual cutoff.
        const lit=Number.isFinite(v)&&v>(presence?0:1e-10);
        const weight=presence?Number(lit):clamp(sqrt(v/(this.scale||1)),0,1);
        const size=(huge?.92:large?1.25:unit)*persp*(.52+.74*weight)*(!presence&&i<m.arity?1.2:1);
        const fresh=end>0&&geo.born[i]===end;
        const pulse=fresh?arrival*(1-progress):0;
        const r=max(large?.7:1.15,size)*(1+.36*pulse);
        this.radii[i]=r;
        const bright=presence&&lit;
        const dim=active&&!this.cascadeSites[i]&&i!==this.selected&&i!==this.hover&&!bright;
        const depth=bright?clamp(.9+.21*z,.62,1):clamp(.81+.38*z,.29,1);
        const focus=inFocus(i)?1:(bright?.6:.3);
        const opacity=depth*focus*(fresh?arrival:1)*(dim?.4:1)*(presence&&!lit?.52:1);
        if(!dim&&lit&&!large&&r>1.3&&(ids.length<900||r>2.5)){
          const rgb=col(i),txt=rgb.join(',');
          const halo=r*(presence?3.8:5.7),glow=c.createRadialGradient(x,y,0,x,y,halo);
          glow.addColorStop(0,'rgba('+txt+',.71)');glow.addColorStop(.24,'rgba('+txt+',.24)');glow.addColorStop(1,'rgba('+txt+',0)');
          c.globalAlpha=opacity*(.46+.48*weight);c.fillStyle=glow;disk(c,x,y,halo);
        }
        if(pulse>.03&&ids.length<900){
          c.globalAlpha=opacity*pulse;c.strokeStyle='#a5ffeb';c.lineWidth=1;
          c.beginPath();c.arc(x,y,r+3+10*progress,0,TAU);c.stroke()
        }
        c.globalAlpha=opacity;c.fillStyle=shade(i);
        if(large)c.fillRect(x-r,y-r,2*r,2*r);else{
          disk(c,x,y,r);c.lineWidth=.75;c.strokeStyle=lit?'#faffff9c':'#a7c7d777';c.stroke();
          if(lit){c.fillStyle='#fffc';disk(c,x-r*.17,y-r*.21,r*.43)}
        }
        if(accentSites&&this.cascadeSites[i]){
          c.globalAlpha=inFocus(i)?.9:.28;c.strokeStyle='#ffcb86';c.lineWidth=1.15;
          c.beginPath();c.arc(x,y,r+2,0,TAU);c.stroke()
        }
        if(i===this.selected||i===this.hover)focusDots.push([x,y,max(r+4,7),i])
      }
      c.globalAlpha=1;
      for(const [x,y,r,id] of focusDots){
        c.lineWidth=1.35;c.strokeStyle=id===this.selected?'#e1fff6':'#f6c37c';c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();
        if(id===this.selected){c.strokeStyle='#9fffe474';c.beginPath();c.arc(x,y,r+4.5,0,TAU);c.stroke()}
      }
      this.labelsAt=this.labels?this.cornerLabels():[];
      c.restore();this.axes()
    }
    branch(end){
      const cell=this.cell;
      if(!cell||cell.depth>end)return null;
      if(this.activeCell!==cell||this.activeLevel!==end){
        // Native levels store siblings contiguously in parent order.
        const raw=this.m.cells[end].raw,span=raw.length/this.geo.cells[cell.depth].length;
        this.activeIDs=new Uint8Array(this.m.sites);
        const first=cell.index*span;
        for(let i=first;i<first+span;i++)this.activeIDs[raw[i]]=1;
        this.activeCell=cell;this.activeLevel=end;this.lines=null
      }
      return this.activeIDs
    }
    wires(edges,opacity,length,branch,accent=false){
      // A static camera can replay the uncoloured geometry across many ticks.
      // During motion batch complete native edges by depth, including segments
      // whose endpoints are both outside but which cross the viewport.
      const {c,nodes,w,h,pixel}=this;
      const spacing=accent?this.scalePx/2**(this.cascade-1):0;
      const cache=edges.length>4800&&length===1&&(!this.cascade||edges===this.m.cells.at(-1).edges)
        &&!this.spin&&!this.flight&&!this.moving&&!this.pressed.size&&typeof OffscreenCanvas!=='undefined';
      if(cache&&this.lines?.branch===branch&&this.lines.edges===edges&&this.lines.accent===accent){
        c.globalAlpha=opacity;c.drawImage(this.lines.image,0,0,w,h);return
      }
      const image=cache?new OffscreenCanvas(this.el.width,this.el.height):null;
      const ctx=image?.getContext('2d')||c;
      if(ctx!==c)ctx.setTransform(pixel,0,0,pixel,0,0);
      const weight=ctx===c?opacity:1;
      for(let band=branch?-1:0;band<3;band++){
        ctx.beginPath();
        for(let j=0;j<edges.length;j+=2){
          const i=edges[j],k=edges[j+1],a=nodes[i],b=nodes[k],z=a[2]+b[2];
          const depth=branch&&(!branch[i]||!branch[k])?-1:z<-.42?0:z>.42?2:1;
          if(depth!==band)continue;
          if(max(a[0],b[0])<0||min(a[0],b[0])>w||max(a[1],b[1])<0||min(a[1],b[1])>h)continue;
          ctx.moveTo(a[0],a[1]);
          if(length===1)ctx.lineTo(b[0],b[1]);else ctx.lineTo(lerp(a[0],b[0],length),lerp(a[1],b[1],length))
        }
        if(accent){
          const width=clamp(.029*spacing,.68,1.55)*(1+.12*band);
          const alpha=weight*(band<0?.18:.47+.24*band);
          // A second pass on the same path softens the bright contour.
          // At dense ranks keep the exact core only, so openings stay legible.
          if(spacing>12){
            ctx.lineWidth=width*3.6;ctx.globalAlpha=alpha*.17;ctx.strokeStyle='#ff9954';ctx.stroke()
          }
          ctx.lineWidth=width;ctx.globalAlpha=alpha;ctx.strokeStyle='#ffda97';ctx.stroke()
        }else{
          ctx.lineWidth=.73;ctx.globalAlpha=weight*(band<0?.075:.12+.16*band);ctx.strokeStyle='#7badc3';ctx.stroke()
        }
      }
      if(ctx!==c){
        this.lines={image,edges,branch,accent};
        c.globalAlpha=opacity;c.drawImage(image,0,0,w,h)
      }
    }
    outline(cell,preview){
      const {c,nodes}=this;
      c.beginPath();
      for(let a=0;a<cell.ids.length;a++)for(let b=0;b<a;b++){
        const p=nodes[cell.ids[a]],q=nodes[cell.ids[b]];
        c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1])
      }
      c.lineWidth=preview?1.7:1.25;c.strokeStyle=preview?'#b4ffed':'#9edfcf';
      c.globalAlpha=preview?.88:.65;c.stroke()
    }
    cornerLabels(){
      const {c,m,nodes,radii,frame}=this,{cx,cy,top,bottom,right,boxes}=frame;
      const placed=[];
      c.textAlign='center';c.textBaseline='middle';
      c.font='600 '+(frame.pad<25?13:15)+'px Consolas, monospace';
      for(let i=0;i<m.arity;i++){
        const [x,y]=nodes[i];
        if(x<0||x>this.w||y<top||y>bottom)continue;
        const angle=hypot(x-cx,y-cy)<3?-PI/2:Math.atan2(y-cy,x-cx);
        const gap=max(19,radii[i]+(i===this.selected?20:15));
        // Search around each actual corner. Even coincident labels can take
        // different directions without obscuring their shared projection.
        for(const turn of [0,.5,-.5,1,-1,1.5,-1.5,2,-2,2.5,-2.5,PI]){
          const lx=x+cos(angle+turn)*gap,ly=y+sin(angle+turn)*gap;
          if(lx<10||lx>right-10||ly<top+12||ly>bottom-12)continue;
          if(boxes.some(b=>lx>b.left-10&&lx<b.right+10&&ly>b.top-12&&ly<b.bottom+12))continue;
          if(placed.some(p=>abs(p[0]-lx)<18&&abs(p[1]-ly)<21))continue;
          let collision=false;
          for(let j=0;j<m.arity;j++){
            if(j!==i&&hypot(nodes[j][0]-lx,nodes[j][1]-ly)<radii[j]+11)collision=true
          }
          if(collision)continue;
          c.strokeStyle='#091123';c.lineWidth=5;c.strokeText('wxyz'[i],lx,ly);
          c.fillStyle='#e7f1fc';c.fillText('wxyz'[i],lx,ly);
          placed.push([lx,ly]);break
        }
      }
      return placed
    }
    axes(){
      const {w,h,c}=this;
      if(w<330||h<270)return;
      const x=38,y=h-40;
      if(this.labelsAt.some(p=>hypot(p[0]-x,p[1]-y)<46))return;
      for(let i=0;i<this.m.arity;i++)if(hypot(this.nodes[i][0]-x,this.nodes[i][1]-y)<55)return;
      c.save();c.translate(x,y);c.lineWidth=1.5;
      for(let i=0;i<3;i++){
        const [a,b]=this.matrix[i];
        c.strokeStyle=c.fillStyle=['#ed907a','#73e4bf','#96aefa'][i];
        c.beginPath();c.moveTo(0,0);c.lineTo(a*18,-b*18);c.stroke();
        disk(c,a*18,-b*18,1.9);
        if(hypot(a,b)>.36){c.font='10px Consolas,monospace';c.textAlign='center';c.textBaseline='middle';c.fillText('XYZ'[i],a*28,-b*28)}
      }c.restore()
    }
    hit(x,y){
      if(!this.m||!this.pickable||y<this.frame.top||y>this.frame.bottom)return -1;
      const spacing=this.scalePx/2**this.shown;
      const limit=this.m.arity<3?(this.touch?22:13):this.touch?clamp(.46*spacing,7,22):clamp(.32*spacing,3,13);
      let closest=-1,dist=limit*limit;
      // The visible list is in paint order. Prefer the actual front disk;
      // outside all disks a larger hit area helps touch and small sites.
      for(let j=this.pickable.length-1;j>=0;j--){
        const i=this.pickable[j],p=this.nodes[i],d=(p[0]-x)**2+(p[1]-y)**2;
        const r=this.radii[i];
        if(d<=r*r)return i;
        if(d>=dist||p[1]+r<this.frame.top||p[1]-r>this.frame.bottom||p[0]+r<0||p[0]-r>this.w)continue;
        dist=d;closest=i
      }
      return closest
    }
    stackAt(x,y){
      const closest=this.hit(x,y);
      if(closest<0)return [];
      const p=this.nodes[closest],items=[];
      for(let j=this.pickable.length-1;j>=0;j--){
        const i=this.pickable[j],q=this.nodes[i];
        if((q[0]-p[0])**2+(q[1]-p[1])**2<2.1**2)items.push(i)
      }
      return items
    }
    remember(){
      this.stack.push({f:this.focus.slice(),offset:this.offset.slice(),zoom:this.zoom,cell:this.cell})
    }
    fly(to,target,pan=[0,0]){
      this.hideTip();this.cycle=null;this.stopSpin();
      this.flight={start:performance.now()-(reduced()?500:0),f:this.focus.slice(),offset:this.offset.slice(),zoom:this.zoom,to,target,pan};
      this.ev.depth?.(this.stack.length)
    }
    back(){
      let was=this.stack.pop();
      while(!this.cascade&&was?.cell&&was.cell.depth>=this.level)was=this.stack.pop();
      this.cell=was?.cell||null;
      if(was)this.fly(was.f,was.zoom,was.offset);else this.fly([0,0,0],1)
    }
    centerVertex(i){
      if(!this.m||!this.geo.points[i])return;
      this.setLevel(max(this.level,this.geo.born[i]+1));
      this.remember();this.cell=null;
      this.fly(this.geo.points[i],min(256,max(2.2,this.zoom*1.65)))
    }
    enter(cell){
      this.remember();this.cell=cell;
      // Fit the native child around its centroid. Triangular cells have a
      // longer arm from centroid to corner than their half-width.
      const fit=this.m.arity===3?.73:.97;
      this.fly(cell.c,cell.depth?2**cell.depth*fit:1.35)
    }
    cellAt(x,y){
      if(!this.m||this.m.arity<3||!this.pickable||y<this.frame.top||y>this.frame.bottom)return null;
      const level=this.cell?this.cell.depth+1:min(1,this.shown);
      if(level<0||level>this.shown||(!this.cascade&&level>this.level-1))return null;
      const cells=this.geo.cells[level],count=this.cell?cells.length/this.geo.cells[this.cell.depth].length:cells.length;
      const first=this.cell?this.cell.index*count:0;
      let at=null,nearest=-Infinity;
      for(let j=first;j<first+count;j++){
        const cell=cells[j],ids=cell.ids;
        for(let a=0;a<ids.length;a++)for(let b=0;b<a;b++)for(let k=0;k<b;k++){
          const depth=faceDepth(this.nodes[ids[a]],this.nodes[ids[b]],this.nodes[ids[k]],x,y,this.square);
          if(depth>nearest){nearest=depth;at=cell}
        }
      }
      return at
    }
    zoomAt(from,to,factor){
      const z=clamp(this.zoom*factor,.34,256),ratio=z/this.zoom;
      const center=[this.frame.cx,this.frame.cy];
      this.offset=center.map((v,i)=>to[i]-v-(from[i]-v-this.offset[i])*ratio);
      this.zoom=z;this.cycle=null;this.dirty=true
    }
    connect(){
      const el=this.el;
      const xy=e=>{const b=el.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
      const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
      const span=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
      const move=(dx,dy,pan)=>{
        this.cycle=null;
        if(pan||this.square){this.offset[0]+=dx;this.offset[1]+=dy}
        else{
          const sensitivity=clamp(3.2/min(this.w,this.h),.005,.013);
          this.yaw-=dx*sensitivity;this.pitch=clamp(this.pitch+dy*sensitivity,-PI/2,PI/2)
        }
        this.dirty=true
      };
      el.addEventListener('contextmenu',e=>e.preventDefault());
      el.addEventListener('pointerdown',e=>{
        if(!this.m)return;
        this.touch=e.pointerType==='touch';el.setPointerCapture(e.pointerId);this.hideTip();
        const p=xy(e);this.pressed.set(e.pointerId,p);this.start=p;this.lastPos=p;
        this.pan=e.shiftKey||e.button!==0;this.moved=this.pressed.size!==1;
        this.shiftClick=e.shiftKey&&e.button===0;
        this.flight=null;this.stopSpin();el.classList.add('dragging')
      });
      el.addEventListener('pointermove',e=>{
        if(!this.m)return;
        const p=xy(e),[x,y]=p;
        if(this.pressed.has(e.pointerId)){
          if(this.pressed.size>=2){
            const [a,b]=this.pressed.values();
            this.pressed.set(e.pointerId,p);
            const [u,v]=this.pressed.values();
            this.zoomAt(midpoint(a,b),midpoint(u,v),max(2,span(u,v))/max(2,span(a,b)));
            this.moved=true
          }else{
            this.pressed.set(e.pointerId,p);
            if(span(p,this.start)>(this.touch?6:3))this.moved=true;
            if(this.moved)move(x-this.lastPos[0],y-this.lastPos[1],this.pan)
          }
          this.lastPos=p;return
        }
        if(this.pressed.size||e.pointerType==='touch')return;
        this.touch=false;
        const items=this.stackAt(x,y);
        const id=items.includes(this.cycle?.id)?this.cycle.id:(items[0]??-1);
        const cell=id<0&&!this.spin&&!this.flight?this.cellAt(x,y):null;
        if(id!==this.hover||cell!==this.hoverCell){this.hover=id;this.hoverCell=cell;this.dirty=true}
        if(this.tip){
          this.tip.hidden=id<0;
          if(id>=0){
            this.tipSuffix=items.length>1?' · '+items.length+' Orte · Klick wechselt':'';
            this.tip.textContent=this.ev.describe(id)+this.tipSuffix;
            const left=clamp(x+14,5,max(8,this.w-this.tip.offsetWidth-8));
            const top=clamp(y-this.tip.offsetHeight-11,2,max(2,this.h-this.tip.offsetHeight-2));
            this.tip.style.left=(el.offsetLeft+left)+'px';this.tip.style.top=(el.offsetTop+top)+'px'
          }
        }
        el.style.cursor=id>=0?'pointer':cell?'zoom-in':this.stack.length?'zoom-out':'grab'
      });
      const up=e=>{
        if(!this.pressed.delete(e.pointerId))return;
        if(this.pressed.size){this.lastPos=this.pressed.values().next().value;this.pan=true;return}
        el.classList.remove('dragging');
        if(!this.m||this.moved||e.type!=='pointerup')return;
        const pos=xy(e),[x,y]=pos;
        if(span(pos,this.start)>(this.touch?6:3))return;
        const impulse=this.shiftClick&&e.shiftKey&&e.button===0;
        const items=this.pan&&!impulse?[]:this.stackAt(x,y);
        if(items.length){
          const last=this.cycle?.front===items[0]&&this.selected===this.cycle.id?items.indexOf(this.cycle.id):-1;
          const i=items[(last+1)%items.length];
          this.cycle={front:items[0],id:i};this.ev.select(i);this.hover=this.touch?-1:i;this.dirty=true;
          if(impulse)this.ev.impulse?.(i);
          if(items.length>1)this.ev.overlap?.(i,items)
        }else if(this.pan)this.back();
        else{
          const cell=this.cellAt(x,y);
          if(cell)this.enter(cell);else this.back()
        }
      };
      for(const t of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(t,up);
      el.addEventListener('pointerleave',()=>this.hideTip());
      el.addEventListener('wheel',e=>{
        if(!this.m)return;
        e.preventDefault();this.flight=null;this.hideTip();
        const p=xy(e);
        this.zoomAt(p,p,Math.exp(-e.deltaY*(e.deltaMode?.04:.00125)))
      },{passive:false});
      el.addEventListener('keydown',e=>{
        if(!this.m)return;
        const dir={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(dir){
          e.preventDefault();this.flight=null;this.stopSpin();this.hideTip();move(dir[0]*18,dir[1]*18,e.shiftKey)
        }
        if(e.key==='Home'){e.preventDefault();this.stopSpin();this.home()}
        if(e.key==='Backspace'){e.preventDefault();this.back()}
      })
    }
  }
  return {Scene,project,geometry,color,css}
})();
if(typeof module!=='undefined')module.exports=Optics;


export { Optics };
