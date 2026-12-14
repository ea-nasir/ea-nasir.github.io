import assert from 'node:assert/strict'
import {deck,createGame,step,legal,active,current,alive,top,rank,suit,value} from './src/engine.ts'
const start=(n=3,seed=12)=>createGame(['A','B','C','D','E','F'].slice(0,n),seed)
const go=(g,type,card)=>step(g,{type,card,suit:card})
function fixture(hand,up='10H',penalty=0,n=3){
 const g=start(n);g.opening=false;g.turn=0;g.phase={kind:penalty?'penalty':'normal'}
 g.discards=[up];g.effective=suit(up);g.penalty=penalty
 for(const p of g.players){p.hand=[];p.eligible=false}
 current(g).hand=[...hand];current(g).eligible=hand.includes('3S')
 g.stock=deck.filter(c=>c!==up&&!hand.includes(c))
 for(const p of g.players.slice(1))p.hand=[g.stock.pop(),g.stock.pop()]
 return g
}
function onTop(g,c){
 const i=g.stock.indexOf(c);assert.ok(i>=0);g.stock.splice(i,1);g.stock.push(c)
}
function invariant(g){
 const cards=[...g.stock,...g.discards,...g.aside,...g.players.flatMap(p=>p.hand)]
 if(g.phase.kind==='drawn')cards.push(g.phase.card)
 assert.deepEqual(cards.sort(),deck.slice().sort())
 assert.ok([0,2,4,5,6,8].includes(g.penalty))
 if(g.penalty)assert.ok(g.penalty===5?top(g)==='5D':rank(top(g))==='2')
 if(!['finished','roundOver'].includes(g.phase.kind)){
  assert.ok(active(g).includes(current(g)))
  assert.ok(legal(g).length)
 }
 if(g.phase.kind==='announce')assert.equal(current(g).hand.length,1)
 if(g.phase.kind==='finished')assert.ok(alive(g).length<=1)
 for(const p of g.players)if(p.eligible)assert.ok(p.hand.includes('3S'))
}
const cases=[]
const test=(name,fn)=>cases.push([name,fn])
test('Initial setup, clockwise, invalid names and off-turn actions',()=>{
 assert.throws(()=>start(1));assert.throws(()=>createGame(['a','A'],1))
 for(let i=2;i<=6;i++){
  const g=start(i);invariant(g);assert.equal(g.turn,1);assert.equal(g.stock.length,51-5*i)
  assert.ok(g.players.every(p=>p.hand.length===5&&p.lives===3))
  assert.throws(()=>go(g,'draw'));assert.deepEqual(g,start(i))
 }
})
test('All 52 opening cards',()=>{
 const seen=new Set()
 for(let seed=1;seen.size<52&&seed<3000;seed++){
  const g=go(start(3,seed*91513),'show'),c=top(g);seen.add(c)
  assert.equal(g.penalty,c==='5D'?5:rank(c)==='2'?2:0)
  assert.equal(g.phase.kind,g.penalty?'penalty':rank(c)==='8'?'openingSuit':'normal')
  if(rank(c)==='8'){
   const h=go(g,'suit','S');assert.equal(h.turn,g.turn);assert.equal(h.effective,'S');assert.equal(h.phase.kind,'normal')
  }
 }
 assert.equal(seen.size,52)
})
test('Voluntary draw, separation, no hand switch, keep',()=>{
 const g=fixture(['7H','4D']);onTop(g,'8C')
 const h=go(g,'draw');assert.throws(()=>go(h,'play','7H'))
 assert.equal(current(h).hand.length,2);assert.equal(go(h,'keep').players[0].hand.length,3)
 assert.equal(go(h,'play','8C').phase.kind,'chooseSuit');invariant(h)
})
test('Opening combo from drawn ace, mandatory continuation and repeated rank',()=>{
 let g=fixture(['KS','AC','2D','4S']);onTop(g,'AH')
 g=go(go(g,'draw'),'play','AH');assert.throws(()=>go(g,'draw'))
 for(const c of ['KS','AC','2D'])g=go(g,'play',c)
 assert.equal(g.phase.kind,'announce');assert.equal(g.penalty,2)
 g=go(go(g,'announce'),'show');assert.equal(g.phase.kind,'penalty')
 g=fixture(['KH','KC','9D','8S']);g.players[1].hand=['KD','4C']
 g=go(go(g,'play','KH'),'play','KC');assert.equal(g.phase.kind,'handoff')
 g=go(go(g,'show'),'play','KD');assert.equal(g.phase.kind,'combo')
 g=go(g,'play','4C');assert.equal(g.phase.kind,'roundOver')
})
test('Closing overrides all special effects and accumulated 2s',()=>{
 for(const c of ['5D','8D','KD','AD','2D','5H']){
  const g=fixture([c],c==='2D'?'2H':c==='5H'?'5D':'KS',c==='2D'?6:c==='5H'?5:0)
  const h=go(g,'play',c);assert.equal(h.phase.kind,'roundOver');assert.equal(h.penalty,0);assert.equal(h.closer,0)
 }
})
test('Eight chooses suit, survives draw and escape',()=>{
 let g=fixture(['8D','7S','9C']);g.players[2].eligible=true;g.players[2].hand=['3S','8H']
 g=go(go(g,'play','8D'),'suit','C')
 g=go(go(go(g,'show'),'draw'),'keep');g=go(go(g,'show'),'escape')
 assert.equal(g.effective,'C');assert.equal(top(g),'8D')
})
test('Penalty chain, maximum 8, five counter, no fishing',()=>{
 let g=fixture(['2S','9S','4H'],'2H',2,4)
 g.players[1].hand=['2C','8H','9C'];g.players[2].hand=['2D','9D','7S']
 for(const [card,total] of [['2S',4],['2C',6],['2D',8]]){
  assert.throws(()=>go(g,'draw'));g=go(go(g,'play',card),'show');assert.equal(g.penalty,total)
 }
 assert.deepEqual(legal(g),[{type:'accept'}])
 g=go(g,'accept');assert.equal(g.phase.cards.length,8);assert.throws(()=>go(g,'play',g.phase.cards[0]))
 g=go(go(g,'ack'),'show');assert.equal(g.phase.kind,'normal')
 const h=go(fixture(['5H','3C','8S'],'5D',5),'play','5H')
 assert.equal(h.penalty,0);assert.equal(h.effective,'H')
})
test('Penalty draw grants later eligibility, accepted penalty forfeits existing eligibility',()=>{
 let g=fixture(['7C','8H'],'5D',5);onTop(g,'3S')
 g=go(g,'accept');assert.ok(current(g).eligible);assert.throws(()=>go(g,'escape'));invariant(g)
 g=go(fixture(['3S','7C'],'2S',2),'accept');assert.ok(!current(g).eligible)
 g=go(fixture(['3S','2H','6D'],'2S',2),'play','2H');assert.ok(!g.players[0].eligible)
})
test('Spade three ordinary play, immediate decision, escape, forfeiture, 1v1',()=>{
 let g=fixture(['7S','4D'],'9S');onTop(g,'3S');g=go(g,'draw')
 assert.deepEqual(legal(g).map(a=>a.type),['escape','play','keep'])
 assert.equal(top(go(g,'play','3S')),'3S')
 const h=go(g,'escape');assert.equal(h.aside.length,3);assert.equal(top(h),'9S');invariant(h)
 assert.equal(go(g,'keep').players[0].eligible,false)
 assert.throws(()=>go(fixture(['3S','2H'],'2C',2,2),'escape'))
})
test('Recycled escape remains exempt, new owner can escape, then disabled',()=>{
 let g=fixture(['3S','4D'],'2H',4,4)
 g=go(g,'escape');assert.equal(g.penalty,0);assert.equal(top(g),'2H')
 for(let n=0;n<2;n++){
  current(g).hand.push(...g.stock);g.stock=[]
  g=go(g,'show');let trial;for(let s=1;s<500;s++){trial=go({...g,seed:s*10283},'draw');if(trial.phase.card==='3S')break}g=trial
  assert.equal(g.phase.card,'3S');invariant(g)
  if(n===0)g=go(g,'escape')
  else assert.throws(()=>go(g,'escape'))
 }
 assert.equal(active(g).length,2)
})
test('Announce every time, never mid-chain or on close',()=>{
 let g=fixture(['AH','7C']);g=go(g,'play','AH')
 assert.equal(g.phase.kind,'combo');assert.equal(go(g,'play','7C').phase.kind,'roundOver')
 g=fixture(['7C']);onTop(g,'4H');g=go(go(g,'draw'),'play','4H')
 assert.equal(g.phase.kind,'announce');assert.equal(go(g,'announce').turn,1)
})
test('Points, simultaneous losses, free round and dealer skip',()=>{
 assert.equal(deck.reduce((n,c)=>n+value(c),0),432)
 let g=fixture(['7H'],'10H',0,4)
 g.players[1].hand=['8S'];g.players[2].hand=['KC','QC'];g.players[3].hand=['5S']
 g.players[1].lives=0;g.players[2].lives=1
 g=go(g,'play','7H');assert.deepEqual(g.players.map(p=>p.lives),[3,-1,0,3])
 g=go(g,'deal');assert.equal(g.dealer,2);assert.equal(g.turn,3);invariant(g)
})
test('Escape excluded from scoring and zero life loss ends game',()=>{
 let g=fixture(['3S','8C']);g.players[1].hand=['4H'];g.players[2].lives=0
 g=go(go(go(g,'escape'),'show'),'play','4H')
 assert.equal(g.results[0].points,null);assert.equal(g.results[0].lost,false)
 assert.equal(g.phase.kind,'roundOver')
 g=fixture(['4H'],'10H',0,2);g.players[1].lives=0
 g=go(g,'play','4H');assert.equal(g.phase.kind,'finished');assert.equal(legal(g).length,0)
})
test('Exhaustion, forced pass, short penalty and synthetic zero-survivor fallback',()=>{
 let g=fixture(['7C','4D']);g.players[1].hand.push(...g.stock);g.stock=[]
 assert.deepEqual(legal(g),[{type:'pass'}]);invariant(go(g,'pass'))
 g=go(go(g,'pass'),'show');assert.throws(()=>go(g,'pass'));assert.throws(()=>go(g,'draw'))
 g=fixture(['7C','4D'],'2D',6);g.stock=['7H'];g=go(g,'accept')
 assert.equal(g.phase.cards.length,1);assert.equal(g.penalty,0)
 g=fixture(['7C','4D'],'10H',0,2);g.stock=[];g.players[1].hand=['6S','5C'];g.players.forEach(p=>p.lives=0)
 g=go(go(go(g,'pass'),'show'),'pass');assert.equal(g.phase.kind,'finished');assert.equal(alive(g).length,0)
})
let steps=0
test('Seeded legal-play simulations with card conservation after every action',()=>{
 for(let seed=1;seed<=100;seed++){
  let g=start(2+seed%5,seed*19331),rng=seed
  for(let turn=0;turn<15000&&g.phase.kind!=='finished';turn++){
   const choices=legal(g), playable=choices.filter(a=>!['keep','accept','draw'].includes(a.type))
   rng=(Math.imul(rng,1664525)+1013904223)>>>0
   const pool=playable.length&&rng%10?playable:choices
   g=step(g,pool[rng%pool.length]);steps++;invariant(g)
  }
  assert.equal(g.phase.kind,'finished')
 }
})
for(const [name,fn] of cases){fn();console.log('PASS',name)}
console.log(cases.length,'checks;',steps,'simulation transitions')
