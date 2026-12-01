// Parse bounded image headers before creating an image decoder or preview.
export function imageDimensions(bytes){
 const a=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),v=new DataView(a.buffer,a.byteOffset,a.byteLength);
 const str=(i,n)=>String.fromCharCode(...a.subarray(i,i+n));
 const u24=i=>a[i]+256*a[i+1]+65536*a[i+2];
 if(a.length>=24&&a[0]===137&&str(1,3)==='PNG'&&str(12,4)==='IHDR'&&v.getUint32(8)===13)return {width:v.getUint32(16),height:v.getUint32(20)};
 if(a.length>=30&&str(0,4)==='RIFF'&&str(8,4)==='WEBP'){
  const kind=str(12,4);
  if(kind==='VP8X')return {width:1+u24(24),height:1+u24(27)};
  if(kind==='VP8L'&&a[20]===47){const bits=v.getUint32(21,true);return {width:1+(bits&16383),height:1+((bits>>>14)&16383)};}
  if(kind==='VP8 '&&a[23]===157&&a[24]===1&&a[25]===42)return {width:v.getUint16(26,true)&16383,height:v.getUint16(28,true)&16383};
 }
 if(a.length>=4&&a[0]===255&&a[1]===216){
  let i=2;
  while(i+4<=a.length){
   if(a[i++]!==255)break;
   while(i<a.length&&a[i]===255)i++;
   const marker=a[i++];if(marker===218||marker===217)break;
   if(marker===1||(marker>=208&&marker<=215))continue;
   if(i+2>a.length)break;
   const len=v.getUint16(i);if(len<2||i+len>a.length)break;
   if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&len>=8)return {height:v.getUint16(i+3),width:v.getUint16(i+5)};
   i+=len;
  }
 }
 throw Error('Unsupported or invalid screenshot header. Use PNG, JPEG or WebP.');
}
export async function checkScreenshot(file){
 const {width,height}=imageDimensions(await file.slice(0,1024*1024).arrayBuffer());
 if(!width||!height||width>16384||height>16384||width*height>32_000_000)throw Error('Screenshot exceeds the safe dimension limit (32 megapixels).');
 return {width,height};
}
