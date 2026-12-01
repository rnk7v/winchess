import os from 'node:os';
import {readFileSync} from 'node:fs';
import {nativeResources,overrideResources} from './resources.mjs';
export function availableMemoryGiB(){if(process.platform==='linux'){try{const match=readFileSync('/proc/meminfo','utf8').match(/^MemAvailable:\s+(\d+)\s+kB$/m);if(match)return Number(match[1])*1024/2**30;}catch{}}return os.freemem()/2**30;}
export function getNativeResources(env=process.env){return overrideResources(nativeResources({cores:os.availableParallelism(),freeGiB:availableMemoryGiB(),totalGiB:os.totalmem()/2**30}),env);}
