import {trackedPosition} from '../lib/tracker.mjs';
import {validBudget} from '../lib/search-policy.mjs';
import {BrowserEngine} from '../lib/browser-engine.mjs';
import {expand,structural,validateRights} from '../lib/position.mjs';
const engine=new BrowserEngine({factory:()=>new Worker(chrome.runtime.getURL('stockfish/stockfish-19-lite-single.js')),threads:1,hash:64,initTimeout:60000});
const jobs=new Map(),latest=new Map();
let tail=Promise.resolve();
function cancel(key,id){const job=jobs.get(key);if(job&&job.id<=id){job.controller.abort();jobs.delete(key);}}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 if(m?.target!=='engine'||sender.id!==chrome.runtime.id||sender.tab||!Number.isInteger(m.tab)||typeof m.session!=='string'||!Number.isSafeInteger(m.id))return false;
 const key=m.tab+':'+m.session;
 if(!['analyze','cancel'].includes(m.kind))return false;
 const known=latest.get(key);
 if(known&&(m.id<known.id||(m.id===known.id&&(known.kind==='cancel'||m.kind==='analyze')))){reply({cancelled:true});return false;}
 latest.set(key,{id:m.id,kind:m.kind});if(latest.size>256)latest.delete(latest.keys().next().value);
 if(m.kind==='cancel'){cancel(key,m.id);reply({ok:true});return false;}
 if(m.kind!=='analyze')return false;
 cancel(key,m.id);
 const controller=new AbortController(),job={id:m.id,controller};jobs.set(key,job);
 const run=async()=>{
  if(controller.signal.aborted)return {cancelled:true};
  try{
   if(typeof m.fen!=='string'||m.fen.length>120||!/^([prnbqkPRNBQK1-8/]+) [wb] (?:-|K?Q?k?q?) (?:-|[a-h][36]) \d+ \d+$/.test(m.fen)||!validBudget(m.budget)||!Array.isArray(m.history))throw Error('Invalid request');
   const fields=m.fen.split(' '),board=expand(fields[0]);structural(board);validateRights(board,fields[2]);const game=trackedPosition(m.history,m.fen);
   const other=game.turn()==='w'?'b':'w',king=game.board().flat().find(p=>p?.type==='k'&&p.color===other);
   if(game.isAttacked(king.square,game.turn()))throw Error('Invalid side to move');
   if(game.isGameOver())return {terminal:true};
   const result=await engine.analyze(game.fen(),m.budget,controller.signal,m.history);
   if(controller.signal.aborted)return {cancelled:true};
   const u=result.bestmove,move=game.move({from:u.slice(0,2),to:u.slice(2,4),...(u[4]?{promotion:u[4]}:{})});
   return {fen:m.fen,move:{from:move.from,to:move.to,san:move.san,promotion:move.promotion},depth:result.info?.depth??null};
  }catch(e){return controller.signal.aborted?{cancelled:true}:{error:e.message};}
 };
 const task=tail.then(run);tail=task.catch(()=>{});
 task.then(reply,e=>reply({error:e.message})).finally(()=>{if(jobs.get(key)===job)jobs.delete(key);});
 return true;
});
