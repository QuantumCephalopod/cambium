const HALB=.12,VX=.035,VMAX=.06,GAIN=.35,PAUSE=8,RAUSCH=.4,TAKT=6;
const clip=(x,l,h)=>Math.min(h,Math.max(l,x));
export function world(N, draws){
 let draw=0,tick=-1;const next=()=>{const x=draws[draw++];if(!(x>=0&&x<1))throw Error('Missing draw '+draw);return x;};
 const neu=()=>VX*(next()*1.6-.8);
 const noise=()=>[next()*RAUSCH,next()*RAUSCH,0,0];
 let x=.5,y=.5,vx=-VX,vy=neu(),paddle=.5,shiver=noise(),pause=0,reward=0,last=0;
 const stimuli=()=>{
  const bin=clip(Math.trunc(((y-paddle)/.5+1)/2*8),0,7),w=Array(8).fill(0);
  w[bin]=.3+.7*(1-Math.min(1,x));
  return [tick+1,draw,{netz0:w.slice(0,4),netz1:w.slice(4),bote:[reward,0,0,0],rausch:shiver.slice()}];
 };
 const first=stimuli(), motion=[], reize=[first];
 function step(up,down,flipped){
  const t=++tick, flip=flipped??t>=Math.floor(N/2);let event=0;
  if(pause){
   pause--;
   if(!pause){reward=0;if(last<0){x=.5;y=next()*.8+.1;vx=-VX;vy=neu();}}
  }else{
   if(t%TAKT===0)shiver=noise();
   const zug=GAIN*(up-down)*(flip?-1:1);
   paddle=clip(paddle+clip(zug,-VMAX,VMAX),HALB,1-HALB);x+=vx;y+=vy;
   if(y<0){y=-y;vy=-vy;}if(y>1){y=2-y;vy=-vy;}if(x>1){x=2-x;vx=-vx;}
   if(x<0){
    event=last=reward=Math.abs(y-paddle)<=HALB+.02?1:-1;pause=PAUSE;
    if(event>0){x=-x;vx=-vx;vy+=(y-paddle)*.08;}else x=0;
   }
  }
  motion.push([t,x,y,paddle,event,+flip]);const out=stimuli();reize.push(out);return out;
 }
 return {first,motion,reize,step};
}
