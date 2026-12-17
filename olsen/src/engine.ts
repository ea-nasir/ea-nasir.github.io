// Olsen. No DOM, clock, persistence or ambient randomness.
// Card IDs use rank then suit, e.g. AS, 10H, 5D. Deck top is the end.
export const suits = ['H','D','S','C'] as const
export type Suit = typeof suits[number]
export const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'] as const
export type Rank = typeof ranks[number]
export type Card = `${Rank}${Suit}`
export const deck = suits.flatMap(s=>ranks.map(r=>(r+s) as Card))
export const rank = (c:Card)=>c.slice(0,-1) as Rank
export const suit = (c:Card)=>c.slice(-1) as Suit
export const value = (c:Card)=>rank(c)==='8'?25:ranks.indexOf(rank(c))+1
export type Penalty = 0|2|4|5|6|8
export type Phase =
 | {kind:'handoff'|'openingSuit'|'normal'|'penalty'|'chooseSuit'|'announce'|'roundOver'|'finished'}
 | {kind:'drawn',card:Card}
 | {kind:'combo',previous:'K'|'A'}
 | {kind:'received',cards:Card[]}
export type Action =
 | {type:'show'|'draw'|'keep'|'accept'|'ack'|'pass'|'announce'|'escape'|'deal'}
 | {type:'play',card:Card}
 | {type:'suit',suit:Suit}
