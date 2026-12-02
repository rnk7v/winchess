// Single source of truth for supported computer-practice URLs.
// Browser permissions remain site-scoped to allow safe SPA route detection.
const HOSTS=Object.freeze(['www.chess.com','chess.com']);
const BOT_PATH=/^\/play\/computer(?:\/[A-Za-z0-9][A-Za-z0-9_.-]{0,127})?\/?$/;

function parseSupportedURL(value){
 try{
  const u=new URL(value);
  return u.protocol==='https:'&&HOSTS.includes(u.hostname)&&!u.port&&!u.username&&!u.password?u:null;
 }catch{return null;}
}
export function chessOrigin(value){return parseSupportedURL(value)?.origin??null;}
export function isBotPage(value){
 const u=parseSupportedURL(value);
 return u!==null&&BOT_PATH.test(u.pathname);
}
