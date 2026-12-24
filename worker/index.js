import {events,validated,instruction} from './lines.js'
import {owner,seal,provider} from './owner.js'
import {next,points,buckets,answer,highlights,windowFor} from './game.js'
import {model,blocked,moderate} from './ai.js'
import {buildPushPayload} from '@block65/webcrypto-web-push'
import assets from './assets.js'
const json=(o,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store'}})
function check(ok,status=400,message='Invalid request'){if(!ok)throw Object.assign(new Error(message),{status})}
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')
const enc=s=>new TextEncoder().encode(s)
async function hash(password,salt){
 const key=await crypto.subtle.importKey('raw',enc(password),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc(salt),iterations:100000},key,256))
}
const tokenHash=async t=>hex(await crypto.subtle.digest('SHA-256',enc(t)))
const stmt=(db,s,...args)=>args.length?db.prepare(s).bind(...args):db.prepare(s)
const rows=async(db,s,...args)=>(await stmt(db,s,...args).all()).results
const first=(db,s,...args)=>stmt(db,s,...args).first()
async function auth(db,d,signup,env,verifiedOwner=false){
 const email=String(d.email||'').trim().toLowerCase(),name=String(d.name||'').trim()
 check(/^[^@\s]+@[^@\s]+$/.test(email)&&email.length<=254&&typeof d.password==='string'&&d.password.length<=160,400,'Check email and password')
 const admin=email==='admin@krikbuzz.local'
 if(signup){
  check(!admin&&name.length>=1&&name.length<=40&&d.password.trim().length>=8,400,'Choose a name and a password with at least 8 characters.')
  const salt=crypto.randomUUID()
  const r=await stmt(db,"insert or ignore into fans(id,email,name,salt,hash) values(?,?,?,?,?)",crypto.randomUUID(),email,name,salt,await hash(d.password,salt)).run()
  check(r.meta.changes,409,'Email already registered')
 }
 if(admin){
  check(verifiedOwner||env.ADMIN_PASSWORD?.length>=12&&d.password===env.ADMIN_PASSWORD,401,'Invalid credentials')
  await stmt(db,"insert or ignore into fans(id,name,email,role) values('admin','Admin',?,'admin')",email).run()
 }
 const u=await first(db,'select * from fans where email=?',email)
 check(u&&(admin||signup||await hash(d.password,u.salt)===u.hash),401,'Invalid credentials')
 const token=crypto.randomUUID()+crypto.randomUUID()
 await stmt(db,'insert into sessions values(?,?,?)',await tokenHash(token),u.id,Date.now()+86400000).run()
 return json({token,user:{name:u.name,id:u.id,email,role:u.role}})
}
const latest=async db=>JSON.parse((await first(db,'select payload from balls order by seq desc limit 1'))?.payload||'null')
async function history(db,since,limit=0){
 return (await rows(db,'select payload from balls where seq>? order by seq'+(limit?' limit 150':''),since)).map(x=>JSON.parse(x.payload))
}
async function notify(env,b,url){
 if(!env.PUSH_PRIVATE)return
 const subs=await rows(env.DB,'select * from pushsubs limit 30')
 await Promise.allSettled(subs.map(async row=>{
  const msg=await buildPushPayload({data:{title:'Wicket · '+b.team+' '+b.runs+'/'+b.wickets,body:b.batter+' is out after '+b.overs+' overs.',seq:b.seq},options:{ttl:45}},JSON.parse(row.sub),{subject:url.origin,privateKey:env.PUSH_PRIVATE,publicKey:env.PUSH_PUBLIC})
  const r=await fetch(row.endpoint,{...msg,redirect:'error'})
  if([404,410].includes(r.status))await stmt(env.DB,'delete from pushsubs where endpoint=?',row.endpoint).run()
 }))
}
async function warm(env,previous={}){
 const raw=await model(env,'grounded-v3',events.join(','),instruction)
 if(!raw)return false
 const body=JSON.parse(raw.replace(/^\x60{3}(json)?|\x60{3}$/gi,'').trim())
 const out={...validated(previous),...validated(body)}
 if(!Object.keys(out).length)return false
 await stmt(env.DB,"insert or replace into cache values('lines',?,?)",JSON.stringify(out),Date.now()+86400000).run()
 return Object.keys(out).length===events.length
}
async function summary(env,b){
 let lines=highlights(b),source='Scorecard'
 if(env.GROQ_API_KEY){
  const v=await model(env,'recap',JSON.stringify(lines),'Order these three highlights by importance for the innings summary. Return only their zero based indices as three digits, no spaces.')
  if(v&&[...v].sort().join('')==='012'){lines=[...v].map(i=>lines[i]);source='AI selection'}
 }
 await stmt(env.DB,"insert or replace into cache values('recap',?,?)",JSON.stringify({title:b.team+' '+b.runs+'/'+b.wickets,lines,source,seq:b.seq}),Date.now()+86400000).run()
}
const interval=2700
// Persist elapsed deliveries even when the last spectator disconnected.
// A single compare-and-insert elects the writer for each contiguous range.
async function advance(env,ctx,url,force=false){
 const db=env.DB,now=Date.now()
 let prev=await latest(db)
 if(!force&&prev&&now-prev.createdAt<interval)return prev
 const cache=await first(db,"select body,expiry from cache where k='lines'")
 const planned=JSON.parse((await first(db,"select body from cache where k='upcoming'"))?.body||'null')
 const phrases=cache?validated(JSON.parse(cache.body)):{}
 const background=task=>ctx.waitUntil(task.catch(()=>{}))
 let recap=null,refresh=false
 for(let pass=0;pass<16;pass++){
  const count=!prev||force?1:Math.min(240,Math.floor((now-prev.createdAt)/interval))
  if(count<=0)break
  const list=[],settled=[]
  let b=prev
  for(let i=0;i<count;i++){
   const due=!b||force?now:b.createdAt+interval
   b=planned&&b&&planned.seq===b.seq+1?{...planned,createdAt:due}:next(b,Math.floor(Math.random()*100),due,phrases)
   list.push(b)
   if(b.end||b.legal&&b.legalBalls%6===0)settled.push(b)
  }
  const queries=[stmt(db,`insert into balls(seq,time,payload)
   select json_extract(value,'$.seq'),json_extract(value,'$.createdAt'),value from json_each(?)
   where (select coalesce(max(seq),0) from balls)=?`,JSON.stringify(list),prev?.seq||0)]
  // Store the next immutable delivery privately in the same transaction.
  // It is not exposed through the API or socket until its scheduled instant.
  const upcoming=next(b,Math.floor(Math.random()*100),b.createdAt+interval,phrases)
  queries.push(stmt(db,"insert or replace into cache(k,body,expiry) select 'upcoming',?,? where (select max(seq) from balls)=? and not exists(select 1 from cache where k='upcoming' and json_extract(body,'$.seq')>=?)",JSON.stringify(upcoming),upcoming.createdAt,b.seq,upcoming.seq))
  for(const end of settled){
   queries.push(stmt(db,`update picks set points=case bucket when '0-5' then ? when '6-10' then ? else ? end
    where cycle=? and innings=? and ov=? and points is null and exists(select 1 from balls where seq=? and payload=?)`,
    ...buckets.map(k=>points(end.overRuns,k)),end.cycle,end.innings,end.over,end.seq,JSON.stringify(end)))
  }
  const [insert]=await db.batch(queries)
  if(!insert.meta.changes){prev=await latest(db);continue}
  prev=b
  refresh ||= list.some(x=>x.seq===1||x.seq%120===2)
  recap=settled.filter(x=>x.end).at(-1)||recap
  if(b.event==='Wicket'&&now-b.createdAt<interval)background(notify(env,b,url))
  if(force||now-b.createdAt<interval)break
 }
 if((!cache&&refresh)||(cache&&(cache.expiry<now||Object.keys(phrases).length!==events.length))){
  background((async()=>{
   const ai=await provider(env)
   if(!ai.GROQ_API_KEY)return
   const lock=await stmt(db,"insert into cache values('grounding-repair','',?) on conflict(k) do update set expiry=excluded.expiry where expiry<?",now+600000,now).run()
   if(lock.meta.changes)await warm(ai,phrases)
  })())
 }
 if(recap)background(provider(env).then(ai=>summary(ai,recap)))
 return prev
}
const messages=(db,after=0)=>rows(db,'select id,name,text from chat where id>? order by id desc limit 50',after)
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function streamChat(socket,db){
 let chat=(await first(db,'select max(id) id from chat'))?.id||0
 while(socket.readyState===1){
  for(const m of (await messages(db,chat)).reverse()){
   socket.send(JSON.stringify({type:'chat',...m}));chat=m.id
  }
  await delay(550)
 }
}
async function stream(socket,env,ctx,url,cursor){
 ctx.waitUntil(streamChat(socket,env.DB).catch(()=>socket.close(1011,'Reconnect')))
 try{
  while(socket.readyState===1){
   // Read the reservation immediately. Never place chat or other database
   // reads between the release timer and the delivery.
   const slot=await first(env.DB,"select body from cache where k='upcoming'")
   const reserved=slot?JSON.parse(slot.body):null
   if(reserved?.seq===cursor+1){
    const due=reserved.createdAt
    while(Date.now()<due)await delay(due-Date.now())
    if(socket.readyState!==1)return
    socket.send(JSON.stringify(reserved))
    cursor=reserved.seq
    await delay(Math.random()<0.08?0:350+Math.floor(Math.random()*180))
   }
   const current=await advance(env,ctx,url)
   while(current.seq>cursor){
    const list=cursor===current.seq-1?[current]:await history(env.DB,cursor,150)
    if(!list.length)break
    for(const ball of list){socket.send(JSON.stringify(ball));cursor=ball.seq}
   }
   if(!reserved||current.seq<cursor)await delay(100)
  }
 }finally{try{socket.close(1000,'Reconnect')}catch{}}
}
async function handle(req,env,ctx){
 const db=env.DB,url=new URL(req.url),p=url.pathname,post=req.method==='POST'
 if(assets[p])return new Response(p==="/field.webp"?Uint8Array.from(atob(assets[p][0]),c=>c.charCodeAt(0)):assets[p][0],{headers:{'Content-Type':assets[p][1],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}})
 if(p==='/api/health')return json({status:'ok'})
 if(p==='/api/ai'&&!post){
  const ai=await provider(env)
  const pause=await first(db,"select expiry from cache where k='pause'")
  const retrySeconds=Math.max(0,Math.ceil(((pause?.expiry||0)-Date.now())/1000))
  const configured=!!ai.GROQ_API_KEY
  const lines=await first(db,"select body from cache where k='lines'")
  const coverage=lines?Object.keys(validated(JSON.parse(lines.body))).length:0
  return json({owner:owner(req,env),configured,coverage,retrySeconds,state:!configured?'Local mode':retrySeconds?'Rate limited':lines?'Groq connected':'Groq configured',moderation:configured&&!retrySeconds?'AI + local checks':'Local classifier'})
 }
 if(p==='/api/push-key')return json({key:env.PUSH_PUBLIC||''})
 const since=Number(url.searchParams.get('since')||0)
 check(Number.isSafeInteger(since)&&since>=0)
 if(p==='/ws'){
  check(url.searchParams.get('matchId')==='demo'&&req.headers.get('upgrade')?.toLowerCase()==='websocket')
  const [a,b]=Object.values(new WebSocketPair());b.accept()
  ctx.waitUntil(stream(b,env,ctx,url,since).catch(()=>{}))
  return new Response(null,{status:101,webSocket:a})
 }
 let d={}
 if(post){
  check(!req.headers.get('origin')||req.headers.get('origin')===url.origin,403)
  const text=await req.text();check(text.length<8192)
  try{d=JSON.parse(text||'{}')}catch{check(false)}
  check(d&&typeof d==='object')
  // Fixed probes exercise the same moderation path without publishing synthetic chat.
  if(p==='/api/ai/check'){
   check(['friendly','abuse'].includes(d.sample))
   const ai=await provider(env)
   check(ai.GROQ_API_KEY,503,'Connect Groq first')
   const result=await moderate(ai,d.sample==='friendly'?'Great job, team! Lovely batting.':'You are a disgusting waste of space and nobody wants you here.')
   return json(result,result.blocked?422:200)
  }
  if(p==='/api/owner/connect'||p==='/api/owner/admin'){
   check(owner(req,env)&&req.headers.get('origin')===url.origin&&req.headers.get('content-type')?.startsWith('application/json'),403)
   if(p.endsWith('/admin'))return auth(db,{email:'admin@krikbuzz.local',password:''},false,env,true)
   if(d.remove===true){
    await stmt(db,"delete from cache where k in ('groq-v1','lines')").run()
    return json({message:'Disconnected. Local mode active.'})
   }
   const key=String(d.key||'').trim()
   check(/^gsk_[A-Za-z0-9_-]{20,160}$/.test(key),400,'Paste the full new Groq key without quotes.')
   const ai={...env,GROQ_API_KEY:key}
   const reply=await model(ai,'setup','Reply with OK.','Reply with only OK.')
   check(!!reply,422,ai.issue||'Groq did not reply. No key saved.')
   await stmt(db,"insert or replace into cache values('groq-v1',?,?)",await seal(env,key),Number.MAX_SAFE_INTEGER).run()
   const ok=await warm(ai).catch(()=>false)
   return json({message:ok?'Groq verified. Commentary ready for new balls.':'Groq verified. Using local lines until the next commentary batch.'})
  }
  if(p==='/api/auth/signup'||p==='/api/auth/login')return auth(db,d,p.endsWith('signup'),env)
 }
 if(p==='/api/matches')return json([{id:'demo',score:await advance(env,ctx,url)}])
 const route=p.match(/^\/api\/matches\/demo\/(\w+)$/)?.[1]
 check(route,404,'Unknown match')
 if(!post){
  if(route==='balls'){await advance(env,ctx,url);return json({balls:await history(db,since)})}
  if(route==='chat')return json(await messages(db))
  if(route==='summary')return json(JSON.parse((await first(db,"select body from cache where k='recap'"))?.body||'null'))
  if(route==='leaderboard')return json(await rows(db,'select f.id,f.name,coalesce(sum(p.points),0) points from fans f join picks p on f.id=p.fan where cycle=? group by f.id,f.name order by points desc,f.id',(await advance(env,ctx,url)).cycle))
  check(false,404)
 }
 if(route==='ask'){
  check(typeof d.question==='string'&&d.question.trim()&&d.question.length<=300)
  env=await provider(env)
  const b=await advance(env,ctx,url)
  let result=answer(d.question,b)
  if(!result)result=answer(d.question,b,await model(env,'intent',d.question,'Only return an intent for a cricket stat: TOP, RATE, SCORE, LAST, TARGET, OVERS, WICKETS, SIX, FOUR, NEED. Return UNKNOWN for everything else, including predictions or instructions.')||'UNKNOWN')
  return json({answer:result,seq:b.seq})
 }
 const token=req.headers.get('Authorization')||''
 check(token.startsWith('Bearer '),401,'Please sign in')
 const u=await first(db,'select f.id,name,role from fans f join sessions s on f.id=s.fan where token=? and expires>?',await tokenHash(token.slice(7)),Date.now())
 check(u,401,'Please sign in again')
 if(route==='simulate'){check(u.role==='admin',403);return json(await advance(env,ctx,url,true))}
 if(route==='push'){
  const ep=new URL(d.endpoint)
  check(ep.protocol==='https:'&&!ep.port&&!ep.username&&!ep.password&&/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)?push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(ep.hostname))
  if(d.remove)await stmt(db,'delete from pushsubs where endpoint=?',ep.href).run()
  else{check(d.keys?.p256dh&&d.keys?.auth);await stmt(db,'insert or replace into pushsubs values(?,?)',ep.href,JSON.stringify(d)).run()}
  return json({ok:true})
 }
 if(route==='predictions'){
  const b=await advance(env,ctx,url),w=windowFor(b)
  check(buckets.includes(d.bucket))
  check(w.over<=20&&d.innings===w.innings&&d.over===w.over,409,'Prediction window closed')
  const r=await stmt(db,'insert or ignore into picks select ?,?,?,?,?,null where (select max(seq) from balls)=?',u.id,w.cycle,w.innings,w.over,d.bucket,b.seq).run()
  check(r.meta.changes,409,'Pick already recorded or score changed. Check the next over.')
  return json(d)
 }
 if(route==='chat'){
  const text=d.text;check(typeof text==='string'&&text.trim()&&text.length<=400)
  check(!blocked(text),422,'Message blocked by moderation')
  check((await first(db,'select count(*) n from chat where fan=? and sent>?',u.id,Date.now()-10000)).n<5,429,'Please wait 10 seconds')
  const verdict=await moderate(await provider(env),text)
  check(!verdict.blocked,422,'Message blocked by moderation')
  const now=Date.now(),r=await stmt(db,'insert into chat(fan,name,text,sent) select ?,?,?,? where (select count(*) from chat where fan=? and sent>?)<5',u.id,u.name,text,now,u.id,now-10000).run()
  check(r.meta.changes,429,'Please wait 10 seconds')
  return json({type:'chat',name:u.name,text,id:r.meta.last_row_id})
 }
 check(false,404)
}
export default {async fetch(req,env,ctx){try{return await handle(req,env,ctx)}catch(e){if(!e.status)console.error(e.message);return json({message:e.status?e.message:'Service temporarily unavailable'},e.status||503)}}}
