import {Engine} from '../lib/engine.mjs';
import {Chess} from 'chess.js';
import {compareScores} from './quality.mjs';
const samples=[
 ['initial',[]],['open game',['e4','e5','Nf3','Nc6','Bc4','Nf6']],
 ['Sicilian',['e4','c5','Nf3','d6','d4','cxd4','Nxd4','Nf6','Nc3','a6']],
 ['closed center',['d4','d5','c4','e6','Nc3','Nf6','Bg5','Be7']],
 ['tactical',['e4','e5','Nf3','Nc6','Bc4','Bc5','b4','Bxb4','c3','Ba5','d4']],
 ['rook ending','8/5pk1/6p1/8/3R4/6P1/5PK1/3r4 w - - 0 1'],
 ['pawn ending','8/8/4k3/3p4/3P4/4K3/5P2/8 w - - 0 1']
];
const quick=process.argv.includes('--quick'),rows=[];
async function measure(fen,mode,rootMoves=null){const e=new Engine({cacheSize:0});try{await e.warm();return await e.analyze(fen,mode,undefined,null,rootMoves);}finally{e.close();}}
const show=s=>!s?'n/a':s.kind==='mate'?`mate ${s.value}`:`${s.value} cp`;
for(const [i,[name,source]] of samples.entries()){
 if(quick&&![2,4,6].includes(i))continue;
 const c=Array.isArray(source)?new Chess():new Chess(source);if(Array.isArray(source))for(const san of source)c.move(san);
 const fen=c.fen(),modes=i%2?[12000,'adaptive',1800]:[1800,'adaptive',12000],results={};
 for(const mode of modes)results[mode]=await measure(fen,mode);
 const ref=await measure(fen,quick?12000:30000);
 const unique=new Set([ref.bestmove,...Object.values(results).map(r=>r.bestmove)]),scores=new Map();
 // All candidate moves, including reference, rescored at the same independent budget and root perspective.
 for(const move of unique){const r=await measure(fen,quick?4500:12000,[move]);scores.set(move,r.info);}
 for(const mode of modes){const r=results[mode],score=scores.get(r.bestmove),comparison=compareScores(scores.get(ref.bestmove),score);rows.push({position:name,mode,ms:r.search.elapsedMs,depth:r.info?.depth,move:r.bestmove,reference:ref.bestmove,score:show(score),referenceScore:show(scores.get(ref.bestmove)),difference:comparison.type==='cp'?`${comparison.delta} cp`:JSON.stringify(comparison)});}
 console.log(`${name} completed (${unique.size} distinct moves rescored)`);
}
console.table(rows);
console.log('Signed score difference = independently rescored reference minus candidate (root side POV). Positive suggests a weaker candidate; negative suggests reference uncertainty. Mate differences are reported separately. Finite engine evaluations are estimates, not ground truth.');
