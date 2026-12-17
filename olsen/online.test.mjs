import {member,command,enter,view,lifetime} from './server/room.ts'
import assert from 'node:assert/strict'
import {legal} from './src/engine.ts'
for(let size=2;size<=6;size++){
 const make=i=>member('Spiller '+i,String(i).repeat(64),i===0)
 const r={members:[make(0)],rev:0,expires:Date.now()+lifetime}
 const connected=Array(size).fill(true)
 const doIt=(i,type,n,rev=r.rev)=>command(r,i,{rev,type,n},connected)
 for(let i=1;i<size;i++)enter(r,make(i))
 assert.equal(enter(r,make(1)),1)
 assert.throws(()=>doIt(1,'approve',1))
 assert.throws(()=>doIt(0,'start',0))
 for(let i=1;i<size;i++)doIt(0,'approve',i)
 assert.throws(()=>doIt(1,'start',0))
 connected[1]=false
 assert.throws(()=>doIt(0,'start',0))
 connected[1]=true
 doIt(0,'start',0)
 assert.throws(()=>enter(r,make(7)))
 assert.throws(()=>doIt(0,'act',0))
 assert.throws(()=>doIt(1,'act',-1))
 assert.throws(()=>command(r,1,{rev:r.rev,type:'act',n:0,extra:true},connected))
 let moves=0
 while(r.g.phase.kind!=='finished'){
  assert.ok(++moves<10000)
  const g=r.g,who=g.phase.kind==='roundOver'?g.players.findIndex(p=>p.lives>=0):g.turn
  for(let i=0;i<size;i++){
   const snapshot=view(r,i,connected),v=snapshot.game
   for(const forbidden of ['stock','seed','log','aside','members'])assert.ok(!(forbidden in v))
   assert.ok(!JSON.stringify(snapshot).includes('secret'))
   v.players.forEach((p,j)=>{
    assert.deepEqual(p.hand,j===i?g.players[j].hand:[])
    assert.equal(p.count,g.players[j].hand.length)
    assert.ok(!('eligible' in p))
   })
   if(i!==g.turn&&g.phase.kind!=='roundOver'){
    assert.deepEqual(v.phase,{kind:'waiting'})
    assert.deepEqual(snapshot.actions,[])
   }
  }
  const opts=legal(g),best=opts.findIndex(a=>!['keep','accept','draw'].includes(a.type))
  const rev=r.rev
  doIt(who,'act',Math.max(best,0))
  assert.throws(()=>doIt(who,'act',0,rev))
 }
 console.log('PASS',size,'players',moves,'moves',r.g.round,'rounds')
}
