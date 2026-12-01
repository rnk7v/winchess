// Only messages from the explicitly supported top-level bot page can request analysis.
importScripts('scope.js');
let creating=null;
async function ensureEngine(){
 const contexts=await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT'],documentUrls:[chrome.runtime.getURL('engine.html')]});
 if(contexts.length)return;
 if(!creating)creating=chrome.offscreen.createDocument({url:'engine.html',reasons:['WORKERS'],justification:'Run a packaged local Stockfish worker for computer practice.'}).finally(()=>{creating=null;});
 await creating;
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message?.target!=='background'||sender.id!==chrome.runtime.id||sender.frameId!==0||!Number.isInteger(sender.tab?.id)||!WinChessScope.isBotPage(sender.url))return false;
 if(!['analyze','cancel'].includes(message.kind)||typeof message.session!=='string'||message.session.length>80||!Number.isSafeInteger(message.id))return false;
 const tab=sender.tab.id;
 (async()=>{
  if(message.kind==='cancel'){
   const contexts=await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']});
   if(contexts.length)await chrome.runtime.sendMessage({target:'engine',kind:'cancel',tab,session:message.session,id:message.id});
   return {ok:true};
  }
  // The tab must still be on the permitted page at dispatch time.
  const current=await chrome.tabs.get(tab);
  if(!WinChessScope.isBotPage(current.url))return {error:'Computer practice page not active.'};
  await ensureEngine();
  return chrome.runtime.sendMessage({target:'engine',kind:'analyze',tab,session:message.session,id:message.id,fen:message.fen,budget:message.budget});
 })().then(reply,e=>reply({error:e.message||'Extension engine unavailable'}));
 return true;
});
