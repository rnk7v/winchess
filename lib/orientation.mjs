import {expand,compress} from './position.mjs';
import {VERIFY_POLICY} from './verification.mjs';

export const PREF_KEY='winchess.preferences.v1';
export const DEFAULTS=Object.freeze({view:'auto',source:'auto',turn:'w',search:'4500'});
const modes=['auto','white','black'];
const searches=['adaptive','700','1800','4500','8000','12000','30000'];

export function preferences(raw){
 const p=raw&&typeof raw==='object'?raw:{};
 return {view:modes.includes(p.view)?p.view:DEFAULTS.view,source:modes.includes(p.source)?p.source:DEFAULTS.source,turn:['w','b'].includes(p.turn)?p.turn:DEFAULTS.turn,search:searches.includes(p.search)?p.search:DEFAULTS.search};
}
export function loadPreferences(storage){try{return preferences(JSON.parse(storage.getItem(PREF_KEY)));}catch{return preferences(null);}}
export function savePreferences(storage,p){try{storage.setItem(PREF_KEY,JSON.stringify(preferences(p)));}catch{}}
export function viewSide(view,source){return view==='auto'?(source==='black'?'black':'white'):view;}
export function canonicalIndex(i,side){return side==='black'?63-i:i;}
export function arrowPoint(square,side){
 const i=(8-Number(square[1]))*8+square.charCodeAt(0)-97;
 const d=canonicalIndex(i,side);
 return [d%8+.5,Math.floor(d/8)+.5];
}
export function pawnSignal(board){
 const ranks={P:[],p:[]};
 board.forEach((p,i)=>{if(p==='P'||p==='p')ranks[p].push(8-Math.floor(i/8));});
 if(!ranks.P.length||!ranks.p.length)return 0;
 const avg=a=>a.reduce((s,n)=>s+n,0)/a.length;
 return avg(ranks.p)-avg(ranks.P);
}
// Source orientation determines canonical FEN. Display orientation never does.
export function orientPlacement(raw,source,legalTurns,remembered=null){
 const board=expand(raw),reverse=compress([...board].reverse());
 const check=p=>{try{return legalTurns(p);}catch{return [];}};
 const w={placement:raw,orientation:'white',turns:check(raw)};
 const b={placement:reverse,orientation:'black',turns:check(reverse)};
 if(source==='white'||source==='black')return {...(source==='white'?w:b),uncertain:false};
 if(Boolean(w.turns.length)!==Boolean(b.turns.length))return {...(w.turns.length?w:b),uncertain:false};
 const signal=pawnSignal(board);
 // Sparse or advanced pawns are weak evidence; kings can also wander in endgames.
 const enoughPawns=['P','p'].every(p=>board.filter(x=>x===p).length>=3);
 const strong=enoughPawns&&Math.abs(signal)>=2.5;
 if(!strong&&w.turns.length&&b.turns.length&&(remembered==='white'||remembered==='black')){
  return {...(remembered==='black'?b:w),uncertain:true,assumed:true};
 }
 return {...(signal<0?b:w),uncertain:!strong};
}

// Learn only from independently transformed, high-confidence agreeing scans.
// An assumed orientation must never become new evidence for itself.
export function rememberOrientation(previous,best,candidates){
 if(!best?.auto||best.conflicting||best.uncertain||best.assumed||!['white','black'].includes(best.orientation))return previous;
 const evidence=candidates.filter(c=>c.valid&&c.reliable===true&&!c.uncertain&&!c.assumed&&c.placement===best.placement&&c.orientation===best.orientation&&c.minConfidence>=VERIFY_POLICY.min&&c.meanConfidence>=VERIFY_POLICY.mean&&!String(c.variant).startsWith('region:')&&typeof c.variant==='string'&&c.variant);
 return new Set(evidence.map(c=>c.variant)).size>=VERIFY_POLICY.required?best.orientation:previous;
}
