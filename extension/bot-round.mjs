// Bot-practice round state. DOM replacement is not, on its own, proof of a new game.
const placement=fen=>fen.split(' ')[0];
export class BotRound {
 constructor({start,replay,resolve}){
  this.start=start;this.replay=replay;this.resolve=resolve;this.number=0;this.reset();
 }
 reset(){
  this.number++;this.history=[];this.game=this.replay([]);this.fen=this.game.fen();
  this.blocked=false;this.rejected=null;this.terminal=this.game.isGameOver();
 }
 observe(key){
  const initial=placement(this.start);
  if(key===placement(this.fen)&&!this.blocked)return {kind:'same'};
  if(key===initial&&this.terminal){
   this.reset();return {kind:'new-round'};
  }
  if(key===placement(this.fen)){this.blocked=false;this.rejected=null;return {kind:'recovered'};}
  if(key===this.rejected)return {kind:'blocked'};
  if(!this.terminal){
   try{
    const found=this.resolve(this.history,key);
    if(['same','matched'].includes(found.kind)&&!found.rotated&&placement(found.fen)===key){
     const game=this.replay(found.history);
     if(game.fen()!==found.fen)throw Error('Inconsistent history');
     this.history=found.history;this.fen=found.fen;this.game=game;this.terminal=game.isGameOver();this.blocked=false;this.rejected=null;return {kind:found.kind};
    }
   }catch{}
  }
  // A standard initial position without a legal continuation begins a new round.
  // A legal return to the starting placement (e.g. knights returning) retains history.
  if(key===initial){this.reset();return {kind:'new-round'};}
  this.blocked=true;this.rejected=key;return {kind:'blocked'};
 }
}
