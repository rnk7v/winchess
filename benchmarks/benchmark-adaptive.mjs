import {Engine} from '../lib/engine.mjs';
import {Chess} from 'chess.js';
// Standard positions generated from legal SAN sequences, plus endgames.
const samples=[
 ['initial',[]],
 ['open game',['e4','e5','Nf3','Nc6','Bc4','Nf6']],
 ['Sicilian',['e4','c5','Nf3','d6','d4','cxd4','Nxd4','Nf6','Nc3','a6']],
 ['closed center',['d4','d5','c4','e6','Nc3','Nf6','Bg5','Be7']],
 ['tactical',['e4','e5','Nf3','Nc6','Bc4','Bc5','b4','Bxb4','c3','Ba5','d4']],
 ['rook ending','8/5pk1/6p1/8/3R4/6P1/5PK1/3r4 w - - 0 1'],
 ['pawn ending','8/8/4k3/3p4/3P4/4K3/5P2/8 w - - 0 1']
];
const reference=process.argv.includes('--reference'),rows=[];
async function measure(fen,mode){
 const e=new Engine({cacheSize:0});
 try{await e.warm();const r=await e.analyze(fen,mode);return {ms:r.search.elapsedMs,depth:r.info?.depth??null,move:r.bestmove,reason:r.search.reason};}finally{e.close();}
}
for(let i=0;i<samples.length;i++){
 const [name,source]=samples[i],chess=Array.isArray(source)?new Chess():new Chess(source);
 if(Array.isArray(source))for(const san of source)chess.move(san);
 const fen=chess.fen();if(chess.isGameOver())throw Error(`Terminal benchmark position: ${name}`);
 // Alternate order to reduce thermal and ordering bias. Independent warmed engines; no cache or hash carryover.
 const modes=i%2?['adaptive',1800]:[1800,'adaptive'];const results={};
 for(const mode of modes)results[mode]=await measure(fen,mode);
 const fixed=results[1800],adaptive=results.adaptive,ref=reference?await measure(fen,8000):null;
 const row={position:name,fixedMs:fixed.ms,adaptiveMs:adaptive.ms,fixedDepth:fixed.depth,adaptiveDepth:adaptive.depth,fixedMove:fixed.move,adaptiveMove:adaptive.move,reason:adaptive.reason,same:fixed.move===adaptive.move};
 if(ref)Object.assign(row,{reference:ref.move,fixedMatches:fixed.move===ref.move,adaptiveMatches:adaptive.move===ref.move});
 rows.push(row);console.log(`${name}: ${fixed.ms} ms fixed, ${adaptive.ms} ms adaptive (${adaptive.reason})`);
}
console.table(rows);
const median=key=>rows.map(x=>x[key]).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
console.log(`Median fixed: ${median('fixedMs')} ms; adaptive: ${median('adaptiveMs')} ms; same move: ${rows.filter(x=>x.same).length}/${rows.length}`);
if(reference)console.log(`Agreement with independent 8s reference: fixed ${rows.filter(x=>x.fixedMatches).length}/${rows.length}, adaptive ${rows.filter(x=>x.adaptiveMatches).length}/${rows.length}`);
console.log('Move agreement is a diagnostic, not proof of strength. The adaptive mode may run longer than the fixed 1.8s mode.');
