// Diagnostics only: a short/low-depth sample is not evidence of low playing strength.
export function median(values){const a=values.filter(Number.isFinite).sort((x,y)=>x-y);if(!a.length)return null;const i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;}
export function sampleFlags(row,{allowShort=false}={}){
 const flags=[];
 if(!Number.isFinite(row.depth)||!Number.isFinite(row.nodes)||!Number.isFinite(row.engineMs))flags.push('missing telemetry');
 if(Number.isFinite(row.depth)&&row.depth<8&&!allowShort)flags.push('very shallow');
 if(Number.isFinite(row.engineMs)&&row.engineMs<row.ms*.5&&!allowShort)flags.push('short engine-reported time');
 if(row.elapsed>row.ms+1000)flags.push('wall-time overrun');
 return flags;
}
export function summarize(rows){const groups=new Map();for(const r of rows){const key=JSON.stringify([r.name,r.ms,r.threads,r.hash]);const g=groups.get(key)??[];g.push(r);groups.set(key,g);}return [...groups.values()].map(g=>{const {name,ms,threads,hash}=g[0],ok=g.filter(r=>!r.error&&!r.flags?.length);return {name,ms,threads,hash,samples:g.length,flagged:g.length-ok.length,depth:median(ok.map(r=>r.depth)),nodes:median(ok.map(r=>r.nodes)),nps:median(ok.map(r=>r.nps)),elapsed:median(ok.map(r=>r.elapsed)),moves:[...new Set(ok.map(r=>r.move))].join(', ')};});}