export type Player = {name:string, lives:number, hand:Card[], escaped:boolean, eligible:boolean}
export type Result = {player:number, points:number|null, lost:boolean, before:number}
export type State = {
 seed:number, players:Player[], round:number, dealer:number, turn:number, phase:Phase,
 stock:Card[], discards:Card[], aside:Card[], penalty:Penalty, effective:Suit|null,
 passes:number, opening:boolean, results:Result[], closer:number|null, log:string[]
}
export const top=(g:State)=>g.discards[g.discards.length-1]
export const current=(g:State)=>g.players[g.turn]
export const alive=(g:State)=>g.players.filter(p=>p.lives>=0)
export const active=(g:State)=>alive(g).filter(p=>!p.escaped)
const isCombo=(r:Rank)=>r==='K'||r==='A'
const available=(g:State)=>g.stock.length+g.discards.length-1+g.aside.length
const canEscape=(g:State)=>active(g).length>=3 && current(g).eligible && current(g).hand.includes('3S')
const cost=(c:Card):Penalty=>c==='5D'?5:rank(c)==='2'?2:0
function log(g:State,msg:string){g.log=[msg,...g.log].slice(0,8)}
function nextSeat(g:State,from:number,includeEscaped=false){
 for(let d=1;d<=g.players.length;d++){
  const i=(from+d)%g.players.length,p=g.players[i]
  if(p.lives>=0 && (includeEscaped||!p.escaped))return i
 }
 throw Error('No eligible seat')
}
function shuffle(g:State){
 const entropy=g.seed===0?crypto.getRandomValues(new Uint32Array(g.stock.length)):null
 for(let i=g.stock.length-1;i>0;i--){
  let x=g.seed
  x^=x<<13;x^=x>>>17;x^=x<<5;g.seed=x>>>0
  const j=Math.floor(((entropy?.[i]??g.seed)/4294967296)*(i+1))
  ;[g.stock[i],g.stock[j]]=[g.stock[j],g.stock[i]]
 }
}
function take(g:State):Card|undefined {
 if(!g.stock.length){
  if(!available(g))return
  g.stock=g.discards.splice(0,g.discards.length-1).concat(g.aside)
  g.aside=[]
  shuffle(g)
  log(g,'Trækbunken er blandet på ny.')
 }
 return g.stock.pop()
}
function deal(g:State){
 if(g.round)g.dealer=nextSeat(g,g.dealer,true)
 g.round++;g.turn=nextSeat(g,g.dealer,true)
 g.stock=[...deck];g.discards=[];g.aside=[];g.results=[];g.closer=null;g.log=[]
 g.passes=0;g.opening=true;shuffle(g)
 for(const p of g.players){p.hand=[];p.escaped=false;p.eligible=false}
 for(let k=0;k<5;k++)for(let d=1;d<=g.players.length;d++){
  const p=g.players[(g.dealer+d)%g.players.length]
  if(p.lives>=0)p.hand.push(g.stock.pop()!)
 }
 for(const p of alive(g))p.eligible=p.hand.includes('3S')&&alive(g).length>=3
 const card=g.stock.pop()!
 g.discards=[card];g.effective=rank(card)==='8'?null:suit(card);g.penalty=cost(card)
 g.phase={kind:'handoff'}
 log(g,g.players[g.dealer].name+' har givet kort.')
}
export function createGame(names:string[],seed:number,dealer=0):State{
 names=names.map(n=>n.trim())
 if(names.length<2||names.length>6||names.some(n=>!n)||new Set(names.map(n=>n.toLowerCase())).size!==names.length)throw Error('Vælg 2–6 forskellige spillernavne.')
 if(!Number.isInteger(dealer)||dealer<0||dealer>=names.length)throw Error('Ugyldig kortgiver')
 const players=names.map(name=>({name,lives:3,hand:[],escaped:false,eligible:false}))
 const g:State={players,seed:seed===0?0:(seed>>>0)||1,round:0,turn:0,dealer,stock:[],discards:[],aside:[],phase:{kind:'handoff'},penalty:0,effective:null,passes:0,opening:false,results:[],closer:null,log:[]}
 deal(g);return g
}
export function matches(g:State,c:Card){
 const r=rank(top(g))
 return isCombo(r)||rank(c)==='8'||rank(c)===r||suit(c)===g.effective
}
const plays=(hand:Card[]):Action[]=>hand.map(card=>({type:'play',card}))
export function legal(g:State):Action[]{
 const p=current(g), phase=g.phase, options:Action[]=[]
 switch(phase.kind){
  case 'handoff':return [{type:'show'}]
  case 'openingSuit':case 'chooseSuit':return suits.map(suit=>({type:'suit',suit}))
  case 'normal':
   if(canEscape(g))options.push({type:'escape'})
   options.push(...plays(p.hand.filter(c=>matches(g,c))))
   if(available(g)>0)options.push({type:'draw'})
   return options.length?options:[{type:'pass'}]
  case 'drawn':
   if(phase.card==='3S'&&active(g).length>=3)options.push({type:'escape'})
   if(matches(g,phase.card))options.push({type:'play',card:phase.card})
   return [...options,{type:'keep'}]
  case 'combo':return plays(p.hand)
  case 'penalty':
   if(canEscape(g))options.push({type:'escape'})
   options.push(...plays(p.hand.filter(c=>g.penalty===5?c==='5H':g.penalty<8&&rank(c)==='2')))
   return [...options,{type:'accept'}]
  case 'received':return [{type:'ack'}]
  case 'announce':return [{type:'announce'}]
  case 'roundOver':return [{type:'deal'}]
  case 'finished':return []
 }
}
function settle(g:State,closer:number|null){
 g.closer=closer;g.penalty=0
 const rows=g.players.flatMap((p,player)=>p.lives<0?[]:[{
  player,points:p.escaped?null:p.hand.reduce((n,c)=>n+value(c),0),lost:false,before:p.lives
 }])
 const high=Math.max(...rows.filter(r=>r.player!==closer).map(r=>r.points??-1))
 for(const row of rows){
  row.lost=row.player!==closer&&row.points!==null&&row.points===high
  if(row.lost)g.players[row.player].lives--
 }
 g.results=rows
 g.phase={kind:alive(g).length<=1?'finished':'roundOver'}
}
function advance(g:State){
 if(g.passes>=active(g).length){settle(g,null);return}
 g.turn=nextSeat(g,g.turn);g.phase={kind:'handoff'}
}
function end(g:State){
 if(current(g).hand.length===1)g.phase={kind:'announce'}
 else advance(g)
}
function play(g:State,c:Card){
 const phase=g.phase,p=current(g),r=rank(c)
 if(phase.kind!=='drawn')p.hand.splice(p.hand.indexOf(c),1)
 p.eligible=false;g.discards.push(c);g.effective=suit(c);g.passes=0
 log(g,p.name+' lagde '+label(c)+'.')
 // The last card closes before any effect, even when countering.
 if(!p.hand.length){settle(g,g.turn);return}
 if(phase.kind==='penalty'){
  g.penalty=g.penalty===5?0:(g.penalty+2) as Penalty
 }else if(r==='8'){
  g.effective=null;g.phase={kind:'chooseSuit'};return
 }else if((r==='K'||r==='A')&&(phase.kind!=='combo'||phase.previous!==r)){
  g.phase={kind:'combo',previous:r};return
 }else g.penalty=cost(c)
 end(g)
}
export const symbols={H:'♥',D:'♦',S:'♠',C:'♣'}
export const suitNames={H:'hjerter',D:'ruder',S:'spar',C:'klør'}
export const shortRank=(c:Card)=>({A:'E',Q:'D'} as Partial<Record<Rank,string>>)[rank(c)]||rank(c)
export const label=(c:Card)=>symbols[suit(c)]+shortRank(c)
function allowed(g:State,a:Action){
 return legal(g).some(b=>b.type===a.type&&(!('card' in b)||('card' in a&&b.card===a.card))&&(!('suit' in b)||('suit' in a&&b.suit===a.suit)))
}
export function step(state:State,a:Action):State{
 if(!allowed(state,a))throw Error('Ulovligt træk: '+a.type+' / '+state.phase.kind)
 const g:State=JSON.parse(JSON.stringify(state)),p=current(g)
 switch(a.type){
  case 'deal':deal(g);break
  case 'show':
   g.phase={kind:g.opening&&!g.effective?'openingSuit':g.penalty?'penalty':'normal'}
   g.opening=false;break
  case 'draw':
   p.eligible=false;g.passes=0;g.phase={kind:'drawn',card:take(g)!};break
  case 'keep':
   if(g.phase.kind!=='drawn')throw Error('Missing draw')
   p.hand.push(g.phase.card);log(g,p.name+' trak et kort.');end(g);break
  case 'play':play(g,a.card);break
  case 'suit':
   g.effective=a.suit;log(g,p.name+' valgte '+suitNames[a.suit]+'.')
   if(g.phase.kind==='openingSuit')g.phase={kind:'normal'}
   else end(g)
   break
  case 'escape':
   if(g.phase.kind==='drawn')p.hand.push(g.phase.card)
   g.aside.push(...p.hand);p.hand=[];p.eligible=false;p.escaped=true
   g.penalty=0;g.passes=0
   log(g,p.name+' viste ♠3 og er videre.');advance(g);break
  case 'accept':{
   const cards:Card[]=[]
   p.eligible=false;g.passes=0
   for(let i=0;i<g.penalty;i++){
    const c=take(g);if(!c)break
    cards.push(c);p.hand.push(c)
    if(c==='3S'&&active(g).length>=3)p.eligible=true
   }
   g.penalty=0;g.phase={kind:'received',cards}
   log(g,p.name+' tog '+cards.length+' strafkort.');break
  }
  case 'ack':end(g);break
  case 'announce':log(g,p.name+' sagde Olsen!');advance(g);break
  case 'pass':g.passes++;log(g,p.name+' måtte passe.');end(g);break
 }
 return g
}
