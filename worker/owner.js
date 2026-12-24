// Hosting strips client identity headers and supplies the authenticated visitor.
export function owner(req,env){
 return !!(env.VAULT_KEY && env.OWNER_EMAIL && req.headers.get('oai-authenticated-user-id') &&
 req.headers.get('oai-authenticated-user-email')?.toLowerCase()===env.OWNER_EMAIL.toLowerCase())
}
const enc=new TextEncoder()
async function vault(env){
 return crypto.subtle.importKey('raw',Uint8Array.from(env.VAULT_KEY.match(/../g),v=>parseInt(v,16)),'AES-GCM',false,['encrypt','decrypt'])
}
export async function seal(env,text){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await vault(env),enc.encode(text))
 return btoa(String.fromCharCode(...iv,...new Uint8Array(data)))
}
export async function provider(env){
 if(env.GROQ_API_KEY||!env.VAULT_KEY)return env
 const row=await env.DB.prepare("select body from cache where k='groq-v1'").first()
 if(!row)return env
 try{
  const bytes=Uint8Array.from(atob(row.body),c=>c.charCodeAt(0))
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},await vault(env),bytes.slice(12))
  return {...env,GROQ_API_KEY:new TextDecoder().decode(data)}
 }catch{return env}
}
