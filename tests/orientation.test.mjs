import test from 'node:test';
import assert from 'node:assert/strict';
import {expand,compress} from '../lib/position.mjs';
import {preferences,loadPreferences,savePreferences,viewSide,canonicalIndex,arrowPoint,orientPlacement,rememberOrientation,PREF_KEY} from '../lib/orientation.mjs';
const start='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const rotate=p=>compress(expand(p).reverse());
const both=()=>['w','b'];
test('display maps all 64 squares bijectively, without mutating canonical FEN',()=>{
 const board=expand(start),original=compress(board);
 for(const side of ['white','black']){
  const indices=Array.from({length:64},(_,i)=>canonicalIndex(i,side));
  assert.equal(new Set(indices).size,64);
  for(const i of indices)assert.equal(canonicalIndex(canonicalIndex(i,side),side),i);
 }
 assert.equal(compress(board),original);
 assert.equal(canonicalIndex(0,'black'),63);
 assert.equal(canonicalIndex(63,'black'),0);
});
test('arrows rotate exactly 180 degrees including all corner squares',()=>{
 for(const file of 'abcdefgh')for(const rank of '12345678'){
  const w=arrowPoint(file+rank,'white'),b=arrowPoint(file+rank,'black');
  assert.deepEqual(b,[8-w[0],8-w[1]]);
 }
 assert.deepEqual(arrowPoint('e2','black'),[3.5,1.5]);
 assert.deepEqual(arrowPoint('e4','black'),[3.5,3.5]);
});
test('auto orientation canonicalizes a black-side starting screenshot',()=>{
 assert.deepEqual(orientPlacement(start,'auto',both),{placement:start,orientation:'white',turns:['w','b'],uncertain:false});
 assert.deepEqual(orientPlacement(rotate(start),'auto',both),{placement:start,orientation:'black',turns:['w','b'],uncertain:false});
});
test('explicit source orientation applies to every scan, including pawnless endings',()=>{
 const p='7k/8/8/8/8/8/8/R3K3';
 for(let i=0;i<3;i++){
  assert.equal(orientPlacement(rotate(p),'black',both).placement,p);
  assert.equal(orientPlacement(p,'white',both).placement,p);
 }
 assert.equal(orientPlacement(p,'auto',both).uncertain,true);
});
test('auto chooses only structurally/legal viable orientation when unique',()=>{
 const p='7k/8/8/8/8/8/8/R3K3';
 const legal=x=>x===p?['w']:[];
 assert.deepEqual(orientPlacement(rotate(p),'auto',legal),{placement:p,orientation:'black',turns:['w'],uncertain:false});
 assert.equal(orientPlacement(rotate(p),'white',legal).turns.length,0);
});
test('view follows source only in auto mode; manual preference survives subsequent scans',()=>{
 assert.equal(viewSide('auto','black'),'black');
 assert.equal(viewSide('auto','white'),'white');
 for(const s of ['white','black'])assert.equal(viewSide('black',s),'black');
});
test('preferences survive reload, malformed storage and blocked storage',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const p={view:'black',source:'black',turn:'b',search:'8000'};
 savePreferences(storage,p);assert.deepEqual(loadPreferences(storage),p);
 data.set(PREF_KEY,'{bad');assert.deepEqual(loadPreferences(storage),preferences(null));
 data.set(PREF_KEY,JSON.stringify({view:'oops',source:'black',turn:'x',search:'999'}));
 assert.deepEqual(loadPreferences(storage),{view:'auto',source:'black',turn:'w',search:'4500'});
 assert.deepEqual(loadPreferences(undefined),preferences(null));
 assert.doesNotThrow(()=>savePreferences(undefined,p));
});

test('ambiguous ending follows a previously established source orientation, not the view',()=>{
 const p='7k/8/8/8/8/8/8/R3K3';
 assert.equal(orientPlacement(rotate(p),'auto',both).uncertain,true);
 assert.deepEqual(orientPlacement(rotate(p),'auto',both,'black'),{placement:p,orientation:'black',turns:['w','b'],uncertain:true,assumed:true});
 assert.equal(orientPlacement(p,'white',both,'black').orientation,'white');
 assert.equal(orientPlacement(start,'auto',both,'black').orientation,'white');
 assert.equal(orientPlacement(rotate(p),'auto',x=>x===p?['w']:[],'white').orientation,'black');
 assert.equal(orientPlacement(p,'auto',()=>[],'black').uncertain,true);
});
test('orientation memory requires distinct strong corroborating passes and never learns from assumptions',()=>{
 const base={auto:true,valid:true,reliable:true,placement:start,orientation:'black',uncertain:false,meanConfidence:.96,minConfidence:.9,variant:'640x640'};
 const agree=[base,{...base,variant:'800x800'}];
 assert.equal(rememberOrientation(null,base,agree),'black');
 assert.equal(rememberOrientation('white',base,[base,base]),'white');
 assert.equal(rememberOrientation('white',base,[base,{...agree[1],assumed:true}]),'white');
 assert.equal(rememberOrientation('white',base,[base,{...agree[1],minConfidence:.7}]),'white');
 assert.equal(rememberOrientation('white',base,[base,{...agree[1],orientation:'white'}]),'white');
 assert.equal(rememberOrientation('white',base,[base,{...agree[1],variant:'region:1'}]),'white');
 for(const changes of [{auto:false},{conflicting:true},{uncertain:true},{assumed:true}])assert.equal(rememberOrientation('white',{...base,...changes},agree),'white');
});

test('advanced sparse pawns never silently establish orientation',()=>{
 const p='4k3/8/P7/1P4p1/7p/8/8/4K3';
 for(const raw of [p,rotate(p)])assert.equal(orientPlacement(raw,'auto',both).uncertain,true);
});
