import {spawn} from 'node:child_process'
const args=process.argv.slice(2).filter(x=>x!=='--strictPort').map(x=>x.replace(/^--host/,'--ip'))
const p=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js','dev','--inspector-port=9250','--show-interactive-dev-session=false',...args],{stdio:'inherit'})
p.on('exit',code=>process.exit(code||0))
