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
function card(c){
 const r=rank(c),s=suit(c),ink='HD'.includes(s)?'#b52737':'#142c29'
 const text=(x,y,n,t)=>'<text x="'+x+'" y="'+y+'" font-size="'+n+'">'+t+'</text>'
 const pip=(x,y,n=22)=>text(x,y+n*.33,n,symbols[s])
 let middle=''
 if(r==='A')middle=pip(50,71,65)
 else if('KQJ'.includes(r)){
  middle='<path d="M25 51L39 61L50 40L61 61L75 51L68 78H32Z M32 82H68V87H32Z" fill="#be882d"/>'+pip(50,103,30)
 }else{
  const n=Number(r)
  if(n<=3)for(const y of n===2?[41,101]:[34,71,108])middle+=pip(50,y,29)
  else{
   for(const x of [34,66])for(const y of n<6?[26,116]:n<9?[26,71,116]:[26,56,86,116])middle+=pip(x,y)
   for(const y of ({5:[71],7:[48],8:[48,94],9:[71],10:[41,101]})[n]||[])middle+=pip(50,y)
  }
 }
 const corner=text(15,22,shortRank(c).length===2?17:21,shortRank(c))+pip(15,34,18)
 return '<svg class="card" role="img" aria-label="'+label(c)+'" viewBox="0 0 100 142" fill="'+ink+'" text-anchor="middle" font-family="Georgia,DejaVu Serif,serif" font-weight="bold"><rect x=".6" y=".6" width="98.8" height="140.8" rx="8" fill="#fffefa" stroke="#cbc7b9"/>'+corner+'<g transform="rotate(180 50 71)">'+corner+'</g>'+middle+'</svg>'
}
const back=`<svg class="card deck" role="img" aria-label="Kort med bagsiden op" viewBox="0 0 100 142"><defs><pattern id="weave" width="12" height="16" patternUnits="userSpaceOnUse"><rect width="12" height="16" fill="#233e64"/><path d="M6 0L12 8 6 16 0 8Z" fill="#233e64" stroke="#7993ae" stroke-width=".8"/></pattern></defs><rect width="100" height="142" fill="ivory" rx="8"/><rect x="5" y="5" width="90" height="132" rx="5" fill="url(#weave)"/><rect x="9" y="9" width="82" height="124" rx="3" stroke="#f4d395" fill="none"/><path d="M50 33L78 71 50 109 22 71Z" fill="#233e64" stroke="#f4d395" stroke-width="2"/><text x="50" y="83" font-size="36" fill="#f4d395" text-anchor="middle">♠</text></svg>`
const lives=p=>p.lives<0?'Ude':p.lives===0?'Gratistrunden':p.lives===1?'1 mønt':p.lives+' mønter'
const help=`<details id="help"><summary>Sådan spiller I</summary><p>Del én enhed. Giv den videre med skjult hånd. Den næste spiller trykker først, når de andre kigger væk.</p><p>Tryk på et kort med guldkant for at spille det. Følg kulør eller værdi, eller træk ét kort. En 8’er skifter kulør. Efter en konge eller et es skal du spille et ekstra kort. Skift mellem de to for at fortsætte.</p><p>En 2’er giver to strafkort. Send straffen videre med en ny 2’er. ♦5 giver fem og pareres med ♥5. Vis ♠3 ved første lejlighed for at slippe videre, også mod en straf. Det gælder kun med mindst tre aktive spillere.</p><p>Sig »Olsen«, når du slutter med ét kort. Flest point taber en mønt. Uden mønter spiller du på gratistrunden. Taber du igen, er du ude.</p></details>`
function setup(){
 menu.textContent='Hjælp'
 const old=Array.from(document.querySelectorAll('#names input'),e=>e.value)
 root.innerHTML=`<div class="panel"><div class="felt hero"><small>Lokalt spil · Én enhed</small><h1>Olsen</h1><div class="fan">${card('3S')+card('AH')+card('KC')}</div><p>Spil på skift. Giv skærmen videre mellem turene.</p></div>
 <form class="setup"><label>Antal spillere</label><div class="flex" id="count">${[2,3,4,5,6].map(n=>'<button type="button" data-count="'+n+'" aria-pressed="'+(n===playerCount)+'">'+n+'</button>').join('')}</div>
 <div id="names">${Array.from({length:playerCount},(_,i)=>'<label>Spiller '+(i+1)+'<input autocomplete="off" maxlength="24" placeholder="Navn" value="'+esc(old[i]||'')+'"></label>').join('')}</div>
 <button class="primary wide">Giv kort</button><p class="muted">Fem kort og tre mønter hver. Første spiller giver kort. Næste spiller starter.</p></form>${help}</div>`
 $('form').onsubmit=e=>{
  e.preventDefault()
  const names=Array.from(document.querySelectorAll('#names input'),(el,i)=>el.value.trim()||'Spiller '+(i+1))
  try{game=createGame(names,crypto.getRandomValues(new Uint32Array(1))[0]);hidden=false;save();render()}
  catch(err){$('#message').textContent=err.message}
 }
}
function button(type,text,cls='primary'){
 const i=actions.findIndex(a=>a.type===type)
 return i<0?'':'<button class="'+cls+'" data-index="'+i+'">'+text+'</button>'
}
function publicSeats(){
 return '<div class="players">'+game.players.map((p,i)=>'<div class="player '+(p.escaped||p.lives<0?'out':i===game.turn?'on':'')+'">'+esc(p.name)+' · '+(p.escaped?'Videre':p.lives<0?'Ude':p.hand.length+' kort · '+lives(p))+'</div>').join('')+'</div>'
}
function history(){
 return '<details><summary>Seneste træk</summary><ol>'+game.log.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol></details>'
}
function results(){
 const g=game,done=g.phase.kind==='finished',winner=alive(g)[0]
 const title=done?(winner?esc(winner.name)+' vinder!':'Alle er ude'):g.closer===null?'Runden er slut':esc(g.players[g.closer].name)+' lukker'
 return `<div class="panel"><div class="felt cover"><small>Runde ${g.round} · ${done?'Spillet er slut':'Resultat'}</small><h1>${title}</h1></div>
 ${g.results.map(r=>{
   const p=g.players[r.player]
   return '<div class="row"><div><strong>'+esc(p.name)+'</strong><br>'+ (r.points===null?'Videre med ♠3':g.closer===r.player?'Lukket':r.points+' point')+'</div><div>'+(r.lost?(p.lives<0?'Slået ud':'−1 mønt'):'Ingen betaling')+'<br>'+lives(p)+'</div></div>'
 }).join('')}
 ${done?'<button class="primary wide" data-end>Nyt spil</button>':button('deal','Giv kort til næste runde','primary wide')}${history()}</div>`
}
function render(){
 $('#message').textContent=storageOK?'':'Automatisk lagring er ikke tilgængelig. Hold siden åben.'
 if(!game){setup();return}
 const g=game,p=current(g),ph=g.phase,k=ph.kind
 actions=legal(g)
 const result=k==='roundOver'||k==='finished'
 menu.textContent=hidden||k==='handoff'||result?'Nyt spil':'Skjul hånd'
 const cover=k==='handoff'||(hidden&&!result)
 if(result)root.innerHTML=results()
 else if(cover){
  root.innerHTML=`<div class="panel"><div class="felt cover"><small>Runde ${g.round} · Giv enheden til</small><h1>${esc(p.name)}</h1><div class="fan">${back}</div><p>Kun du må se din hånd.</p>${k==='handoff'?button('show','Vis min hånd'): '<button class="primary" data-resume>Fortsæt min tur</button>'}</div>
  <div class="row"><div>Kortgiver</div><strong>${esc(g.players[g.dealer].name)}</strong></div>${publicSeats()}${history()}${help}</div>`
 }else{
  const canPlay=actions.filter(a=>a.type==='play').length
  const hints={
   normal:canPlay?'Spil et kort med guldkant, eller træk ét.':'Du kan ikke følge. Træk et kort, hvis der er flere.',
   openingSuit:'En 8’er starter runden. Vælg kulør, og tag så din tur.',
   chooseSuit:'Vælg kulør til næste spiller.',
   combo:'Spil ét kort mere. '+(ph.previous==='K'?'Et es':'En konge')+' forlænger kæden.',
   drawn:'Det trukne kort er adskilt fra hånden. '+(canPlay?'Spil det nu, eller behold det.':'Du kan ikke spille det på bunken.'),
   penalty:'Tag hele straffen, eller parér med et kort, du allerede har.',
   received:'Du fik '+(ph.cards||[]).length+' strafkort. De nye kort har grøn kant. Din tur er slut.',
   announce:'Du har ét kort tilbage. Sig »Olsen« højt, før du giver enheden videre.'
  }
  const status=g.penalty?'Straf · '+g.penalty+' kort':!g.effective?'Vælg kulør':k==='combo'?'Frit valg':isCombo(rank(top(g)))?'Konge eller es · Frit valg':'Kulør · '+suitNames[g.effective]
  const hand=p.hand.map(c=>{
    const i=actions.findIndex(a=>a.type==='play'&&a.card===c)
    if(i>=0&&k!=='drawn')return '<button data-index="'+i+'" aria-label="Spil '+label(c)+'">'+card(c)+'</button>'
    return '<div class="still '+(k==='received'&&ph.cards.includes(c)?'fresh':canPlay&&k!=='drawn'?'dim':'')+'">'+card(c)+'</div>'
  }).join('')
  const controls=button('escape','Vis ♠3 og gå videre')+button('draw','Træk ét kort',canPlay?'':'primary')+button('pass','Pas')+button('accept','Tag '+g.penalty+' strafkort','')+button('play',k==='drawn'?'Spil '+label(ph.card):'').repeat(k==='drawn'?1:0)+button('keep','Behold kortet','')+button('ack','Fortsæt')+button('announce','Jeg har sagt »Olsen«')+actions.map((a,i)=>a.type==='suit'?'<button class="suit '+('HD'.includes(a.suit)?'red':'')+'" data-index="'+i+'">'+symbols[a.suit]+' '+suitNames[a.suit]+'</button>':'').join('')
  root.innerHTML=`<div class="flex"><h2>${esc(p.name)}</h2><small>Runde ${g.round}</small></div>${publicSeats()}
  <div class="felt table"><div class="stacks"><div>Spillebunke${card(top(g))}</div><div>Trækbunke${back}</div>${k==='drawn'?'<div class="pulled">Trukket kort'+card(ph.card)+'</div>':''}</div>
  <div class="status">${status}</div><small>Din hånd</small><div class="hand ${p.hand.length>18?'huge':p.hand.length>10?'big':''}">${hand}</div></div>
  <p class="hint" role="status">${hints[k]}${actions.some(a=>a.type==='escape')?' Vis ♠3 nu, hvis du vil bruge dens evne.':''}</p>
  <div class="controls">${controls}</div>${history()}${help}`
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
