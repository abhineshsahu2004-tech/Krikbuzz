import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import app from '../dist/server/index.js'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_match.sql','utf8'))
const env={OWNER_EMAIL:'owner@example.org',VAULT_KEY:'15'.repeat(32),DB:{
 prepare(sql){
  const statement=db.prepare(sql)
  let args=[]
  return {bind(...a){args=a;return this},first(){return statement.get(...args)},all(){return {results:statement.all(...args)}},run(){return {meta:statement.run(...args)}}}
 },
 batch(qs){return qs.map(q=>q.run())}
}}
const origin='https://test.example.org'
const pending=[],ctx={waitUntil(p){pending.push(p)}}
const headers={origin,'content-type':'application/json','oai-authenticated-user-id':'owner','oai-authenticated-user-email':env.OWNER_EMAIL}
async function call(path,body,expected=200){
 const r=await app.fetch(new Request(origin+'/api/'+path,{headers,method:body?'POST':'GET',body:JSON.stringify(body)}),env,ctx)
 const o=await r.json()
 assert.equal(r.status,expected,JSON.stringify(o))
 return o
}
const key='gsk_'+crypto.randomUUID().replaceAll('-','')
let calls=0
globalThis.fetch=async (url,opt)=>{
 assert.equal(url,'https://api.groq.com/openai/v1/chat/completions')
 assert.equal(opt.headers.authorization,'Bearer '+key)
 calls++
 const input=JSON.parse(opt.body).messages[1].content
 const text=input.startsWith('Dot ball')?JSON.stringify(Object.fromEntries(input.split(',').map((e,i)=>[e,['BATTER faces a dot ball.','BATTER gets one run.','BATTER gets two runs.','BATTER hits four.','BATTER hits six.','BATTER is out.','Wide.','No ball.'][i]]))):input.includes('bad example')?'BLOCK':input.includes('leader')?'TOP':'OK'
 return Response.json({choices:[{message:{content:text}}]})
}
await call('owner/connect',{key})
assert.equal(calls,2)
assert(!JSON.stringify(db.prepare('select * from cache').all()).includes(key))
assert((await call('ai')).configured)
assert.equal((await call('ai')).coverage,8)
const {token,user}=await call('owner/admin',{})
assert.equal(user.role,'admin')
headers.authorization='Bearer '+token
const m='matches/demo/'
const b=await call(m+'simulate',{})
assert.equal(b.source,'AI')
await call(m+'chat',{text:'bad example'},422)
assert.match((await call(m+'ask',{question:'leader?'})).answer,/leads/)
await call('owner/connect',{remove:true})
assert(!(await call('ai')).configured)
const prev=b.createdAt-2700*300
db.prepare('update balls set payload=json_set(payload,\'$.createdAt\',?)').run(prev)
const balls=(await call(m+'balls?since=1')).balls
assert.equal(balls.length,300)
balls.forEach((x,i)=>assert.equal(x.seq,i+2))
await Promise.all(pending)
assert.equal((await call(m+'summary')).lines.length,3)
console.log('PASS encrypted credential, mock Groq chat, commentary, Q&A, owner, disconnect, 300 missed balls and summary')
