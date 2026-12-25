const $=id=>document.getElementById(id), base='/api/matches/demo/';
let user=JSON.parse(sessionStorage.user||'null'),create=false,last=0,ball,historyRows=[],choice,ws;
const fail=e=>$('notice').textContent=e.message;
async function api(path,data){
 const r=await fetch(path.startsWith('/')?path:base+path,{method:data?'POST':'GET',body:JSON.stringify(data),headers:{'Content-Type':'application/json',Authorization:user?'Bearer '+user.token:''}});
 const result=await r.json();
 if(!r.ok){if(r.status===401&&user)logout();throw Error(result.message||result.error||'Request failed')}
 return result;
}
const dialog=$('auth').closest('dialog');
function logout(){sessionStorage.removeItem('user');location.reload()}
$('account').textContent=user?'Sign out':'Sign in';
$('account').onclick=()=>user?logout():dialog.showModal();
$('close').onclick=()=>dialog.close();
$('toggle').onclick=()=>{
 create=!create;$('password').autocomplete=create?'new-password':'current-password';$('nameLabel').hidden=!create;$('name').required=create;
 $('auth').querySelector('h2').textContent=$('submit').textContent=create?'Create account':'Sign in';
 $('toggle').textContent=create?'Already registered? Sign in':'Create account';$('error').textContent='';
};
$('auth').onsubmit=async e=>{
 e.preventDefault();$('notice').textContent='';
 try{user=await api('/api/auth/'+(create?'signup':'login'),{email:$('email').value,password:$('password').value,name:$('name').value});
 sessionStorage.user=JSON.stringify(user);$('account').textContent='Sign out';dialog.close();restoreBell();$("auth").reset()}
 catch(e){$('error').textContent=e.message}
};
function el(tag,text,cls=''){let n=document.createElement(tag);n.className=cls;n.textContent=text;return n}
function chip(b){return el('span',!b.legal?b.event==='Wide'?'Wd':'Nb':b.event==='Wicket'?'W':b.deliveryRuns,'badge '+(b.event==='Wicket'?'out':b.deliveryRuns===6?'six':b.deliveryRuns>=4?'boundary':''))}
let announcement
$('announce').checked=localStorage.getItem('scoreSpeech')!=='off'
$('announce').onchange=()=>{
 clearTimeout(announcement)
 $('scoreUpdate').textContent=''
 localStorage.setItem('scoreSpeech',$('announce').checked?'on':'off')
}
function accessibleScore(b){
 const overs=Math.floor(b.legalBalls/6),balls=b.legalBalls%6
 const label=(b.team==='IND'?'India':'Australia')+', '+b.runs+' runs for '+b.wickets+' wickets after '+overs+' overs and '+balls+' balls.'
 $('score').setAttribute('aria-label',label)
 clearTimeout(announcement)
 if($('announce').checked)announcement=setTimeout(()=>{
  $('scoreUpdate').textContent=b.batter+' facing. '+b.event+'. '+label
 },180)
}
function feed(){
 $('feed').replaceChildren(...historyRows.map(b=>{let row=el('div','','ball');const desc=el('div','');desc.append(el('b',b.event),el('span',b.commentary));const badge=chip(b);badge.setAttribute('aria-hidden','true');row.append(el('small',b.overs),badge,desc);return row}));
 $('chips').replaceChildren(...historyRows.slice(0,6).reverse().map(b=>{const n=chip(b);n.setAttribute('role','img');n.setAttribute('aria-label',b.event);return n}));
}
function show(b){
 if(b.seq<=last)return;
 if(ball&&(b.cycle!==ball.cycle||b.innings!==ball.innings))historyRows=[];
 if(b.seq!==last+1 && last>0) return;
 if(last>0&&b.seq===last+1&&b.event==="Wicket"&&Date.now()-b.createdAt<6000)wicket(b)
 accessibleScore(b);last=b.seq;ball=b;historyRows.unshift(b);historyRows.length=Math.min(60,historyRows.length);
 $('score').replaceChildren(el('span',b.team),el('strong',b.runs+'/'+b.wickets))
 $('overs').textContent=b.overs+' overs'
 $('meta').textContent='CRR  '+b.runRate.toFixed(2)+(b.target?'    ·    Target  '+b.target:'')+'    ·    '+b.fours+' fours    ·    '+b.sixes+' sixes'
 $('lastOver').textContent='Over '+b.over+'  ·  '+b.overRuns+(b.overRuns===1?' run':' runs')
 $('chase').hidden=!b.target&&!b.end
 $('chase').textContent=b.end?(b.innings===1?'Innings break · Australia need '+(b.runs+1)+' runs to win':b.runs>=b.target?'Australia win':b.runs===b.target-1?'Match tied':'India win'):(b.target?'Australia need '+(b.target-b.runs)+' runs from '+(120-b.legalBalls)+' balls':'')
 choice={innings:b.end?3-b.innings:b.innings,over:b.end?1:b.over+1};
 $('prediction').textContent=choice.over>20?'Predictions closed':'Predict over '+choice.over;
 const saved=sessionStorage.getItem(key());
 const hintText=saved?'Your pick is '+saved+' runs.':choice.over>20?'Waiting for next innings…':'Innings '+choice.innings+' · Choose a run range';
 if($('hint').textContent!==hintText)$('hint').textContent=hintText
 for(let btn of $('picks').children){btn.setAttribute('aria-pressed',String(btn.textContent===saved));btn.disabled=choice.over>20||!!saved;btn.classList.toggle('selected',btn.textContent===saved)}
 feed();
 $('innings').textContent='Innings '+b.innings
 const table=$('batting');table.replaceChildren()
 for(const [team,players] of [['India','Rohit Gill Virat Iyer Rahul Hardik Jadeja Axar Bumrah Siraj Shami'],['Australia','Head Marsh Smith Maxwell Carey Green Inglis Cummins Starc Zampa Hazlewood']].slice(0,b.innings).reverse()){
  const order=players.split(' '),entries=Object.entries(b.batting||{}).filter(([name])=>order.includes(name))
  const group=el('table','');group.setAttribute('aria-label',team+' batting')
  const title=group.createTHead().insertRow();title.append(el('th',team),el('th','Runs'));table.append(group)
  const body=group.createTBody()
  for(const [name,runs] of entries){const row=body.insertRow();row.append(el('th',name),el('td',runs))}
 }
 try{localStorage.setItem('krikLast',JSON.stringify(historyRows.slice(0,20)))}catch{}
 if(b.end)setTimeout(recap,1800)
}
function viewBat(batting){
 $('tabLive').setAttribute('aria-pressed',String(!batting));$('tabBat').setAttribute('aria-pressed',String(batting))
 $('feed').hidden=batting;$('batting').hidden=!batting
}
$('tabLive').onclick=()=>viewBat(false)
$('tabBat').onclick=()=>viewBat(true)
for(const link of document.querySelectorAll('nav a'))link.onclick=()=>{
 document.querySelector('nav .active')?.removeAttribute('aria-current');link.setAttribute('aria-current','location')
 document.querySelector('nav .active')?.classList.remove('active');link.classList.add('active')
 if(link.hash==='#play'||link.hash==='#live')viewBat(link.hash==='#play')
}
for(const button of $('quick').children)button.onclick=()=>{
 stopVoice(true);$('ask').firstElementChild.value=button.textContent;$('ask').requestSubmit()
}
function key(){return [user?.user.id,ball.cycle+(ball.end&&ball.innings===2?1:0),choice.innings,choice.over].join('/')}
for(let btn of $('picks').children)btn.onclick=async()=>{
 $('notice').textContent='';if(!user)return dialog.showModal();if(!choice)return;
 try{const k=key(),bucket=btn.textContent;await api('predictions',{...choice,bucket});sessionStorage.setItem(k,bucket);
 leaders().catch(fail);if(key()===k){$('hint').textContent='Your pick is '+bucket+' runs.';btn.setAttribute('aria-pressed','true');btn.classList.add('selected');for(let n of $('picks').children)n.disabled=true}}
 catch(e){fail(e)}
};
async function leaders(){
 const rows=await api('leaderboard');$('leaders').replaceChildren(...rows.map((x,i)=>(()=>{const r=el('div','','row');r.append(el('span',(i+1)+'.  '+x.name),el('b',x.points+' pts'));return r})()));
 if(!rows.length)$('leaders').textContent='Be the first to predict.';
}
let seen=new Set()
function chat(m,live=false){if(m.id&&seen.has(m.id))return;if(m.id)seen.add(m.id);if(live===true)$('chatUpdate').textContent=m.name+' says '+m.text;if(!$('messages').children.length)$('messages').textContent='';const line=el('div','');line.append(el('b',m.name+'  '),el('span',m.text));$('messages').prepend(line);if($('messages').children.length>50)$('messages').lastChild.remove()}
for(let id of ['ask','send'])$(id).onsubmit=async e=>{
 e.preventDefault();$('notice').textContent='';let input=$(id).firstElementChild;
 if(id==='ask')stopVoice(true);
 if(id==='send'&&!user)return dialog.showModal();
 try{if(id==='ask'){$('answer').textContent='Checking scorecard…';$('answer').textContent=(await api('ask',{question:input.value})).answer;input.value=''}
 else{
   $('chatError').textContent='';const draft=input.value;
   const button=$(id).querySelector('button');if(button.disabled)return;
   button.disabled=true;button.textContent='Sending…';
   try{const posted=await api('chat',{text:draft});if(posted.id)chat(posted);if(input.value===draft)input.value=''}
   finally{button.disabled=false;button.textContent='Send';refreshAI()}
 }}
 catch(e){if(id==='ask')$('answer').textContent=e.message;else $('chatError').textContent=e.message}
};

