function card(c){
 const r=rank(c),s=suit(c),ink='HD'.includes(s)?'#b52737':'#142c29'
 const text=(x,y,n,t)=>'<text x="'+x+'" y="'+y+'" font-size="'+n+'">'+t+'</text>'
 const pip=(x,y,n=22)=>text(x,y+n*.33,n,symbols[s])
 let middle=''
 if(r==='A')middle=pip(50,71,65)
 else if('KQJ'.includes(r)){
  const gold='#be882d'
  if(r==='K')middle='<path d="M25 51L39 61L50 40L61 61L75 51L68 78H32Z M32 82H68V87H32Z" fill="'+gold+'"/>'
  if(r==='Q'){
   // An eight-petal rosette with a gold centre.
   middle='<g transform="translate(50 63)">'+Array.from({length:8},(_,i)=>
    '<ellipse cy="-15" rx="8" ry="13" stroke="#fffefa" stroke-width="1.8" transform="rotate('+i*45+')"/>'
   ).join('')+'<circle r="10" fill="'+gold+'" stroke="#fffefa" stroke-width="3"/></g>'
  }
  if(r==='J'){
   // A plumed cap with a turned-up brim.
   middle='<path d="M23 70Q17 52 43 50Q64 48 73 70L32 80Z"/>'+
    '<path fill="'+gold+'" d="M53 68Q57 33 82 30L80 43L72 48L78 47Q73 60 59 63L56 70Z"/>'+
    '<path d="M55 68Q62 52 73 41" fill="none" stroke="#fffefa" stroke-width="2"/>'+
    '<path d="M26 73Q47 64 74 64L77 78Q53 78 30 88Z" fill="'+gold+'" stroke="#fffefa" stroke-width="3"/>'+
    '<circle cx="55" cy="73" r="5"/>'
  }
  middle+=pip(50,105,30)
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
function button(type,text,cls='primary'){
 const i=actions.findIndex(a=>a.type===type)
 return i<0?'':'<button class="'+cls+'" data-index="'+i+'">'+text+'</button>'
}
function coins(p){
 if(p.lives<0)return ''
 if(!p.lives)return '<span class="free">Gratist</span>'
 return '<span class="coins" role="img" aria-label="'+lives(p)+'" title="'+lives(p)+'">'+
  [1,2,3].map(n=>'<i class="'+(n<=p.lives?'paid':'')+'"></i>').join('')+'</span>'
}
function countIcon(p){
 return '<span class="quantity" aria-label="'+(p.count??p.hand.length)+' kort"><svg aria-hidden="true" width="18" height="19" viewBox="0 0 18 19"><rect x="2" y="3" width="10" height="14" rx="1.8" fill="currentColor" transform="rotate(-16 7 10)"/><rect x="5.5" y="2" width="11" height="15" rx="2" fill="#204b65" stroke="currentColor" stroke-width="1.5" transform="rotate(7 11 10)"/><path d="M11 6l2.5 3.5L11 13 8.5 9.5Z" fill="currentColor"/></svg>'+(p.count??p.hand.length)+'</span>'
}
function opponents(me){
 const g=game
 const others=g.players.slice(me+1).concat(g.players.slice(0,me)).filter(p=>p.lives>=0)
 return '<div class="seats seats-'+others.length+'">'+others.map(p=>
  '<div class="seat '+(p===g.players[g.turn]?'active-seat':'')+'"><strong title="'+esc(p.name)+'">'+(p.offline?'○ ':'')+esc(p.name)+'</strong><div class="stats">'+
  (p.escaped?'<span>Videre ♠3</span>':countIcon(p)+coins(p))+'</div></div>').join('')+'</div>'
}
function inspectPile(){
 const dialog=$('#pile')
 const cards=game.discards.slice().reverse()
 dialog.innerHTML='<div class="flex"><h2>Spillebunke</h2><button class="link" data-close>Luk ✕</button></div>'+
  '<p class="muted">'+cards.length+' kort · Øverste kort først</p><div class="spread">'+cards.map(card).join('')+'</div>'
 dialog.showModal()
 dialog.scrollTop=0
}
function results(online=false){
 const g=game,done=g.phase.kind==='finished',winner=alive(g)[0]
 const title=done?(winner?esc(winner.name)+' vinder!':'Alle er ude'):g.closer===null?'Runden er slut':esc(g.players[g.closer].name)+' lukker'
 return `<div class="panel"><div class="felt cover"><small>Runde ${g.round} · ${done?'Spillet er slut':'Resultat'}</small><h1>${title}</h1></div>
 ${g.results.map(r=>{
   const p=g.players[r.player]
   return '<div class="row"><div><strong>'+esc(p.name)+'</strong><br>'+ (r.points===null?'Videre med ♠3':g.closer===r.player?'Lukket':r.points+' point')+'</div><div>'+(r.lost?(p.lives<0?'Slået ud':'−1 mønt'):'Ingen betaling')+'<br>'+lives(p)+'</div></div>'
 }).join('')}
 ${done?'<button class="primary wide" data-end>Tilbage</button>':(button('deal','Giv kort til næste runde','primary wide')||'<p>Venter på næste runde.</p>')}</div>`
}
function board(me=game.turn,online=false){
 const g=game,p=g.players[me],ph=g.phase,k=ph.kind
  const canPlay=actions.filter(a=>a.type==='play').length
  const hints={
   waiting:p.escaped?'Du er videre med ♠3.':p.lives<0?'Du er ude af spillet.':'Det er '+esc(current(g).name)+'s tur.'+(current(g).offline?' Venter på forbindelse.':''),
   normal:canPlay?'Spil et kort med guldkant, eller træk ét.':'Du kan ikke følge. Træk et kort, hvis der er flere.',
   openingSuit:'En 8’er starter runden. Vælg kulør, og tag så din tur.',
   chooseSuit:'Vælg kulør til næste spiller.',
   combo:'Spil ét kort mere. '+(ph.previous==='K'?'Et es':'En konge')+' forlænger kæden.',
   drawn:'Det trukne kort er adskilt fra hånden. '+(canPlay?'Spil det nu, eller behold det.':'Du kan ikke spille det på bunken.'),
   penalty:'Tag hele straffen, eller parér med et kort, du allerede har.',
   received:'Du fik '+(ph.cards||[]).length+' strafkort. De nye kort har grøn kant. Din tur er slut.',
   announce:online?'Sig »Olsen« til de andre.':'Du har ét kort tilbage. Sig »Olsen« højt, før du giver enheden videre.'
  }
  const status=g.penalty?'Straf · '+g.penalty+' kort':!g.effective?'Vælg kulør':k==='combo'?'Frit valg':isCombo(rank(top(g)))?'Konge eller es · Frit valg':'Kulør · '+suitNames[g.effective]
  const hand=p.hand.map(c=>{
    const i=actions.findIndex(a=>a.type==='play'&&a.card===c)
    if(i>=0&&k!=='drawn')return '<button data-index="'+i+'" aria-label="Spil '+label(c)+'">'+card(c)+'</button>'
    return '<div class="still '+(k==='received'&&ph.cards.includes(c)?'fresh':canPlay&&k!=='drawn'?'dim':'')+'">'+card(c)+'</div>'
  }).join('')
  const controls=button('escape','Vis ♠3 og gå videre')+button('draw','Træk ét kort',canPlay?'':'primary')+button('pass','Pas')+button('accept','Tag '+g.penalty+' strafkort','')+button('play',k==='drawn'?'Spil '+label(ph.card):'').repeat(k==='drawn'?1:0)+button('keep','Behold kortet','')+button('ack','Fortsæt')+button('announce',online?'Sig »Olsen«':'Jeg har sagt »Olsen«')+actions.map((a,i)=>a.type==='suit'?'<button class="suit '+('HD'.includes(a.suit)?'red':'')+'" data-index="'+i+'">'+symbols[a.suit]+' '+suitNames[a.suit]+'</button>':'').join('')
  root.innerHTML=`<div class="felt table">${opponents(me)}
  <div class="stacks"><button class="inspect" data-pile aria-haspopup="dialog" aria-label="Se spillebunken, ${g.discards.length} kort"><span>Spillebunke</span>${card(top(g))}</button><div>Trækbunke${back}</div>${k==='drawn'?'<div class="pulled">Trukket kort'+card(ph.card)+'</div>':''}</div>
  <div class="status">${online&&k!=='waiting'?'<strong>Din tur</strong> · ':''}${status}</div>
  <div class="myseat"><div><small>${p.escaped?'Videre':p.lives<0?'Ude':'Din hånd'}</small><h2>${esc(p.name)}</h2></div><div class="stats">${countIcon(p)}${coins(p)}</div></div>
  <div class="hand ${p.hand.length>18?'huge':p.hand.length>10?'big':''}">${hand}</div></div>
  <dialog id="pile" aria-label="Spillebunke"></dialog>
  <p class="hint" role="status">${hints[k]}${actions.some(a=>a.type==='escape')?' Vis ♠3 nu, hvis du vil bruge dens evne.':''}</p>
  <div class="controls">${controls}</div>`
}
