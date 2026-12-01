import test from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {START,replay,resolveHistory} from '../lib/tracker.mjs';
import {BotRound} from '../extension/bot-round.mjs';
const fresh=()=>new BotRound({start:START,replay,resolve:(h,p)=>resolveHistory(h,p,{maxMs:5000})});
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
