import test from 'node:test';import assert from 'node:assert/strict';import {compareScores} from '../benchmarks/quality.mjs';
const cp=value=>({kind:'cp',value}),mate=value=>({kind:'mate',value});
test('signed cp gap preserves evidence of reference uncertainty',()=>{assert.deepEqual(compareScores(cp(50),cp(20)),{type:'cp',delta:30});assert.deepEqual(compareScores(cp(20),cp(50)),{type:'cp',delta:-30});});
test('mate scores are never converted to cp',()=>{assert.deepEqual(compareScores(mate(3),cp(900)),{type:'mate-outcome',worse:true});assert.deepEqual(compareScores(cp(20),mate(-2)),{type:'mate-outcome',worse:true});assert.deepEqual(compareScores(mate(3),mate(5)),{type:'mate-distance',delta:2,winning:true});});
test('missing and nonfinite reference scores unavailable',()=>{assert.equal(compareScores(null,cp(0)).type,'unavailable');assert.equal(compareScores(cp(NaN),cp(0)).type,'unavailable');});
