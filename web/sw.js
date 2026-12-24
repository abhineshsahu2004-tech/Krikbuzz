const shell='krikbuzz-shell-8'
self.addEventListener('install',e=>e.waitUntil(caches.open(shell).then(c=>c.addAll(['/','/field.webp','/app.js','/style.css','/icon.svg','/manifest.webmanifest'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('krikbuzz-shell-')&&k!==shell).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin===self.location.origin&&e.request.method==='GET'&&['/','/field.webp','/app.js','/style.css','/icon.svg','/manifest.webmanifest'].includes(u.pathname))
 e.respondWith(fetch(e.request).catch(()=>caches.match(u.pathname)))
})
self.addEventListener('push',e=>{
 const m=e.data.json()
 e.waitUntil(self.registration.showNotification(m.title,{body:m.body,tag:'wicket'+m.seq,icon:'/icon.svg'}))
})
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow('/'))})
