import {build} from 'vite';
import {mkdir,rm,copyFile,readFile,writeFile,cp,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('dist-extension');
const pkg=JSON.parse(await readFile('node_modules/stockfish/package.json','utf8'));assert.equal(pkg.version,'19.0.1');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const [entry,name,global] of [['content-entry.js','content.js','WinChessContent'],['scope-entry.js','scope.js','WinChessScopeBundle'],['engine-entry.js','engine.js','WinChessEngine']]){
 await build({configFile:false,publicDir:false,build:{outDir:out,emptyOutDir:false,sourcemap:false,minify:true,lib:{entry:resolve('extension',entry),name:global,formats:['iife'],fileName:()=>name}}});
}
for(const name of ['manifest.json','background.js','overlay.css','engine.html'])await copyFile('extension/'+name,out+'/'+name);
await mkdir(out+'/stockfish');
for(const ext of ['js','wasm']){const name='stockfish-19-lite-single.'+ext;await copyFile('node_modules/stockfish/bin/'+name,out+'/stockfish/'+name);}
for(const name of ['licenses','stockfish-source'])await cp('dist-pages/'+name,out+'/'+name,{recursive:true});
for(const name of ['LICENSE.txt','SOURCE.txt'])await copyFile('dist-pages/engine/'+name,out+'/stockfish/'+name);
await writeFile(out+'/stockfish/SOURCE.txt',(await readFile('dist-pages/engine/SOURCE.txt','utf8')).replaceAll('/stockfish-source/','https://winchess.pages.dev/stockfish-source/')+'\nThe stockfish-source folder, when included in the ZIP, contains the same source and network files.\n');
await copyFile('extension/README.md',out+'/README.md');
for(const name of ['content.js','scope.js','engine.js','manifest.json','stockfish/stockfish-19-lite-single.wasm'])assert.ok((await stat(out+'/'+name)).size>0);
console.log('PASS: unpacked extension built at '+out);
