import {Chess} from 'chess.js';
import {expand,structural,validateRights} from '../lib/position.mjs';
import {squareAt,squareCenter,SearchRevision} from '../lib/training-session.mjs';
const glyph={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟',K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙'};
const ns='http://www.w3.org/2000/svg';
export function mountTraining(root,analyze){
 root.innerHTML=`<div class="training-grid"><section class="panel"><div class="board-head"><h2>Practice board</h2><button id="practiceFlip" type="button">Rotate board</button></div><div class="board-wrap practice-wrap"><div id="practiceBoard" class="board" aria-label="Interactive training chessboard"></div><svg id="practiceArrow" viewBox="0 0 8 8" aria-hidden="true"></svg></div><p class="hint">Choose a piece, then its destination. Promotion is selected below.</p></section><section class="panel training-controls"><h2>Training session</h2><p class="hint">Built-in board · local Stockfish.</p><details><summary>Overlay on Chess.com computer practice</summary><p class="hint">The optional Chromium extension supports computer practice only. <a href="${import.meta.env.MODE==='pages'?'':'https://winchess.pages.dev'}/extension/" target="_blank" rel="noopener noreferrer">Download extension and installation guide</a>. Enable Developer mode, load the built extension, then start a new computer game and enable the WinChess panel.</p></details><label>Practice type<select id="practiceType"><option value="study">Study both sides</option><option value="w">Play White vs Stockfish</option><option value="b">Play Black vs Stockfish</option></select></label><label><input id="practiceHints" type="checkbox" checked> Automatic recommendation overlay</label><label>Promotion<select id="practicePromotion"><option value="q">Queen</option><option value="r">Rook</option><option value="b">Bishop</option><option value="n">Knight</option></select></label><button id="practiceReset" type="button">New game</button> <button id="practiceUndo" type="button">Undo</button> <button id="practiceRetry" type="button">Refresh analysis</button><label>Study FEN<input id="practiceFen" placeholder="Optional position FEN"></label><button id="practiceLoad" type="button">Load study position</button><div id="practiceStatus" class="status" role="status"></div><div id="practiceAdvice" aria-live="polite"></div><p id="practiceHistory" class="pv"></p></section></div>`;
 const el=id=>root.querySelector('#'+id);
 let game=new Chess(),standardRoot=true,black=false,selected=null,active=false,recommendation=null;
 const searches=new SearchRevision();
 const mode=()=>el('practiceType').value;
 const botTurn=()=>mode()!=='study'&&game.turn()!==mode();
 const status=s=>{el('practiceStatus').textContent=s;};
 const svg=el('practiceArrow');
 function paintArrow(){
  svg.replaceChildren();
  if(!active||!recommendation||!el('practiceHints').checked)return;
  const [x,y]=squareCenter(recommendation.from,black),[a,b]=squareCenter(recommendation.to,black);
  const dx=a-x,dy=b-y,len=Math.hypot(dx,dy);if(!len)return;
  const ux=dx/len,uy=dy/len;
  const mk=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);};
  mk('circle',{cx:x,cy:y,r:.34,fill:'none',stroke:'#ffdf76','stroke-width':.1});
  mk('line',{x1:x,y1:y,x2:a-.24*ux,y2:b-.24*uy,stroke:'#f0bb52','stroke-width':.16,'stroke-linecap':'round'});
  mk('polygon',{points:[ [a,b],[a-.38*ux+.17*uy,b-.38*uy-.17*ux],[a-.38*ux-.17*uy,b-.38*uy+.17*ux]].map(p=>p.join(',')).join(' '),fill:'#f0bb52'});
 }
 function draw(){
  const board=el('practiceBoard'),focus=board.contains(document.activeElement)?document.activeElement.dataset.square:null;board.replaceChildren();
  const targets=selected?game.moves({square:selected,verbose:true}).map(m=>m.to):[];
  for(let i=0;i<64;i++){
   const sq=squareAt(i,black),p=game.get(sq),button=document.createElement('button');
   button.type='button';button.className='square '+((Math.floor(i/8)+i%8)%2?'dark':'light');
   if(sq===selected)button.classList.add('practice-selected');if(targets.includes(sq))button.classList.add('practice-target');
   button.dataset.square=sq;button.setAttribute('aria-label',sq+(p?' '+(p.color==='w'?'White':'Black')+' '+({p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}[p.type]):' empty'));
   button.disabled=!active||botTurn()||game.isGameOver();
   if(p){const piece=document.createElement('span');piece.className='piece '+(p.color==='w'?'white':'black');piece.textContent=glyph[p.color==='w'?p.type.toUpperCase():p.type];button.append(piece);}
   const coord=document.createElement('small');coord.textContent=(i%8===0?sq[1]:'')+(i>=56?sq[0]:'');button.append(coord);
   button.onclick=()=>choose(sq);board.append(button);
  }
  if(focus)board.querySelector('[data-square="'+focus+'"]')?.focus({preventScroll:true});
  el('practiceHistory').textContent=game.history().join('  ');el('practiceUndo').disabled=!game.history().length;
  paintArrow();
 }
 function invalidate(){searches.cancel();recommendation=null;el('practiceAdvice').textContent='';svg.replaceChildren();}
 function choose(sq){
  if(!active||botTurn()||game.isGameOver())return;
  if(selected){try{const m=game.move({from:selected,to:sq,promotion:el('practicePromotion').value});if(m){selected=null;refresh();return;}}catch{}}
  selected=game.get(sq)?.color===game.turn()?sq:null;draw();
 }
 async function refresh(){
  invalidate();draw();if(!active)return;
  if(game.isGameOver()){status(game.isCheckmate()?'Checkmate.':game.isDraw()?'Draw.':'Game over.');return;}
  const isBot=botTurn(),side=game.turn()==='w'?'White':'Black';
  if(!isBot&&!el('practiceHints').checked){status(side+' to move.');return;}
  const ticket=searches.begin(),fen=game.fen();
  status(isBot?'Stockfish is playing…':side+' to move · analyzing…');
  try{
   const history=standardRoot?game.history({verbose:true}).map(m=>m.from+m.to+(m.promotion||'')):null;
   const data=await analyze(fen,isBot?700:1800,ticket.signal,history);
   if(!active||!searches.current(ticket)||game.fen()!==fen)return;
   if(!data.move){status(data.terminal||'No recommendation available.');return;}
   if(isBot){game.move({from:data.move.from,to:data.move.to,promotion:data.move.promotion||'q'});selected=null;refresh();return;}
   recommendation=data.move;el('practiceAdvice').textContent='Recommended: '+data.move.san+(data.info?' · depth '+data.info.depth:'');status(side+' to move.');paintArrow();
  }catch(e){if(active&&searches.current(ticket)){status('Engine unavailable: '+e.message+' — change mode or retry.');}}
 }
 el('practiceFlip').onclick=()=>{black=!black;draw();};
 el('practiceHints').onchange=()=>refresh();
 el('practiceType').onchange=()=>{selected=null;if(mode()!=='study')black=mode()==='b';refresh();};
 el('practiceRetry').onclick=()=>refresh();
 el('practiceReset').onclick=()=>{game=new Chess();standardRoot=true;selected=null;refresh();};
 el('practiceUndo').onclick=()=>{invalidate();game.undo();if(mode()!=='study'&&botTurn())game.undo();selected=null;refresh();};
 el('practiceLoad').onclick=()=>{try{const raw=el('practiceFen').value.trim();const fields=raw.split(/\s+/);if(fields.length!==6)throw Error('Expected six FEN fields');const board=expand(fields[0]);structural(board);validateRights(board,fields[2]);const next=new Chess(raw);const other=next.turn()==='w'?'b':'w';const king=next.board().flat().find(p=>p?.type==='k'&&p.color===other);if(!king||next.isAttacked(king.square,next.turn()))throw Error('Illegal side to move');game=next;standardRoot=false;el('practiceType').value='study';selected=null;refresh();}catch(e){status('Invalid study FEN: '+e.message);}};
 draw();
 return {activate(){active=true;refresh();},deactivate(){active=false;invalidate();draw();}};
}
