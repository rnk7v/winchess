import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePiece,placementFromPieces,alignedPerspective} from '../extension/board.mjs';
import {isBotPage,chessOrigin} from '../extension/url-policy.mjs';
import {squareCenter} from '../lib/training-session.mjs';

test('URL scope accepts all Chess.com pages and rejects lookalikes',()=>{
 for(const url of [
  'https://www.chess.com/play/computer',
  'https://chess.com/play/computer/',
  'https://www.chess.com/play/computer?bot=1',
  'https://www.chess.com/play/computer/Komodo25',
  'https://www.chess.com/play/computer/Martin/',
  'https://chess.com/play/computer/chess-with-checkers',
  'https://www.chess.com/play/online',
  'https://www.chess.com/game/live/123',
  'https://www.chess.com/play/computer-extra',
  'https://www.chess.com/play/computer/Komodo25/live',
  'https://www.chess.com/play/computer/%2f',
  'https://www.chess.com/play/computer/../online',
  'https://www.chess.com/analysis',
  'https://www.chess.com/puzzles',
  'https://www.chess.com/'
 ])assert.equal(isBotPage(url),true,url);

 for(const url of [
  'https://user@chess.com/play/computer',
  'https://evil.example/play/computer',
  'https://chess.com.evil.example/play/computer',
  'http://www.chess.com/play/computer',
  'https://chess.com:444/play/computer',
  ''
 ])assert.equal(isBotPage(url),false,url);
});

test('piece classes use canonical coordinates and reject ambiguity',()=>{
 assert.deepEqual(parsePiece(['piece','wp','square-54']),{square:'e4',piece:'P'});
 assert.deepEqual(parsePiece(['square-88','br','piece']),{square:'h8',piece:'r'});
 assert.equal(parsePiece(['piece','wp','bp','square-54']),null);
 assert.equal(parsePiece(['piece','wp','square-54','square-55']),null);
 const kings=[{square:'e1',piece:'K'},{square:'e8',piece:'k'}];
 assert.equal(placementFromPieces(kings),'4k3/8/8/8/8/8/8/4K3');
 assert.throws(()=>placementFromPieces([...kings,kings[0]]));
 assert.throws(()=>placementFromPieces(kings.slice(0,1)));
});

test('visible piece positions validate both orientations and reject misalignment',()=>{
 const rect={left:31,top:52,width:480,height:480};
 for(const black of [false,true]){
  const pieces=['e1','e8','a2','h7'].map(square=>{
   const [x,y]=squareCenter(square,black);
   return {square,x:rect.left+x*60,y:rect.top+y*60};
  });
  assert.equal(alignedPerspective(pieces,rect),black?'black':'white');
  const bad=pieces.map(p=>({...p}));
  bad[0].x+=60;
  assert.equal(alignedPerspective(bad,rect),null);
  assert.equal(alignedPerspective(pieces,{...rect,width:600}),null);
 }
});

test('site origin and page eligibility support all Chess.com routes',()=>{
 assert.equal(chessOrigin('https://www.chess.com/play/online'),'https://www.chess.com');
 assert.equal(isBotPage('https://www.chess.com/play/online'),true);
 assert.equal(chessOrigin('https://evil.example/play/computer'),null);
 assert.equal(chessOrigin('https://user@chess.com/play/computer'),null);
});
