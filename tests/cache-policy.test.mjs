import test from 'node:test';import assert from 'node:assert/strict';import {cacheable} from '../lib/cache-policy.mjs';
const sample=(depth,budgetMs=4500,reason='fixed')=>({bestmove:'e2e4',info:{depth,pv:['e2e4']},search:{budgetMs,reason}});
test('suspicious shallow result at long budget is not cached',()=>assert.equal(cacheable(sample(3)),false));
test('matching normal search is cached',()=>assert.equal(cacheable(sample(21)),true));
test('short budget may legitimately be shallow',()=>assert.equal(cacheable(sample(3,700)),true));
test('missing or mismatched score and changed final move are not cached',()=>{assert.equal(cacheable({...sample(23),info:null}),false);assert.equal(cacheable({...sample(23),bestmove:'d2d4'}),false);assert.equal(cacheable(sample(23,4500,'stop-move-changed')),false);});
