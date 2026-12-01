// Overlapping, bounded search windows for screenshots with small boards or multiple panes.
export function searchRegions(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<256||height<256)return [];
 const out=[],seen=new Set();const add=(x,y,w,h)=>{x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.round(h);const k=[x,y,w,h].join(':');if(w<256||h<256||x<0||y<0||x+w>width||y+h>height||seen.has(k))return;seen.add(k);out.push({x,y,w,h});};
 if(width>=height){const w=Math.floor(width*.68);add(0,0,w,height);add(width-w,0,w,height);}
 else{const h=Math.floor(height*.68);add(0,0,width,h);add(0,height-h,width,h);}
 const w=Math.floor(width*.72),h=Math.floor(height*.72);add(Math.floor((width-w)/2),Math.floor((height-h)/2),w,h);return out;
}
