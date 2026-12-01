export function parseInfo(line){
 if(!line.startsWith('info ') || !line.includes(' pv ') || /\b(?:lowerbound|upperbound)\b/.test(line)) return null;
 const score=line.match(/\bscore (cp|mate) (-?\d+)/), depth=line.match(/\bdepth (\d+)/), pv=line.match(/\bpv (.+)$/);
 if(!score||!depth||!pv) return null;
 const moves=pv[1].trim().split(/\s+/);if(moves.some(m=>!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))return null;
 const stats={};for(const key of ['nodes','nps','hashfull','time']){const m=line.match(new RegExp(`\\b${key} (\\d+)`));if(m&&Number.isSafeInteger(Number(m[1])))stats[key]=Number(m[1]);}
 return {kind:score[1],value:Number(score[2]),depth:Number(depth[1]),pv:moves,...stats};
}
export function selectInfo(records,bestmove){return records.filter(x=>x.pv[0]===bestmove).reduce((a,b)=>!a||b.depth>=a.depth?b:a,null);}
