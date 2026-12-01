// Agreement across transformed inputs is corroboration, not independent model evidence.
// Thresholds are intentionally conservative and are not calibrated probabilities.
export const VERIFY_POLICY=Object.freeze({min:0.75,mean:0.92,required:2});
export function verifyScans(candidates,policy=VERIFY_POLICY){
 const scans=candidates.filter(c=>c&&typeof c.placement==='string');
 if(!scans.length)return null;
 const valid=scans.filter(c=>c.valid);
 const strong=c=>c.reliable===true&&Number.isFinite(c.minConfidence)&&Number.isFinite(c.meanConfidence)&&c.minConfidence>=policy.min&&c.meanConfidence>=policy.mean;
 const groups=new Map();
 for(const c of valid){const list=groups.get(c.placement)??[];list.push(c);groups.set(c.placement,list);}
 const ranked=[...groups.values()].sort((a,b)=>new Set(b.filter(strong).map(c=>c.variant)).size-new Set(a.filter(strong).map(c=>c.variant)).size||b.length-a.length);
 const bestGroup=ranked[0]??[];
 const best=[...(bestGroup.length?bestGroup:scans)].sort((a,b)=>Number(strong(b))-Number(strong(a))||(b.minConfidence??0)-(a.minConfidence??0)||(b.meanConfidence??0)-(a.meanConfidence??0))[0];
 const votes=new Set(bestGroup.filter(c=>strong(c)&&typeof c.variant==='string'&&c.variant).map(c=>c.variant)).size;
 const conflicting=groups.size>1;
 const auto=best.valid&&votes>=policy.required&&!conflicting;
 return {...best,auto,conflicting,votes,attempts:scans.length,reason:auto?'agreement':conflicting?'disagreement':best.valid?'insufficient-confirmation':'invalid'};
}
