// Compare exact root-side Stockfish scores only. Never convert mate to centipawns.
export function compareScores(reference,candidate){
 if(!reference||!candidate||!Number.isFinite(reference.value)||!Number.isFinite(candidate.value))return {type:'unavailable'};
 if(reference.kind==='cp'&&candidate.kind==='cp')return {type:'cp',delta:reference.value-candidate.value};
 if(!['cp','mate'].includes(reference.kind)||!['cp','mate'].includes(candidate.kind))return {type:'unavailable'};
 if(reference.kind==='mate'&&candidate.kind==='mate'){
  if(Math.sign(reference.value)!==Math.sign(candidate.value))return {type:'mate-outcome',worse:candidate.value<reference.value};
  return {type:'mate-distance',delta:Math.abs(candidate.value)-Math.abs(reference.value),winning:reference.value>0};
 }
 return {type:'mate-outcome',worse:reference.kind==='mate'?reference.value>0:candidate.value<0};
}
