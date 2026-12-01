import assert from 'node:assert/strict';
export async function smokeTraining(page){
 await page.locator('#modeTraining').click();
 await page.waitForSelector('#practiceArrow line',{state:'attached',timeout:90000});
 assert.equal(await page.locator('#practiceBoard .square').count(),64);
 assert.equal(await page.locator('#normalWorkspace').isVisible(),false);
 const read=()=>page.locator('#practiceArrow line').evaluate(n=>['x1','y1','x2','y2'].map(k=>Number(n.getAttribute(k))));
 const before=await read();await page.locator('#practiceFlip').click();
 const after=await read();for(let i=0;i<4;i++)assert.ok(Math.abs(after[i]-(8-before[i]))<.00001,'Rotated geometry differs');
 const original=page.viewportSize();
 for(const width of [1100,690,390]){
  await page.setViewportSize({width,height:850});
  await page.locator('#practiceBoard').scrollIntoViewIfNeeded();
  const box=await page.locator('#practiceBoard').boundingBox(),overlay=await page.locator('#practiceArrow').boundingBox();
  for(const key of ['x','y','width','height'])assert.ok(Math.abs(box[key]-overlay[key])<=1,'Overlay drift on resize: '+key);
 }
 if(original)await page.setViewportSize(original);
 await page.locator('#practiceHints').uncheck();
 assert.equal(await page.locator('#practiceArrow line').count(),0);
 await page.locator('#practiceBoard [data-square=e2]').click();
 await page.locator('#practiceBoard [data-square=e4]').click();
 assert.match(await page.locator('#practiceHistory').innerText(),/e4/);
 await page.locator('#practiceUndo').click();
 assert.equal(await page.locator('#practiceHistory').innerText(),'');
 await page.locator('#practiceHints').check();
 await page.locator('#modeNormal').click();
 assert.equal(await page.locator('#practiceArrow line').count(),0);
 assert.equal(await page.locator('#normalWorkspace').isVisible(),true);
 await page.locator('#modeTraining').click();
 await page.waitForSelector('#practiceArrow line',{state:'attached',timeout:90000});
 // A position change must remove the existing recommendation synchronously.
 const cleared=await page.evaluate(()=>{
  document.querySelector('#practiceBoard [data-square=e2]').click();
  document.querySelector('#practiceBoard [data-square=e4]').click();
  return document.querySelector('#practiceArrow line')===null;
 });
 assert.equal(cleared,true);
 await page.locator('#practiceType').selectOption('b');
 await page.locator('#practiceReset').click();
 await page.waitForFunction(()=>document.querySelector('#practiceHistory').textContent.trim().length>0,{},{timeout:90000});
 await page.waitForSelector('#practiceArrow line',{state:'attached',timeout:90000});
 await page.locator('#modeCapture').click();
 assert.equal(await page.locator('#practiceArrow line').count(),0);
 // Synthetic MediaStream tests lifecycle; these are not real permission-picker tests.
 await page.evaluate(()=>{
  Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>{throw new DOMException('Denied','NotAllowedError');}});
 });
 await page.locator('#captureStart').click();
 await page.waitForFunction(()=>document.querySelector('#captureStatus').textContent.includes('Sharing not started'));
 await page.evaluate(()=>{
  Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>{
   const c=document.createElement('canvas');c.width=640;c.height=360;
   const ctx=c.getContext('2d');ctx.fillStyle='#193421';ctx.fillRect(0,0,640,360);
   const stream=c.captureStream(10);const track=stream.getVideoTracks()[0];window.__testCaptureTrack=track;
   const paint=setInterval(()=>{if(track.readyState==='ended'){clearInterval(paint);return;}ctx.fillRect(0,0,640,360);},100);return stream;
  }});
 });
 await page.locator('#captureStart').click();
 await page.waitForSelector('#captureFrames img',{timeout:20000});
 assert.equal(await page.locator('#captureFrames button').first().isDisabled(),true);
 await page.locator('#captureStop').click();
 assert.equal(await page.evaluate(()=>window.__testCaptureTrack.readyState),'ended');
 assert.equal(await page.locator('#captureFrames button').first().isDisabled(),false);
 await page.locator('#captureStart').click();
 await page.waitForFunction(()=>document.querySelector('#captureVideo').srcObject!==null,{},{timeout:20000});
 await page.locator('#modeNormal').click();
 assert.equal(await page.evaluate(()=>window.__testCaptureTrack.readyState),'ended');
 assert.equal(await page.locator('#captureFrames img').count(),0);
 console.log('PASS: training geometry, rotation, responsive sizes, legal moves, undo, stale hint removal, bot play and simulated capture lifecycle.');
}
