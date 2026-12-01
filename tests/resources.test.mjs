import test from 'node:test';import assert from 'node:assert/strict';import {nativeResources,browserResources,overrideResources} from '../lib/resources.mjs';
test('native reserves capacity and caps threads/hash',()=>assert.deepEqual(nativeResources({cores:8,freeGiB:5,totalGiB:8}),{threads:2,hash:64}));
test('native constrained memory',()=>assert.deepEqual(nativeResources({cores:8,freeGiB:.5,totalGiB:8}),{threads:1,hash:32}));
test('native handles missing telemetry',()=>assert.deepEqual(nativeResources({cores:NaN,freeGiB:0}),{threads:2,hash:64}));
test('browser isolation required',()=>assert.deepEqual(browserResources({cores:16,memoryGiB:8,isolated:false}),{threads:1,hash:128}));
test('browser caps resource use',()=>assert.deepEqual(browserResources({cores:32,memoryGiB:2,isolated:true}),{threads:2,hash:32}));
test('browser missing memory uses conservative default',()=>assert.deepEqual(browserResources({cores:8,isolated:true}),{threads:4,hash:64}));
test('validated native overrides',()=>{assert.deepEqual(overrideResources({threads:2,hash:128},{CHESSSCAN_THREADS:'4',CHESSSCAN_HASH:'256'}),{threads:4,hash:256});for(const bad of ['0','17','NaN','2.5','2\nquit'])assert.throws(()=>overrideResources({threads:2,hash:128},{CHESSSCAN_THREADS:bad}));});
