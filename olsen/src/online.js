const $=s=>document.querySelector(s),root=$('#screen'),menu=$('#menu')
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const api=['localhost','127.0.0.1'].includes(location.hostname)?location.origin:endpoint
let game=null,actions=[],state=null,ws,code='',seat,timer,retries=0,pending=false,watchdog
const notice=t=>$('#message').textContent=t
const norm=s=>s.toUpperCase().replace(/[\s-]/g,'')
const valid=s=>/^[A-HJ-NP-Z2-9]{8}$/.test(s)
const key=c=>'olsen.seat.'+c
function read(c){try{return JSON.parse(localStorage.getItem(key(c)))}catch{return null}}
function stop(){
 clearTimeout(timer);clearTimeout(watchdog)
 const old=ws;ws=null;if(old)old.close()
 state=null;game=null;actions=[];retries=0;pending=false
}
function home(c='',msg='',mode=c?'join':'create',previous=''){
 document.body.classList.add('setting')
 stop();code=c;notice(msg);menu.textContent='Tilbage'
 $('header strong').textContent='OLSEN'
 history.replaceState(null,'',location.pathname+(c?'#'+c:mode==='join'?'#deltag':''))
 let last
 try{last=localStorage.getItem('olsen.last')}catch{}
 root.innerHTML=`<div class="panel"><div class="felt hero"><div><small>2–6 spillere</small><h1>Olsen online</h1></div>
 <div class="fan">${card('3S')+card('QH')+card('JD')}</div></div>
 ${!api?'<p>Onlinespil er ikke sat op endnu. <a href="../spil/">Spil på én enhed</a></p>':`
 ${last&&valid(last)&&!c&&read(last)?'<button class="wide" data-back>Fortsæt ved bord '+esc(last)+'</button>':''}
 <form class="setup">
 <div role="group" aria-label="Vælg spil" class="mode">
 <button type="button" data-mode="create" aria-pressed="${mode==='create'}">Opret bord</button>
 <button type="button" data-mode="join" aria-pressed="${mode==='join'}">Deltag</button></div>
 <label>Dit navn<input id="name" autocomplete="nickname" value="${esc(previous)}" required maxlength="20" placeholder="Navn"></label>
 ${mode==='join'?`<div id="codebox"><label>Bordkode<input id="code" required autocomplete="off" maxlength="10" value="${esc(c)}" placeholder="Fx ABCD 2345" autocapitalize="characters" spellcheck="false"></label></div>`:''}
 <p class="muted">${mode==='join'?'Brug koden fra den, der har oprettet bordet.':'Du får en bordkode og en QR-kode, som du kan dele med de andre.'}</p>
 <p class="alert" id="form-error" role="alert"></p>
 <button class="primary wide" type="submit">${mode==='join'?'Deltag ved bordet':'Opret bord'}</button>
 </form>`}
 <div class="setup-links"><a class="online-link" href="../spil/">Spil på én enhed</a><a href="${esc($('#rules').href)}">Spilleregler</a></div></div>`
 if(!api)return
 $('#form-error').textContent=msg;notice('')
 for(const btn of root.querySelectorAll('[data-mode]'))btn.onclick=()=>{
  if(btn.dataset.mode!==mode)home('','',btn.dataset.mode,$('#name').value)
 }
 $('form').onsubmit=async e=>{
  e.preventDefault()
  const name=$('#name').value.trim(),input=mode==='join'?norm($('#code').value):''
  if(!name)return $('#form-error').textContent='Skriv dit navn.'
  if(mode==='join'&&!valid(input)){
   $('#form-error').textContent='Bordkoden skal have 8 tegn. Brug A–Z og 2–9, undtagen I og O.'
   $('#code').focus()
   return
  }
  const secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
  const auth={name,secret}
  for(const btn of root.querySelectorAll('form button'))btn.disabled=true
  try{
   if(mode==='join')return openRoom(input,read(input)||auth)
   const result=await fetch(api+'/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(auth),signal:AbortSignal.timeout(12000)})
   if(!result.ok)throw Error()
   openRoom((await result.json()).code,auth)
  }catch{home('','Kunne ikke oprette bordet. Prøv igen om lidt.','create',name)}
 }
}
function openRoom(c,auth){
 document.body.classList.remove('setting')
 stop();code=c;seat=auth;history.replaceState(null,'',location.pathname+'#'+c)
 menu.textContent='Forlad';root.innerHTML='<div class="felt cover">Forbinder til bordet …</div>'
 connect()
}
function connect(){
 clearTimeout(timer);clearTimeout(watchdog)
 const old=ws;ws=null;if(old)old.close()
 const name=btoa(String.fromCharCode(...new TextEncoder().encode(seat.name))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')
 const socket=ws=new WebSocket(api.replace(/^http/,'ws')+'/rooms/'+code,['olsen',seat.secret,name])
 watchdog=setTimeout(()=>socket.close(),12000)
 socket.onmessage=e=>{
  if(socket!==ws)return
  clearTimeout(watchdog);pending=false
  const data=JSON.parse(e.data)
  if(data.fatal)return rejected(data.fatal)
  if(data.error){notice(data.error);return}
  retries=0;state=data;notice('')
  try{
   localStorage.setItem(key(code),JSON.stringify({...seat,until:Date.now()+86400000}))
   localStorage.setItem('olsen.last',code)
  }
  catch{notice('Din plads kan ikke gemmes. Hold siden åben.')}
  drawOnline()
 }
 socket.onclose=e=>{
  if(socket!==ws)return
  if(e.code===4001)return home('','Bordet er åbnet i et andet vindue.')
  if(e.code>=4003&&e.code<4100)return rejected(e.reason||'Forbindelsen blev lukket.')
  notice('Forbindelsen blev afbrudt. Prøver igen …')
  timer=setTimeout(connect,Math.min(15000,800*2**retries++))
 }
}
function rejected(msg){
 try{localStorage.removeItem(key(code))}catch{}
 home(code,msg,'join',seat?.name||'')
}
function command(type,n){
 if(!ws||!state||pending)return
 if(ws.readyState!==1){notice('Venter på forbindelse …');return}
 pending=true;ws.send(JSON.stringify({type,n,rev:state.rev}))
 watchdog=setTimeout(connect,9000)
}
function lobby(){
 const {members,connected,me}=state,host=me===0
 const ready=members.length>=2&&members.every((m,i)=>m.ok&&connected[i])
 const url=location.href
 const q=qrcode(0,'M');q.addData(url);q.make()
 const people=members.map((m,i)=>`<div class="row"><div><strong>${esc(m.name)}</strong>${i===me?' (dig)':''}<br><span class="muted">${!connected[i]?'Ikke tilsluttet':!i?'Vært':m.ok?'Klar':'Afventer godkendelse'}</span></div>
 ${host&&i?'<div>'+(!m.ok?'<button class="primary" data-approve="'+i+'">Godkend</button>':'')+'<button class="link" data-remove="'+i+'">Fjern</button></div>':''}</div>`).join('')
 root.innerHTML=`<div class="panel"><div class="felt"><small>Bordkode</small><h1 class="code">${code.slice(0,4)} ${code.slice(4)}</h1>
 ${host?'<div class="qr">'+q.createSvgTag(4,16)+'</div><button class="primary" data-copy>Kopiér link</button>':''}</div>
 ${people}
 ${host?'<button class="primary wide" data-start '+(ready?'':'disabled')+'>Start spillet</button><p class="muted">Godkend kun spillere, du kender. I sidder i rækkefølgen ovenfor. Bordet låses, når du starter.</p>':'<p>'+(members[me].ok?'Venter på, at værten starter spillet.':'Værten skal godkende dig.')+'</p>'}</div>`
}
function drawOnline(){
 const dialog=$('#pile')
 if(dialog?.open)dialog.close()
 game=state.game;actions=state.actions||[]
 if(!game)return lobby()
 $('header strong').textContent='Runde '+game.round
 game.players.forEach((p,i)=>p.offline=!state.connected[i])
 if(['finished','roundOver'].includes(game.phase.kind))root.innerHTML=results(true)
 else board(state.me,true)
 if(state.announcement)root.insertAdjacentHTML('afterbegin','<div class="call" role="status">'+esc(state.announcement)+' siger »Olsen«!</div>')
 if(game.players.some(p=>p.offline&&p.lives>=0))root.insertAdjacentHTML('beforeend','<p class="muted">○ Ikke tilsluttet. Spilleren kan vende tilbage i samme browser med koden '+code+'.</p>')
}
function leave(){
 if(!ws){location.href=$('.home-link').href;return}
 if(game&&game.phase.kind!=='finished'&&!confirm('Forlad bordet? De andre må vente på din tur, indtil du vender tilbage.'))return
 if(game?.phase.kind==='finished')try{localStorage.removeItem('olsen.last')}catch{}
 home()
}
menu.onclick=leave
root.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if('back' in d){const last=localStorage.getItem('olsen.last');return openRoom(last,read(last))}
 if('pile' in d)return inspectPile()
 if('close' in d)return $('#pile').close()
 if('end' in d)return leave()
 if('copy' in d){
  try{await navigator.clipboard.writeText(location.href);b.textContent='Link kopieret'}catch{prompt('Kopiér linket',location.href)}
  return
 }
 if('start' in d)return command('start',0)
 if('approve' in d)return command('approve',Number(d.approve))
 if('remove' in d)return command('remove',Number(d.remove))
 if('index' in d)return command('act',Number(d.index))
})
window.addEventListener('online',()=>{if(ws&&ws.readyState>1)connect()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ws&&ws.readyState!==0)connect()})
try{
 for(const k of Object.keys(localStorage).filter(k=>k.startsWith('olsen.seat.'))){
  if(read(k.slice(11))?.until<Date.now())localStorage.removeItem(k)
 }
}catch{}
function route(){
 const initial=norm(location.hash.slice(1))
 if(ws&&game&&game.phase.kind!=='finished'&&initial!==code&&!confirm('Forlad dit nuværende bord?')){
  history.replaceState(null,'',location.pathname+'#'+code)
  return
 }
 if(api&&valid(initial)&&read(initial))openRoom(initial,read(initial))
 else if(initial==='DELTAG')home('','','join')
 else home(valid(initial)?initial:'')
}
window.addEventListener('hashchange',route)
route()
