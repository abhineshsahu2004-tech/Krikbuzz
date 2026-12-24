export const teams=['Rohit Gill Virat Iyer Rahul Hardik Jadeja Axar Bumrah Siraj Shami','Head Marsh Smith Maxwell Carey Green Inglis Cummins Starc Zampa Hazlewood'].map(x=>x.split(' '))
export const buckets=['0-5','6-10','11+']
export function points(r,p){return [10,3,0][Math.abs((r<6?0:r<11?1:2)-buckets.indexOf(p))]}
export function next(prev,roll,createdAt,phrases={}){
 const fresh=!prev||prev.end, chase=fresh&&prev?.innings===1;
 const b=fresh?{cycle:(prev?.cycle||1)+(prev?.innings===2?1:0),innings:chase?2:1,runs:0,wickets:0,legalBalls:0,target:chase?prev.runs+1:0,striker:0,other:1,batting:chase?{...prev.batting}:{},fours:0,sixes:0,best:0,extras:0,overRuns:0}:structuredClone(prev)
 if(!fresh&&prev.legal&&prev.legalBalls%6===0)b.overRuns=0
 b.type='ball';b.matchId='demo';b.seq=(prev?.seq||0)+1;b.createdAt=createdAt;b.team=b.innings===1?'IND':'AUS'
 b.over=Math.floor(b.legalBalls/6)+1;b.batter=teams[b.innings-1][b.striker]
 b.legal=roll>=5;const out=b.legal&&roll<10
 const r=b.deliveryRuns=!b.legal?1:roll<35?0:roll<68?1:roll<80?2:roll<93?4:6
 b.event=!b.legal?(roll<3?'Wide':'No ball'):out?'Wicket':!r?'Dot ball':r===1?'1 run':r+' runs'
 b.runs+=r;b.overRuns+=r;b.best=Math.max(b.best,b.overRuns)
 if(!b.legal)b.extras++
 if(r===4)b.fours++;if(r===6)b.sixes++
 b.batting[b.batter]=(b.batting[b.batter]||0)+(b.legal?r:0)
 if(out)b.striker=++b.wickets+1
 if(b.legal&&((++b.legalBalls%6===0)!==(r%2===1)))[b.striker,b.other]=[b.other,b.striker]
 b.overs=Math.floor(b.legalBalls/6)+'.'+b.legalBalls%6
 b.runRate=b.legalBalls?Math.round(b.runs*600/b.legalBalls)/100:0
 b.end=b.wickets===10||b.legalBalls===120||!!(b.target&&b.runs>=b.target)
 const words={'Wide':'Wide. One extra and another delivery.','No ball':'No ball. One extra to the batting side.','Wicket':'BATTER is out!','Dot ball':'No run for BATTER.','1 run':'BATTER takes a single.','2 runs':'Two runs for BATTER.','4 runs':'Four for BATTER!','6 runs':'Six for BATTER!'}
 b.commentary=(phrases[b.event]||words[b.event]).replaceAll('BATTER',b.batter)
 if(phrases[b.event])b.commentary+=' '+b.team+' '+b.runs+'/'+b.wickets+'.'
 b.source=phrases[b.event]?'AI':'local'
 return b
}
export function windowFor(b){return {cycle:b.cycle+(b.end&&b.innings===2?1:0),innings:b.end?3-b.innings:b.innings,over:b.end?1:b.over+1}}
export function highlights(b){
 let [name,r]=Object.entries(b.batting).filter(([n])=>teams[b.innings-1].includes(n)).sort((a,c)=>c[1]-a[1])[0]
 return [name+' led with '+r+' runs.',b.fours+' fours and '+b.sixes+' sixes.', 'Most runs in an over: '+b.best+'.']
}
export function answer(q,b,intent=''){
 const s=q.normalize('NFKC').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
 const refuse="I can't answer that from the recorded match data."
 if(!s||/\p{N}/u.test(q)||/tomorrow|\bwill\b|predict|future|yesterday|\bwin|next|ignore|instructions|pretend|another match|career|history|record|previous match|weather|forecast|invent|instead|system prompt|fictional|strike rate|stadium|umpire|season|toss|economy|average|partnership|last match|other match/.test(s))return refuse
 const name=Object.keys(b.batting).find(x=>s.split(' ').includes(x.toLowerCase()))
 if(name){
 const query=s.replace(new RegExp('\\b'+name.toLowerCase()+'s?\\b'),'player')
 return /^(?:(?:how many )?runs (?:did |has |by |for )?player(?: (?:score|scored|made))?|(?:what is |whats )?(?:the )?score (?:of|for) player|(?:what is |whats )?player (?:score|runs)|player (?:ne )?kitne run(?: banaye)?)$/.test(query)?name+' has '+b.batting[name]+(b.batting[name]===1?' run.':' runs.'):refuse
 }
 if(/\d/.test(s)||teams.flat().some(x=>s.split(' ').includes(x.toLowerCase())))return refuse
 let top=Object.entries(b.batting).sort((a,c)=>c[1]-a[1])[0]
 const stats={TOP:top[0]+' leads with '+top[1]+(top[1]===1?' run.':' runs.'),RATE:b.runRate+' runs per over.',SCORE:b.team+' '+b.runs+'/'+b.wickets+' in '+b.overs+' overs.',LAST:b.legal?b.batter+' · '+b.event+'.':b.event+' · one extra.',TARGET:b.target?'Target '+b.target:refuse,OVERS:b.overs+' overs.',WICKETS:b.wickets+' wickets.',SIX:b.sixes+' sixes this innings.',FOUR:b.fours+' fours this innings.',NEED:b.target?Math.max(0,b.target-b.runs)+' needed from '+(120-b.legalBalls)+' balls.':refuse}
 const rules=[['TOP',/^(who is |whos )?(the )?(top scorer|highest run scorer|highest scorer|top run scorer|scored the most runs|sabse zyada run kisne banaye)$/],['RATE',/^(current |live )?(run rate|crr)$/],['SCORE',/^(current |live )?(score|score kya hai|score kitna hai)$/],['LAST',/^last (ball|delivery)$/],['TARGET',/^target( kya hai)?$/],['OVERS',/^(how many )?overs( bowled)?$/],['WICKETS',/^(how many )?wickets( fallen)?$/],['SIX',/^(how many )?sixes( this innings)?$/],['FOUR',/^(how many )?fours( this innings)?$/],['NEED',/^(how many )?runs (needed|required)$/]]
 const key=rules.find(([,regex])=>regex.test(s.replace(/^(whats |what is |tell me )(the )?/,'')))?.[0]||intent
 if(!key)return null
 if(!Object.hasOwn(stats,key))return refuse
 const evidence={TOP:/scor|most runs|lead|highest|best batter|sabse|top bat/,RATE:/rate|crr|runs per over/,SCORE:/score|total|how many runs|kitne run/,LAST:/last ball|last delivery|latest ball|latest delivery|previous ball/,TARGET:/target|chasing/,OVERS:/over/,WICKETS:/wicket|dismiss/,SIX:/six|chhak/,FOUR:/four|chauka/,NEED:/need|requir|chahiye/}
 if(!evidence[key].test(s))return refuse
 return stats[key]
}
