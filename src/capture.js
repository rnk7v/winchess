import {FrameBuffer} from '../lib/training-session.mjs';
export function mountCapture(root,onReview){
 root.innerHTML=`<div class="training-grid"><section class="panel"><h2>Screen capture · local review</h2><video id="captureVideo" muted playsinline hidden></video><p class="hint">Select a practice or recorded-game window. Frames stay in memory. Stop capture before reviewing a position.</p><button id="captureStart" type="button">Share window</button> <button id="captureStop" type="button" disabled>Stop capture</button><p id="captureStatus" class="status" role="status">No screen shared.</p></section><section class="panel"><h2>Recent distinct frames</h2><p class="hint">Up to 12 frames, sampled every 2 seconds. Review starts only after sharing stops.</p><div id="captureFrames" class="capture-frames"></div><button id="captureClear" type="button">Discard frames</button></section></div>`;
 const el=id=>root.querySelector('#'+id),video=el('captureVideo'),frames=new FrameBuffer(12);
 const canvas=document.createElement('canvas'),thumb=document.createElement('canvas');
 thumb.width=48;thumb.height=48;
 let stream=null,timer=null,pending=false,epoch=0,active=false,urls=new Map();
 const status=s=>{el('captureStatus').textContent=s;};
 function render(){
  const current=new Set(frames.frames.map(f=>f.blob));
  for(const [blob,url] of urls)if(!current.has(blob)){URL.revokeObjectURL(url);urls.delete(blob);}
  const list=el('captureFrames');list.replaceChildren();
  frames.frames.forEach(({blob},i)=>{
   const btn=document.createElement('button'),img=document.createElement('img');
   let url=urls.get(blob);if(!url){url=URL.createObjectURL(blob);urls.set(blob,url);}
   img.src=url;img.alt='Captured frame '+(i+1);btn.append(img);btn.disabled=!!stream||pending;
   btn.onclick=()=>{if(!stream&&!pending)onReview(new File([blob],'captured-position.png',{type:'image/png'}));};list.append(btn);
  });
 }
 function stop(note='Capture stopped. Choose a frame for review.'){
  epoch++;clearInterval(timer);timer=null;const s=stream;stream=null;s?.getTracks().forEach(t=>t.stop());video.srcObject=null;video.hidden=true;
  pending=false;el('captureStart').disabled=false;el('captureStop').disabled=true;status(note);render();
 }
 async function sample(){
  const id=epoch;if(!stream||pending||video.readyState<2||!video.videoWidth)return;pending=true;
  try{
   const ratio=Math.min(1,1920/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.round(video.videoWidth*ratio);canvas.height=Math.round(video.videoHeight*ratio);
   canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
   const ctx=thumb.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0,48,48);
   const pixels=ctx.getImageData(0,0,48,48).data;let key='';for(let i=0;i<pixels.length;i+=4)key+=String.fromCharCode((pixels[i]>>4)*256+(pixels[i+1]>>4)*16+(pixels[i+2]>>4));
   if(frames.frames.at(-1)?.key===key)return;
   const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));if(id!==epoch||!stream||!blob)return;
   if(frames.add(key,blob)){render();status('Sharing · '+frames.frames.length+' distinct recent frames retained.');}
  }catch(e){if(id===epoch)stop('Capture failed: '+e.message);}finally{if(id===epoch)pending=false;}
 }
 el('captureStart').onclick=async()=>{
  if(!active||stream||pending)return;
  if(!navigator.mediaDevices?.getDisplayMedia){status('Screen capture is unavailable in this browser. Use Normal mode.');return;}
  const id=++epoch;pending=true;el('captureStart').disabled=true;el('captureStop').disabled=false;status('Choose a window in the browser picker.');
  try{
   const picked=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
   if(id!==epoch||!active){picked.getTracks().forEach(t=>t.stop());return;}
   stream=picked;for(const track of picked.getTracks())track.addEventListener('ended',()=>{if(id===epoch)stop();},{once:true});
   video.srcObject=stream;video.hidden=false;await video.play();if(id!==epoch)return;
   pending=false;render();await sample();if(id===epoch)timer=setInterval(sample,2000);
  }catch(e){if(id===epoch)stop('Sharing not started: '+e.message);}
 };
 el('captureStop').onclick=()=>stop();
 el('captureClear').onclick=()=>{frames.clear();render();};
 return {activate(){active=true;render();},deactivate(){active=false;stop();frames.clear();render();}};
}
