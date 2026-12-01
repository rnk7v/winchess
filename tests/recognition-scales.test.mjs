import test from 'node:test';import assert from 'node:assert/strict';
import {alternateScales} from '../lib/recognition-scales.mjs';
test('alternate scales remain separated under the 4K and 8K cap',()=>{
 for(const width of [1920,3200,3840,7680]){
  const scales=alternateScales(width,width*9/16);
  assert.ok(scales.length>=1&&scales.length<=2);
  for(const r of scales){assert.ok(r*width<=3200+.001);assert.ok(Math.abs(r-1)>=.12);}
  if(scales.length===2)assert.ok(scales[0]/scales[1]<=.73);
 }
});
test('invalid dimensions rejected',()=>assert.throws(()=>alternateScales(0,1080)));
