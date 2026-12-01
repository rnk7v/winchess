import {createInterface} from 'node:readline';
let position='';
for await(const line of createInterface({input:process.stdin})){
 if(line==='uci')console.log('id name MockStockfish\nuciok');
 if(line==='isready')console.log('readyok');
 if(line.startsWith('position '))position=line;
 if(line.startsWith('go ')){
  if(position.includes('crash'))process.exit(3);
  if(position.includes('hang'))continue;
  const move=position.includes('e2e4')?'e7e5':'e2e4';
  await new Promise(r=>setTimeout(r,30));
  console.log(`info depth 9 score cp 20 pv ${move}\nbestmove ${move}`);
 }
}
