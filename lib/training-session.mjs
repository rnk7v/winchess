// All training advice is tied to an exact position and a session revision.
export function squareIndex(square){
 if(typeof square!=='string'||!/^[a-h][1-8]$/.test(square))throw Error('Invalid square');
 return (8-Number(square[1]))*8+square.charCodeAt(0)-97;
}
export function squareAt(index,black=false){
 if(!Number.isInteger(index)||index<0||index>63)throw Error('Invalid board index');
 const i=black?63-index:index;
 return 'abcdefgh'[i%8]+(8-Math.floor(i/8));
}
export function squareCenter(square,black=false){
 const i=squareIndex(square),j=black?63-i:i;
 return [j%8+.5,Math.floor(j/8)+.5];
}
export class SearchRevision{
 #id=0;
 #controller=null;
 begin(){this.cancel();this.#controller=new AbortController();return {id:this.#id,signal:this.#controller.signal};}
 cancel(){this.#id++;this.#controller?.abort();this.#controller=null;}
 current(ticket){return ticket.id===this.#id&&!ticket.signal.aborted;}
}
export class FrameBuffer{
 #frames=[];
 constructor(max=12){if(!Number.isInteger(max)||max<1||max>32)throw Error('Invalid frame limit');this.max=max;}
 add(key,blob){if(this.#frames.at(-1)?.key===key)return false;this.#frames.push({key,blob});if(this.#frames.length>this.max)this.#frames.shift();return true;}
 get frames(){return this.#frames.slice();}
 clear(){this.#frames=[];}
}
