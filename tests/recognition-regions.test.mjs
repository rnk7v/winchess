import test from 'node:test';import assert from 'node:assert/strict';import {searchRegions} from '../lib/recognition-regions.mjs';
test('landscape regions cover left and right edges',()=>{const r=searchRegions(1920,1080);assert.equal(r.length,3);assert.equal(r[0].x,0);assert.equal(r[1].x+r[1].w,1920);assert.ok(r[0].w>r[1].x);});
test('portrait regions cover top and bottom edges',()=>{const r=searchRegions(1080,1920);assert.equal(r.length,3);assert.equal(r[0].y,0);assert.equal(r[1].y+r[1].h,1920);});
test('regions stay within bounds and tiny inputs rejected',()=>{for(const [w,h] of [[1921,1081],[300,300],[500,1000]])for(const r of searchRegions(w,h)){assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=w&&r.y+r.h<=h);}assert.deepEqual(searchRegions(200,200),[]);});
