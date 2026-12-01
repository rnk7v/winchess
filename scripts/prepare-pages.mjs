import {pagesHeaders} from '../lib/security-headers.mjs';
import {mkdir,copyFile,readFile,writeFile,stat} from 'node:fs/promises';
const pkg=JSON.parse(await readFile('node_modules/stockfish/package.json','utf8'));
if(pkg.version!=='19.0.1')throw Error('Expected stockfish@19.0.1. Run npm run prepare:pages.');
await mkdir('public/engine',{recursive:true});
for(const flavor of ['lite','lite-single'])for(const ext of ['js','wasm']){const name=`stockfish-19-${flavor}.${ext}`;const src=`node_modules/stockfish/bin/${name}`;if((await stat(src)).size>25*1024*1024)throw Error('Pages asset too large: '+name);await copyFile(src,`public/engine/${name}`);}
await mkdir('public/models',{recursive:true});await mkdir('public/ort',{recursive:true});
await copyFile('node_modules/@scoriiu/fenshot/model/chess-tiles-v2.onnx','public/models/chess-tiles-v2.onnx');
for(const ext of ['mjs','wasm'])await copyFile(`node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.${ext}`,`public/ort/ort-wasm-simd-threaded.${ext}`);
await writeFile('public/_headers',pagesHeaders());
await writeFile('public/engine/SOURCE.txt',`Stockfish.js 19.0.1, unmodified browser binaries, GPL-3.0.\nLocal source archive (revision 0d5dd7944f88c817c07a26bc4fb1905d5f9c46d6): /stockfish-source/source.zip\nLocal Lite NNUE network: /stockfish-source/nn-61e7af4bb97d.nnue\nNNUE SHA-256: 61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b\nBuild with upstream build.js and Emscripten 6.0.9; use --all --only-lite or --all --only-lite-single. See upstream README for prerequisites.\nCorresponding upstream source and build instructions: https://github.com/nmrugg/stockfish.js/tree/v19.0.1\nRelease: https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.1\nPackage: https://www.npmjs.com/package/stockfish/v/19.0.1\nUpstream engine: https://github.com/official-stockfish/Stockfish/tree/sf_19\nLicense: https://www.gnu.org/licenses/gpl-3.0.txt\n`);
let license=false;for(const name of ['Copying.txt','COPYING','LICENSE','LICENSE.txt']){try{await copyFile(`node_modules/stockfish/${name}`,'public/engine/LICENSE.txt');license=true;break;}catch(e){if(e.code!=='ENOENT')throw e;}}
if(!license){try{await copyFile('GPL-3.0.txt','public/engine/LICENSE.txt');}catch{throw Error('Stockfish GPL license not found. Supply the upstream Copying.txt as GPL-3.0.txt.');}}

await import('./collect-notices.mjs');
