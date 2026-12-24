// Run on an isolated test instance. Creates accounts and posts test messages.
import assert from 'node:assert/strict';
const origin=process.env.BASE_URL||'http://127.0.0.1:8080',base='/api/matches/demo/';
let token='';
async function api(path,data,expected=200){
 const r=await fetch(origin+(path.startsWith('/')?path:base+path),{method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)});
 const reply=await r.json();assert.equal(r.status,expected,path+' '+JSON.stringify(reply));return reply;
}
assert.equal((await api('/api/health')).status,'ok');
const creds={email:Date.now()+'@example.org',name:'Test',password:'test-only-321',role:'admin'};
const a=await api('/api/auth/signup',creds);
assert.equal(a.user.role,'fan');
token=(await api('/api/auth/login',creds)).token;
await api('simulate',{},403);
const score=async()=>(await api('/api/matches'))[0].score;
let b=await score();
if(b.over<20&&!b.end){
 const pick={innings:b.innings,over:b.over+1,bucket:'6-10'};
 await api('predictions',pick);await api('predictions',pick,409);
 await api('predictions',{...pick,over:b.over},409);
}
await api('chat',{text:'you idiot'},422);
for(let i=0;i<5;i++)await api('chat',{text:'Great match '+i});
await api('chat',{text:'one more'},429);
console.log(await api('ask',{question:'Who is the top scorer?'}));
console.log(await api('ask',{question:'Who will win next year?'}));
if(process.env.ADMIN_PASSWORD){
 token=(await api('/api/auth/login',{email:'admin@krikbuzz.local',password:process.env.ADMIN_PASSWORD})).token;
 await api('simulate',{});
}
const start=(await score()).seq;
let maxDelay=0;function read(since,count){
 return new Promise((resolve,reject)=>{
 const times=[],s=new WebSocket(origin.replace(/^http/,'ws')+'/ws?matchId=demo&since='+since);
 const t=setTimeout(()=>{reject(Error('timeout'));s.close()},15000);
 s.onmessage=e=>{let b=JSON.parse(e.data);if(b.type!=='ball')return;
 assert.equal(b.seq,since+times.length+1);times.push(Date.now());if(count===3)maxDelay=Math.max(maxDelay,Date.now()-b.createdAt);
 if(times.length===count){clearTimeout(t);s.close();resolve(times)}};
 });
}
const results=await Promise.all(Array.from({length:50},()=>read(start,3)));
const spreads=[0,1,2].map(i=>Math.max(...results.map(r=>r[i]))-Math.min(...results.map(r=>r[i])));
console.log('50 clients, 3 balls, receipt spread (ms)',spreads);
assert(Math.max(...spreads)<1000);
console.log("Max latency in ms",maxDelay);assert(maxDelay<1000);await read(start,4);
console.log('Replay + live order OK');
if(process.env.ADMIN_PASSWORD && b.over<20 && !b.end){
 const plays=async()=> (await api('balls?since='+b.seq)).balls;
 for(let i=0;i<26;i++){
  const latest=await score();
  if(latest.end||latest.innings!==b.innings||latest.over>b.over+1||
    (latest.over===b.over+1&&latest.legal&&latest.legalBalls%6===0))break;
  await api('simulate',{});
 }
 const balls=await plays();
 balls.forEach((x,i)=>assert.equal(x.seq,b.seq+i+1));
 const over=balls.filter(x=>x.innings===b.innings&&x.over===b.over+1);
 if(over.length){
  const runs=over.reduce((total,x)=>total+x.deliveryRuns,0);
  assert(over.at(-1).end||over.filter(x=>x.legal).length===6);
  assert.equal((await api('leaderboard')).find(x=>x.id===a.user.id).points,runs>=6&&runs<=10?10:3);
  console.log('REST replay and leaderboard scoring OK');
 }
}
