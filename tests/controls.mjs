import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const els={},$=id=>els[id]??={setAttribute(k,v){this[k]=v},addEventListener(k,v){this[k]=v},querySelector(){return this},value:'',focus(){}}
$('ask').firstElementChild=$('input')
let mic,count=0
const sandbox={$,user:{user:{id:9}},localStorage:{setItem(k,v){this[k]=v},getItem(k){return this[k]??null}},setTimeout:()=>0,clearTimeout(){},connect(){},api:async()=>({key:'test'}),Notification:{requestPermission:async()=>'granted',permission:'granted'},navigator:{serviceWorker:{register:async()=>{},ready:Promise.resolve({showNotification:async()=>{count++},pushManager:{getSubscription:async()=>null,subscribe:async()=>{throw Error('Registration failed - push service error')}}})}},SpeechRecognition:class{start(){mic=this}abort(){}},addEventListener(){}}
sandbox.window=sandbox
const src=readFileSync('web/app.js','utf8')
vm.runInNewContext(src.slice(src.indexOf('const bell=')),sandbox)
$('voice').onclick();mic.onend()
assert.equal($('localMic').hidden,false)
assert.match($('voiceStatus').textContent,/stopped/)
$('voice').onclick();const results=[[{transcript:'who is'}]]
mic.onresult({results});assert.equal($('input').value,'who is')
$('input').value='who is the top scorer';$('input').input()
mic.onresult({results});assert.equal($('input').value,'who is the top scorer')
$('input').value='';$('voice').onclick();results[0].isFinal=true;mic.onresult({results});mic.onend()
assert.equal($('input').value,'who is')
await $('alerts').onclick()
assert.equal(sandbox.localStorage['wickets-9'],'tab')
sandbox.wicket({batter:'Gill',seq:1});assert.match($('toast').textContent,/Gill/);assert.equal(count,1)
await $('alerts').onclick();sandbox.wicket({batter:'Head',seq:2});assert.equal(count,1)
console.log('PASS early end, interim/final speech, manual editing, registration failure, wicket and opt-out')
