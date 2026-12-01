// usage: node verifier/extra.js index.html   Idle-input sanity checks and very sloppy bots. No checkpoints: a fall ends the run.
const H=require('./harness.js').load(process.argv[2]||'index.html');const mk=()=>H();
const trial=require('./bot.js')(mk);
const G=mk(); G.spawnOn(0);  let t=0; while(G.g().state==='run'&&t<200){G.step();t+=0.01}
console.log('no input:',G.g().state,t.toFixed(1)+'s ramp',G.g().lastTouched);
for(const [h,l] of [[30,0.3],[50,0.4],[50,0.5]]){let fin=0,ts=0,reach=0;for(let i=1;i<=20;i++){const r=trial(400,{hold:h,lift:l,seed:i});reach+=r.lt;if(r.res==='done'){fin++;ts+=r.t;}} console.log(`sloppy ${h*10}ms react, ${l*100}% lifts: finished ${fin}/20 avg time ${(ts/Math.max(1,fin)).toFixed(1)}s avg reach ramp ${(reach/20).toFixed(1)}`);}
