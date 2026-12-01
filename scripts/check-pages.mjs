import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pagesHeaders} from '../lib/security-headers.mjs';
import {readdir,stat,access,readFile} from 'node:fs/promises';
const max=25*1024*1024;let count=0;async function walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const p=dir+'/'+entry.name;if(entry.isDirectory())await walk(p);else{count++;if((await stat(p)).size>max)throw Error('Pages asset exceeds 25 MiB: '+p);}}}
await walk('dist-pages');for(const f of ['index.html','favicon.svg','licenses/NOTICES.txt','licenses/SUPPLEMENT.txt','licenses/ONNX-LICENSE.txt','licenses/ONNX-ThirdPartyNotices.txt','stockfish-source/source.zip','stockfish-source/nn-61e7af4bb97d.nnue','_headers','engine/stockfish-19-lite.js','engine/stockfish-19-lite.wasm','engine/stockfish-19-lite-single.js','engine/stockfish-19-lite-single.wasm','engine/LICENSE.txt','engine/SOURCE.txt','models/chess-tiles-v2.onnx','ort/ort-wasm-simd-threaded.wasm'])await access('dist-pages/'+f);
const version=JSON.parse(await readFile('package.json','utf8')).version;
const meta=JSON.parse(await readFile('dist-pages/downloads/extension.json','utf8'));
assert.equal(meta.version,version);assert.equal(meta.file,'winchess-extension-v'+version+'.zip');
const zip=await readFile('dist-pages/downloads/'+meta.file);
assert.equal(zip.length,meta.bytes);assert.equal(zip.subarray(0,4).toString('hex'),'504b0304');
assert.equal(createHash('sha256').update(zip).digest('hex'),meta.sha256);
assert.equal(await readFile('dist-pages/downloads/SHA256SUMS.txt','utf8'),meta.sha256+'  '+meta.file+'\n');
const install=await readFile('dist-pages/extension/index.html','utf8');
assert.ok(install.includes('/downloads/'+meta.file)&&install.includes(meta.sha256));
await access('dist-pages/extension/install.css');
const headers=await readFile('dist-pages/_headers','utf8');if(headers!==pagesHeaders())throw Error('Missing or unexpected security headers');console.log(`Pages assets checked: ${count} files, each <= 25 MiB. Preview and verify before deploying.`);
