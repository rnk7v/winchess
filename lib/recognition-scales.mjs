// Keep alternate inputs genuinely separated even when the 3200px cap applies.
// Different resamplings still use one model; this is corroboration, not proof.
export function alternateScales(width,height){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid image dimensions');
 const max=Math.max(width,height),cap=Math.min(1.4,3200/max);
 // At most two passes, at least 25% separation between their scale factors.
 return [Math.min(.8,cap*.72),cap].filter(r=>Math.abs(r-1)>=.12);
}
