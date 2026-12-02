
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {chromium} from 'playwright';

const profile=await mkdtemp(join(tmpdir(),'winchess-extension-')),ext=join(profile,'downloaded-extension');

let ctx,page;

const fixture=`<!doctype html><html><head><style>body{margin:20px}wc-chess-board{display:block;position:relative;width:min(72vw,640px);aspect-ratio:1;background:#9ba}.piece{position:absolute;width:12.5%;height:12.5%;background:#3348;border-radius:50%}</style></head><body><wc-chess-board id="board-single"></wc-chess-board><script>
let board=document.querySelector('wc-chess-board');
let position='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR',black=false;
function render(){board.replaceChildren();position.split('/').forEach((rank,y)=>{let x=0;for(const p of rank){if(/[1-8]/.test(p)){x+=Number(p);continue;}const el=document.createElement('div');el.className='piece '+(p===p.toUpperCase()?'w':'b')+p.toLowerCase()+' square-'+(x+1)+(8-y);el.style.left=(black?7-x:x)*12.5+'%';el.style.top=(black?7-y:y)*12.5+'%';board.append(el);x++;}});}
window.flipBoard=()=>{black=!black;render();};
window.remount=()=>{const replacement=board.cloneNode(false);board.replaceWith(replacement);board=replacement;render();};
window.restart=()=>{position='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';render();};
window.setPosition=p=>{position=p;render();};
window.advance=()=>{position='rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR';render();};
render();</script></body></html>`;

