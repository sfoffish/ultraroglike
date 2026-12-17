import fs from 'node:fs';
function load(p){const b=fs.readFileSync(p);return JSON.parse((b[0]===0xFF&&b[1]===0xFE?b.toString('utf16le'):b.toString('utf8')).replace(/^\uFEFF/,''));}
function wilson(k,n,z=1.96){if(!n)return [0,0];const p=k/n,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return [Math.max(0,(c-h)*100),Math.min(100,(c+h)*100)];}
for(const [label,file] of [['SAME-TIER 64 seeds (current script, 3 modes)','.tmp/qa-balance2-same-tier.json'],['VERTICAL T3 SUITE 64 seeds (current script)','.tmp/qa-balance2-vertical-t3.json']]){
 const j=load(file);console.log('\n==== '+label+' ====');
 for(const mode of ['base','passives','full']){
  console.log('-- '+mode.toUpperCase());
  for(let tier=1;tier<=4;tier++){
   const rows=j.results.filter(r=>r.mode===mode&&r.tier===tier);const d=rows.find(r=>r.host==='toma_kaito');const peers=rows.filter(r=>r.host!=='toma_kaito');const p4=peers.filter(r=>r.host!=='ohtori_gen');
   const avg=(a,k)=>a.reduce((s,r)=>s+r[k],0)/a.length;const ci=wilson(d.wins,d.fights);
   console.log(`T${tier}: DASH ${d.winPct.toFixed(1)}% (${d.wins}/${d.fights}, 95%CI ${ci[0].toFixed(1)}-${ci[1].toFixed(1)}) hp ${d.avgHpPct.toFixed(1)}% | peers5 ${avg(peers,'winPct').toFixed(1)}%/${avg(peers,'avgHpPct').toFixed(1)}% | peers4(no MAC) ${avg(p4,'winPct').toFixed(1)}%/${avg(p4,'avgHpPct').toFixed(1)}% | best peer ${Math.max(...peers.map(r=>r.winPct)).toFixed(1)}% | diff5 ${(d.winPct-avg(peers,'winPct')).toFixed(1)}pp diff4 ${(d.winPct-avg(p4,'winPct')).toFixed(1)}pp`);
  }
 }
 if(label.startsWith('SAME-TIER')){
  for(const mode of ['passives','full']){
   console.log('\n-- T4 '+mode.toUpperCase()+' per-encounter wins/n (64 seeds)');
   for(const r of j.results.filter(r=>r.mode===mode&&r.tier===4)) console.log(r.line.padEnd(5), Object.entries(r.perEncounter).map(([id,e])=>id.replace(/^e\d_|^[fsp]\d_/,'')+' '+e.wins+'/'+e.fights).join(', '), '| total '+r.winPct.toFixed(1)+'% hp '+r.avgHpPct.toFixed(1));
  }
 }
}
