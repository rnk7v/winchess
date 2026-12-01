import test from 'node:test';import assert from 'node:assert/strict';import {parseInfo} from '../lib/engine.mjs';
test('centipawn and mate score parsing',()=>{assert.deepEqual(parseInfo('info depth 20 score cp -31 pv e2e4 e7e5'),{kind:'cp',value:-31,depth:20,pv:['e2e4','e7e5']});assert.equal(parseInfo('info depth 9 score mate 3 pv e2e4').value,3);});
test('reject incomplete and bounded scores',()=>{assert.equal(parseInfo('info depth 1 score cp 100 lowerbound pv e2e4'),null);assert.equal(parseInfo('info nodes 12'),null);});
import {selectInfo} from '../lib/engine.mjs';
test('evaluation and PV must match final best move',()=>{const a=parseInfo('info depth 17 score cp 50 pv c2c4 e7e5'),b=parseInfo('info depth 19 score cp 100 pv g1f3 d7d5');assert.equal(selectInfo([a,b],'c2c4'),a);assert.equal(selectInfo([b],'c2c4'),null);});
test('select deepest matching exact line',()=>{const a=parseInfo('info depth 12 score cp 12 pv e2e4'),b=parseInfo('info depth 18 score cp 15 pv e2e4 e7e5');assert.equal(selectInfo([b,a],'e2e4'),b);});
test('reject non-UCI principal variation',()=>assert.equal(parseInfo('info depth 20 score cp 12 pv nope'),null));
test('optional search telemetry parsed without requiring it',()=>{const a=parseInfo('info depth 24 score cp 32 nodes 654321 nps 321000 hashfull 48 time 2000 pv e2e4 e7e5');assert.equal(a.nodes,654321);assert.equal(a.nps,321000);assert.equal(a.hashfull,48);assert.equal(a.time,2000);});
