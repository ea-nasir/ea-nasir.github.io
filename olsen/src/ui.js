if(location.protocol==='file:')document.querySelector('#rules').href='https://jesperbergendorff.dk/olsen/'
const $=s=>document.querySelector(s)
const root=$('#screen'),menu=$('#menu')
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const key='olsen.local.v1'
let game=null,hidden=false,storageOK=true,actions=[],playerCount=3
function save(){
 try{if(game)localStorage.setItem(key,JSON.stringify(game));else localStorage.removeItem(key)}
 catch{storageOK=false}
}
try{
 const stored=localStorage.getItem(key)
 if(stored){game=JSON.parse(stored);hidden=true;legal(game)}
}catch{storageOK=false;game=null}
const help=`<details id="help"><summary>Sådan spiller I</summary><p>Del én enhed. Giv den videre med skjult hånd. Den næste spiller trykker først, når de andre kigger væk.</p><p>Tryk på et kort med guldkant for at spille det. Følg kulør eller værdi, eller træk ét kort. En 8’er skifter kulør. Efter en konge eller et es skal du spille et ekstra kort. Skift mellem de to for at fortsætte.</p><p>En 2’er giver to strafkort. Send straffen videre med en ny 2’er. ♦5 giver fem og pareres med ♥5. Vis ♠3 ved første lejlighed for at slippe videre, også mod en straf. Det gælder kun med mindst tre aktive spillere.</p><p>Sig »Olsen«, når du slutter med ét kort. Flest point taber en mønt. Uden mønter spiller du på gratistrunden. Taber du igen, er du ude.</p></details>`
function setup(){
 document.body.classList.add('setting')
 menu.textContent='Hjælp'
 const old=Array.from(document.querySelectorAll('#names input'),e=>e.value)
 root.innerHTML=`<div class="panel"><div class="felt hero"><div><small>Olsen · 2–6 spillere</small><h1>På én enhed</h1></div><div class="fan">${card('3S')+card('AH')+card('KC')}</div></div>
 <form class="setup"><label>Antal spillere</label><div class="flex" id="count">${[2,3,4,5,6].map(n=>'<button type="button" data-count="'+n+'" aria-pressed="'+(n===playerCount)+'">'+n+'</button>').join('')}</div>
 <div id="names">${Array.from({length:playerCount},(_,i)=>'<label>Spiller '+(i+1)+'<input autocomplete="off" maxlength="24" placeholder="Navn" value="'+esc(old[i]||'')+'"></label>').join('')}</div>
 <button class="primary wide">Giv kort</button><p class="muted">Sid i den rækkefølge, I vil spille i. Første spiller giver kort, og den næste starter. Giv enheden videre efter hver tur.</p></form><div class="setup-links"><a class="online-link" href="../online/">Spil online</a><a href="${esc($('#rules').href)}">Spilleregler</a></div>${help}</div>`
 $('form').onsubmit=e=>{
  e.preventDefault()
  const names=Array.from(document.querySelectorAll('#names input'),(el,i)=>el.value.trim()||'Spiller '+(i+1))
  try{game=createGame(names,crypto.getRandomValues(new Uint32Array(1))[0]);hidden=false;save();render()}
  catch(err){$('#message').textContent=err.message}
 }
}
function render(){
 const pile=$('#pile')
 if(pile&&pile.open)pile.close()
 $('header strong').textContent=game?'Runde '+game.round:'OLSEN'
 $('#message').textContent=storageOK?'':'Automatisk lagring er ikke tilgængelig. Hold siden åben.'
 if(!game){setup();return}
 document.body.classList.remove('setting')
 const g=game,p=current(g),ph=g.phase,k=ph.kind
 actions=legal(g)
 const result=k==='roundOver'||k==='finished'
 menu.textContent=hidden||k==='handoff'||result?'Nyt spil':'Skjul hånd'
 const cover=k==='handoff'||(hidden&&!result)
 if(result)root.innerHTML=results()
 else if(cover){
  root.innerHTML=`<div class="panel"><div class="felt cover"><small>Runde ${g.round} · Giv enheden til</small><h1>${esc(p.name)}</h1><div class="fan">${back}</div><p>Kun du må se din hånd.</p>${k==='handoff'?button('show','Vis min hånd'): '<button class="primary" data-resume>Fortsæt min tur</button>'}</div>
  <div class="row"><div>Kortgiver</div><strong>${esc(g.players[g.dealer].name)}</strong></div></div>`
 }else{
  board()
 }
 root.focus({preventScroll:true});window.scrollTo(0,0)
}
function endGame(){
 if(game.phase.kind!=='finished'&&!confirm('Afslut det igangværende spil?'))return
 playerCount=game.players.length;game=null;hidden=false;save();render()
}
menu.onclick=()=>{
 if(!game){$('#help').open=true;$('#help').scrollIntoView();return}
 if(hidden||['handoff','roundOver','finished'].includes(game.phase.kind))endGame()
 else{hidden=true;render()}
}
root.addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn)return
 if(btn.hasAttribute('data-pile')){inspectPile();return}
 if(btn.hasAttribute('data-close')){$('#pile').close();return}
 if(btn.hasAttribute('data-count')){playerCount=Number(btn.dataset.count);setup();return}
 if(btn.hasAttribute('data-end')){endGame();return}
 if(btn.hasAttribute('data-resume')){hidden=false;render();return}
 if(!btn.hasAttribute('data-index'))return
 const action=actions[Number(btn.dataset.index)]
 game=step(game,action);hidden=false;save();render()
})
function cover(){
 if(game&&!['handoff','roundOver','finished'].includes(game.phase.kind)){hidden=true;render()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)cover()})
window.addEventListener('pagehide',cover)
render()
