import {cacheable} from './cache-policy.mjs';
import {parseInfo,selectInfo} from './uci.mjs';
import {validBudget,DEFAULT_POLICY,StabilityMonitor} from './search-policy.mjs';
const MOVE=/^[a-h][1-8][a-h][1-8][qrbn]?$/;
export class BrowserEngine {
 constructor({factory,threads=1,hash=64,initTimeout=120000,cacheSize=32}={}){Object.assign(this,{factory,threads,hash,initTimeout,cacheSize});this.tail=Promise.resolve();this.worker=null;this.cache=new Map();this.closed=false;this.pending=0;}
 enqueue(fn){const task=this.tail.then(fn);this.tail=task.catch(()=>{});return task;}
 dispose(w,error){if(!w||w.dead)return;w.dead=true;if(this.worker===w)this.worker=null;w.raw.terminate();w.fail?.(error);}
 exchange(w,commands,read,timeout,signal){return new Promise((resolve,reject)=>{
  if(w.dead){reject(Error('Engine unavailable'));return;}
  let finished=false,timer;
  const finish=(error,result)=>{if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);w.fail=null;w.read=null;error?reject(error):resolve(result);};
  const abort=()=>this.dispose(w,new DOMException('Analysis cancelled','AbortError'));
  w.fail=e=>finish(e);w.read=line=>{try{const value=read(line);if(value!==undefined)finish(null,value);}catch(e){this.dispose(w,e);}};
  timer=setTimeout(()=>this.dispose(w,Error('Browser engine timed out')),timeout);
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}
  try{for(const command of commands)w.raw.postMessage(command);}catch(e){this.dispose(w,e);}
 });}
 async ready(signal){if(this.closed)throw Error('Engine closed');if(signal?.aborted)throw new DOMException('Cancelled','AbortError');if(this.worker?.ready)return this.worker;
  const raw=this.factory(),w={raw,dead:false,ready:false,read:null,fail:null};this.worker=w;
  raw.onmessage=e=>{if(typeof e.data==='string')for(const line of e.data.split(/\r?\n/))w.read?.(line.trim());};
  raw.onerror=e=>this.dispose(w,Error(e.message||'Browser engine failed to load'));
  raw.onmessageerror=()=>this.dispose(w,Error('Browser engine message failed'));
  await this.exchange(w,['uci'],s=>s==='uciok'?true:undefined,this.initTimeout,signal);
  await this.exchange(w,[`setoption name Threads value ${this.threads}`,`setoption name Hash value ${this.hash}`,'isready'],s=>s==='readyok'?true:undefined,this.initTimeout,signal);
  w.ready=true;return w;
 }
 warm(signal){return this.enqueue(()=>this.ready(signal));}
 analyze(fen,ms,signal,history=null){if(this.closed)return Promise.reject(Error('Engine closed'));if(this.pending>=2)return Promise.reject(Error('Engine busy'));this.pending++;return this.enqueue(async()=>{
  if(this.closed)throw Error('Engine closed');
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError');if(!validBudget(ms))throw Error('Invalid search budget');
  if(typeof fen!=='string'||fen.includes('\n')||fen.includes('\r')||(history!==null&&(!Array.isArray(history)||history.some(m=>!MOVE.test(m)))))throw Error('Invalid engine position');
  const key=JSON.stringify([fen,ms,history]);const hit=this.cache.get(key);if(hit&&Date.now()-hit.at<300000){this.cache.delete(key);this.cache.set(key,hit);return {...structuredClone(hit.result),engine:{cached:true,elapsedMs:0}};}this.cache.delete(key);
  const begin=performance.now(),w=await this.ready(signal),start=performance.now(),budget=ms==='adaptive'?DEFAULT_POLICY.maxMs:ms,monitor=ms==='adaptive'?new StabilityMonitor():null,records=[];let stopMove=null;
  const result=await this.exchange(w,[history===null?'position fen '+fen:'position startpos'+(history.length?' moves '+history.join(' '):''),'go movetime '+budget],line=>{
   const info=parseInfo(line);if(info){records.push(info);if(records.length>512)records.shift();if(monitor?.observe(info,performance.now()-start)){stopMove=info.pv[0];w.raw.postMessage('stop');}}
   else if(monitor&&/\b(?:lowerbound|upperbound)\b/.test(line)){monitor.bound(Number(line.match(/\bdepth (\d+)/)?.[1]));}
   if(line.startsWith('bestmove ')){const bestmove=line.split(/\s+/)[1];if(!MOVE.test(bestmove))throw Error('Engine returned no legal move');return {bestmove,info:selectInfo(records,bestmove),search:{reason:monitor?(stopMove?(stopMove===bestmove?'stable':'stop-move-changed'):'budget'):'fixed',elapsedMs:Math.round(performance.now()-start),budgetMs:budget}};}
  },budget+15000,signal);
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError');if(cacheable(result)&&this.cacheSize>0)this.cache.set(key,{at:Date.now(),result:structuredClone(result)});while(this.cache.size>this.cacheSize)this.cache.delete(this.cache.keys().next().value);return {...result,engine:{cached:false,elapsedMs:Math.round(performance.now()-begin)}};
 }).finally(()=>this.pending--);}
 close(){this.closed=true;if(this.worker)this.dispose(this.worker,Error('Engine closed'));this.cache.clear();}
}
