import {Chess} from 'chess.js';
import {expand,compress,structural} from './position.mjs';
export const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const MAX_HISTORY=1024;
export const UCI=/^[a-h][1-8][a-h][1-8][qrbn]?$/;
const placement=fen=>fen.split(' ')[0];
const uci=m=>m.from+m.to+(m.promotion||'');
export function replay(history){
 if(!Array.isArray(history)||history.length>MAX_HISTORY||history.some(m=>typeof m!=='string'||!UCI.test(m)))throw Error('Invalid tracked history');
 const game=new Chess();
 for(const m of history)game.move({from:m.slice(0,2),to:m.slice(2,4),...(m[4]?{promotion:m[4]}:{})});
 return game;
}
export function resolveHistory(history,detected,{maxNodes=6000,maxMs=900}={}){
 const start=performance.now(), observed=expand(detected);structural(observed);
 const reversed=[...observed].reverse();const targets=new Set([detected,compress(reversed)]);const targetBoards=[observed,reversed];
 const current=replay(history), base=current.fen();
 if(targets.has(placement(base)))return {kind:'same',history:[...history],fen:base,san:[],rotated:detected!==placement(base),nodes:0};
 if(history.length>=MAX_HISTORY)return {kind:'limit'};
 if(current.isCheckmate()||current.isStalemate()||current.isInsufficientMaterial())return {kind:'unmatched'};
 let nodes=0;const matches=[];
 const add=(path)=>{const last=path.at(-1);if(targets.has(placement(last.after)))matches.push(path);};
 const exceeded=()=>nodes>=maxNodes||performance.now()-start>maxMs;
 const finish=()=>{
  if(matches.length!==1)return {kind:matches.length?'ambiguous':'unmatched',nodes};
  const path=matches[0], next=[...history,...path.map(uci)];if(next.length>MAX_HISTORY)return {kind:'limit'};
  const fen=path.at(-1).after;return {kind:'matched',history:next,fen,san:path.map(m=>m.san),rotated:placement(fen)!==detected,nodes};
 };
 const first=current.moves({verbose:true});
 for(const m of first){if(exceeded())return {kind:'limit',nodes};nodes++;add([m]);}
 if(matches.length)return finish();
 for(const m of first){
  if(exceeded())return {kind:'limit',nodes};
  // The first mover's piece must either remain at its destination or be captured there by the second mover.
  const i=(8-Number(m.to[1]))*8+m.to.charCodeAt(0)-97;
  if(!(m.piece==='p'&&Math.abs(Number(m.from[1])-Number(m.to[1]))===2)&&!targetBoards.some(t=>t[i]!=='.'))continue;
  const next=new Chess(m.after);
  for(const n of next.moves({verbose:true})){if(exceeded())return {kind:'limit',nodes};nodes++;add([m,n]);if(matches.length>1)return {kind:'ambiguous',nodes};}
 }
 return finish();
}
// Recover a takeback only when one earlier legal prefix matches exactly.
// Repeated layouts are ambiguous: do not invent castling or repetition history.
export function rewindHistory(history,detected){
 const game=replay(history);let match=null;
 for(let n=history.length-1;n>0;n--){
  game.undo();
  if(placement(game.fen())!==detected)continue;
  if(match)return {kind:'ambiguous'};
  match={kind:'rewound',history:history.slice(0,n),fen:game.fen()};
 }
 return match??{kind:'unmatched'};
}
export function trackedPosition(history,fen){const game=replay(history);if(game.fen()!==fen)throw Error('Tracked history and FEN disagree.');return game;}
export function drawStatus(game){
 const seen=game.history({verbose:true}).map(m=>m.before.split(' ').slice(0,4).join(' '));
 const key=game.fen().split(' ').slice(0,4).join(' '), occurrences=1+seen.filter(x=>x===key).length;
 const half=Number(game.fen().split(' ')[4]);
 return {automatic:occurrences>=5?'Draw — fivefold repetition':half>=150?'Draw — 75-move rule':null,claim:occurrences>=3?'Threefold repetition: draw may be claimed.':half>=100?'50-move rule: draw may be claimed.':null};
}
