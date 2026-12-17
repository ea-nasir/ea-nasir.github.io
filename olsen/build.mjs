import {readFileSync as read, writeFileSync as write, mkdirSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
const load=path=>read('src/'+path,'utf8')
const js=stripTypeScriptTypes(load('engine.ts')).replace(/^export /gm,'')
const local=process.argv[2]==='--local'
const api=local?'':process.argv[2]||'https://olsen-rooms.jesperbergendorff.workers.dev'
if(api&&!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev\/?$/.test(api))throw Error('Use https://olsen-rooms.YOUR-SUBDOMAIN.workers.dev')
for(const online of [false,true]){
 const dir='public/olsen/'+(online?'online/':'spil/')
 const qr=online?read('node_modules/qrcode-generator/qrcode.js','utf8'):''
 const bundle="(function(){'use strict';\nconst endpoint="+JSON.stringify(api.replace(/\/$/,''))+";\n"+qr+'\n'+js+'\n'+load('board.js')+'\n'+load(online?'online.js':'ui.js')+'\n})();'
 new Function(bundle)
 mkdirSync(dir,{recursive:true})
 let page=load('page.html')
 if(online)page=page.replace('Lokal multiplayer','Online').replace('href="../index.html"','href="../"').replace('>Hjælp</button>','>Tilbage</button>')
 if(local)page=page.replace('href="../../" class="home-link"','href="https://jesperbergendorff.dk/" class="home-link"').replace('href="../vindere.html"','href="https://jesperbergendorff.dk/olsen/vindere.html"').replace(/href="[^"]+" id="rules"/,'href="https://jesperbergendorff.dk/olsen/" id="rules"')
 write(dir+'index.html',page.replace('/*BUNDLE*/',()=>bundle))
}
console.log('Online API:',api||'Local testing only')

// Preserve old invitation fragments without a server-side rewrite.
mkdirSync('public/olsen/spil/online',{recursive:true})
write('public/olsen/spil/online/index.html',load('redirect.html'))
