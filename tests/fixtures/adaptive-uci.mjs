import {createInterface} from 'node:readline';
let position='',timer=null,active=false;
const line=(depth,score,move='e2e4')=>console.log(`info depth ${depth} score cp ${score} pv ${move}`);
function finish(move='e2e4'){if(!active)return;active=false;clearTimeout(timer);console.log(`bestmove ${move}`);}
for await(const cmd of createInterface({input:process.stdin})){
 if(cmd==='uci')console.log('id name AdaptiveMock\nuciok');
 else if(cmd==='isready')console.log('readyok');
 else if(cmd.startsWith('position '))position=cmd;
 else if(cmd.startsWith('go ')){
  if(active)process.exit(4);active=true;
  if(position.includes('unstable')){line(15,10);line(16,50);line(17,90);line(18,100);}
  else if(position.includes('bounded')){line(15,20);line(16,20);line(17,20);console.log('info depth 18 score cp 100 lowerbound pv e2e4');line(18,20);}
  else{for(let i=15;i<=18;i++)line(i,20);}
  timer=setTimeout(()=>finish(),100);
 }else if(cmd==='stop'){
  if(!active)continue;
  if(position.includes('changed')){line(19,50,'d2d4');finish('d2d4');}
  else finish();
 }
}
