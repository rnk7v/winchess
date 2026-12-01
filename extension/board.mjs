import {compress,structural} from '../lib/position.mjs';
import {squareCenter} from '../lib/training-session.mjs';
export function isBotPage(value){
 try{const u=new URL(value);return u.protocol==='https:'&&['www.chess.com','chess.com'].includes(u.hostname)&&!u.port&&!u.username&&!u.password&&/^\/play\/computer(?:\/[A-Za-z0-9][A-Za-z0-9_.-]{0,127})?\/?$/.test(u.pathname);}catch{return false;}
}
export function parsePiece(classes){
 const list=Array.from(classes),kind=list.filter(c=>/^[wb][prnbqk]$/.test(c)),square=list.filter(c=>/^square-[1-8][1-8]$/.test(c));
 if(!list.includes('piece')||kind.length!==1||square.length!==1)return null;
 const [color,type]=kind[0],file=Number(square[0][7]),rank=Number(square[0][8]);
 return {square:'abcdefgh'[file-1]+rank,piece:color==='w'?type.toUpperCase():type};
}
export function placementFromPieces(pieces){
 const board=Array(64).fill('.');
 for(const p of pieces){
  if(!p||!/^[a-h][1-8]$/.test(p.square)||!/^[prnbqkPRNBQK]$/.test(p.piece))throw Error('Invalid piece');
  const i=(8-Number(p.square[1]))*8+p.square.charCodeAt(0)-97;
  if(board[i]!=='.')throw Error('Duplicate square');
  board[i]=p.piece;
 }
 structural(board);return compress(board);
}
export function alignedPerspective(pieces,rect,tolerance=.28){
 if(!rect||!Number.isFinite(rect.left)||!Number.isFinite(rect.top)||!Number.isFinite(rect.width)||!Number.isFinite(rect.height)||rect.width<120||rect.height<120||Math.abs(rect.width/rect.height-1)>.02||pieces.length<2)return null;
 const matches=[false,true].filter(black=>pieces.every(p=>{
  const [x,y]=squareCenter(p.square,black),actualX=(p.x-rect.left)*8/rect.width,actualY=(p.y-rect.top)*8/rect.height;
  return Number.isFinite(actualX)&&Number.isFinite(actualY)&&Math.abs(x-actualX)<=tolerance&&Math.abs(y-actualY)<=tolerance;
 }));
 return matches.length===1?(matches[0]?'black':'white'):null;
}
