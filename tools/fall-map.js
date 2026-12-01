// Where do bots die (no checkpoints: the first fall ends the run), and who finishes without air control? usage: LVL=3 node tools/fall-map.js index.html
let FALLS={};
const H=require('../verifier/harness.js').load(process.argv[2]||'index.html');const mk=()=>H();
const bot=require('./map-bot.js')(mk), trial=(aa,o)=>{const r=bot(aa,o); if(r.res!=='done') FALLS[r.lt]=(FALLS[r.lt]||0)+1; return r;};

for(const [h,l] of [[10,0],[30,0.3],[50,0.4],[50,0.5]]){FALLS={};let fin=0,ts=0;for(let i=1;i<=20;i++){const r=trial(400,{hold:h,lift:l,seed:i,tmax:400});if(r.res==='done'){fin++;ts+=r.t}} console.log(`${h*10}ms ${l*100}%: fin ${fin}/20 avg ${(ts/Math.max(1,fin)).toFixed(1)}s died on ramp`,JSON.stringify(FALLS));}
FALLS={}; const na=trial(400,{noAir:true}); console.log('no air control (100ms):',JSON.stringify(na));