try{
 const meta=JSON.parse(await readFile('dist-pages/downloads/extension.json','utf8'));

 execFileSync('python3',[
  '-m','zipfile','-e',
  resolve('dist-pages/downloads',meta.file),
  ext
 ],{stdio:'inherit'});

 ctx=await chromium.launchPersistentContext(
  join(profile,'browser-profile'),
  {
   ...(process.env.WINCHESS_EXTENSION_BROWSER
    ?{executablePath:process.env.WINCHESS_EXTENSION_BROWSER}
    :{channel:'chromium'}),
   headless:true,
   args:[
    '--disable-extensions-except='+ext,
    '--load-extension='+ext
   ],
   viewport:{width:1200,height:900}
  }
 );

 await ctx.route('https://www.chess.com/**',route=>
  route.fulfill({
   status:200,
   contentType:'text/html',
   body:fixture
  })
 );

 page=ctx.pages()[0]??await ctx.newPage();

 await page.bringToFront();

 page.on('pageerror',e=>
  console.error('Fixture page error:',e.message)
 );

 // Online route: expect one control panel.
 await page.goto('https://www.chess.com/play/online');

 await page.locator('#winchess-bot-panel').waitFor({
  state:'visible',
  timeout:5000
 });

 assert.equal(
  await page.locator('#winchess-bot-panel').count(),1
 );

 // Enter computer route.
 await page.evaluate(()=>
  history.pushState({},'','/play/computer/Komodo25')
 );

 await page.locator('#winchess-bot-panel').waitFor({
  state:'visible',
  timeout:5000
 });

 await page.locator('#wc-toggle').click({timeout:20000});
 await page.locator('#wc-side').selectOption('both');
 await page.locator('#wc-budget').selectOption('700');

 const line=page.locator('#winchess-bot-arrow line'),
       overlay=page.locator('#winchess-bot-arrow');

 await page.waitForFunction(()=>
  document.querySelector('#winchess-bot-arrow line')||
  /Engine unavailable|Analysis interrupted|Invalid engine|not a supported computer-practice route|Cannot verify/.test(
   document.querySelector('#winchess-bot-status')?.textContent??''
  ),
  null,{timeout:90000}
 );

 assert.equal(
  await line.count(),1,
  'Initial engine result: '+
  await page.locator('#winchess-bot-status').textContent()
 );

 console.log('PASS: initial named-bot SPA entry and engine response');

 await overlay.waitFor({state:'visible'});

 const coord=()=>line.evaluate(e=>
  ['x1','y1','x2','y2'].map(k=>Number(e.getAttribute(k)))
 );

 const before=await coord();

 await page.evaluate(()=>window.flipBoard());

 await page.waitForFunction(x=>
  Math.abs(
   Number(document.querySelector('#winchess-bot-arrow line')?.getAttribute('x1'))-(8-x)
  )<.001,before[0]
 );

 const after=await coord();

 for(let i=0;i<4;i++)
  assert.ok(Math.abs(after[i]-(8-before[i]))<.001);

 await page.setViewportSize({width:840,height:760});

 await page.waitForFunction(()=>{
  const a=document.querySelector('#winchess-bot-arrow').getBoundingClientRect(),
        b=document.querySelector('wc-chess-board').getBoundingClientRect();

  return ['x','y','width','height'].every(
   k=>Math.abs(a[k]-b[k])<=1
  );
 });

 await page.evaluate(()=>window.advance());

 await overlay.waitFor({state:'hidden',timeout:2000});
 await overlay.waitFor({state:'visible',timeout:90000});

 // Advance through irreversible pawn moves and take back.
 await page.evaluate(()=>
  window.setPosition('rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR')
 );

 await overlay.waitFor({state:'hidden',timeout:2000});
 await overlay.waitFor({state:'visible',timeout:90000});

 await page.evaluate(()=>window.advance());

 await overlay.waitFor({state:'hidden',timeout:2000});
 await overlay.waitFor({state:'visible',timeout:90000});

 // Replace the DOM board mid-round.
 await page.evaluate(()=>window.remount());

 await overlay.waitFor({state:'hidden',timeout:2000});
 await overlay.waitFor({state:'visible',timeout:90000});

 assert.equal(
  await page.locator('#wc-toggle').textContent(),
  'Disable overlay'
 );

 assert.equal(
  await page.locator('#wc-budget').inputValue(),'700'
 );

 // A fresh initial board begins the next round.
 await page.evaluate(()=>window.restart());

 await overlay.waitFor({state:'hidden',timeout:2000});
 await overlay.waitFor({state:'visible',timeout:90000});

 assert.equal(
  await page.locator('#wc-toggle').textContent(),
  'Disable overlay'
 );

 assert.equal(
  await page.locator('#wc-side').inputValue(),'both'
 );

 await page.evaluate(()=>window.advance());

 await overlay.waitFor({state:'hidden',timeout:2000});
 await overlay.waitFor({state:'visible',timeout:90000});

 // Switching named bots preserves settings.
 await page.evaluate(()=>{
  history.pushState({},'','/play/computer/Martin');
  window.restart();
 });

 await overlay.waitFor({state:'hidden',timeout:2000});
 await overlay.waitFor({state:'visible',timeout:90000});

 assert.equal(
  await page.locator('#wc-toggle').textContent(),
  'Disable overlay'
 );

 // Online SPA route: expect one visible control panel.
 await page.evaluate(()=>
  history.pushState({},'','/play/online')
 );

 await page.locator('#winchess-bot-panel').waitFor({
  state:'visible',
  timeout:5000
 });

 assert.equal(
  await page.locator('#winchess-bot-panel').count(),1
 );

 // Direct online navigation: expect one control panel.
 await page.goto('https://www.chess.com/play/online');

 await page.locator('#winchess-bot-panel').waitFor({
  state:'visible',
  timeout:5000
 });

 assert.equal(
  await page.locator('#winchess-bot-panel').count(),1
 );

 await page.goto(
  'https://www.chess.com/play/computer/Komodo25'
 );

 await page.locator('#wc-toggle').click({timeout:20000});
 await page.locator('#wc-budget').selectOption('700');

 await overlay.waitFor({
  state:'visible',
  timeout:90000
 });

 console.log('PASS: packaged local extension engine, named-bot routes, SPA entry, takeback, alignment, rotation, resize, stale-arrow removal, board remount, consecutive rounds and online-route panel support (synthetic fixture).');

}catch(error){

 if(page&&!page.isClosed()){
  console.error(
   'Extension test diagnostic:',
   await page.evaluate(()=>({
    url:location.href,
    hidden:document.hidden,
    status:document.querySelector('#winchess-bot-status')?.textContent,
    toggle:document.querySelector('#wc-toggle')?.textContent,
    arrow:!!document.querySelector('#winchess-bot-arrow line')
   })).catch(()=>null)
  );
 }

 throw error;

}finally{
 await ctx?.close();
 await rm(profile,{recursive:true,force:true});
}
