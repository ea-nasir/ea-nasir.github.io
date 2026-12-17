import WebSocket from 'ws'
import assert from 'node:assert/strict'
const origin='http://127.0.0.1:8787'
const people=['Jesper','Søren','Anna','Bo','Peter','Mia','Lise'].map(name=>({name,secret:Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex')}))
const create=from=>fetch(origin+'/rooms',{method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(people[0])})
assert.equal((await create('https://example.invalid')).status,403)
const {code}=await (await create(origin)).json()
function open(i){
 const p=people[i]
 const s=new WebSocket(origin.replace('http','ws')+'/rooms/'+code,['olsen',p.secret,Buffer.from(p.name).toString('base64url')],{origin})
 s.on('message',m=>{const obj=JSON.parse(m);if(obj.error)s.err=true;else s.v=obj})
 return s
}
async function wait(ok){for(let i=0;i<200;i++){if(ok())return;await new Promise(r=>setTimeout(r,15))}throw Error('timeout '+ok)}
const sockets=people.slice(0,6).map((_,i)=>open(i))
const host=sockets[0]
const send=(s,type,n,rev=s.v.rev)=>s.send(JSON.stringify({type,n,rev}))
await wait(()=>sockets.every(s=>s.v?.members?.length===6))
for(let i=1;i<6;i++){
 send(host,'approve',i)
 await wait(()=>host.v.members[i].ok)
}
send(host,'start',0)
await wait(()=>sockets.every(s=>s.v?.game))
assert.equal(new Set(sockets.map(s=>s.v.me)).size,6)
const extra=open(6);await wait(()=>extra.v?.fatal)
for(const s of sockets){
 assert.equal(s.v.game.players[s.v.me].hand.length,5)
 assert.equal(s.v.game.players.flatMap(p=>p.hand).length,5)
}
send(host,'act',0);await wait(()=>host.err)
const active=sockets.find(s=>s.v.actions.length)
const rev=active.v.rev
send(active,'act',0)
await wait(()=>sockets.every(s=>s.v.rev>rev))
send(active,'act',0,rev);await wait(()=>active.err)
const hand=host.v.game.players[0].hand
host.close()
await wait(()=>!active.v.connected[0])
const replacement=open(0)
await wait(()=>replacement.v?.game)
assert.deepEqual(replacement.v.game.players[0].hand,hand)
console.log('PASS real Worker: origin, admission, six sockets, private views, turn, replay, reconnect')
for(const s of [...sockets,replacement,extra])s.close()
