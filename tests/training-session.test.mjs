import test from 'node:test';
import assert from 'node:assert/strict';
import {squareAt,squareIndex,squareCenter,SearchRevision,FrameBuffer} from '../lib/training-session.mjs';
test('every square maps exactly to both perspectives and back',()=>{
 for(let i=0;i<64;i++){
  const w=squareAt(i),b=squareAt(i,true);
  assert.equal(squareIndex(w),i);assert.equal(squareIndex(b),63-i);
  const [x,y]=squareCenter(w),[a,c]=squareCenter(w,true);
  assert.deepEqual([a,c],[8-x,8-y]);
 }
 assert.deepEqual(squareCenter('e2'),[4.5,6.5]);
 assert.deepEqual(squareCenter('e2',true),[3.5,1.5]);
 assert.throws(()=>squareIndex('z9'));assert.throws(()=>squareAt(64));
});
test('revision rejects stale results after position or mode change',()=>{
 const s=new SearchRevision(),first=s.begin();assert.ok(s.current(first));
 const second=s.begin();assert.ok(first.signal.aborted);assert.ok(!s.current(first));assert.ok(s.current(second));
 s.cancel();assert.ok(second.signal.aborted);assert.ok(!s.current(second));
 const third=s.begin();assert.ok(s.current(third));assert.ok(!s.current(first));
});
test('capture buffer suppresses consecutive duplicates, evicts old frames and clears',()=>{
 const b=new FrameBuffer(2);assert.ok(b.add('a','A'));assert.ok(!b.add('a','duplicate'));
 assert.ok(b.add('b','B'));assert.ok(b.add('c','C'));assert.deepEqual(b.frames.map(x=>x.blob),['B','C']);
 b.frames.pop();assert.equal(b.frames.length,2);b.clear();assert.deepEqual(b.frames,[]);
 assert.throws(()=>new FrameBuffer(0));assert.throws(()=>new FrameBuffer(33));
});
