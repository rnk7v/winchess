import {Engine} from '../lib/engine.mjs';
const start='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const next='rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const samples=5, ms=700, rows=[];
async function timed(e,fen){const t=performance.now();const r=await e.analyze(fen,ms);return {ms:Math.round(performance.now()-t),depth:r.info?.depth??null,move:r.bestmove,cached:r.engine.cached};}
const warm=new Engine({cacheSize:0});const cached=new Engine();
try{
 await warm.warm();await cached.warm();await cached.analyze(start,ms);
 for(let i=0;i<samples;i++){
  const fen=i%2?next:start,cold=new Engine({cacheSize:0});
  try{rows.push({mode:'cold',sample:i+1,...await timed(cold,fen)});}finally{cold.close();}
  rows.push({mode:'warm',sample:i+1,...await timed(warm,fen)});
  rows.push({mode:'cache hit',sample:i+1,...await timed(cached,start)});
 }
 console.table(rows);
 for(const mode of ['cold','warm','cache hit']){const a=rows.filter(r=>r.mode===mode).map(r=>r.ms).sort((a,b)=>a-b);console.log(`${mode}: median ${a[Math.floor(a.length/2)]} ms`);}
 console.log('Timing comparison only; different searches may reach different depths or choose different moves.');
}finally{warm.close();cached.close();}