let reconnect,connecting=false,failures=0,updated=0,loaded=false
async function recap(){
 try{const r=await api('summary');if(!r?.lines)return
 $('recapTitle').textContent='Innings summary · '+r.title+' · '+r.source
 $('highlights').replaceChildren(...r.lines.map(t=>el('li',t)));$('recap').hidden=false}catch{}
}
async function sync(){
 const result=await api('balls?since='+last)
 for(const b of result.balls)show(b)
 updated=Date.now()
}
async function loadChat(){
 const msgs=await api('chat');seen.clear();$('messages').textContent='No messages yet.';msgs.reverse().forEach(m=>chat(m))
}
function offline(){
 $('status').textContent='Offline · saved score'
 if(!last)try{const rows=JSON.parse(localStorage.getItem('krikLast')||'[]');rows.reverse().forEach(show)}catch{}
 if(!last)$('score').textContent='No saved score'
 for(const btn of $('picks').children)btn.disabled=true
}
function retry(){
 if(!navigator.onLine)offline()
 else $('status').textContent='Reconnecting…'
 clearTimeout(reconnect);reconnect=setTimeout(connect,Math.min(12000,1200*++failures))
}
async function connect(){
 if(connecting||ws&&ws.readyState<2)return
 connecting=true
 try{
 if(!navigator.onLine){offline();return}
 if(!loaded){
  const [m]=await api('/api/matches')
  if(last>m.score.seq){last=0;historyRows=[]}
  if(!last){const r=await api('balls?since='+Math.max(0,m.score.seq-40));r.balls.forEach(show)}
  loaded=true;updated=Date.now()
 }
 await sync();await Promise.allSettled([loadChat(),leaders(),recap()])
 ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws?matchId=demo&since='+last)
 ws.onopen=()=>{loadChat().catch(fail);$('status').textContent='● LIVE';failures=0;updated=Date.now()}
 ws.onclose=retry
 ws.onmessage=e=>{
 let m=JSON.parse(e.data)
 if(m.type==='ball'){if(m.seq>last+1)return ws.close();updated=Date.now();show(m);if(m.end||m.legalBalls%6===0||m.legalBalls===1)leaders().catch(fail)}
 if(m.type==='standings')leaders().catch(fail)
 if(m.type==='chat')chat(m,true)
 if(m.type==='commentary'){let row=historyRows.find(x=>x.seq===m.seq);if(row){row.commentary=m.text;feed()}}
 }
 }catch(e){fail(e);retry()}finally{connecting=false}
}
window.addEventListener('offline',()=>{ws?.close();offline()})
window.addEventListener('online',()=>{clearTimeout(reconnect);connect()})
setInterval(async()=>{
 if(!navigator.onLine||connecting)return
 if(Date.now()-updated>4200||ws?.readyState!==1){
  try{await sync();$('status').textContent='Live · syncing';if(ws?.readyState===1)ws.close();await loadChat();await leaders()}catch{offline()}
 }
},1200)
async function refreshAI(){
 try{const a=await api('/api/ai');$('manage').hidden=!a.owner;$('removeKey').hidden=!a.configured;$('moderation').textContent='Chat · '+a.moderation+(a.retrySeconds?' ('+a.retrySeconds+'s)':'');$('ai').textContent='AI · '+a.state+(a.retrySeconds?' ('+a.retrySeconds+'s)':'')}
 catch{$('ai').textContent='AI · Unavailable'}
}
const settings=$('settings')
$('manage').onclick=()=>settings.showModal()
$('closeSetup').onclick=()=>settings.close()
settings.onclose=()=>{$('secret').value=''}
$('setup').onsubmit=async e=>{
 e.preventDefault()
 const key=$('secret').value.trim()
 $('secret').value=''
 $('verify').disabled=true
 $('setupStatus').textContent='Verifying Groq and preparing commentary…'
 try{$('setupStatus').textContent=(await api('/api/owner/connect',{key})).message}
 catch(err){$('setupStatus').textContent=err.message}
 finally{$('verify').disabled=false;refreshAI()}
}
$('removeKey').onclick=async()=>{
 if(!confirm('Disconnect Groq and delete the saved key?'))return
 try{$('setupStatus').textContent=(await api('/api/owner/connect',{remove:true})).message;refreshAI()}
 catch(err){$('setupStatus').textContent=err.message}
}
$('admin').onclick=async()=>{
 try{const session=await api('/api/owner/admin',{});sessionStorage.user=JSON.stringify(session);location.reload()}
 catch(err){$('setupStatus').textContent=err.message}
}
if(user?.user.role==='admin')$('account').textContent='Admin · Sign out'
refreshAI();
setInterval(refreshAI,5000);
// Connect after controls are ready.
const bell=$('alerts'),info=$('alertInfo')
let registration,toastTimer
const ready='serviceWorker' in navigator?navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(r=>registration=r).catch(()=>null):Promise.resolve(null)
const pref=()=>user?'wickets-'+user.user.id:''
function setAlerts(mode){
 if(user)localStorage.setItem(pref(),mode)
 bell.setAttribute('aria-pressed',String(!!mode))
 bell.querySelector('span').textContent=mode==='push'?'Push on':mode?'Tab alerts on':'Wicket alerts'
 bell.setAttribute('aria-label',mode?bell.querySelector('span').textContent+' · Wicket alerts':'Wicket alerts')
 info.textContent=mode==='push'?'Wicket push notifications enabled.':mode?'Wicket alerts are on while this tab is open. Background push is unavailable.':''
}
function wicket(b){
 const mode=user&&localStorage.getItem(pref())
 if(!mode)return
 const title='Wicket! '+b.batter+' is out',body=b.team+' '+b.runs+'/'+b.wickets+' · '+b.overs+' overs'
 $('toast').textContent=title+' · '+body
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',5500)
 if((mode==='tab'||mode==='push')&&window.Notification?.permission==='granted'){
  const opts={body,tag:'wicket'+b.seq,icon:'/icon.svg'}
  if(registration)registration.showNotification(title,opts).catch(()=>{})
  else try{new Notification(title,opts)}catch{}
 }
}
function restoreBell(){
 if(!user)return
 const mode=localStorage.getItem(pref())
 if(mode)setAlerts(mode)
 ready.then(async r=>{
  try{
   const sub=await r?.pushManager?.getSubscription()
   if(!bell.disabled&&user&&sub&&localStorage.getItem(pref())===null){
    await api('push',sub.toJSON());setAlerts('push')
   }else if(!sub&&mode==='push'&&!bell.disabled)setAlerts('tab')
  }catch{if(mode==='push')setAlerts('tab')}
 })
}
bell.onclick=async()=>{
 if(!user)return dialog.showModal()
 bell.disabled=true
 const mode=localStorage.getItem(pref())
 try{
  if(mode){
   if(mode==='push'){
    const sub=await (await ready)?.pushManager?.getSubscription()
    if(sub){await sub.unsubscribe();await api('push',{endpoint:sub.endpoint,remove:true}).catch(()=>{})}
   }
   setAlerts('');info.textContent='Wicket alerts off.';return
  }
  setAlerts('tab')
  if(!window.Notification||await Notification.requestPermission()!=='granted')return
  const r=await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,3500))])
  if(!r?.pushManager)return
  const key=(await api('/api/push-key')).key
  if(!key)return
  const sub=await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
  try{await api('push',sub.toJSON());setAlerts('push')}catch{await sub.unsubscribe()}
 }catch{if(mode)info.textContent='Unable to disable push. Check browser notification permissions.';else setAlerts('tab')}
 finally{bell.disabled=false}
}
restoreBell()
const voice=$('voice'),hint=$('voiceStatus'),local=$('localMic'),question=$('ask').firstElementChild
let session,recognizer
function finish(s,msg){
 if(session!==s)return
 clearTimeout(s.timer);session=null
 voice.setAttribute('aria-pressed','false')
 hint.textContent=msg
 s.stream?.getTracks().forEach(t=>t.stop())
 s.context?.close().catch(()=>{})
}
function stopVoice(cancel=false){
 const s=session
 if(!s)return
 if(!cancel&&s.recorder?.state==='recording'){s.recorder.stop();return}
 finish(s,cancel?'':'Stopped. Edit the question or tap Ask.')
 try{s.mic?.abort()}catch{}
}
question.addEventListener('input',()=>stopVoice(true))
function fallback(s,msg){
 if(session!==s)return
 finish(s,msg+' Type here, or use Windows + H for dictation.')
 local.hidden=false
 question.focus({preventScroll:true})
}
function writeVoice(s,text){
 if(s!==session||!text.trim())return
 s.heard=true
 question.value=(s.prefix+text.trim()).slice(0,300)
}
function begin(){
 const s=session={prefix:question.value.trim()?question.value.trim()+' ':''}
 voice.setAttribute('aria-pressed','true');hint.textContent='Starting microphone…'
 return s
}
voice.onclick=()=>{
 if(session)return stopVoice()
 if(recognizer)return local.click()
 const s=begin(),Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Speech)return fallback(s,'Browser speech recognition is unavailable.')
 try{
  const mic=s.mic=new Speech()
  mic.lang='en-IN';mic.interimResults=true;mic.continuous=true
  mic.onstart=()=>{if(session===s)hint.textContent='Listening… Speak in English. Tap the mic to stop.'}
  mic.onresult=e=>{
   if(s!==session)return
   writeVoice(s,Array.from(e.results,r=>r[0].transcript).join(' '))
   if(e.results[e.results.length-1].isFinal)stopVoice()
  }
  mic.onerror=e=>{
   if(s!==session)return
   if(s.heard)return stopVoice()
   fallback(s,({'not-allowed':'Allow microphone access in site settings.','audio-capture':'Check the microphone connection.','no-speech':'No speech detected.'})[e.error]||'The browser speech service is unavailable.')
  }
  mic.onend=()=>{if(session===s)s.heard?stopVoice():fallback(s,'Recognition stopped before any words were heard.')}
  mic.start()
  s.timer=setTimeout(()=>{if(s===session)stopVoice()},20000)
 }catch{fallback(s,'Speech recognition could not start.')}
}
local.textContent='Load English voice typing (about 65 MB)'
local.onclick=async()=>{
 if(session)return stopVoice()
 const s=begin()
 try{
  if(!recognizer){
   hint.textContent='Downloading Whisper from Hugging Face and runtime files from jsDelivr. Audio stays on this device.'
   local.disabled=true
   const {pipeline,env}=await import('/speech.mjs')
   env.allowLocalModels=false
   env.backends.onnx.wasm.numThreads=1
   recognizer=await pipeline('automatic-speech-recognition','Xenova/whisper-tiny.en',{device:'wasm',dtype:'q8'})
   local.hidden=true
   if(session!==s)return
  }
  hint.textContent='Allow microphone access to speak.'
  const stream=await navigator.mediaDevices.getUserMedia({audio:true})
  if(s!==session){stream.getTracks().forEach(t=>t.stop());return}
  s.stream=stream
  const chunks=[],rec=s.recorder=new MediaRecorder(stream)
  s.context=new AudioContext({sampleRate:16000})
  rec.ondataavailable=e=>chunks.push(e.data)
  rec.onstop=async()=>{
   stream.getTracks().forEach(t=>t.stop())
   if(s!==session)return
   clearTimeout(s.timer);hint.textContent='Transcribing on this device…'
   try{
    const buf=await s.context.decodeAudioData(await new Blob(chunks,{type:rec.mimeType}).arrayBuffer())
    const result=await recognizer(buf.getChannelData(0))
    writeVoice(s,result.text)
    finish(s,s.heard?'Edit the question or tap Ask.':'No words detected. Tap the mic to retry.')
   }catch{fallback(s,'Could not transcribe this recording.')}
  }
  rec.start();hint.textContent='Listening on device… Tap the mic to stop, or speak for up to 12 seconds.'
  s.timer=setTimeout(()=>{if(session===s)stopVoice()},12000)
 }catch{fallback(s,recognizer?'Check microphone permissions.':'Voice model could not load. Check your connection.')}
 finally{local.disabled=false}
}
window.addEventListener('pagehide',()=>stopVoice(true))
connect()
