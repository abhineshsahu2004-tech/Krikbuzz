import {JSDOM} from 'jsdom'
import axe from 'axe-core'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {next} from '../worker/game.js'
const read=name=>readFileSync('web/'+name,'utf8')
const {window:w}=new JSDOM(read('index.html'),{url:'https://example.test',runScripts:'outside-only'})
const d=w.document, by=id=>d.getElementById(id)
try{
 w.fetch=async()=>({ok:true,json:async()=>({})})
 w.eval(read('app.js').replace(/connect\(\)\s*$/,'')+';window.receive=show;window.message=chat')
 let b=next(null,80,Date.now())
 by('ask').firstElementChild.focus()
 w.receive(b)
 w.receive(b=next(b,68,Date.now()))
 await new Promise(resolve=>setTimeout(resolve,240))
 assert.equal(d.activeElement,by('ask').firstElementChild)
 assert.match(by('scoreUpdate').textContent,/India, 6 runs/)
 by('announce').click()
 w.receive(next(b,10,Date.now()))
 w.message({name:'Fan',id:1,text:'old'})
 assert.equal(by('chatUpdate').textContent,'')
 w.message({name:'Fan',id:2,text:'Good job'},true)
 assert.equal(by('chatUpdate').textContent,'Fan says Good job')
 w.eval(axe.source)
 for(const tab of ['tabBat','tabLive']){
  by(tab).focus();by(tab).click()
  assert.equal(d.activeElement,by(tab))
  assert.equal(by(tab).getAttribute('aria-pressed'),'true')
  assert.equal(by('batting').hidden,tab==='tabLive')
  const {violations}=await w.axe.run(d,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},rules:{'color-contrast':{enabled:false}}})
  assert.equal(violations.length,0,JSON.stringify(violations.map(v=>[v.id,v.nodes.map(n=>n.target)])))
 }
 assert.equal(by('scoreUpdate').textContent,'')
 console.log('DOM focus, announcements, history, scorecard and axe checks passed')
}finally{w.close()}
