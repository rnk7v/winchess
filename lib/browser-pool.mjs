// Fall back to single-threaded WASM only if initialization fails, not on a failed search.
export class BrowserEnginePool {
 constructor({threads,create}){this.threads=threads;this.create=create;this.engine=create(threads);this.tail=Promise.resolve();this.pending=0;}
 analyze(...args){if(this.pending>=2)return Promise.reject(Error('Engine busy'));this.pending++;const signal=args[2];const task=this.tail.then(async()=>{
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
  try{await this.engine.warm(signal);}catch(error){if(signal?.aborted||this.threads===1)throw error;this.engine.close();this.threads=1;this.engine=this.create(1);await this.engine.warm(signal);}
  return this.engine.analyze(...args);
 });this.tail=task.catch(()=>{});return task.finally(()=>this.pending--);}
}
