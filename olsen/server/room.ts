import {createGame,step,legal,type State} from '../src/engine.ts'
export type Member={name:string,secret:string,ok:boolean}
export type Room={members:Member[],rev:number,expires:number,g?:State,announcement?:string}
export const lifetime=6*3600000
export function member(name:string,secret:string,ok=false):Member{
 if(typeof name!=='string'||!name.trim()||name.length>20||/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(name)||!/^[a-f0-9]{64}$/.test(secret))throw Error('Ugyldigt navn eller adgangsnøgle.')
 return {name:name.trim(),secret,ok}
}
export function enter(r:Room,m:Member){
 const found=r.members.findIndex(x=>x.secret===m.secret)
 if(found>=0)return found
 if(r.g)throw Error('Spillet er allerede startet.')
 if(r.members.length>=6)throw Error('Bordet er fuldt.')
 if(r.members.some(x=>x.name.toLowerCase()===m.name.toLowerCase()))throw Error('Navnet er optaget.')
 r.members.push(m);r.rev++
 return r.members.length-1
}
function reveal(g:State){return g.phase.kind==='handoff'?step(g,{type:'show'}):g}
function choices(g:State,i:number){
 if(g.phase.kind==='roundOver')return g.players[i].lives>=0?legal(g):[]
 return i===g.turn?legal(g):[]
}
export function view(r:Room,i:number,connected:boolean[]){
 const g=r.g,base={announcement:r.announcement,rev:r.rev,me:i,connected}
 if(!g)return {...base,members:r.members.map(({name,ok})=>({name,ok}))}
 const own=i===g.turn,done=['roundOver','finished'].includes(g.phase.kind)
 return {...base,actions:choices(g,i),game:{
  turn:g.turn,round:g.round,dealer:g.dealer,discards:g.discards,penalty:g.penalty,
  effective:g.effective,results:g.results,closer:g.closer,
  phase:own||done?g.phase:{kind:'waiting'},
  players:g.players.map((p,j)=>({name:p.name,lives:p.lives,escaped:p.escaped,count:p.hand.length,
   hand:i===j?p.hand:[]}))
 }}
}
// Only an index into the server's own action list is accepted.
export function command(r:Room,i:number,msg:any,connected:boolean[]){
 if(i<0||!r.members[i]||!msg||msg.rev!==r.rev||!Number.isInteger(msg.n)||
    Object.keys(msg).sort().join()!=='n,rev,type')throw Error('Ugyldigt eller forældet træk.')
 const n=msg.n
 if(!r.g&&i===0){
  if(msg.type==='remove'&&n>0&&r.members[n])r.members.splice(n,1)
  else if(msg.type==='approve'&&n>0&&r.members[n])r.members[n].ok=true
  else if(msg.type==='start'&&n===0&&r.members.length>=2&&r.members.every((m,j)=>m.ok&&connected[j]))
   r.g=reveal(createGame(r.members.map(m=>m.name),0))
  else throw Error('Tjek, at alle er klar.')
 }else if(r.g&&msg.type==='act'){
  const action=choices(r.g,i)[n]
  if(!action)throw Error('Det træk er ikke muligt.')
  r.announcement=action.type==="announce"?r.members[i].name:undefined
  r.g=reveal(step(r.g,action))
 }else throw Error('Handlingen er ikke tilladt.')
 r.rev++;r.expires=Date.now()+lifetime
}
