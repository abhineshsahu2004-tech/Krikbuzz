import {readFileSync,writeFileSync} from 'node:fs'
const files={'speech.mjs':'application/javascript','speech-license.txt':'text/plain','index.html':'text/html','app.js':'application/javascript','style.css':'text/css','sw.js':'application/javascript','manifest.webmanifest':'application/manifest+json','icon.svg':'image/svg+xml'}
const assets={'/field.webp':[readFileSync('web/field.webp').toString('base64'),'image/webp']}
for(const [f,m] of Object.entries(files))assets[f==='index.html'?'/':'/'+f]=[readFileSync('web/'+f,'utf8'),m+'; charset=UTF-8']
writeFileSync('worker/assets.js','export default '+JSON.stringify(assets))
