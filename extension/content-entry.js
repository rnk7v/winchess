import {Chess} from 'chess.js';
import {parsePiece,placementFromPieces,alignedPerspective} from './board.mjs';
import {isBotPage} from './url-policy.mjs';
import {START,replay,resolveHistory,rewindHistory} from '../lib/tracker.mjs';
import {squareCenter} from '../lib/training-session.mjs';
import {BotRound} from './bot-round.mjs';
// A site-scoped bootstrap detects SPA navigation without inspecting non-bot boards.
let mounted=false;
function enterBotPage(){if(!mounted&&isBotPage(location.href)){mounted=true;mount();}}
window.addEventListener('popstate',enterBotPage);
window.navigation?.addEventListener('currententrychange',enterBotPage);
const routeWatch=setInterval(()=>{if(mounted){clearInterval(routeWatch);return;}enterBotPage();},500);
enterBotPage();
function mount(){
 const ns='http://www.w3.org/2000/svg',session=crypto.randomUUID();
 const panel=document.createElement('aside');panel.id='winchess-bot-panel';panel.setAttribute('aria-label','WinChess bot practice');
 panel.innerHTML='<strong>♞ WinChess · Bot practice</strong><button id="wc-toggle" type="button">Enable overlay</button><label>Advice<select id="wc-side"><option value="mine">My side</option><option value="both">Both sides</option></select></label><label>Search<select id="wc-budget"><option value="700">Quick</option><option value="1800" selected>Balanced</option><option value="4500">Strong</option><option value="8000">Extended</option><option value="adaptive">Adaptive · up to 12s</option><option value="12000">Quality · 12s</option><option value="30000">Maximum · 30s</option></select></label><button id="wc-retry" type="button">Retry analysis</button><button id="wc-reset" type="button">Reset tracking</button><div id="winchess-bot-status" role="status">Disabled. Start a computer game to use the overlay.</div>';
 const arrow=document.createElementNS(ns,'svg');arrow.id='winchess-bot-arrow';arrow.setAttribute('viewBox','0 0 8 8');arrow.setAttribute('preserveAspectRatio','none');arrow.setAttribute('aria-hidden','true');arrow.setAttribute('hidden','');
 document.documentElement.append(arrow,panel);
 const el=id=>panel.querySelector('#'+id),status=s=>{if(el('winchess-bot-status').textContent!==s)el('winchess-bot-status').textContent=s;};
 const round=new BotRound({start:START,replay,resolve:resolveHistory,rewind:rewindHistory});
 let enabled=false,id=0,request=null,answer=null,stable=null,stableAt=0,dragging=false,previousNode=null,lastError='',paused=false,painted=null,route=location.pathname.replace(/\/$/,'');
 const send=message=>chrome.runtime.sendMessage({target:'background',session,...message});
 const modalOpen=()=>[...document.querySelectorAll('[role=dialog][aria-modal=true]')].some(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden');
 function clear(){
  painted=null;if(!arrow.hasAttribute('hidden'))arrow.setAttribute('hidden','');if(arrow.childNodes.length)arrow.replaceChildren();
 }
 function invalidate(){
  if(request){const old=request.id;request=null;send({kind:'cancel',id:old}).catch(()=>{});}
  answer=null;lastError='';id++;clear();
 }
 function reset(){invalidate();round.reset();stable=null;stableAt=0;previousNode=null;dragging=false;paused=false;}
 function setEnabled(value){enabled=value;reset();const b=el('wc-toggle');b.textContent=value?'Disable overlay':'Enable overlay';b.dataset.active=String(value);status(value?'Waiting for a stable computer board…':'Disabled.');}
 el('wc-toggle').onclick=()=>setEnabled(!enabled);el('wc-retry').onclick=()=>{if(enabled){invalidate();status('Refreshing current position…');tick();}};el('wc-reset').onclick=()=>{reset();status('Tracking reset. Start a new computer game if needed.');};
 for(const k of ['wc-side','wc-budget'])el(k).onchange=()=>{invalidate();stableAt=0;};
 function snapshot(){
  const boards=[...document.querySelectorAll('wc-chess-board, chess-board, #board-single')].filter((b,i,a)=>!a.some(x=>x!==b&&x.contains(b)));
  const candidates=[];
  for(const node of boards){
   const rect=node.getBoundingClientRect();if(rect.width<120||rect.height<120||rect.right<=0||rect.bottom<=0||rect.left>=innerWidth||rect.top>=innerHeight||getComputedStyle(node).visibility==='hidden')continue;
   const raw=[...new Set([...node.querySelectorAll('.piece'),...(node.shadowRoot?.querySelectorAll('.piece')??[])])],pieces=[];
   let bad=false;
   for(const piece of raw){
    const r=piece.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(piece).visibility==='hidden'||getComputedStyle(piece).display==='none')continue;
    const parsed=parsePiece(piece.classList);if(!parsed){bad=true;break;}
    pieces.push({...parsed,x:r.left+r.width/2,y:r.top+r.height/2});
   }
   if(bad)continue;
   try{const placement=placementFromPieces(pieces),side=alignedPerspective(pieces,rect);if(side)candidates.push({node,rect,placement,side});}catch{}
  }
  return candidates.length===1?candidates[0]:null;
 }
 function paint(snap,move){
  if(!enabled||!isBotPage(location.href)||!snap||!move){clear();return;}
  const {rect,side}=snap,key=[rect.left,rect.top,rect.width,rect.height,side,move.from,move.to].join(':');if(painted===key)return;painted=key;Object.assign(arrow.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
  arrow.setAttribute('width',String(rect.width));arrow.setAttribute('height',String(rect.height));
  const [x,y]=squareCenter(move.from,side==='black'),[a,b]=squareCenter(move.to,side==='black');
  const dx=a-x,dy=b-y,len=Math.hypot(dx,dy);if(!len){clear();return;}
  const ux=dx/len,uy=dy/len;arrow.replaceChildren();
  function add(tag,attrs){const n=document.createElementNS(ns,tag);for(const [key,val] of Object.entries(attrs))n.setAttribute(key,String(val));arrow.append(n);}
  add('circle',{cx:x,cy:y,r:.36,fill:'none',stroke:'#ffe58d','stroke-width':.11});
  add('line',{x1:x,y1:y,x2:a-.25*ux,y2:b-.25*uy,stroke:'#ffba42','stroke-width':.16,'stroke-linecap':'round',opacity:.9});
  add('polygon',{points:[[a,b],[a-.42*ux+.19*uy,b-.42*uy-.19*ux],[a-.42*ux-.19*uy,b-.42*uy+.19*ux]].map(p=>p.join(',')).join(' '),fill:'#ffba42'});
  arrow.removeAttribute('hidden');
 }
 function tick(){
  if(!isBotPage(location.href)){if(enabled)setEnabled(false);panel.hidden=true;clear();return;}
  panel.hidden=false;
  const nextRoute=location.pathname.replace(/\/$/,'');
  if(nextRoute!==route){route=nextRoute;reset();}
  if(!enabled)return;
  if(dragging){clear();return;}
  if(document.hidden||modalOpen()){
   if(!paused){invalidate();stable=null;paused=true;}return;
  }
  paused=false;
  const snap=snapshot();
  if(!snap){if(stable!==null||request||answer){invalidate();stable=null;}status('Waiting for one fully aligned, stable board…');return;}
  if(previousNode&&previousNode!==snap.node){invalidate();stable=null;}
  previousNode=snap.node;
  const key=snap.placement;
  if(key!==stable){invalidate();stable=key;stableAt=performance.now();status('Verifying new position…');return;}
  if(performance.now()-stableAt<300)return;
  const observed=round.observe(key);
  if(observed.kind==='blocked'){status('Cannot verify move history. Start a new computer game or return to a verified position.');return;}
  if(observed.kind==='new-round'||observed.kind==='rewound')invalidate();
  const game=round.game,trackedFen=round.fen;
  if(round.terminal){if(request||answer)invalidate();clear();status('Game over · ready for the next computer game.');return;}
  if(el('wc-side').value==='mine'&&game.turn()!==(snap.side==='black'?'b':'w')){if(request||answer)invalidate();status('Waiting for your turn…');return;}
  if(answer?.fen===trackedFen){status('Recommended: '+answer.move.san+(answer.depth?' · depth '+answer.depth:''));paint(snap,answer.move);return;}
  if(request||lastError)return;
  const ticket={id:++id,fen:trackedFen,route};request=ticket;status('Stockfish analyzing…');
  send({kind:'analyze',id:ticket.id,fen:ticket.fen,history:[...round.history],budget:el('wc-budget').value==='adaptive'?'adaptive':Number(el('wc-budget').value)}).then(data=>{
   if(!enabled||!isBotPage(location.href)||request!==ticket||id!==ticket.id||location.pathname.replace(/\/$/,'')!==ticket.route)return;
   if(document.hidden||dragging||modalOpen()){invalidate();stable=null;return;}
   request=null;const now=snapshot();if(!now||now.node!==previousNode||now.placement!==ticket.fen.split(' ')[0]||round.fen!==ticket.fen||(el('wc-side').value==='mine'&&round.game.turn()!==(now.side==='black'?'b':'w'))){stable=null;clear();return;}
   if(!data||data.error||data.cancelled){lastError=data?.error||'Analysis interrupted';status(lastError+' · Use Retry analysis to try again.');return;}
   if(data.terminal){lastError='terminal';status('Game over.');return;}
   if(data.fen!==ticket.fen||!data.move){lastError='Invalid engine result';status(lastError);return;}
   const valid=new Chess(ticket.fen);try{valid.move({from:data.move.from,to:data.move.to,...(data.move.promotion?{promotion:data.move.promotion}:{})});}catch{lastError='Invalid engine move';status(lastError);return;}
   answer=data;status('Recommended: '+data.move.san+(data.depth?' · depth '+data.depth:''));paint(now,data.move);
  }).catch(e=>{if(request===ticket){request=null;lastError=e.message;status('Engine unavailable · '+lastError);}});
 }
 const down=e=>{if(enabled&&previousNode&&e.composedPath().includes(previousNode)){dragging=true;if(request)invalidate();else clear();}};
 const up=()=>{if(dragging){dragging=false;stableAt=performance.now();}};
 document.addEventListener('pointerdown',down,true);window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',up,true);
 document.addEventListener('visibilitychange',()=>{invalidate();stable=null;});
 // Coalesce scroll/resize bursts rather than reading layout on every event.
 let layoutTimer=null;
 function layoutChanged(){if(!enabled)return;clear();if(layoutTimer===null)layoutTimer=setTimeout(()=>{layoutTimer=null;tick();},100);}
 window.addEventListener('scroll',layoutChanged,true);window.addEventListener('resize',layoutChanged);
 window.addEventListener('popstate',tick);
 window.navigation?.addEventListener('currententrychange',tick);
 window.addEventListener('blur',up);window.addEventListener('pagehide',()=>{setEnabled(false);clear();});
 setInterval(tick,150);tick();
}
