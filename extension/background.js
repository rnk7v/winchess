// Only messages from the explicitly supported top-level bot page can request analysis.
importScripts('scope.js');
let creating=null;const latest=new Map();
async function ensureEngine(){
 const contexts=await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT'],documentUrls:[chrome.runtime.getURL('engine.html')]});
 if(contexts.length)return;
 if(!creating)creating=chrome.offscreen.createDocument({url:'engine.html',reasons:['WORKERS'],justification:'Run a packaged local Stockfish worker for computer practice.'}).finally(()=>{creating=null;});
 await creating;
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message?.target!=='background'||sender.id!==chrome.runtime.id||sender.frameId!==0||!Number.isInteger(sender.tab?.id))return false;
 if(!['analyze','cancel'].includes(message.kind)||typeof message.session!=='string'||message.session.length>80||!Number.isSafeInteger(message.id))return false;
 const tab=sender.tab.id,key=tab+':'+message.session;
 const known=latest.get(key);
 // Only previously accepted sessions may cancel after leaving the computer route.
 if(!WinChessScope.isBotPage(sender.url)&&(message.kind!=='cancel'||!known))return false;
 if(known&&(message.id<known.id||(message.id===known.id&&(known.kind==='cancel'||message.kind==='analyze')))){reply({cancelled:true});return false;}
 latest.set(key,{id:message.id,kind:message.kind});
 if(latest.size>256)latest.delete(latest.keys().next().value);
 (async()=>{
  if(message.kind==='cancel'){
   const contexts=await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']});
   if(contexts.length)await chrome.runtime.sendMessage({target:'engine',kind:'cancel',tab,session:message.session,id:message.id});
   return {ok:true};
  }
  // Sender URL is supplied by Chromium; no additional tabs permission is needed.
  await ensureEngine();
  const current=latest.get(key);if(current?.id!==message.id||current?.kind!=='analyze')return {cancelled:true};
  return chrome.runtime.sendMessage({target:'engine',kind:'analyze',tab,session:message.session,id:message.id,fen:message.fen,history:message.history,budget:message.budget});
 })().then(reply,e=>reply({error:e.message||'Extension engine unavailable'}));
 return true;
});
