import test from 'node:test';
import assert from 'node:assert/strict';
import {StabilityMonitor,DEFAULT_POLICY,validBudget} from '../lib/search-policy.mjs';
const legacy={maxMs:4500,minMs:700,minDepth:18,window:4,maxSwing:18};
const info=(depth,value=30,move='e2e4',kind='cp')=>({depth,value,kind,pv:[move]});
function push(m,depths,ms=800){return depths.map(d=>m.observe(info(d),ms));}
test('adaptive budgets and fixed budget allowlist',()=>{for(const v of ['adaptive',700,1800,4500,8000,12000,30000])assert.equal(validBudget(v),true);for(const v of [0,NaN,Infinity,'700',undefined,null,{},4501])assert.equal(validBudget(v),false);});
test('four consecutive completed iterations required at depth 18 or above',()=>{const m=new StabilityMonitor(legacy);assert.deepEqual(push(m,[15,16,17,18]),[false,false,false,true]);assert.equal(m.observe(info(19),900),false);});
test('minimum wall time and depth respected',()=>{const a=new StabilityMonitor(legacy);assert.deepEqual(push(a,[15,16,17,18],699),[false,false,false,false]);assert.equal(a.observe(info(19),700),true);const b=new StabilityMonitor(legacy);assert.deepEqual(push(b,[12,13,14,15]),[false,false,false,false]);});
test('a different move restarts the stability window',()=>{const m=new StabilityMonitor(legacy);push(m,[15,16,17]);assert.equal(m.observe(info(18,30,'d2d4'),800),false);assert.equal(m.samples.length,1);});
test('score volatility keeps the engine searching',()=>{const m=new StabilityMonitor(legacy);[30,100,-20,30].forEach((v,i)=>assert.equal(m.observe(info(15+i,v),800),false));});
test('duplicate and out-of-order depth cannot create stability',()=>{const m=new StabilityMonitor(legacy);assert.deepEqual(push(m,[18,18,18,17,18,18]),[false,false,false,false,false,false]);assert.equal(m.samples.length,1);});
test('skipped depth resets stability',()=>{const m=new StabilityMonitor(legacy);push(m,[15,16,17]);assert.equal(m.observe(info(19),800),false);assert.equal(m.samples.length,1);});
test('same-depth score revision resets stability',()=>{const m=new StabilityMonitor(legacy);push(m,[15,16,17]);assert.equal(m.observe(info(17,60),800),false);assert.equal(m.samples.length,1);assert.equal(m.observe(info(18,60),800),false);});
test('bound resets stability and old bound does not',()=>{const m=new StabilityMonitor(legacy);push(m,[15,16,17]);m.bound(16);assert.equal(m.samples.length,3);m.bound(18);assert.equal(m.samples.length,0);assert.equal(m.observe(info(18),800),false);});
test('winning mate may stop only if mate distance stays stable',()=>{const a=new StabilityMonitor(legacy),b=new StabilityMonitor(legacy);for(let d=15;d<18;d++){a.observe(info(d,3,'e2e4','mate'),800);b.observe(info(d,3,'e2e4','mate'),800);}assert.equal(a.observe(info(18,3,'e2e4','mate'),800),true);assert.equal(b.observe(info(18,2,'e2e4','mate'),800),false);});
test('losing mate does not trigger early stop',()=>{const m=new StabilityMonitor(legacy);for(let d=15;d<=20;d++)assert.equal(m.observe(info(d,-3,'e2e4','mate'),800),false);});
test('policy does not change during a search',()=>assert.equal(Object.isFrozen(DEFAULT_POLICY),true));

test('quality policy requires five depths through 23, 2500ms and tight score stability',()=>{const m=new StabilityMonitor();for(let d=19;d<=23;d++)assert.equal(m.observe(info(d),2499),false);assert.equal(m.observe(info(24),2500),true);assert.equal(DEFAULT_POLICY.maxMs,12000);});
test('quality policy rejects score swing above 10cp',()=>{const m=new StabilityMonitor();for(let d=19;d<=23;d++)assert.equal(m.observe(info(d,d===21?41:30),3000),false);});
