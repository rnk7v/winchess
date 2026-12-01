import {createHash} from 'node:crypto';
import {smokeTraining} from './smoke-training.mjs';
// Optional local E2E test. Start npm run preview:pages in another terminal first.
import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {Chess} from 'chess.js';
let chromium;try{({chromium}=await import('playwright'));}catch{throw Error('Run npm run prepare:pages to install the locked browser test dependency.');}
const url=process.env.WINCHESS_TEST_URL||'http://127.0.0.1:4181';const args=process.argv.slice(2);const browser=await chromium.launch({headless:true,...(process.env.CHESSSCAN_BROWSER?{executablePath:process.env.CHESSSCAN_BROWSER}:{})});
try{const page=await browser.newPage();const errors=[];const external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{const u=new URL(r.url());if(['http:','https:'].includes(u.protocol)&&u.origin!==new URL(url).origin)external.push(u.origin);});const response=await page.goto(url);assert.ok(response?.ok());const headers=response.headers();assert.ok(headers['content-security-policy'],'Missing CSP');assert.ok(headers['permissions-policy'],'Missing Permissions Policy');await page.getByRole('heading',{name:'One screenshot. One best move.'}).waitFor();assert.equal(await page.title(),'WinChess — Chess position analysis');assert.equal(await page.evaluate(()=>crossOriginIsolated),true,'Pages preview lacks isolation');
 const expected=JSON.parse(await readFile('dist-pages/downloads/extension.json','utf8'));
 const homeDownload=page.locator('#downloadExtension');
 assert.equal(await homeDownload.getAttribute('href'),'/downloads/'+expected.file);
 await page.locator('#installExtension').click();
 await page.getByRole('heading',{name:'Bring WinChess to your practice board.'}).waitFor();
 assert.equal(await page.locator('#checksum').textContent(),expected.sha256);
 const link=page.locator('#extension-download');
 assert.equal(await link.getAttribute('href'),'/downloads/'+expected.file);
 const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);
 assert.equal(download.suggestedFilename(),expected.file);
 const downloaded=await readFile(await download.path());
 assert.equal(downloaded.length,expected.bytes);
 assert.equal(createHash('sha256').update(downloaded).digest('hex'),expected.sha256,'Public extension differs from verified build');
 await download.delete();
 for(const path of ['/downloads/SHA256SUMS.txt','/downloads/extension.json','/engine/SOURCE.txt','/engine/LICENSE.txt','/stockfish-source/source.zip','/stockfish-source/nn-61e7af4bb97d.nnue']){
  const local=await readFile('dist-pages'+path),res=await page.request.get(new URL(path,url).href);assert.ok(res.ok(),'Missing public asset: '+path);
  assert.equal(createHash('sha256').update(await res.body()).digest('hex'),createHash('sha256').update(local).digest('hex'),'Public asset differs: '+path);
 }
 await page.goto(url);await page.locator('#installExtension').waitFor();
 console.log('PASS: public extension installer, ZIP download, SHA-256, source and license assets');
 for(const variant of ['lite-single','lite']){const r=await page.evaluate(async variant=>{const w=new Worker(`/engine/stockfish-19-${variant}.js`);try{return await new Promise((resolve,reject)=>{let stage=0,score=null;const t=setTimeout(()=>reject(Error('Engine handshake/search timeout: '+variant)),90000);const finish=(error,value)=>{clearTimeout(t);error?reject(error):resolve(value);};w.onerror=e=>finish(Error(e.message||'Worker failed'));w.onmessage=e=>{for(const line of String(e.data).split(/\r?\n/)){if(line.trim()==='uciok'&&stage===0){stage=1;w.postMessage('setoption name Threads value '+(variant==='lite'?2:1));w.postMessage('setoption name Hash value 64');w.postMessage('isready');}else if(line.trim()==='readyok'&&stage===1){stage=2;w.postMessage('position startpos');w.postMessage('go movetime 1800');}else if(line.startsWith('info ')&&line.includes(' pv ')&&line.includes(' score '))score=line;else if(line.startsWith('bestmove '))finish(null,{move:line.split(/\s+/)[1],score});}};w.postMessage('uci');});}finally{w.terminate();}},variant);assert.ok(r.score);assert.ok(new Chess().move({from:r.move.slice(0,2),to:r.move.slice(2,4)}));console.log('PASS:',variant,r.move);}
 if(args[0]){await page.locator('#file').setInputFiles(args[0]);await page.waitForFunction(()=>document.querySelector('#fen')?.value?.split(' ').length===6,{},{timeout:90000});const fen=await page.locator('#fen').inputValue();assert.doesNotThrow(()=>new Chess(fen));if(args[1])assert.equal(fen.split(' ')[0],args[1].split(' ')[0],'Recognized placement differs from expected');await page.waitForSelector('#result .description',{timeout:90000});const move=await page.locator('#result .move').textContent();assert.ok(new Chess(fen).moves().includes(move),'Displayed move is not legal');assert.equal(await page.locator('#arrow line').count(),1,'Missing move arrow');console.log('PASS: automatic app screenshot pipeline',fen,move);
 const result=await page.locator('#result').innerText();
 const first=await page.locator('#board .square').first().getAttribute('aria-label');
 const readArrow=()=>page.locator('#arrow line').evaluate(el=>['x1','y1','x2','y2'].map(k=>Number(el.getAttribute(k))));
 const beforeArrow=await readArrow();
 await page.locator('#flip').click();
 assert.equal(await page.locator('#fen').inputValue(),fen,'View rotation changed FEN');
 assert.equal(await page.locator('#result').innerText(),result,'View rotation discarded engine result');
 assert.deepEqual(await readArrow(),beforeArrow.map(x=>8-x),'Arrow coordinates did not rotate');
 const firstRotated=await page.locator('#board .square').first().getAttribute('aria-label');
 assert.notEqual(firstRotated,first);
 const view=await page.locator('#flip').innerText();
 const imageBytes=(await readFile(args[0])).toString('base64');
 const mime=/\.jpe?g$/i.test(args[0])?'image/jpeg':/\.webp$/i.test(args[0])?'image/webp':'image/png';
 await page.evaluate(({imageBytes,mime})=>{
   const transfer=new DataTransfer();
   transfer.items.add(new File([Uint8Array.from(atob(imageBytes),c=>c.charCodeAt(0))],'clipboard-image',{type:mime}));
   document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:transfer,bubbles:true,cancelable:true}));
 },{imageBytes,mime});
 assert.equal(await page.locator('#result .description').count(),0,'Clipboard paste did not clear the previous result');
 await page.waitForSelector('#result .description',{timeout:90000});
 assert.equal(await page.locator('#fen').inputValue(),fen,'Repeated scan changed canonical position');
 assert.equal(await page.locator('#flip').innerText(),view,'Repeated scan reset the view');
 assert.equal(await page.locator('#board .square').first().getAttribute('aria-label'),firstRotated);
 await page.reload();
 await page.locator('#flip').waitFor();
 assert.equal(await page.locator('#flip').innerText(),view,'Reload reset the view');
 await page.locator('#file').setInputFiles(args[0]);
 await page.waitForSelector('#result .description',{timeout:90000});
 assert.equal(await page.locator('#fen').inputValue(),fen);
 assert.equal(await page.locator('#board .square').first().getAttribute('aria-label'),firstRotated);
 // Editing a displayed square must change its canonical coordinate, not its screen index.
 const game=new Chess(fen), occupied=game.board().flat().find(Boolean);
 const target=page.locator('#board .square[aria-label^="'+occupied.square+' "]');
 await page.locator('.edit summary').click();
 await page.locator('#palette button[title="Erase"]').click();
 await target.click();
 game.remove(occupied.square);
 assert.equal((await page.locator('#fen').inputValue()).split(' ')[0],game.fen().split(' ')[0],'Editing rotated view changed wrong square');
 console.log('PASS: rotation preserves FEN, result, arrows, clipboard paste, reload and canonical editing.');
}else console.log('Screenshot E2E skipped: pass image path and optional expected placement.');
 await smokeTraining(page);
 assert.deepEqual(errors,[],'Unhandled page errors');assert.deepEqual(external,[],'Unexpected external network requests');
}finally{await browser.close();}
