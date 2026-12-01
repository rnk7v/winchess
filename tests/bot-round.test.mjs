import test from 'node:test';
import assert from 'node:assert/strict';
import {BotRound} from '../extension/bot-round.mjs';
const initial='start w KQkq - 0 1';
const positions={a:'after-a b KQkq - 0 1',b:'after-b w KQkq - 0 2',back:'start w KQkq - 4 3',mate:'mate w - - 0 3'};
function fixture(){
 let calls=0;
 const replay=h=>({fen:()=>h.length?positions[h.at(-1)]:initial,isGameOver:()=>h.at(-1)==='mate'});
 const resolve=(h,key)=>{
  calls++;
  const last=h.at(-1);
  const next=(!last&&key==='after-a')?'a':(last==='a'&&key==='after-b')?'b':(last==='b'&&key==='start')?'back':(last==='b'&&key==='mate')?'mate':null;
  return next?{kind:'matched',history:[...h,next],fen:positions[next],rotated:false}:{kind:'unmatched'};
 };
 return {round:new BotRound({start:initial,replay,resolve}),calls:()=>calls};
}
test('same board and DOM remount do not discard verified move history',()=>{
 const {round,calls}=fixture();round.observe('after-a');const before=calls();
 for(let i=0;i<100;i++)assert.equal(round.observe('after-a').kind,'same');
 assert.equal(calls(),before);assert.deepEqual(round.history,['a']);
});
test('a legal return to the starting placement preserves history and counters',()=>{
 const {round}=fixture();round.observe('after-a');round.observe('after-b');
 assert.equal(round.observe('start').kind,'matched');assert.equal(round.fen,positions.back);assert.equal(round.history.length,3);
});
test('a terminal round resets on a verified initial placement and accepts new moves',()=>{
 const {round,calls}=fixture();round.observe('after-a');round.observe('after-b');round.observe('mate');
 assert.equal(round.terminal,true);const before=calls(),number=round.number;
 assert.equal(round.observe('start').kind,'new-round');assert.equal(calls(),before);
 assert.equal(round.number,number+1);assert.equal(round.fen,initial);assert.deepEqual(round.history,[]);assert.equal(round.terminal,false);
 assert.equal(round.observe('after-a').kind,'matched');
});
test('unmatched board is blocked, duplicate failures do not repeat expensive searches, next valid board recovers',()=>{
 const {round,calls}=fixture();round.observe('after-a');
 assert.equal(round.observe('unknown').kind,'blocked');const before=calls();
 assert.equal(round.observe('unknown').kind,'blocked');assert.equal(calls(),before);
 assert.deepEqual(round.history,['a']);assert.equal(round.observe('after-b').kind,'matched');assert.equal(round.blocked,false);
});
test('unmatched position can recover to last confirmed board or begin a new round',()=>{
 const {round}=fixture();round.observe('after-a');round.observe('unknown');
 assert.equal(round.observe('after-a').kind,'recovered');assert.equal(round.blocked,false);
 assert.equal(round.observe('start').kind,'new-round');assert.equal(round.fen,initial);
});
