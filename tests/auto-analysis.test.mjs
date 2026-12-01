import test from 'node:test';import assert from 'node:assert/strict';import {scanDecision,turnNote} from '../lib/auto-analysis.mjs';
const good={auto:true,valid:true,conflicting:false,variant:'1000x1000',turns:['w','b']};
test('verified standalone screenshot automatically analyzes preferred White',()=>assert.deepEqual(scanDecision(good),{auto:true,turn:'w',source:'assumed'}));
test('verified screenshot uses preferred Black',()=>assert.deepEqual(scanDecision(good,{preferred:'b'}),{auto:true,turn:'b',source:'assumed'}));
test('forced legal turn overrides but does not mutate preference',()=>{const settings={preferred:'w'};assert.equal(scanDecision({...good,turns:['b']},settings).turn,'b');assert.equal(scanDecision(good,settings).turn,'w');});
test('uncertain, conflicting, invalid and region scans never auto analyze',()=>{for(const s of [{auto:false},{uncertain:true},{conflicting:true},{valid:false},{variant:'region:0,0,100,100'},{turns:[]}])assert.equal(scanDecision({...good,...s}).auto,false);});
test('tracked scan delegates to history',()=>assert.deepEqual(scanDecision(good,{tracked:true}),{auto:true,turn:'w',source:'history'}));
test('assumptions are labeled, not confirmed',()=>assert.match(turnNote('assumed','b'),/Assuming Black/));

test('remembered orientation may auto-analyze only independently verified pieces',()=>{assert.equal(scanDecision({...good,assumed:true}).auto,true);assert.equal(scanDecision({...good,assumed:true,auto:false}).auto,false);assert.equal(scanDecision({...good,assumed:true,conflicting:true}).auto,false);});
