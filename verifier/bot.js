// The simulated player used by sim.js and the golden-replay recorder. mk() returns a fresh sim (see harness.js).
module.exports=function(mk){
const wrap=a=>((a+Math.PI*3)%(Math.PI*2))-Math.PI;
function trial(aa,{hold=10,maxTurn=3,lift=0,seed=1,tmax=300,rec=null,onTick=null,init=null,face=null}={}){
  const G=mk(); const {P,ramps,fin,pos,vel,SLOPE,local,ridgeAt,rightOf}=G; P.airaccel=aa; G.spawnOn(0); if(init) init(G);
  let rnd=seed; const rand=()=>(rnd=(rnd*16807)%2147483647)/2147483647;
  let t=0, plan={s:0}, vmax=0, speedSum=0, n=0;
  while(t<tmax){
    const st=G.g();
    if(st.state==='done') break;
    if(st.state==='fail') break; // no checkpoints: the first fall ends the run
    const tick=Math.round(t/P.dt);
    if(tick%hold===0){
      const lt=st.lastTouched;
      let cur=-1, Lc=null;
      for(let i=Math.max(0,lt-1);i<=Math.min(ramps.length-1,lt+2);i++){const r=ramps[i];const L=local(r,pos.x,pos.z); if(L.u>=0&&L.u<=r.L&&Math.abs(L.v)<r.W+40){cur=i;Lc={u:L.u,v:L.v,h:L.h};break;}}
      const yv=Math.atan2(-vel.x,-vel.z);
      if(G.inTube()){plan={on:null,s:0};} else if(cur>=0){
        const r=ramps[cur];const sd=Math.sign(Lc.v)||1,sv=Math.abs(Lc.v);
        let tv=0.5*r.W; // where on the face to ride: mid-face, unless told (face: { i, f }) or a round gate just past this ramp says which line threads it (its `ln`, set by tools/regate.js)
        if(face&&cur===face.i) tv=face.f*r.W;
        else if(G.gates) for(const q of G.gates) if(q.piece===cur+1&&q.ln!==undefined){ tv=q.ln*r.W; break; }
        plan={on:true, yd:Lc.h+sd*Math.max(-0.15,Math.min(0.15,0.6*(sv-tv)/r.W))};
      } else {
        let tgt;
        const nr=ramps[lt+1];
        if(nr){ const v=(pos.x-nr.sx)*nr.r0[0]+(pos.z-nr.sz)*nr.r0[2]; const sd=Math.sign(v)||1; const c=ridgeAt(nr,200), rt=rightOf(nr.h0+nr.k*200); tgt=[c[0]+rt[0]*sd*0.5*nr.W, c[1]+rt[2]*sd*0.5*nr.W]; }
        else tgt=[fin.x+fin.dir[0]*1500,fin.z+fin.dir[2]*1500];
        // round gates in the next 2 s of flight: aim sideways for the hole (where it will be when we get there), or round the side of a solid disc nearer our line
        if(G.gates) for(const q of G.gates){ const ax=pos.x-q.x, az=pos.z-q.z, n=ax*q.dx+az*q.dz, va=vel.x*q.dx+vel.z*q.dz; if(n>=0||va<300||q.ln!==undefined) continue; /* gates placed by regate are threaded by the ride line alone */ const ta=-n/va; if(ta>2) continue;
          const tt=(G.simT()*P.dt+ta), o=q.ma?q.ma*Math.sin(q.mw*tt+q.mph):0, ox=q.my?0:o, u=ax*q.rx+az*q.rz+vel.x*q.rx*ta+vel.z*q.rz*ta-ox, vy=pos.y+vel.y*ta-400*ta*ta-q.y-(q.my?o:0);
          let tu=null; if(q.r) tu=q.hu+ox; else if(Math.abs(u)<q.R+90&&Math.abs(vy)<q.R+90) tu=ox+(u>=0?1:-1)*(q.R+160); if(tu===null) continue;
          tgt=[q.x+q.rx*tu, q.z+q.rz*tu]; break; }
        const rx=Math.cos(yv), rz=-Math.sin(yv); const latE=(tgt[0]-pos.x)*rx+(tgt[1]-pos.z)*rz;
        plan={on:false, s:Math.abs(latE)<12?0:Math.sign(latE), yd:yv};
      }
    }
    const lifted=lift&&rand()<lift; const cap=maxTurn*P.dt/P.sens;
    if(lifted){G.setStrafe(0);}
    else if(plan.on){  let dx=-wrap(plan.yd-G.g().yaw)/P.sens; dx=Math.max(-cap,Math.min(cap,dx)); G.cmd.turn-=dx*P.sens; if(Math.abs(dx)>0.5) G.setStrafe(Math.sign(dx)); }
    else if(plan.on===false && plan.s!==0){  const s=plan.s, stf=G.g().touchStrafe; let dx=-wrap(plan.yd-G.g().yaw)/P.sens; dx=Math.max(-cap,Math.min(cap,dx)); if(stf!==s) dx=s; else if(Math.sign(dx)!==s) dx=0; G.cmd.turn-=dx*P.sens; if(Math.abs(dx)>0.5) G.setStrafe(Math.sign(dx)); }
    else {  } // hold, no swipe
    if(onTick) onTick(G,t); if(rec) rec.push(G.cmd.turn,G.cmd.touch,G.cmd.key); G.step(); t+=P.dt; const sp=Math.hypot(vel.x,vel.z); vmax=Math.max(vmax,sp); speedSum+=sp; n++;
  }
  return {res:G.g().state==='done'?'done':'fail', t:+t.toFixed(1), lt:G.g().lastTouched, of:ramps.length, vmax:vmax|0, vavg:(speedSum/n)|0};
}
return trial;};
