import {DurableObject} from 'cloudflare:workers'
import {member,enter,view,command,lifetime,type Room} from './room.ts'
interface Env{ROOMS:DurableObjectNamespace<OlsenRoom>,ORIGINS:string,CREATE:RateLimit,JOIN:RateLimit}
type Session={secret:string,window:number,count:number}
const fail=(status=400)=>new Response(null,{status})
export default {
 async fetch(req:Request,env:Env){
  const origin=req.headers.get('Origin')||''
  if(!origin||!env.ORIGINS.split(',').includes(origin))return fail(403)
  const path=new URL(req.url).pathname
  const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store','Vary':'Origin'}
  const key=req.headers.get('CF-Connecting-IP')||'dev'
  if(path==='/rooms'){
   if(req.method==='OPTIONS')return new Response(null,{headers,status:204})
   if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json')return fail()
   if(!(await env.CREATE.limit({key})).success)return new Response(null,{status:429,headers})
   const size=Number(req.headers.get('content-length'))
   if(!size||size>512)return fail(413)
   const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('')
   const room=env.ROOMS.get(env.ROOMS.idFromName(code))
   const result=await room.fetch(req)
   return Response.json({code},{status:result.status,headers})
  }
  if(!/^\/rooms\/[A-HJ-NP-Z2-9]{8}$/.test(path)||req.method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return fail(404)
  if(!(await env.JOIN.limit({key})).success)return fail(429)
  return env.ROOMS.get(env.ROOMS.idFromName(path.slice(7))).fetch(req)
 }
}
export class OlsenRoom extends DurableObject<Env>{
 get room(){return this.ctx.storage.kv.get<Room>('room')}
 sockets(){return this.ctx.getWebSockets().filter(s=>s.readyState===1)}
 session(s:WebSocket):Session{return s.deserializeAttachment()}
 online(r:Room){const ids=new Set(this.sockets().map(s=>this.session(s).secret));return r.members.map(m=>ids.has(m.secret))}
 sendAll(r:Room){
  const online=this.online(r)
  for(const s of this.sockets()){
   const i=r.members.findIndex(m=>m.secret===this.session(s).secret)
   if(i<0){s.close(4003,'Fjernet fra bordet');continue}
   try{s.send(JSON.stringify(view(r,i,online)))}catch{s.close(1011)}
  }
 }
 async fetch(req:Request){
  if(req.method==='POST'){
   let host
   try{const x=await req.json<any>();host=member(x.name,x.secret,true)}catch{return fail()}
   if(this.room)return fail(409)
   const expires=Date.now()+lifetime
   this.ctx.storage.kv.put('room',{members:[host],rev:0,expires})
   await this.ctx.storage.setAlarm(expires)
   return new Response('OK')
  }
  const [client,s]=Object.values(new WebSocketPair())
  const response=()=>new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'olsen'}})
  const r=this.room
  let m
  try{
   if(!r||r.expires<=Date.now())throw Error('Bordet findes ikke længere. Tjek koden.')
   const [protocol,secret,encoded]=(req.headers.get('Sec-WebSocket-Protocol')||'').split(/, */)
   if(protocol!=='olsen'||!encoded||encoded.length>180)throw Error('Ugyldig forbindelse.')
   const name=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)))
   m=member(name,secret)
   enter(r,m)
  }catch(e){
   s.accept();s.send(JSON.stringify({fatal:(e as Error).message}));s.close(4004,'Afvist');return response()
  }
  for(const old of this.sockets())if(this.session(old).secret===m.secret)old.close(4001,'Ny forbindelse')
  this.ctx.storage.kv.put('room',r)
  this.ctx.acceptWebSocket(s)
  s.serializeAttachment({secret:m.secret,window:Date.now(),count:0})
  this.sendAll(r)
  return response()
 }
 webSocketMessage(s:WebSocket,data:string|ArrayBuffer){
  const a=this.session(s),r=this.room
  if(!r||Date.now()>=r.expires){s.close(4004,'Bordet er udløbet');return}
  if(Date.now()-a.window>10000){a.window=Date.now();a.count=0}
  if(typeof data!=='string'||data.length>160||++a.count>48){s.close(4008,'For mange beskeder');return}
  s.serializeAttachment(a)
  const i=r.members.findIndex(m=>m.secret===a.secret)
  try{command(r,i,JSON.parse(data),this.online(r))}
  catch{s.send(JSON.stringify({error:'Trækket blev afvist. Prøv igen.'}));return}
  this.ctx.storage.kv.put('room',r)
  this.sendAll(r)
 }
 webSocketClose(s:WebSocket){s.close(1000);const r=this.room;if(r)this.sendAll(r)}
 webSocketError(s:WebSocket){this.webSocketClose(s)}
 async alarm(){
  const r=this.room
  if(r&&Date.now()<r.expires){await this.ctx.storage.setAlarm(r.expires);return}
  for(const s of this.sockets())s.close(4004,'Bordet er udløbet')
  await this.ctx.storage.deleteAll()
 }
}
