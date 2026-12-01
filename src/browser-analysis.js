import {Chess} from 'chess.js';
import {BrowserEngine} from '../lib/browser-engine.mjs';
import {expand,structural,validateRights} from '../lib/position.mjs';
import {trackedPosition,drawStatus} from '../lib/tracker.mjs';
import {browserResources} from '../lib/resources.mjs';
import {BrowserEnginePool} from '../lib/browser-pool.mjs';
let pool;
function getEngine(){if(!pool){const multi=globalThis.crossOriginIsolated===true&&typeof SharedArrayBuffer!=='undefined';const cfg=browserResources({cores:navigator.hardwareConcurrency,memoryGiB:navigator.deviceMemory,isolated:multi});pool=new BrowserEnginePool({threads:cfg.threads,create:(threads)=>new BrowserEngine({factory:()=>new Worker(`/engine/stockfish-19-lite${threads>1?'':'-single'}.js`),threads,hash:cfg.hash,initTimeout:60000})});}return pool;}
export async function analyzeBrowser(fen,ms,signal,history=null){
 const fields=fen.split(' '),squares=expand(fields[0]);structural(squares);validateRights(squares,fields[2]);const chess=history===null?new Chess(fen):trackedPosition(history,fen);
 const other=chess.turn()==='w'?'b':'w',king=chess.board().flat().find(p=>p?.type==='k'&&p.color===other);if(chess.isAttacked(king.square,chess.turn()))throw Error('The side not to move is in check.');
 if(!chess.moves().length)return {terminal:chess.isCheckmate()?'Checkmate':'Stalemate'};if(chess.isInsufficientMaterial())return {terminal:'Draw — insufficient material'};if(history!==null){const draw=drawStatus(chess);if(draw.automatic)return {terminal:draw.automatic};}
 const result=await getEngine().analyze(chess.fen(),ms,signal,history);const toMove=u=>({from:u.slice(0,2),to:u.slice(2,4),...(u[4]?{promotion:u[4]}:{})});const move=chess.move(toMove(result.bestmove)),pv=[],replay=new Chess(fen);for(const u of result.info?.pv??[]){try{pv.push(replay.move(toMove(u)).san);}catch{break;}}
 return {move,pv,info:result.info,engine:result.engine,search:result.search};
}
