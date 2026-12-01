// Conservative defaults, not measured optimal settings. Memory inputs in GiB.
const safe=(n,fallback)=>Number.isFinite(n)&&n>0?n:fallback;
export function nativeResources({cores,freeGiB,totalGiB}={}){
 const c=Math.floor(safe(cores,2)),free=safe(freeGiB,1);
 const threads=Math.max(1,Math.min(2,c>2?c-1:c,free<0.75?1:2));
 const hash=free<0.75?32:64;
 return {threads,hash};
}
export function browserResources({cores,memoryGiB,isolated}={}){
 const c=Math.floor(safe(cores,1)),mem=safe(memoryGiB,4);
 const threads=isolated?Math.max(1,Math.min(mem<4?2:4,c>2?c-1:c)):1;
 return {threads,hash:mem<4?32:mem<8?64:128};
}
export function overrideResources(base,env={}){
 const pick=(key,def,max)=>{if(env[key]===undefined)return def;const v=String(env[key]);if(!/^\d+$/.test(v)||+v<1||+v>max)throw Error(`${key} must be an integer from 1 to ${max}`);return +v;};
 return {threads:pick('CHESSSCAN_THREADS',base.threads,16),hash:pick('CHESSSCAN_HASH',base.hash,1024)};
}
