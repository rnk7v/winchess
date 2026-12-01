import {cacheable} from './cache-policy.mjs';
import {getNativeResources} from './native-resources.mjs';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {ADAPTIVE,DEFAULT_POLICY,StabilityMonitor} from './search-policy.mjs';
import {parseInfo,selectInfo} from './uci.mjs';
export {parseInfo,selectInfo} from './uci.mjs';
// Single serialized UCI worker; never send a second position while a search is active.
export class Engine {
 constructor({command='stockfish',args=[],threads=2,hash=128,cacheSize=64,ttl=300000,initTimeout=6000,adaptivePolicy=DEFAULT_POLICY}={}){
  Object.assign(this,{command,args,threads,hash,cacheSize,ttl,initTimeout,adaptivePolicy});
  this.worker=null;this.tail=Promise.resolve();this.cache=new Map();this.closed=false;
  this.stats={starts:0,searches:0,hits:0,restarts:0};this.pending=0;
 }
 enqueue(fn){const task=this.tail.then(fn);this.tail=task.catch(()=>{});return task;}
 dispose(w,error){if(!w||w.dead)return;w.dead=true;if(this.worker===w)this.worker=null;const fail=w.fail;w.fail=null;w.line=null;w.rl.close();w.child.kill('SIGKILL');if(fail)fail(error);}
 create(){
  const child=spawn(this.command,this.args,{stdio:['pipe','pipe','ignore']});
  const w={child,rl:createInterface({input:child.stdout}),dead:false,line:null,fail:null,ready:false};
  this.worker=w;this.stats.starts++;if(this.stats.starts>1)this.stats.restarts++;
  const fail=e=>this.dispose(w,e);child.on('error',fail);child.stdin.on('error',fail);child.stdout.on('error',fail);child.on('exit',()=>fail(Error('Stockfish exited early')));
  w.rl.on('line',line=>w.line?.(line.trim()));return w;
 }
 exchange(w,commands,onLine,timeout,signal){return new Promise((resolve,reject)=>{
  let done=false;let timer;
  const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);w.fail=null;w.line=null;err?reject(err):resolve(value);};
  const abort=()=>this.dispose(w,Error('Analysis cancelled'));
  if(w.dead){reject(Error('Stockfish unavailable'));return;}
  w.fail=e=>finish(e);w.line=line=>{try{const result=onLine(line);if(result!==undefined)finish(null,result);}catch(e){this.dispose(w,e);}};
  timer=setTimeout(()=>this.dispose(w,Error('Stockfish timed out')),timeout);
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}
  try{w.child.stdin.write(commands.join('\n')+'\n');}catch(e){this.dispose(w,e);}
 });}
 async ready(signal){
  if(this.closed)throw Error('Engine closed');if(signal?.aborted)throw Error('Analysis cancelled');
  if(this.worker?.ready)return this.worker;
  const w=this.create();
  await this.exchange(w,['uci'],line=>line==='uciok'?true:undefined,this.initTimeout,signal);
  await this.exchange(w,[`setoption name Threads value ${this.threads}`,`setoption name Hash value ${this.hash}`,'isready'],line=>line==='readyok'?true:undefined,this.initTimeout,signal);
  w.ready=true;return w;
 }
 warm(){return this.enqueue(()=>this.ready());}
 analyze(fen,ms,signal,history=null,rootMoves=null){
  if(rootMoves!==null&&(!Array.isArray(rootMoves)||rootMoves.length<1||rootMoves.length>218||rootMoves.some(m=>typeof m!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))))return Promise.reject(Error('Invalid root moves'));
  if(rootMoves!==null)rootMoves=[...new Set(rootMoves)];
  if(this.closed)return Promise.reject(Error('Engine closed'));
  if(this.pending>=2)return Promise.reject(Error('Engine busy'));
  this.pending++;
  const key=JSON.stringify([fen,ms,history,rootMoves]);
  return this.enqueue(async()=>{
   if(this.closed)throw Error('Engine closed');if(signal?.aborted)throw Error('Analysis cancelled');
   const begin=performance.now();const entry=this.cache.get(key);
   if(entry&&Date.now()-entry.at<this.ttl){this.cache.delete(key);this.cache.set(key,entry);this.stats.hits++;return {...structuredClone(entry.result),engine:{cached:true,elapsedMs:Math.round(performance.now()-begin)}};}
   this.cache.delete(key);
   const w=await this.ready(signal);const records=new Map();this.stats.searches++;
   const adaptive=ms===ADAPTIVE,budget=adaptive?this.adaptivePolicy.maxMs:ms;
   const monitor=adaptive?new StabilityMonitor(this.adaptivePolicy):null;
   let stopMove=null;const started=performance.now();
   const result=await this.exchange(w,[history===null?'position fen '+fen:'position startpos'+(history.length?' moves '+history.join(' '):''),'go movetime '+budget+(rootMoves?' searchmoves '+rootMoves.join(' '):'')],line=>{
    const info=parseInfo(line);
    if(info){
     const k=info.pv[0],old=records.get(k);if(!old||info.depth>=old.depth)records.set(k,info);
     if(monitor?.observe(info,performance.now()-started)){
      stopMove=k;w.child.stdin.write('stop\n');
     }
    }else if(monitor&&line.startsWith('info ')&&/\b(?:lowerbound|upperbound)\b/.test(line)){
     const depth=line.match(/\bdepth (\d+)/);if(depth)monitor.bound(Number(depth[1]));
    }
    if(line.startsWith('bestmove ')){const bestmove=line.split(/\s+/)[1];if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(bestmove))throw Error('Stockfish returned no legal move');if(rootMoves&&!rootMoves.includes(bestmove))throw Error('Stockfish returned move outside requested roots');return {bestmove,info:records.get(bestmove)??null,search:{mode:adaptive?'adaptive':'fixed',budgetMs:budget,elapsedMs:Math.round(performance.now()-started),reason:stopMove?(stopMove===bestmove?'stable':'stop-move-changed'):adaptive?'budget':'fixed'}};}
   },budget+4000,signal);
   if(cacheable(result)&&this.cacheSize>0){this.cache.set(key,{at:Date.now(),result:structuredClone(result)});while(this.cache.size>this.cacheSize)this.cache.delete(this.cache.keys().next().value);}
   return {...result,engine:{cached:false,elapsedMs:Math.round(performance.now()-begin)}};
  }).finally(()=>this.pending--);
 }
 close(){this.closed=true;this.cache.clear();this.dispose(this.worker,Error('Engine closed'));}
}
const engine=new Engine(getNativeResources());
export const engineResources=()=>({threads:engine.threads,hash:engine.hash});
export const analyze=(...args)=>engine.analyze(...args);
export const warmEngine=()=>engine.warm();
export const closeEngine=()=>engine.close();
