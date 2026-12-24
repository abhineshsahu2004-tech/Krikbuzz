import WebSocket from 'ws'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {next,points,answer} from '../worker/game.js'
import {blocked} from '../worker/ai.js'
let b=next(null,0,0)
assert.equal(b.legalBalls,0)
for(let i=0;i<6;i++) b=next(b,99,i)
assert.equal(b.overs,'1.0');assert.equal(b.runs,37)
assert.equal(answer('Who will win tomorrow?',b).includes("can't"),true)
assert.equal(points(5,'6-10'),3);assert.equal(points(11,'11+'),10)
assert.equal(blocked('good job'),false);assert.equal(blocked('you are pathetic'),true)
const admin='test-admin-fixture'
const sockets=[]
try{
 const root='http://127.0.0.1:8788/',m='matches/demo/'
 let token=''
 async function api(path,data,status=200){
 const r=await fetch(root+'api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)})
 const body=await r.json()
 assert.equal(r.status,status,path+JSON.stringify(body));return body}
 assert.equal((await api('health')).status,'ok')
 const creds={name:'Tester',email:'test@example.org',password:'test-password',role:'admin'}
 assert.equal((await api('auth/signup',creds)).user.role,'fan')
 token=(await api('auth/login',creds)).token
 await api(m+'simulate',{},403)
 const first=(await api('matches'))[0].score
 const pick={innings:1,over:2,bucket:'0-5'}
 await api(m+'predictions',pick)
 await api(m+'predictions',pick,409)
 await api(m+'predictions',{...pick,over:1},409)
 for(const text of ['bc','mf','b.c.','you are an idiot'])await api(m+'chat',{text},422)
 await api('owner/admin',{},403)
 await api('owner/connect',{remove:true},403)
 for(const text of ['good job','kya shot hai','wow','go india','great game'])await api(m+'chat',{text})
 await api(m+'chat',{text:'sixth'},429)
 console.log('API, moderation, role and prediction locks OK',await api(m+'ask',{question:'Who is the top scorer?'}))
 const start=(await api('matches'))[0].score.seq
 const delays=[]
 async function read(cursor,n,live){
 const sock=new WebSocket(root.replace('http','ws')+'ws?matchId=demo&since='+cursor);sockets.push(sock)
 return new Promise((ok,fail)=>{
 const timer=setTimeout(()=>fail(Error('WebSocket timeout '+cursor)),17000)
 sock.addEventListener('message',e=>{const x=JSON.parse(e.data);if(x.type!=='ball')return
 if(x.seq!==++cursor)fail(Error('sequence gap'));if(live)delays.push(Date.now()-x.createdAt)
 if(!--n){clearTimeout(timer);sock.close();ok()}})
 sock.on("error",fail)
 })
 }
 await Promise.all(Array.from({length:50},()=>read(start,3,true)))
 console.log('50 clients',delays.length,'deliveries. Max ms',Math.max(...delays))
 await read(start,4,false)
 console.log('Replay OK')
 token=(await api('auth/login',{email:'admin@krikbuzz.local',password:admin})).token
 for(let i=0;i<18;i++)await api(m+'simulate',{})
 const over=(await api(m+'balls?since=0')).balls.filter(b=>b.over===2)
 assert.equal((await api(m+'leaderboard'))[0].points,points(over.at(-1).overRuns,pick.bucket))
 console.log('Scored',await api(m+'leaderboard'))
 assert.equal((await api(m+'balls?since='+start)).balls[0].seq,start+1)
 assert(Math.max(...delays)<1000)
}finally{for(const sock of sockets)try{sock.close()}catch{};}
