// Only messages from the explicitly supported top-level bot page can request analysis.
importScripts('scope.js');
let creating=null;const latest=new Map();
function chessOrigin(value){
 try{const u=new URL(value);return u.protocol==='https:'&&['www.chess.com','chess.com'].includes(u.hostname)&&!u.port&&!u.username&&!u.password?u.origin:null;}catch{return null;}
}
async function currentBotTab(tab,origin){
 const current=await chrome.tabs.get(tab);
 return chessOrigin(current.url)===origin&&WinChessScope.isBotPage(current.url)&&(!current.pendingUrl||WinChessScope.isBotPage(current.pendingUrl));
}
async function ensureEngine(){
 const contexts=await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT'],documentUrls:[chrome.runtime.getURL('engine.html')]});
 if(contexts.length)return;
 if(!creating)creating=chrome.offscreen.createDocument({url:'engine.html',reasons:['WORKERS'],justification:'Run a packaged local Stockfish worker for computer practice.'}).finally(()=>{creating=null;});
 await creating;
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message?.target!=='background'||sender.id!==chrome.runtime.id||sender.frameId!==0||!Number.isInteger(sender.tab?.id))return false;
 if(!['analyze','cancel'].includes(message.kind)||typeof message.session!=='string'||message.session.length>80||!Number.isSafeInteger(message.id))return false;
 const origin=chessOrigin(sender.url);if(!origin)return false;
 const tab=sender.tab.id,key=tab+':'+message.session;
 const known=latest.get(key);
 // A cancel is accepted only for a previously seen session. Analysis requires a fresh browser-owned URL.
 if(message.kind==='cancel'&&!known){reply({cancelled:true});return false;}
 if(known&&(message.id<known.id||(message.id===known.id&&(known.kind==='cancel'||message.kind==='analyze')))){reply({cancelled:true});return false;}
 latest.set(key,{id:message.id,kind:message.kind});
 if(latest.size>256)latest.delete(latest.keys().next().value);
 (async()=>{
  if(message.kind==='cancel'){
   const contexts=await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']});
   if(contexts.length)await chrome.runtime.sendMessage({target:'engine',kind:'cancel',tab,session:message.session,id:message.id});
   return {ok:true};
  }
  // A same-document navigation can change the route after the content script was injected.
  if(!await currentBotTab(tab,origin))return {error:'Current tab is not a supported computer-practice route'};
  await ensureEngine();
  if(!await currentBotTab(tab,origin))return {cancelled:true};
  const current=latest.get(key);if(current?.id!==message.id||current?.kind!=='analyze')return {cancelled:true};
  return chrome.runtime.sendMessage({target:'engine',kind:'analyze',tab,session:message.session,id:message.id,fen:message.fen,history:message.history,budget:message.budget});
 })().then(reply,e=>reply({error:e.message||'Extension engine unavailable'}));
 return true;
});
