import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {START,replay,resolveHistory,rewindHistory} from '../lib/tracker.mjs';
import {BotRound} from '../extension/bot-round.mjs';
const fresh=()=>new BotRound({start:START,replay,resolve:(h,p)=>resolveHistory(h,p,{maxMs:5000}),rewind:rewindHistory});
const position=g=>g.fen().split(' ')[0];
test('real legal checkmate then two consecutive computer rounds without reload',()=>{
 const round=fresh();const game=new Chess();
 for(const move of ['f3','e5','g4','Qh4#']){game.move(move);assert.equal(round.observe(position(game)).kind,'matched');}
 assert.ok(round.terminal);
 for(let i=0;i<2;i++){
  game.reset();assert.equal(round.observe(position(game)).kind,'new-round');assert.equal(round.fen,START);assert.equal(round.history.length,0);
  game.move('e4');game.move('c6');assert.equal(round.observe(position(game)).kind,'matched');assert.equal(round.fen,game.fen());
 }
});
test('real reversible knight sequence preserves repetition history',()=>{
 const round=fresh(),game=new Chess();
 for(const m of ['Nf3','Nf6','Ng1','Ng8']){game.move(m);assert.equal(round.observe(position(game)).kind,'matched');}
 assert.equal(round.history.length,4);assert.equal(round.fen,game.fen());assert.notEqual(round.fen,START);
});

test('takeback restores exact earlier FEN and accepts a different legal continuation',()=>{
 const round=fresh(),game=new Chess();
 for(const m of ['e4','e5','d4','exd4']){game.move(m);assert.equal(round.observe(position(game)).kind,'matched');}
 game.undo();game.undo();
 assert.equal(round.observe(position(game)).kind,'rewound');assert.equal(round.fen,game.fen());
 assert.deepEqual(round.history,['e2e4','e7e5']);
 game.move('Bc4');assert.equal(round.observe(position(game)).kind,'matched');assert.equal(round.fen,game.fen());
});
test('rewind rejects a repeated historical placement instead of guessing',()=>{
 const history=['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8','e2e4'];
 const earlier=replay(history.slice(0,1));
 assert.equal(rewindHistory(history,position(earlier)).kind,'ambiguous');
});
