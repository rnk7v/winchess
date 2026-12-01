import {spawn,spawnSync} from 'node:child_process';
import {access,stat} from 'node:fs/promises';
import {Chess} from 'chess.js';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
const [file,placement]=process.argv.slice(2);
if(!file||!placement)throw Error('Usage: npm run verify:release -- /absolute/path/screenshot.png "expected-piece-placement"');
await access(file);assert.ok((await stat(file)).isFile());assert.equal(placement.split('/').length,8);new Chess(`${placement} w - - 0 1`);
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)throw Error(`${cmd} ${args.join(' ')} failed (${r.status})`);};
for(const task of ['test','build','build:pages','audit:release','test:engine:real','build:extension','test:extension'])run('npm',['run',task]);
// Reserve a free loopback port to avoid mistaking an unrelated running preview for this build.
const probe=createServer();await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(0,'127.0.0.1',resolve);});const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
const url=`http://127.0.0.1:${port}`;
const preview=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort','--mode','pages'],{stdio:'inherit'});
try{
 let ready=false;for(let i=0;i<100;i++){if(preview.exitCode!==null)throw Error('Preview exited');try{const res=await fetch(url,{signal:AbortSignal.timeout(1000)});if(res.ok&&(await res.text()).includes('WinChess')){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}if(!ready)throw Error('Preview failed to start');
 const r=spawnSync(process.execPath,['scripts/smoke-pages.mjs',file,placement],{stdio:'inherit',env:{...process.env,WINCHESS_TEST_URL:url}});if(r.error)throw r.error;if(r.status!==0)throw Error('Browser acceptance test failed');
 console.log('PASS: full local release verification, including automatic screenshot analysis. Licensing review remains required.');
}finally{preview.kill('SIGTERM');}
