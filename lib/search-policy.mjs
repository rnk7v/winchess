// A conservative early-stop heuristic, not a proof of chess optimality.
export const ADAPTIVE = 'adaptive';
export const FIXED_BUDGETS = Object.freeze([700,1800,4500,8000,12000,30000]);
export const DEFAULT_POLICY = Object.freeze({maxMs:12000,minMs:2500,minDepth:23,window:5,maxSwing:10});
export const validBudget = value => value===ADAPTIVE || FIXED_BUDGETS.includes(value);
export class StabilityMonitor {
 constructor(policy=DEFAULT_POLICY){this.policy=policy;this.samples=[];this.lastDepth=-1;this.stopped=false;}
 // Aspiration-window failures are evidence of uncertainty, not exact scores.
 bound(depth){if(!this.stopped&&Number.isInteger(depth)&&depth>=this.lastDepth){this.samples=[];this.lastDepth=depth;}}
 observe(info,elapsed){
  if(this.stopped||!info||!info.pv?.length||!Number.isFinite(info.value)||!Number.isInteger(info.depth)||info.depth<this.lastDepth)return false;
  const p=this.policy, prev=this.samples.at(-1);
  const sample={depth:info.depth,move:info.pv[0],kind:info.kind,value:info.value};
  if(!prev||sample.depth>prev.depth+1||sample.move!==prev.move||sample.kind!==prev.kind){this.samples=[sample];}
  else if(sample.depth===prev.depth){
   if(sample.value!==prev.value)this.samples=[sample];
  }else{this.samples.push(sample);if(this.samples.length>p.window)this.samples.shift();}
  this.lastDepth=sample.depth;
  if(elapsed<p.minMs||sample.depth<p.minDepth||this.samples.length<p.window)return false;
  const values=this.samples.map(x=>x.value);
  // Do not stop early on losing mate scores. For a winning mate, require identical distance.
  const stable=sample.kind==='cp'?Math.max(...values)-Math.min(...values)<=p.maxSwing:sample.kind==='mate'&&sample.value>0&&values.every(v=>v===sample.value);
  if(stable){this.stopped=true;return true;}
  return false;
 }
}
