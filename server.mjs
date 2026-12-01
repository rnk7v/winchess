import {securityHeaders} from './lib/security-headers.mjs';
import express from 'express';
import {Chess} from 'chess.js';
import {analyze,warmEngine,closeEngine,engineResources} from './lib/engine.mjs';
import {expand,structural,validateRights} from './lib/position.mjs';
import {trackedPosition,drawStatus} from './lib/tracker.mjs';
import {validBudget} from './lib/search-policy.mjs';
import {fileURLToPath} from 'node:url';
const app=express(), port=Number(process.env.PORT||4180); let active=0;
app.disable('x-powered-by');
app.use((req,res,next)=>{for(const [key,value] of Object.entries(securityHeaders))res.setHeader(key,value);if(req.headers.host!==`127.0.0.1:${port}`&&req.headers.host!==`localhost:${port}`)return res.sendStatus(403);next();});
app.use(express.json({limit:'16kb'}));
app.post('/api/analyze',async(req,res)=>{
 if(req.headers.origin&&![`http://127.0.0.1:${port}`,`http://localhost:${port}`].includes(req.headers.origin))return res.sendStatus(403);
 const {fen,ms,history=null}=req.body??{};if(typeof fen!=='string'||fen.length>120||!/^[prnbqkPRNBQK1-8/]+ [wb] (?:-|K?Q?k?q?) (?:-|[a-h][36]) \d+ \d+$/.test(fen)||!validBudget(ms))return res.status(400).json({error:'Invalid analysis input.'});
 let chess;
 try{
  const fields=fen.split(" ");const squares=expand(fields[0]);structural(squares);validateRights(squares,fields[2]);chess=history===null?new Chess(fen):trackedPosition(history,fen);const board=chess.board().flat().filter(Boolean);
  for(const color of ['w','b']){const pieces=board.filter(p=>p.color===color);if(pieces.length>16||pieces.filter(p=>p.type==='p').length>8)throw Error('Too many pieces for '+color);}
  const other=chess.turn()==='w'?'b':'w',king=board.find(p=>p.type==='k'&&p.color===other);if(chess.isAttacked(king.square,chess.turn()))throw Error('The side not to move is in check. Check turn and pieces.');
  if(!chess.moves().length)return res.json({terminal:chess.isCheckmate()?'Checkmate':'Stalemate'});
  if(chess.isInsufficientMaterial())return res.json({terminal:'Draw — insufficient material'});
  if(history!==null){const draw=drawStatus(chess);if(draw.automatic)return res.json({terminal:draw.automatic});}
 }catch(e){return res.status(400).json({error:e.message});}
 if(active>=2)return res.status(429).json({error:'Engine busy. Try again.'});
 active++;const controller=new AbortController();res.on('close',()=>controller.abort());
 try{
  const result=await analyze(chess.fen(),ms,controller.signal,history);
  const u=result.bestmove;const move=chess.move({from:u.slice(0,2),to:u.slice(2,4),...(u.length===5?{promotion:u[4]}:{})});
  const pv=[];const replay=new Chess(fen);for(const uci of result.info?.pv??[]){try{pv.push(replay.move({from:uci.slice(0,2),to:uci.slice(2,4),...(uci.length===5?{promotion:uci[4]}:{})}).san);}catch{break;}}
  if(!res.destroyed)res.json({move,info:result.info,pv,engine:result.engine,search:result.search});
 }catch(e){if(!res.destroyed)res.status(500).json({error:e.message});}finally{active--;}
});
app.use(express.static(fileURLToPath(new URL('./dist',import.meta.url))));
const server=app.listen(port,'127.0.0.1',()=>{console.log(`WinChess v2.0.0-rc.3 — http://127.0.0.1:${port}`);warmEngine().then(()=>console.log('Stockfish warm and ready',engineResources())).catch(e=>console.warn('Stockfish warmup failed:',e.message));}).on('error',e=>{closeEngine();console.error('WinChess could not listen:',e.message);process.exitCode=1;});
for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>{closeEngine();server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),2000).unref();});
