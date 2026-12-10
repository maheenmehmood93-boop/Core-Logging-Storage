// Connects the app to this server in place of hosted storage.
(()=>{
const call=async(url,body)=>{const r=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json','X-Core-Shed':'1'},body:JSON.stringify(body)}:{});
  if(r.status===401){location.reload();throw{code:'unavailable'}}
  if(r.status===409||r.status===400)throw{code:'conflict',message:(await r.json()).error};
  if(!r.ok)throw{code:r.status===403?'invalid_argument':'unavailable'};return r.json()};
const me=call('/api/me');
const watchers=[];
let seen=-1;
const poll=async()=>{try{const {n}=await call('/api/version');if(n!==seen){seen=n;await refresh()}}catch(e){}};
const refresh=()=>Promise.all(watchers.map(async w=>{try{const data=await call('/api/'+w.col),text=JSON.stringify(data);
  if(text!==w.last){w.last=text;w.next({docs:Object.entries(data).map(([id,d])=>({id,data:()=>d})),metadata:{fromCache:false}})}}catch(e){w.error()}}));
const collection=col=>({limit(){return this},
  onSnapshot(next,error){const w={col,next,error};watchers.push(w);refresh()},
  doc:id=>{const post=async p=>{try{await call(`/api/${col}/${encodeURIComponent(id)}`,p)}finally{await refresh()}};
    return{get:async()=>({exists:false}),set:post,update:post}}}); // the server merges, so set and update are the same
setInterval(()=>{if(!document.hidden)poll()},5000);
const user={id:async()=>(await me).name,can:async()=>(await me).role!=='viewer',canEdit:async()=>(await me).role==='admin',
  profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:i}]))};
const downloads={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}};
window.SELF_HOSTED=true;
window.claude={use:async n=>({db:{collection},user,downloads}[n]??null)};
document.getElementById('out').addEventListener('click',async()=>{await call('/api/logout',{x:1});location.reload()});
})();
