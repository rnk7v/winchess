import test from 'node:test';import assert from 'node:assert/strict';import {median,sampleFlags,summarize} from '../benchmarks/benchmark-diagnostics.mjs';
test('median handles even, odd, empty and missing samples',()=>{assert.equal(median([3,1,2]),2);assert.equal(median([1,4]),2.5);assert.equal(median([null,undefined,NaN]),null);});
test('depth-three outlier is visibly flagged',()=>assert.deepEqual(sampleFlags({ms:4500,depth:3,nodes:345,engineMs:1,elapsed:4501}),['very shallow','short engine-reported time']));
test('normal search not flagged',()=>assert.deepEqual(sampleFlags({ms:4500,depth:26,nodes:3130558,engineMs:4490,elapsed:4501}),[]));
test('missing telemetry distinct from numeric zero',()=>assert.ok(sampleFlags({ms:1800,depth:null,nodes:null,engineMs:null}).includes('missing telemetry')));
test('flagged sample retained in denominator but not median',()=>{const base={name:'opening',ms:4500,threads:2,hash:128};const r=summarize([{...base,depth:3,flags:['very shallow']},{...base,depth:22,flags:[]},{...base,depth:24,flags:[]}])[0];assert.equal(r.samples,3);assert.equal(r.flagged,1);assert.equal(r.depth,23);});
