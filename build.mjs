import {readFileSync as read, writeFileSync as write, mkdirSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
const load=path=>read('src/'+path,'utf8')
const js=stripTypeScriptTypes(load('engine.ts')).replace(/^export /gm,'')
const bundle="(function(){'use strict';\n"+js+'\n'+load('ui.js')+'\n})();'
new Function(bundle)
mkdirSync('olsen/spil',{recursive:true})
write('olsen/spil/index.html',load('page.html').replace('/*BUNDLE*/',()=>bundle))
