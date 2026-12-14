const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const slug=s=>String(s).trim().toUpperCase().replace(/[^A-Z0-9_-]+/g,'-');
const pad=n=>String(n).padStart(3,'0');
const DIA={PQ:.085,HQ:.0635,NQ:.0476,BQ:.0364,'RC chips':0};
const STAGES=[['photo','Photographed'],['geotech','Geotech logged'],['geology','Geology logged'],['cut','Core cut']];
const CORE=['Diamond core','Oriented diamond core','Geotechnical core','Metallurgical core','RC chips','Sonic core','Reference / skeleton core','Surface rock samples'];
const TESTS=['Geochemical assay','Petrography','Mineralogy (XRD / SWIR)','Density','Geotechnical strength','Metallurgical testwork','Age dating','Other'];
const REASONS=['Viewing or loan','Moved to another store','Disposed under approval'];
const PERMANENT=REASONS.slice(1);
const ctype=t=>t.core||'Diamond core';
const days=d=>Math.max(0,Math.floor((Date.parse(today())-Date.parse(d))/864e5));
const age=t=>days(t.received)-(t.loan&&PERMANENT.includes(t.loan.reason)?days(t.loan.d):0);
const samples=t=>Object.entries(t.samples||{}).filter(([,s])=>!s.void).map(([id,s])=>({...s,from:+s.from||0,to:+s.to||0,id,t})).sort((a,b)=>a.from-b.from);
const allSamples=()=>trays().flatMap(samples);
const STATUS={out:'Left storage',test:'Under testing',todo:'To be tested',done:'Tested',none:'Not sampled'};
const statusOf=t=>{if(t.loan)return 'out';const s=samples(t);return s.some(x=>x.status==='Under testing')?'test':s.some(x=>x.status==='To be tested')?'todo':s.length?'done':'none'};
const chip=(k,text)=>`<span class="chip c-${k}">${text||STATUS[k]}</span>`;
const SCHIP={'To be tested':'todo','Under testing':'test','Tested':'done'};
const qr=text=>{const c=qrcode(0,'M');c.addData(text);c.make();return c.createSvgTag({cellSize:3,margin:6,scalable:true})};
const tagBox=(code,line)=>`<div class="tag">${qr(payload(code))}<div><b class="mono">${esc(code)}</b><div class="mute">${esc(line)}</div></div></div>`;
const lines=s=>Object.entries(s.results||{}).filter(([,r])=>!r.void).map(([id,r])=>({...r,id}));
const tested=s=>s.status==='Tested'?'<span class="chip c-done">&#10003; Yes</span>':'<span class="chip c-none">No</span>';
const PARAMS=['Cu','Au','Mo','Ag','Fe','S','Density','UCS','Mineral identified','Rock description'];
const lineRow=()=>`<tr><td><input name="rn" list="params" aria-label="Parameter"></td><td><input name="rv" aria-label="Value"></td><td><input name="ru" aria-label="Unit" placeholder="%, g/t, ppm"></td><td><input name="rm" aria-label="Method or remark"></td></tr>`;
function resultsPanel(t){const s=samples(t).find(x=>x.id===resFor);if(!s)return '';const l=lines(s);
  return `<div class="panel" id="respanel" style="margin-top:12px"><h2>Results: <span class="mono">${esc(s.tag)}</span></h2><p>${esc(s.test)}. Tested: ${tested(s)}${s.done?' on '+esc(s.done):''}</p>
  ${table(['Parameter','Value','Unit','Method / remark',''],l.map(r=>`<tr><td>${esc(r.name)}</td><td>${esc(r.value)}</td><td>${esc(r.unit)}</td><td style="white-space:normal">${esc(r.note)}</td><td>${canWrite?`<button class="link" data-delline="${esc(r.id)}">Remove</button>`:''}</td></tr>`),'No result lines entered.')}
  ${canWrite?`<form id="f-results"><datalist id="params">${PARAMS.map(p=>`<option value="${p}">`).join('')}</datalist><div class="scroll"><table><thead><tr><th>Parameter</th><th>Value</th><th>Unit</th><th>Method / remark</th></tr></thead><tbody id="newlines">${lineRow().repeat(3)}</tbody></table></div><div class="row"><button type="button" class="sec" data-act="addline">Add another line</button></div><div class="form" style="margin-top:10px">${field('Date tested','d','type="date" required',s.done||today())}<button>Save results and mark tested</button></div></form>`:''}</div>`}
const SK={reject:{tab:'rejects',name:'Coarse rejects',one:'Coarse reject',unit:'kg',suffix:'R'},pulp:{tab:'pulps',name:'Pulp samples',one:'Pulp',unit:'g',suffix:'P'}};
const ISTATUS=['In store','Out','Disposed'];
const IREASONS=['Re-assay or check work','Metallurgical testwork','Viewing or loan','Moved to another store'];
const items=k=>Object.entries(D().stores).filter(([,x])=>!x.void&&(!k||x.kind===k)).map(([id,x])=>({...x,id,status:x.status||'In store',weight:+x.weight||0,packs:+x.packs||0,from:+x.from||0,to:+x.to||0}));
const ichip=s=>`<span class="chip c-${s==='In store'?'done':s==='Out'?'test':'none'}">${s}</span>`;
const itemLabel=x=>({code:x.code,a:`${x.sample}, ${x.weight} ${SK[x.kind].unit}`,b:SK[x.kind].one});
function storeTab(k){const c=SK[k],all=items(k),q=(filt.iq||'').toLowerCase(),inn=all.filter(x=>x.status==='In store'),due=inn.filter(x=>x.review&&x.review<=today());
  const f=all.filter(x=>(!filt.ist||x.status===filt.ist)&&(!q||[x.code,x.sample,x.location,x.notes].join(' ').toLowerCase().includes(q)));
  const locs=[...new Set(all.map(x=>x.location).filter(Boolean))];
  const stats=`<div class="stats">${[[inn.length,c.name.toLowerCase()+' in store'],[inn.reduce((a,x)=>a+x.weight,0).toFixed(1)+' '+c.unit,'total weight in store'],[all.filter(x=>x.status==='Out').length,'currently out'],[due.length,'due for review'],[inn.length?Math.round(inn.reduce((a,x)=>a+days(x.made),0)/inn.length):'–','average days stored']].map(x=>`<div class="stat"><b>${x[0]}</b>${x[1]}</div>`).join('')}</div>`;
  const form=canWrite?`<div class="panel"><h2>Add ${c.one.toLowerCase()}</h2><datalist id="stags">${allSamples().map(s=>`<option value="${esc(s.tag)}">`).join('')}</datalist><datalist id="slocs">${locs.map(l=>`<option value="${esc(l)}">`).join('')}</datalist><form id="f-item" class="form"><input type="hidden" name="kind" value="${k}">${field('Sample tag','sample','required list="stags" autocomplete="off"')}${field('Weight ('+c.unit+')','weight','type="number" step="any" min="0" required')}${field('Bags or packets','packs','type="number" min="1" required',1)}${field('Storage location','location','required list="slocs" placeholder="Bay, shelf or drawer"')}${field('Date stored','made','type="date" required',today())}${field('Review date (optional)','review','type="date"')}${field('Notes','notes')}<button>Add and assign code</button></form></div>`:'';
  return `${stats}${form}<div class="panel"><h2>${c.name}</h2><div class="form"><label>Search code, sample tag or location<input id="iq" value="${esc(filt.iq||'')}"></label>${select('Status','fist',[['','Any status'],...ISTATUS],filt.ist)}</div>
  <div class="row"><span class="mute">${f.length} of ${all.length} items</span>${inn.length?`<button class="sec" data-act="ilabels" data-kind="${k}">${window.SELF_HOSTED?'Print':'Download'} labels for items in store</button>`:''}</div>
  ${table(['Code','Sample tag','Hole','Depth (m)','Weight','Bags','Location','Stored','Days','Review','Status'],f.slice(0,300).map(x=>`<tr><td><button class="link mono" data-item="${esc(x.id)}">${esc(x.code)}</button></td><td class="mono">${esc(x.sample)}</td><td>${esc(x.hole)}</td><td>${x.from} to ${x.to}</td><td>${x.weight} ${c.unit}</td><td>${x.packs}</td><td>${esc(x.location)}</td><td>${esc(x.made)}</td><td>${x.status==='Disposed'?'':days(x.made)}</td><td>${esc(x.review)}</td><td>${ichip(x.status)}</td></tr>`),'None recorded yet. Add one above once a sample has been crushed or pulverised.')}${f.length>300?'<p class="mute">Showing 300. Narrow the search.</p>':''}</div>`}
async function openItem(id){const x=items().find(i=>i.id===id);if(!x)return;const c=SK[x.kind],raw=D().stores[id],log=Object.values(raw.log||{}).sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  const ids=[...new Set(log.map(l=>l.by).filter(y=>y&&y!=='example'))];if(userApi&&ids.length){try{const p=await userApi.profiles(ids);ids.forEach(i=>names[i]=p[i]?.name||'Someone')}catch(e){}}
  const d=$('#dlg');d.dataset.ref='';d.dataset.itemid=id;current='';resFor='';const out=x.status==='Out',gone=x.status==='Disposed';
  const locs=[...new Set(items().map(i=>i.location).filter(Boolean))];
  d.innerHTML=`<h2>${esc(x.code)} ${ichip(x.status)}</h2>${tagBox(x.code,c.one+', '+x.weight+' '+c.unit)}
  <p>From sample <button class="link mono" data-gosample="${esc(x.sample)}">${esc(x.sample)}</button>, ${esc(x.hole)}, ${x.from} to ${x.to} m. Stored ${esc(x.made)}${gone?'':', <b>'+days(x.made)+' days</b>'}. ${x.packs} bag(s). <b>${esc(x.location)}</b>.${x.review?' Review date '+esc(x.review)+'.':''}${out?' Out with '+esc(x.outWho)+' since '+esc(x.outDate)+' ('+esc(x.outReason)+').':''}${gone?' Disposed '+esc(x.outDate)+': '+esc(x.outReason)+'.':''}${x.notes?' '+esc(x.notes):''}</p>
  <div class="row"><button class="sec" data-act="ilabel">${window.SELF_HOSTED?'Print':'Download'} label</button><button class="sec" data-act="close">Close</button></div>
  ${canWrite&&!gone?`<datalist id="slocs">${locs.map(l=>`<option value="${esc(l)}">`).join('')}</datalist>`+(out?'<div class="row"><button data-act="iback">Return to store</button></div>':`<h2 style="margin-top:16px">Move or take out</h2><form id="f-imove" class="form">${field('New location','location','required list="slocs"',x.location)}<button>Move</button></form><form id="f-iout" class="form" style="margin-top:10px">${field('Date','d','type="date" required',today())}${select('Reason','reason',IREASONS)}${field('Person or destination','who','required')}${field('Approved by','ok','required')}<button>Record take out</button></form>`):''}
  ${canAdmin&&!gone?`<h2 style="margin-top:16px">Dispose or void</h2><form id="f-idisp" class="form">${field('Date','d','type="date" required',today())}${field('Reason for disposal','why','required')}${field('Approved by','ok','required')}<button class="sec">Record disposal</button></form><div class="row"><input id="why" placeholder="Reason for voiding a wrong entry" style="max-width:260px"><button class="sec" data-act="ivoid">Void this record</button></div>`:''}
  <h2 style="margin-top:16px">Chain of custody</h2>${table(['Date','By','Action'],log.map(l=>`<tr><td>${esc(l.d)}</td><td>${esc(l.by==='example'?'Example':names[l.by]||'—')}</td><td style="white-space:normal">${esc(l.text)}</td></tr>`),'No history.')}`;
  if(!d.open)d.showModal()}
let resFor='',sel=new Set(),skip=new Set(),labelShow='new',labelSize='sheet',current='';
/* on the company server the code holds a web address, so a phone camera opens the record */
const payload=code=>window.SELF_HOSTED?location.origin+'/#tag='+encodeURIComponent(code):code;
const parseCode=raw=>{let c=String(raw).trim();const i=c.indexOf('#tag=');if(i>=0)c=decodeURIComponent(c.slice(i+5));return c.toUpperCase()};
const labelHtml=x=>`<div class="lab">${qr(payload(x.code))}<div>MARI MINERALS<br><b>${esc(x.code)}</b><br>${esc(x.a)}<br>${esc(x.b)}</div></div>`;
const trayLabel=t=>({code:t.code,a:`${t.from} to ${t.to} m, ${t.size}`,b:ctype(t),t,done:t.labelled});
const sampleLabel=s=>({code:s.tag,a:`${s.from} to ${s.to} m`,b:s.test,t:s.t,sid:s.id,done:s.labelled});
const trayItems=t=>[trayLabel(t),...samples(t).map(sampleLabel)];
const slotItems=()=>Object.entries(D().racks).flatMap(([id,r])=>[...Array(+r.levels)].flatMap((_,l)=>[...Array(+r.slots)].map((_,s)=>({code:`MMLOC:${id}:${l+1}:${s+1}`,a:`Rack ${r.code}`,b:`Level ${l+1}, slot ${s+1}`}))));
const labelList=()=>labelShow==='slots'?slotItems():trays().filter(t=>!t.loan).flatMap(trayItems).filter(x=>labelShow==='all'||!x.done);
function printLabels(items){
  if(!items.length)return toast('Tick at least one label.');
  const html=items.map(labelHtml).join('');
  if(window.SELF_HOSTED){const p=$('#print');p.className=labelSize;p.innerHTML=html;
    let page=$('#pagesize');if(!page){page=document.createElement('style');page.id='pagesize';document.head.append(page)}
    page.textContent=labelSize==='roll'?'@page{size:100mm 50mm;margin:0}':'@page{size:A4;margin:8mm}';
    $('#dlg').close();window.print();return}
  /* the hosted preview cannot open a print window, so hand over a file to print */
  const css=[...document.querySelectorAll('style')].map(x=>x.textContent.match(/\.lab\{.*$/m)?.[0]||'').join('');
  save(`core-labels-${today()}.html`,`<!DOCTYPE html><meta charset="utf-8"><title>Core labels</title><style>${labelSize==='roll'?'@page{size:100mm 50mm;margin:0}body{margin:0}':'@page{size:A4;margin:8mm}body{display:flex;flex-wrap:wrap;gap:2mm}'}${css}${labelSize==='roll'?'.lab{width:100mm;height:49mm;border:0;break-after:page}':''}</style>${html}`)}

/* ---------- scanning ---------- */
let stream=null;
async function handleCode(raw){
  const c=parseCode(raw);
  if(c.startsWith('MMLOC:'))return shelve(c);
  const t=trays().find(x=>x.code.toUpperCase()===c||samples(x).some(s=>s.tag.toUpperCase()===c));
  if(!t)return toast('No tray or sample has that tag.');
  resFor=samples(t).find(s=>s.tag.toUpperCase()===c)?.id||'';await openTray(t.cid+'/'+t.k);return true}
async function shelve(c){
  const [,id,l,s]=c.split(':'),level=+l,slot=+s;const found=Object.entries(D().racks).find(([k])=>k.toUpperCase()===id);
  if(!found)return toast('That rack is not set up.');
  const [rack,r]=found,t=trays().find(x=>x.cid+'/'+x.k===current);
  if(!t){const there=trays().find(x=>x.rack===rack&&x.level===level&&x.slot===slot);return there?openTray(there.cid+'/'+there.k):toast(`${r.code}, level ${level}, slot ${slot} is empty. Scan a tray first, then the slot.`)}
  if(!canWrite)return toast('You have view-only access.');
  if(t.loan)return toast(t.code+' has left storage. Record its return first.');
  const other=trays().find(x=>x.code!==t.code&&x.rack===rack&&x.level===level&&x.slot===slot);if(other)return toast('That position holds '+other.code+'.');
  if(await saveTrays([{hole:t.hole,no:t.no,patch:{rack,level,slot,log:{[uid()]:stamp(`Scanned into rack ${r.code}, level ${level}, slot ${slot}`)}}}])){toast(`${t.code} placed in ${r.code}, level ${level}, slot ${slot}.`);$('#dlg').close();current='';render()}}
function stopScan(){stream?.getTracks().forEach(x=>x.stop());stream=null;$('#cam').hidden=true;if($('#scan').open)$('#scan').close()}
const decode=(src,w,h)=>{const k=Math.min(1,1200/Math.max(w,h)),cv=document.createElement('canvas');cv.width=w*k;cv.height=h*k;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0,cv.width,cv.height);const d=g.getImageData(0,0,cv.width,cv.height);return jsQR(d.data,d.width,d.height)?.data};
async function startScan(){
  $('#scan').showModal();$('#scanmsg').textContent='';
  if(!window.SELF_HOSTED||!navigator.mediaDevices){$('#scanmsg').textContent='Live camera works on the company server over HTTPS. Here, use a photo or a handheld scanner.';return}
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch(e){$('#scanmsg').textContent='The camera could not be opened. Allow camera access, or use a photo.';return}
  if(!$('#scan').open)return stopScan();
  const v=$('#cam');v.srcObject=stream;v.hidden=false;await v.play();$('#scanmsg').textContent='Hold the label in front of the camera.';
  const tick=()=>{if(!stream)return;const text=v.videoWidth&&decode(v,v.videoWidth,v.videoHeight);if(text){stopScan();handleCode(text)}else setTimeout(tick,200)};tick()}
$('#scan').addEventListener('close',()=>{if(stream)stopScan()});
$('#photo').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;
  try{const img=await createImageBitmap(file),text=decode(img,img.width,img.height);if(!text){$('#scanmsg').textContent='No label found in that photo. Move closer and try again.';return}stopScan();handleCode(text)}catch(x){$('#scanmsg').textContent='That file is not a photo.'}});
/* handheld scanners type very fast and finish with Enter */
let typed='',last=0;
document.addEventListener('keydown',e=>{if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;const now=Date.now();if(now-last>80)typed='';last=now;
  if(e.key==='Enter'){if(typed.length>5&&parseCode(typed).startsWith('MM')){e.preventDefault();handleCode(typed)}typed=''}else if(e.key.length===1)typed+=e.key},true);
/* a phone camera opens the app at #tag=... */
function fromAddress(){if(location.hash.startsWith('#tag=')&&trays().length){const c=location.hash;history.replaceState(null,'','#report');handleCode(c)}}
const TABS=[['report','Dashboard'],['intake','Intake'],['trays','Core register'],['samples','Samples & testing'],['rejects','Coarse rejects'],['pulps','Pulp samples'],['labels','Labels'],['racks','Racks'],['holes','Drill holes'],['checks','Shed checks'],['export','Export']];
const empty=()=>({holes:{},racks:{},chunks:{},inspections:{},stores:{}});
let live=empty(),demo=null,db=null,userApi=null,dl=null,me=null,canWrite=true,canAdmin=true,ready={},dbState='loading',filt={q:'',iq:'',ist:'In store',hole:'',stage:'',core:'',sstat:'To be tested'};
const D=()=>demo||live;
const merge=(a,b)=>{const o={...a};for(const k in b){const v=b[k];o[k]=v&&typeof v==='object'&&!Array.isArray(v)&&o[k]&&typeof o[k]==='object'?merge(o[k],v):v}return o};
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',4000)}

/* ---------- data ---------- */
function trays(){const out=[];for(const [cid,c] of Object.entries(D().chunks))for(const [k,t] of Object.entries(c.trays||{}))if(!t.void)out.push({...t,from:+t.from||0,to:+t.to||0,level:+t.level||null,slot:+t.slot||null,cid,k,hole:c.hole,code:'MM-'+c.hole+'-T'+pad(t.no)});return out.sort((a,b)=>a.hole.localeCompare(b.hole)||a.no-b.no)}
let q=Promise.resolve();
function write(col,id,patch){
  if(demo){demo[col][id]=merge(demo[col][id]||{},patch);render();return Promise.resolve(true)}
  if(!db){toast('Not saved: shared storage is unavailable in this view.');return Promise.resolve(false)}
  const p=q.then(async()=>{const ref=db.collection(col).doc(id);const s=await ref.get();s.exists?await ref.update(patch):await ref.set(patch);return true})
   .catch(e=>{toast(e.code==='conflict'?'Not saved: '+e.message:e.code==='invalid_argument'?'Not saved. You may have view-only access.':e.code==='quota_exceeded'?'Not saved. The register is full.':'Not saved. Check the connection and try again.');return false});
  q=p;return p}
const stamp=text=>({d:today(),at:new Date().toISOString(),by:demo?'example':me||'',text});
const cidOf=(hole,no)=>Object.keys(D().chunks).find(c=>D().chunks[c].hole===hole&&D().chunks[c].trays?.['t'+no])||hole+'~'+Math.floor(no/25);
function saveTrays(list){ /* list: [{hole,no,patch}] grouped into one write per document */
  const g={};for(const x of list){const c=cidOf(x.hole,x.no);(g[c]??={hole:x.hole,trays:{}}).trays['t'+x.no]=x.patch}
  return Promise.all(Object.entries(g).map(([c,p])=>write('chunks',c,p))).then(r=>r.every(Boolean))}

/* ---------- analysis ---------- */
const kg=t=>{const d=DIA[t.size]||0;const f={Whole:1,Half:.5,Quarter:.25}[t.cond]||1;return Math.PI*(d/2)**2*(t.to-t.from)*(t.rec??100)/100*2700*f};
const posKey=t=>t.rack+'|'+t.level+'|'+t.slot;
function occupancy(ts){const m={};for(const t of ts)if(t.rack)(m[posKey(t)]??=[]).push(t);return m}
function capacity(){return Object.values(D().racks).reduce((a,r)=>a+r.levels*r.slots,0)}
function flags(){
  const ts=trays(),f=[];const un=ts.filter(t=>!t.rack&&!t.loan);
  if(un.length)f.push([0,`${un.length} tray(s) received but not yet placed on a rack.`]);
  for(const l of Object.values(occupancy(ts)))if(l.length>1)f.push([1,`Two trays recorded in one position (${l[0].rack}, level ${l[0].level}, slot ${l[0].slot}): ${l.map(t=>t.code).join(', ')}.`]);
  const by={};ts.forEach(t=>(by[t.hole]??=[]).push(t));
  for(const l of Object.values(by)){l.sort((a,b)=>a.from-b.from);for(let i=1;i<l.length;i++){const d=l[i].from-l[i-1].to;if(d>.01)f.push([0,`Depth gap of ${d.toFixed(2)} m between ${l[i-1].code} and ${l[i].code}.`]);if(d<-.01)f.push([1,`Depth overlap of ${(-d).toFixed(2)} m between ${l[i-1].code} and ${l[i].code}.`])}}
  const old=ts.filter(t=>!t.stages?.geology&&(Date.now()-Date.parse(t.received))/864e5>14);
  if(old.length)f.push([0,`${old.length} tray(s) received over 14 days ago have no geology log.`]);
  const np=ts.filter(t=>samples(t).length&&!t.stages?.photo);
  if(np.length)f.push([1,`${np.length} tray(s) sampled without a photograph on record.`]);
  const slow=allSamples().filter(s=>s.status==='Under testing'&&days(s.sent)>30);
  if(slow.length)f.push([0,`${slow.length} sample(s) have been under testing for more than 30 days.`]);
  const rv=items().filter(x=>x.status==='In store'&&x.review&&x.review<=today());
  if(rv.length)f.push([0,`${rv.length} reject or pulp item(s) are due for review.`]);
  const bare=allSamples().filter(s=>s.status==='Tested'&&!lines(s).length);
  if(bare.length)f.push([0,`${bare.length} tested sample(s) have no results entered.`]);
  const due=ts.filter(t=>t.review&&t.review<=today()&&!t.loan);
  if(due.length)f.push([0,`${due.length} tray(s) are due for a retention review.`]);
  const tags=allSamples().map(s=>s.tag),twice=[...new Set(tags.filter((x,i)=>tags.indexOf(x)!==i))];
  if(twice.length)f.push([1,`Sample tag used twice: ${twice.join(', ')}.`]);
  for(const t of ts)if(t.loan&&!PERMANENT.includes(t.loan.reason)&&(Date.now()-Date.parse(t.loan.d))/864e5>14)f.push([0,`${t.code} has been out with ${t.loan.who} since ${t.loan.d}.`]);
  const load={};for(const t of ts)if(t.rack){const k=t.rack+'|'+t.level;load[k]=(load[k]||0)+kg(t)}
  for(const [k,w] of Object.entries(load)){const [r,l]=k.split('|');const m=D().racks[r]?.maxKg;if(m&&w>m)f.push([1,`Rack ${D().racks[r].code} level ${l} holds about ${Math.round(w)} kg of core, above its ${m} kg limit.`])}
  const last=Object.values(D().inspections).sort((a,b)=>b.date.localeCompare(a.date))[0];
  if(ts.length&&(!last||(Date.now()-Date.parse(last.date))/864e5>31))f.push([0,'No shed check recorded in the past month.']);
  if(last&&last.result!=='Satisfactory')f.push([1,`Latest shed check (${last.date}) needs action: ${last.note||last.result}.`]);
  const cap=capacity();if(cap&&ts.filter(t=>t.rack).length/cap>.8)f.push([0,'Rack space is over 80% full. Plan additional racking before the next programme.']);
  return f.sort((a,b)=>b[0]-a[0])}
/* fill racks that already hold the same hole first; heavy trays go to low levels (level 1 = floor) */
function suggest(){
  const ts=trays(),occ=occupancy(ts),load={},plan=[];
  for(const t of ts)if(t.rack){const k=t.rack+'|'+t.level;load[k]=(load[k]||0)+kg(t)}
  const holeRacks={};for(const t of ts)if(t.rack)(holeRacks[t.hole]??=new Set).add(t.rack);
  for(const t of ts.filter(t=>!t.rack&&!t.loan)){
    const racks=Object.entries(D().racks).sort((a,b)=>(holeRacks[t.hole]?.has(b[0])?1:0)-(holeRacks[t.hole]?.has(a[0])?1:0)||a[1].code.localeCompare(b[1].code));
    let hit=null;
    for(const [id,r] of racks){const lv=[...Array(r.levels)].map((_,i)=>i+1);if(t.size!=='PQ'&&t.size!=='HQ')lv.reverse();
      for(const l of lv){if(r.maxKg&&(load[id+'|'+l]||0)+kg(t)>r.maxKg)continue;for(let s=1;s<=r.slots;s++)if(!occ[id+'|'+l+'|'+s]){hit={rack:id,level:l,slot:s};break}if(hit)break}if(hit)break}
    if(!hit)continue;occ[posKey(hit)]=[t];const k=hit.rack+'|'+hit.level;load[k]=(load[k]||0)+kg(t);(holeRacks[t.hole]??=new Set).add(hit.rack);plan.push({t,...hit})}
  return plan}
const where=t=>t.loan?(PERMANENT.includes(t.loan.reason)?`${t.loan.reason}: ${t.loan.who}`:`Out: ${t.loan.who}`):t.rack?`${D().racks[t.rack]?.code||t.rack} / L${t.level} / S${t.slot}`:'Receiving bay';

/* ---------- views ---------- */
const field=(label,name,attrs='',val='')=>`<label>${label}<input name="${name}" value="${esc(val)}" ${attrs}></label>`;
const select=(label,name,opts,val='')=>`<label>${label}<select name="${name}">${opts.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}"${String(v)===String(val)?' selected':''}>${esc(t)}</option>`}).join('')}</select></label>`;
const table=(h,rows,none)=>rows.length?`<div class="scroll"><table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:`<p class="mute">${none}</p>`;
const holeOpts=()=>Object.entries(D().holes).map(([k,h])=>[k,h.name]);
const shown=()=>{const s=filt.q.toLowerCase();return trays().filter(t=>(!filt.hole||t.hole===filt.hole)&&(!filt.core||ctype(t)===filt.core)&&(!filt.stage||statusOf(t)===filt.stage)&&(!s||[t.code,t.lith,t.alt,t.min,t.notes,where(t),...samples(t).map(x=>x.tag)].join(' ').toLowerCase().includes(s)))};
const readOnly='<div class="panel">You have view-only access. The Dashboard, Core register, Samples, Racks and Drill holes tabs are available to you.</div>';
const V={
report(){const ts=trays(),inside=ts.filter(t=>!t.loan),cap=capacity(),placed=ts.filter(t=>t.rack).length,ss=allSamples(),f=flags();
  const n=k=>ss.filter(s=>s.status===k).length;
  const bars=rows=>{const max=Math.max(1,...rows.map(r=>r[1]));return rows.map(([l,v])=>`<div class="bar"><span>${esc(l)}</span><div><i style="width:${v/max*100}%"></i></div><b>${v}</b></div>`).join('')||'<p class="mute">Nothing recorded yet.</p>'};
  const group=(list,key)=>Object.entries(list.reduce((m,t)=>(m[key(t)]=(m[key(t)]||0)+1,m),{})).sort((a,b)=>b[1]-a[1]);
  const buckets=[['Up to 30 days',0,30],['31 to 90 days',31,90],['91 to 180 days',91,180],['181 days to 1 year',181,365],['Over 1 year',366,1e9]].map(([l,a,b])=>[l,inside.filter(t=>age(t)>=a&&age(t)<=b).length]);
  const link=t=>`<button class="link mono" data-tray="${esc(t.cid+'/'+t.k)}">${esc(t.code)}</button>`;
  const oldest=[...inside].sort((a,b)=>age(b)-age(a)).slice(0,6),left=ts.filter(t=>t.loan).sort((a,b)=>b.loan.d.localeCompare(a.loan.d));
  const recent=ts.flatMap(t=>Object.values(t.log||{}).map(l=>({...l,t}))).sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,8);
  return `<div class="stats">${[[inside.length,'trays in storage'],[inside.reduce((a,t)=>a+t.to-t.from,0).toFixed(1),'metres in storage'],[inside.length?Math.round(inside.reduce((a,t)=>a+age(t),0)/inside.length):'–','average days stored'],[n('To be tested'),'samples to be tested'],[n('Under testing'),'samples under testing'],[n('Tested'),'samples tested'],[ts.length-inside.length,'trays left storage'],[cap?cap-placed:'–','free rack slots']].map(x=>`<div class="stat"><b>${x[0]}</b>${x[1]}</div>`).join('')}</div>
  <div class="two"><div class="panel"><h2>How long core has been stored</h2>${bars(buckets)}</div>
  <div class="panel"><h2>Where each tray stands</h2>${bars(Object.keys(STATUS).map(k=>[STATUS[k],ts.filter(t=>statusOf(t)===k).length]))}</div>
  <div class="panel"><h2>Core types in storage</h2>${bars(group(inside,ctype))}<h2 style="margin-top:14px">Core sizes</h2>${bars(group(inside,t=>t.size))}</div>
  <div class="panel"><h2>Needs attention</h2>${f.length?f.slice(0,12).map(x=>`<div class="flag${x[0]?' bad':''}">${esc(x[1])}</div>`).join('')+(f.length>12?`<p class="mute">${f.length-12} more.</p>`:''):'<p class="mute">Nothing outstanding.</p>'}</div>
  <div class="panel"><h2>Longest in storage</h2>${table(['Tray','Days','Type','Location'],oldest.map(t=>`<tr><td>${link(t)}</td><td>${age(t)}</td><td>${esc(ctype(t))}</td><td>${esc(where(t))}</td></tr>`),'No core in storage.')}</div>
  <div class="panel"><h2>Core that has left</h2>${table(['Tray','Date','Reason','To / with'],left.slice(0,6).map(t=>`<tr><td>${link(t)}</td><td>${esc(t.loan.d)}</td><td>${esc(t.loan.reason||'Loan')}</td><td>${esc(t.loan.who)}</td></tr>`),'All core is in the shed.')}</div></div>
  <div class="panel"><h2>Coarse rejects and pulps</h2>${table(['Material','In store','Weight in store','Currently out','Due for review'],['reject','pulp'].map(k=>{const a=items(k),i=a.filter(x=>x.status==='In store');return `<tr><td><a href="#${SK[k].tab}">${SK[k].name}</a></td><td>${i.length}</td><td>${i.reduce((s,x)=>s+x.weight,0).toFixed(1)} ${SK[k].unit}</td><td>${a.filter(x=>x.status==='Out').length}</td><td>${i.filter(x=>x.review&&x.review<=today()).length}</td></tr>`}),'')}</div>
  <div class="panel"><h2>Progress by drill hole</h2>${table(['Hole','Prospect','Trays','Depth held (m)','Photo','Geotech','Geology','Samples tested','Racks'],Object.entries(D().holes).map(([id,h])=>{const l=ts.filter(t=>t.hole===id),s=l.flatMap(samples);const pct=k=>l.length?Math.round(l.filter(t=>t.stages?.[k]).length/l.length*100)+'%':'–';return `<tr><td class="mono">${esc(h.name)}</td><td>${esc(h.prospect)}</td><td>${l.length}</td><td>${l.length?Math.min(...l.map(t=>t.from))+' – '+Math.max(...l.map(t=>t.to)):'–'}</td><td>${pct('photo')}</td><td>${pct('geotech')}</td><td>${pct('geology')}</td><td>${s.filter(x=>x.status==='Tested').length} of ${s.length}</td><td>${esc([...new Set(l.filter(t=>t.rack).map(t=>D().racks[t.rack]?.code||t.rack))].join(', '))}</td></tr>`}),'No drill holes registered yet. Start on the Drill holes tab.')}</div>
  <div class="panel"><h2>Recent activity</h2>${table(['Date','Tray','Action'],recent.map(l=>`<tr><td>${esc(l.d)}</td><td>${link(l.t)}</td><td style="white-space:normal">${esc(l.text)}</td></tr>`),'No activity yet.')}</div>`},
intake(){if(!canWrite)return readOnly;
  if(!holeOpts().length)return '<div class="panel">Register a drill hole first, on the <a href="#holes">Drill holes</a> tab.</div>';
  return `<div class="panel"><h2>Receive core trays</h2><p class="mute">Enter a whole delivery at once. Tray numbers and depths are filled in sequence; correct any tray individually in the register.</p>
  <form id="f-intake" class="form">${select('Drill hole','hole',holeOpts())}${field('Date received','received','type="date" required',today())}
  ${field('First tray number','first','type="number" min="1" required')}${field('Number of trays','count','type="number" min="1" max="200" required value="1"')}
  ${field('Start depth (m)','from','type="number" step="0.01" min="0" required')}${field('End depth (m)','to','type="number" step="0.01" min="0" required')}
  ${select('Core type','core',CORE)}${select('Core size','size',Object.keys(DIA),'HQ')}${select('Condition','cond',['Whole','Half','Quarter'])}
  ${field('Recovery %','rec','type="number" min="0" max="100"')}${field('RQD %','rqd','type="number" min="0" max="100"')}
  ${field('Lithology','lith')}${field('Alteration','alt')}${field('Mineralisation','min')}
  ${field('Delivered by','carrier','required')}${select('Retention','keep',[['0','Keep permanently'],['2','Review in 2 years'],['5','Review in 5 years']])}${field('Notes / damage on arrival','notes')}
  <button>Log trays as received</button></form></div>`},
trays(){const l=shown(),all=trays();
  return `<div class="panel"><h2>Core register</h2><div class="form"><label>Search tag, rock, mineral or location<input id="q" value="${esc(filt.q)}"></label>${select('Drill hole','fhole',[['','All holes'],...holeOpts()],filt.hole)}${select('Core type','fcore',[['','All types'],...CORE],filt.core)}${select('Status','fstage',[['','Any status'],...Object.entries(STATUS)],filt.stage)}</div>
  <div class="row"><span class="mute">${l.length} of ${all.length} trays</span>${l.length?`<button class="sec" data-act="labels">${window.SELF_HOSTED?'Print':'Download'} labels for these</button>`:''}</div>
  ${table(['Tray tag','From (m)','To (m)','Core type','Size','Days stored','Location','Status'],l.slice(0,300).map(t=>`<tr><td><button class="link mono" data-tray="${esc(t.cid+'/'+t.k)}">${esc(t.code)}</button></td><td>${t.from}</td><td>${t.to}</td><td>${esc(ctype(t))}</td><td>${esc(t.size)} ${esc(t.cond)}</td><td>${age(t)}</td><td>${esc(where(t))}</td><td>${chip(statusOf(t))}</td></tr>`),'No trays match.')}${l.length>300?`<p class="mute">Showing 300. Narrow the search.</p>`:''}</div>`},
samples(){const all=allSamples(),l=all.filter(s=>!filt.sstat||s.status===filt.sstat),picked=all.filter(s=>sel.has(s.tag));
  return `<div class="panel"><h2>Samples and testing</h2><p class="mute">Add a sample by opening its tray. Tick samples here to start testing or mark them tested. Enter result lines from the Results column.</p><div class="form">${select('Show','fsstat',[['','All samples'],...Object.keys(SCHIP)],filt.sstat)}</div>
  ${table([...(canWrite?['']:[]),'Sample tag','From (m)','To (m)','Test','QA/QC','Started','Days in testing','Reference','Status','Tested','Results'],l.slice(0,400).map(s=>`<tr>${canWrite?`<td><input type="checkbox" data-sample="${esc(s.tag)}" aria-label="Select ${esc(s.tag)}"${sel.has(s.tag)?' checked':''}></td>`:''}<td><button class="link mono" data-tray="${esc(s.t.cid+'/'+s.t.k)}">${esc(s.tag)}</button></td><td>${s.from}</td><td>${s.to}</td><td>${esc(s.test)}</td><td>${esc(s.qaqc)}</td><td>${esc(s.sent)}</td><td>${s.sent?days(s.sent)-(s.done?days(s.done):0):''}</td><td>${esc(s.result)}</td><td>${chip(SCHIP[s.status],s.status)}</td><td>${tested(s)}</td><td><button class="link" data-tray="${esc(s.t.cid+'/'+s.t.k)}" data-open="${esc(s.id)}">${lines(s).length?lines(s).length+' line(s)':canWrite?'Enter results':'None'}</button></td></tr>`),'No samples in this group.')}</div>
  ${canWrite?`<div class="panel"><h2>Update ${picked.length} selected</h2><form id="f-batch" class="form">${select('Action','action',[['send','Start testing'],['done','Mark as tested']])}${field('Date','d','type="date" required',today())}${field('Job or result reference (optional)','ref')}<button>Update samples</button></form></div>`:''}`},
rejects(){return storeTab('reject')},
pulps(){return storeTab('pulp')},
labels(){const l=labelList(),n=l.filter(x=>!skip.has(x.code)).length;
  return `<div class="panel"><h2>Print labels</h2><div class="form">${select('Show','lshow',[['new','Trays and samples not yet labelled'],['all','All trays and samples in storage'],['slots','Shelf slot labels']],labelShow)}${select('Label stock','lsize',[['sheet','A4 label sheet'],['roll','Label printer, 100 x 50 mm']],labelSize)}</div>
  <div class="row"><button data-act="print">${window.SELF_HOSTED?'Print':'Download to print'} ${n} label(s)</button>${canWrite&&labelShow!=='slots'?`<button class="sec" data-act="marked">Mark these ${n} as labelled</button>`:''}</div>
  ${table(['Print','Label','Details',''],l.slice(0,300).map(x=>`<tr><td><input type="checkbox" data-label="${esc(x.code)}" aria-label="Print ${esc(x.code)}"${skip.has(x.code)?'':' checked'}></td><td class="mono">${esc(labelShow==='slots'?x.a+', '+x.b:x.code)}</td><td>${labelShow==='slots'?'':esc(x.a+', '+x.b)}</td><td class="mute">${x.done?'Labelled '+esc(x.done):''}</td></tr>`),labelShow==='new'?'Everything in storage has a label.':'Nothing to label yet.')}${l.length>300?`<p class="mute">The first 300 are listed. All ${l.length} are included.</p>`:''}</div>
  ${n?`<div class="panel"><h2>Preview</h2><div class="scroll">${labelHtml(l.find(x=>!skip.has(x.code)))}</div></div>`:''}`},
racks(){const ts=trays(),occ=occupancy(ts),plan=canWrite?suggest():[],un=ts.filter(t=>!t.rack&&!t.loan).length;
  return `${canWrite&&un?`<div class="panel"><h2>Place waiting trays</h2><p>Suggested positions keep each hole together and put PQ and HQ trays on lower levels. Check before confirming.</p>${table(['Tray','Rack','Level','Slot'],plan.slice(0,20).map(p=>`<tr><td class="mono">${esc(p.t.code)}</td><td>${esc(D().racks[p.rack].code)}</td><td>${p.level}</td><td>${p.slot}</td></tr>`),'No free positions. Add a rack.')}${plan.length?`<div class="row"><button data-act="place">Confirm ${plan.length} placement(s)</button>${plan.length<un?`<span class="mute">${un-plan.length} tray(s) will not fit.</span>`:''}</div>`:''}</div>`:''}
  <div class="panel"><h2>Rack map</h2><p class="mute">Level 1 is the floor. Maroon is occupied, gold is temporarily out, red is double-booked. Select a filled slot to open the tray.</p><div class="racks">${Object.entries(D().racks).sort((a,b)=>a[1].code.localeCompare(b[1].code)).map(([id,r])=>`<div class="rack"><b>${esc(r.code)}</b> <span class="mute">${esc(r.shed)}</span>${[...Array(r.levels)].map((_,i)=>{const L=r.levels-i;return `<div class="lvl"><span>L${L}</span>${[...Array(r.slots)].map((_,j)=>{const l=occ[id+'|'+L+'|'+(j+1)];const t=l?.[0];return `<button class="slot${l?l.length>1?' dup':t.loan?' loan':' full':''}" ${t?`data-tray="${esc(t.cid+'/'+t.k)}"`:''} aria-label="Level ${L} slot ${j+1}, ${t?esc(t.code):'empty'}" title="Slot ${j+1}: ${t?esc(t.code):'empty'}"></button>`}).join('')}</div>`}).join('')}</div>`).join('')||'<p class="mute">No racks set up yet.</p>'}</div></div>
  ${canAdmin?`<div class="panel"><h2>Add or update a rack</h2><form id="f-rack" class="form">${field('Rack code','code','required placeholder="A-01"')}${field('Shed / area','shed','required')}${field('Levels','levels','type="number" min="1" max="10" required')}${field('Tray slots per level','slots','type="number" min="1" max="30" required')}${field('Max load per level (kg)','maxKg','type="number" min="0"')}<button>Save rack</button></form></div>`:''}`},
holes(){const ts=trays();return `<div class="panel"><h2>Drill holes</h2>${table(['Hole','Prospect','Type','Easting','Northing','RL','Azimuth','Dip','Planned (m)','Depth coverage in shed'],Object.entries(D().holes).map(([id,h])=>{const l=ts.filter(t=>t.hole===id);const max=Math.max(h.planned||0,...l.map(t=>t.to),1);return `<tr><td class="mono">${esc(h.name)}</td>${['prospect','type','east','north','rl','az','dip','planned'].map(k=>`<td>${esc(h[k])}</td>`).join('')}<td><div class="strip" title="0 to ${max} m">${l.map(t=>`<i style="left:${t.from/max*100}%;width:${(t.to-t.from)/max*100}%"></i>`).join('')}</div></td></tr>`}),'No drill holes yet.')}</div>
  ${canWrite?`<div class="panel"><h2>Register or update a hole</h2><form id="f-hole" class="form">${field('Hole ID','name','required placeholder="DDH-001"')}${field('Prospect / licence','prospect','required')}${select('Drilling type','type',['Diamond','RC','Sonic','Other'])}${field('Easting (UTM)','east','type="number" step="any"')}${field('Northing (UTM)','north','type="number" step="any"')}${field('Collar RL (m)','rl','type="number" step="any"')}${field('Azimuth (°)','az','type="number" min="0" max="360"')}${field('Dip (°)','dip','type="number" min="-90" max="90"')}${field('Planned depth (m)','planned','type="number" min="0"')}<button>Save hole</button></form></div>`:''}`},
checks(){return `${canWrite?`<div class="panel"><h2>Record a shed check</h2><form id="f-check" class="form">${field('Date','date','type="date" required',today())}${field('Shed / area','area','required')}${select('Racking stable and undamaged','rack',['Yes','No'])}${select('Dry, no water ingress','dry',['Yes','No'])}${select('Pests or dust under control','pest',['Yes','No'])}${select('Tray labels legible','labels',['Yes','No'])}${select('Access locked and keys accounted for','locked',['Yes','No'])}${select('Aisles and fire equipment clear','fire',['Yes','No'])}${field('Findings / action needed','note')}<button>Save check</button></form></div>`:''}
  <div class="panel"><h2>Check history</h2>${table(['Date','Area','Result','Findings'],Object.values(D().inspections).sort((a,b)=>b.date.localeCompare(a.date)).map(i=>`<tr><td>${esc(i.date)}</td><td>${esc(i.area)}</td><td>${esc(i.result)}</td><td>${esc(i.note)}</td></tr>`),'No checks recorded yet.')}</div>`},
export(){return `<div class="panel"><h2>Export and backup</h2><p>Files contain confidential exploration data. Store and share them under company information rules. Take a full backup weekly.</p><div class="row">${dl?'<button data-act="csv">Core inventory (CSV)</button><button class="sec" data-act="scsv">Samples (CSV)</button><button class="sec" data-act="rcsv">Test results (CSV)</button><button class="sec" data-act="icsv">Rejects and pulps (CSV)</button><button class="sec" data-act="hist">Process history (CSV)</button><button class="sec" data-act="json">Full backup (JSON)</button>':'<span class="mute">Downloads are not available in this view.</span>'}</div></div>`}};

function render(){
  const tab=TABS.some(t=>t[0]===location.hash.slice(1))?location.hash.slice(1):'report';
  $('#nav').innerHTML=TABS.map(([k,n])=>`<a href="#${k}" class="${k===tab?'on':''}">${n}</a>`).join('');
  const none=!Object.keys(live.holes).length&&!Object.keys(live.racks).length;
  $('#banner').innerHTML=demo?`<div class="banner"><span><b>Example data.</b> ${dbState==='off'?'Shared storage is unavailable here, so':'Made-up records to try the app;'} nothing you enter is saved.</span>${dbState==='ok'&&canWrite?'<button data-act="real">Start the real register</button>':''}</div>`:dbState==='slow'?'<div class="banner">The register cannot be reached yet. What you see may be incomplete.</div>':dbState==='ok'&&none?'<div class="banner"><span>The register is empty. Add racks, then drill holes, then receive trays.</span><button class="sec" data-act="demo">View example data</button></div>':'';
  /* keep half-typed form entries when others' edits arrive */
  const form=$('#main form'),keep=form&&$('#main').dataset.tab===tab?[form.id,[...new FormData(form)]]:null,fid=document.activeElement?.id,focus=fid==='q'||fid==='iq';
  $('#main').dataset.tab=tab;$('#main').innerHTML=V[tab]();
  if(keep){const f=document.getElementById(keep[0]);if(f)for(const [n,v] of keep[1])if(f.elements[n])f.elements[n].value=v}
  if(focus&&$('#'+fid)){const el=$('#'+fid);el.focus();el.setSelectionRange(el.value.length,el.value.length)}}

/* ---------- tray detail ---------- */
let names={};
async function openTray(ref){
  const [cid,k]=ref.split('/');const t=trays().find(x=>x.cid===cid&&x.k===k);if(!t)return;current=ref;
  const log=Object.values(t.log||{}).sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  const ids=[...new Set(log.map(l=>l.by).filter(x=>x&&x!=='example'))];if(userApi&&ids.length){try{const p=await userApi.profiles(ids);ids.forEach(i=>names[i]=p[i]?.name||'Someone')}catch(e){}}
  const d=$('#dlg');d.dataset.ref=ref;
  const ss=samples(t),gone=t.loan?.reason===REASONS[2],opts=[...STAGES,...(gone?[]:t.loan?[['back','Returned to shed']]:[['leave','Leaves storage']])];
  d.innerHTML=`<h2>${esc(t.code)} ${chip(statusOf(t))}</h2>${tagBox(t.code,`${t.from} to ${t.to} m, ${ctype(t)}, ${t.size}`)}
  <p>Received ${esc(t.received)}, <b>${age(t)} days</b> in storage. <b>${esc(where(t))}</b>. ${esc(t.cond)} core, about ${kg(t).toFixed(0)} kg. ${t.review?'Retention review '+esc(t.review)+'.':'Kept permanently.'}</p>
  <div class="row"><button class="sec" data-act="label">${window.SELF_HOSTED?'Print':'Download'} labels for this tray</button><button class="sec" data-act="close">Close</button></div>
  <h2 style="margin-top:16px">Samples</h2>${table(['Sample tag','From (m)','To (m)','Test','QA/QC','Status','Tested','Results',''],ss.map(s=>`<tr><td class="mono">${esc(s.tag)}</td><td>${s.from}</td><td>${s.to}</td><td>${esc(s.test)}</td><td>${esc(s.qaqc)}</td><td>${chip(SCHIP[s.status],s.status)}</td><td>${tested(s)}</td><td><button class="link" data-res="${esc(s.id)}">${lines(s).length?lines(s).length+' line(s)':canWrite?'Enter results':'None'}</button></td><td>${canWrite&&s.status==='To be tested'?`<button class="link" data-void="${esc(s.id)}">Void</button>`:''}</td></tr>`),'No samples taken from this tray.')}${resultsPanel(t)}
  ${canWrite?`<form id="f-sample" class="form">${field('From (m)','from','type="number" step="0.01" required',t.from)}${field('To (m)','to','type="number" step="0.01" required',t.to)}${select('Test','test',TESTS)}${select('QA/QC type','qaqc',['Original','Duplicate','Blank','Standard'])}<button>Add sample and assign tag</button></form>
  <h2 style="margin-top:16px">Record a step</h2><form id="f-step" class="form">${select('Step','step',opts)}${field('Date','d','type="date" required',today())}${select('Reason (if leaving)','reason',REASONS)}${field('Person or destination','who')}${field('Approved by (if leaving)','ok')}${field('Note','note')}<button>Record step</button></form>
  <h2 style="margin-top:16px">Tray details</h2><form id="f-edit" class="form">${field('From (m)','from','type="number" step="0.01" required',t.from)}${field('To (m)','to','type="number" step="0.01" required',t.to)}${select('Core type','core',CORE,ctype(t))}${select('Size','size',Object.keys(DIA),t.size)}${select('Condition','cond',['Whole','Half','Quarter'],t.cond)}${field('Recovery %','rec','type="number" min="0" max="100"',t.rec??'')}${field('RQD %','rqd','type="number" min="0" max="100"',t.rqd??'')}${field('Lithology','lith','',t.lith)}${field('Alteration','alt','',t.alt)}${field('Mineralisation','min','',t.min)}${select('Rack','rack',[['','Not on a rack'],...Object.entries(D().racks).map(([i,r])=>[i,r.code])],t.rack)}${field('Level','level','type="number" min="1"',t.level||'')}${field('Slot','slot','type="number" min="1"',t.slot||'')}${field('Retention review date','review','type="date"',t.review||'')}${field('Notes','notes','',t.notes)}<button>Save changes</button></form>
  ${canAdmin?'<div class="row"><input id="why" placeholder="Reason for voiding" style="max-width:240px"><button class="sec" data-act="void">Void this record</button></div>':''}`:''}
  <h2 style="margin-top:16px">Chain of custody</h2>${table(['Date','By','Action'],log.map(l=>`<tr><td>${esc(l.d)}</td><td>${esc(l.by==='example'?'Example':names[l.by]||'—')}</td><td style="white-space:normal">${esc(l.text)}</td></tr>`),'No history.')}`;
  if(!d.open)d.showModal()}

/* ---------- actions ---------- */
const num=v=>v===''?null:Number(v);
const busy=new Set();
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target;if(busy.has(f.id))return;busy.add(f.id);try{await handle(f)}finally{busy.delete(f.id)}});
async function handle(f){const v=Object.fromEntries(new FormData(f));let ok=false;
  if(f.id==='f-item'){const k=v.kind,c=SK[k],tag=v.sample.trim().toUpperCase(),s=allSamples().find(x=>x.tag.toUpperCase()===tag);
    if(!s)return toast('No sample has that tag. Check it and try again.');
    if(!(+v.weight>0))return toast('Enter the weight.');
    if(v.made>today())return toast('Date stored cannot be in the future.');
    if(v.review&&v.review<=v.made)return toast('The review date must be after the storage date.');
    const used=Object.values(D().stores).map(x=>x.code);let n=items(k).filter(x=>x.sample===s.tag).length+1,code;
    do{code=s.tag+'-'+c.suffix+(n>1?n:'');n++}while(used.includes(code));
    ok=await write('stores',uid(),{kind:k,code,sample:s.tag,hole:D().holes[s.t.hole]?.name||s.t.hole,from:s.from,to:s.to,weight:+v.weight,packs:+v.packs,location:v.location.trim(),made:v.made,review:v.review,notes:v.notes,status:'In store',outWho:'',outDate:'',outReason:'',void:false,log:{[uid()]:stamp(`Stored: ${v.weight} ${c.unit}, ${v.packs} bag(s), ${v.location.trim()}`)}});
    if(ok){f.reset();toast('Code assigned: '+code);render()}return}
  if(['f-imove','f-iout','f-idisp'].includes(f.id)){const id=$('#dlg').dataset.itemid,x=D().stores[id];let patch;
    if(f.id==='f-imove'){if(v.location.trim()===x.location)return toast('That is already the location.');patch={location:v.location.trim(),log:{[uid()]:stamp(`Moved from ${x.location} to ${v.location.trim()}`)}}}
    else{if(v.d>today()||v.d<x.made)return toast(`Choose a date from ${x.made} to today.`);
      if(f.id==='f-iout')patch={status:'Out',outWho:v.who,outDate:v.d,outReason:v.reason,log:{[uid()]:stamp(`Taken out (${v.d}): ${v.reason}, ${v.who}. Approved by ${v.ok}`)}};
      else{if(!canAdmin)return toast('Only an admin can record a disposal.');patch={status:'Disposed',outWho:'',outDate:v.d,outReason:v.why,log:{[uid()]:stamp(`Disposed (${v.d}): ${v.why}. Approved by ${v.ok}`)}}}}
    if(await write('stores',id,patch)){toast('Saved.');openItem(id)}return}
  if(f.id==='find'){const c=$('#tagq').value.trim();if(c&&await handleCode(c))f.reset();return}
  if(f.id==='f-sample'){const ref=$('#dlg').dataset.ref,t=trays().find(x=>x.cid+'/'+x.k===ref),a=+v.from,b=+v.to;
    if(!(b>a&&a>=t.from-.001&&b<=t.to+.001))return toast(`The sample must lie within ${t.from} to ${t.to} m.`);
    const tag=t.code+'-S'+String(Object.keys(t.samples||{}).length+1).padStart(2,'0');
    if(await saveTrays([{hole:t.hole,no:t.no,patch:{samples:{[uid()]:{tag,from:a,to:b,test:v.test,qaqc:v.qaqc,status:'To be tested',marked:today(),lab:'',sent:'',done:'',result:'',void:false}},log:{[uid()]:stamp(`Sample ${tag} marked, ${a} to ${b} m, ${v.test}`)}}}])){toast('Tag assigned: '+tag);openTray(ref)}return}
  if(f.id==='f-results'){const ref=$('#dlg').dataset.ref,t=trays().find(x=>x.cid+'/'+x.k===ref),s=samples(t).find(x=>x.id===resFor);if(!s)return;
    const fd=new FormData(f),[n,val,un,rm]=['rn','rv','ru','rm'].map(k=>fd.getAll(k).map(x=>x.trim()));
    const rows=n.map((name,i)=>({name,value:val[i],unit:un[i],note:rm[i]})).filter(r=>r.name||r.value||r.unit||r.note);
    if(rows.some(r=>!r.name||!r.value))return toast('Each result line needs a parameter and a value.');
    if(!rows.length&&!lines(s).length)return toast('Enter at least one result line.');
    if(v.d>today()||v.d<s.marked)return toast(`Choose a test date from ${s.marked} to today.`);
    const results=Object.fromEntries(rows.map((r,i)=>[uid()+i,{...r,void:false}]));
    if(await saveTrays([{hole:t.hole,no:t.no,patch:{samples:{[s.id]:{status:'Tested',done:v.d,sent:s.sent||v.d,results}},log:{[uid()]:stamp(`${s.tag} tested (${v.d})${rows.length?': '+rows.map(r=>`${r.name} ${r.value} ${r.unit}`.trim()).join('; '):''}`)}}}])){toast('Results saved.');openTray(ref)}return}
  if(f.id==='f-batch'){const send=v.action==='send';const list=allSamples().filter(s=>sel.has(s.tag));
    if(!list.length)return toast('Tick at least one sample.');
    if(v.d>today()||list.some(s=>v.d<(send?s.marked:s.sent)))return toast('The date cannot be in the future or earlier than the previous step.');
    if(send&&list.some(s=>s.t.loan))return toast('A selected tray has left storage.');
    if(list.some(s=>s.status!==(send?'To be tested':'Under testing')))return toast(send?'Only samples still to be tested can be started.':'Only samples under testing can receive results.');
    const by={};for(const s of list)(by[s.t.code]??=[]).push(s);
    const done=await saveTrays(Object.values(by).map(g=>({hole:g[0].t.hole,no:g[0].t.no,patch:{samples:Object.fromEntries(g.map(s=>[s.id,send?{status:'Under testing',sent:v.d,result:v.ref}:{status:'Tested',done:v.d,...(v.ref?{result:v.ref}:{})}])),log:{[uid()]:stamp(`${g.map(s=>s.tag).join(', ')}: ${send?'testing started':'results recorded'} (${v.d})${v.ref?', ref '+v.ref:''}`)}}})));
    if(done){sel.clear();toast(list.length+' sample(s) updated.');render()}return}
  if(f.id==='f-hole'){const nm=v.name.trim();if(!/^[A-Za-z0-9][A-Za-z0-9 ._\/-]{0,29}$/.test(nm))return toast('Use up to 30 letters, numbers, spaces, dots, slashes or hyphens for the hole ID.');
    const same=D().holes[slug(nm)];if(same&&same.name.toUpperCase()!==nm.toUpperCase())return toast(`This ID is too close to ${same.name}. Use a different one.`);
    const o={name:v.name.trim(),prospect:v.prospect,type:v.type};for(const k of ['east','north','rl','az','dip','planned'])if(v[k]!=='')o[k]=Number(v[k]);ok=await write('holes',slug(v.name),o)}
  if(f.id==='f-rack'){const id=slug(v.code),r={code:v.code.trim(),shed:v.shed,levels:+v.levels,slots:+v.slots,maxKg:num(v.maxKg)};
    if(trays().some(t=>t.rack===id&&(t.level>r.levels||t.slot>r.slots)))return toast('Move trays out of the removed positions first.');ok=await write('racks',id,r)}
  if(f.id==='f-check'){const bad=['rack','dry','pest','labels','locked','fire'].filter(k=>v[k]==='No').length;ok=await write('inspections',uid(),{...v,result:bad?`Action needed (${bad} item${bad>1?'s':''})`:'Satisfactory',by:me||''})}
  if(f.id==='f-intake'){const n=+v.count,first=+v.first,a=+v.from,b=+v.to;
    if(v.received>today())return toast('Date received cannot be in the future.');
    if(b<=a)return toast('End depth must be greater than start depth.');
    const dup=trays().find(t=>t.hole===v.hole&&t.no>=first&&t.no<first+n);if(dup)return toast(dup.code+' is already registered.');
    const step=(b-a)/n,r=x=>Math.round(x*100)/100;
    /* a voided tray number can be used again; nothing from the voided record carries over */
    const old=no=>D().chunks[cidOf(v.hole,no)]?.trays?.['t'+no];
    const clear=(o,val)=>Object.fromEntries(Object.keys(o||{}).map(k=>[k,val]));
    ok=await saveTrays([...Array(n)].map((_,i)=>({hole:v.hole,no:first+i,patch:{no:first+i,from:r(a+step*i),to:r(a+step*(i+1)),core:v.core,review:+v.keep?String(+v.received.slice(0,4)+ +v.keep)+v.received.slice(4):'',samples:clear(old(first+i)?.samples,{void:true}),size:v.size,cond:v.cond,rec:num(v.rec),rqd:num(v.rqd),lith:v.lith,alt:v.alt,min:v.min,notes:v.notes,received:v.received,rack:'',level:null,slot:null,labelled:'',void:false,stages:clear(old(first+i)?.stages,null),loan:null,log:{[uid()]:stamp(`Received on ${v.received} from ${v.carrier}`)}}})));
    if(ok){f.reset();toast(n+' tray(s) logged. Place them on the Racks tab.')}return}
  if(f.id==='f-step'||f.id==='f-edit'){const ref=$('#dlg').dataset.ref,[cid,k]=ref.split('/');const t=trays().find(x=>x.cid===cid&&x.k===k);if(!t)return;let patch;
    if(f.id==='f-step'){
      if(v.d>today()||v.d<t.received)return toast(`Choose a date from ${t.received} to today.`);const label=f.elements.step.selectedOptions[0].text;patch={log:{[uid()]:stamp(`${label} (${v.d})${v.who?': '+v.who:''}${v.note?'. '+v.note:''}`)}};
      if(v.step==='leave'){if(!v.who||!v.ok)return toast('Enter where the core is going and who approved it.');if(PERMANENT.includes(v.reason)&&!canAdmin)return toast('Only an admin can record a move or disposal.');patch.loan={who:v.who,d:v.d,reason:v.reason};if(PERMANENT.includes(v.reason))Object.assign(patch,{rack:'',level:null,slot:null});patch.log={[uid()]:stamp(`Left storage (${v.d}): ${v.reason}, ${v.who}. Approved by ${v.ok}${v.note?'. '+v.note:''}`)}}
      else if(v.step==='back')patch.loan=null;else patch.stages={[v.step]:{d:v.d}}}
    else{const n={from:+v.from,to:+v.to,core:v.core,review:v.review,size:v.size,cond:v.cond,rec:num(v.rec),rqd:num(v.rqd),lith:v.lith,alt:v.alt,min:v.min,notes:v.notes,rack:v.rack,level:v.rack?+v.level:null,slot:v.rack?+v.slot:null};
      if(n.to<=n.from)return toast('End depth must be greater than start depth.');
      if(n.rack){const r=D().racks[n.rack];if(!(n.level>=1&&n.level<=r.levels&&n.slot>=1&&n.slot<=r.slots))return toast(`Rack ${r.code} has ${r.levels} levels and ${r.slots} slots.`);
        const other=trays().find(x=>x.code!==t.code&&x.rack===n.rack&&x.level===n.level&&x.slot===n.slot);if(other)return toast('That position holds '+other.code+'.')}
      const ch=Object.keys(n).filter(key=>String(n[key]??'')!==String(t[key]??''));if(!ch.length)return toast('No changes to save.');
      patch={...n,log:{[uid()]:stamp('Changed '+ch.map(key=>`${key}: ${t[key]??'blank'} → ${n[key]??'blank'}`).join('; '))}}}
    ok=await saveTrays([{hole:t.hole,no:t.no,patch}]);if(ok){toast('Saved.');openTray(ref)}return}
  if(ok){f.reset();toast('Saved.');render()}}

const csv=rows=>rows.map(r=>r.map(c=>{let s=String(c??'');if(typeof c==='string'&&/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(',')).join('\r\n');
async function save(name,data){if(!dl)return toast('Downloads are not available in this view.');try{await dl.save({filename:name,data})}catch(e){toast('Download did not complete.')}}
document.addEventListener('click',async e=>{const vs=e.target.closest('[data-void]');if(vs){const ref=$('#dlg').dataset.ref,t=trays().find(x=>x.cid+'/'+x.k===ref),s=t.samples[vs.dataset.void];
    if(await saveTrays([{hole:t.hole,no:t.no,patch:{samples:{[vs.dataset.void]:{void:true}},log:{[uid()]:stamp(`Sample ${s.tag} voided`)}}}]))openTray(ref);return}
  const it=e.target.closest('[data-item]');if(it)return openItem(it.dataset.item);
  const gs=e.target.closest('[data-gosample]');if(gs)return handleCode(gs.dataset.gosample);
  const rs=e.target.closest('[data-res]');if(rs){resFor=rs.dataset.res;await openTray($('#dlg').dataset.ref);$('#respanel')?.scrollIntoView({block:'nearest'});return}
  const dl1=e.target.closest('[data-delline]');if(dl1){const ref=$('#dlg').dataset.ref,t=trays().find(x=>x.cid+'/'+x.k===ref),s=samples(t).find(x=>x.id===resFor),r=s.results[dl1.dataset.delline];
    if(await saveTrays([{hole:t.hole,no:t.no,patch:{samples:{[resFor]:{results:{[dl1.dataset.delline]:{void:true}}}},log:{[uid()]:stamp(`${s.tag} result removed: ${r.name} ${r.value} ${r.unit}`)}}}]))openTray(ref);return}
  const tr=e.target.closest('[data-tray]');if(tr){resFor=tr.dataset.open||'';await openTray(tr.dataset.tray);if(resFor)$('#respanel')?.scrollIntoView({block:'nearest'});return}
  const a=e.target.closest('[data-act]')?.dataset.act;if(!a)return;
  if(a==='addline')$('#newlines').insertAdjacentHTML('beforeend',lineRow());
  if(a==='close'){resFor='';$('#dlg').close();current=''}
  if(a==='scan')startScan();
  if(a==='stopscan')stopScan();
  if(a==='print')printLabels(labelList().filter(x=>!skip.has(x.code)));
  if(a==='marked'){const l=labelList().filter(x=>!skip.has(x.code));if(!l.length)return toast('Tick at least one label.');
    const g={};for(const x of l){const p=(g[x.t.code]??={hole:x.t.hole,no:x.t.no,patch:{}}).patch;if(x.sid)(p.samples??={})[x.sid]={labelled:today()};else p.labelled=today()}
    if(await saveTrays(Object.values(g))){toast(l.length+' marked as labelled.');render()}}
  if(a==='labels')printLabels(shown().flatMap(trayItems));
  if(a==='label')printLabels(trays().filter(t=>t.cid+'/'+t.k===$('#dlg').dataset.ref).flatMap(trayItems));
  if(a==='demo'){demo=example();render()}
  if(a==='real'){demo=null;try{localStorage.setItem('core-real','1')}catch(e){}render()}
  if(a==='place'){const plan=suggest();if(await saveTrays(plan.map(p=>({hole:p.t.hole,no:p.t.no,patch:{rack:p.rack,level:p.level,slot:p.slot,log:{[uid()]:stamp(`Placed in rack ${D().racks[p.rack].code}, level ${p.level}, slot ${p.slot}`)}}}))))toast('Trays placed.');render()}
  if(a==='void'){const why=$('#why').value.trim();if(!why)return toast('Enter a reason first.');const [cid,k]=$('#dlg').dataset.ref.split('/');const t=trays().find(x=>x.cid===cid&&x.k===k);
    if(await saveTrays([{hole:t.hole,no:t.no,patch:{void:true,rack:'',log:{[uid()]:stamp('Voided: '+why)}}}])){$('#dlg').close();toast('Record voided. It stays in the full backup.');render()}}
  if(a==='csv')save(`core-inventory-${today()}.csv`,csv([['Tray','Hole','From m','To m','Core type','Days stored','Status','Size','Condition','Recovery %','RQD %','Lithology','Alteration','Mineralisation','Received','Location','Stage','Notes'],...trays().map(t=>[t.code,D().holes[t.hole]?.name||t.hole,t.from,t.to,ctype(t),age(t),STATUS[statusOf(t)],t.size,t.cond,t.rec,t.rqd,t.lith,t.alt,t.min,t.received,where(t),Object.keys(t.stages||{}).join(' '),t.notes])]));
  if(a==='ilabels')printLabels(items(e.target.closest('[data-act]').dataset.kind).filter(x=>x.status==='In store').map(itemLabel));
  if(a==='ilabel')printLabels(items().filter(x=>x.id===$('#dlg').dataset.itemid).map(itemLabel));
  if(a==='iback'||a==='ivoid'){const id=$('#dlg').dataset.itemid,x=D().stores[id];
    if(a==='ivoid'){const why=$('#why').value.trim();if(!why)return toast('Enter a reason first.');if(!canAdmin)return toast('Only an admin can void a record.');
      if(await write('stores',id,{void:true,log:{[uid()]:stamp('Voided: '+why)}})){$('#dlg').close();toast('Record voided. It stays in the full backup.');render()}}
    else if(await write('stores',id,{status:'In store',outWho:'',outDate:'',outReason:'',log:{[uid()]:stamp('Returned to store')}}))openItem(id)}
  if(a==='icsv')save(`rejects-pulps-${today()}.csv`,csv([['Code','Material','Sample tag','Hole','From m','To m','Weight','Unit','Bags','Location','Date stored','Review date','Status','Out or disposed to','Date','Reason'],...items().map(x=>[x.code,SK[x.kind].name,x.sample,x.hole,x.from,x.to,x.weight,SK[x.kind].unit,x.packs,x.location,x.made,x.review,x.status,x.outWho,x.outDate,x.outReason])]));
  if(a==='rcsv')save(`core-results-${today()}.csv`,csv([['Sample tag','Tray','From m','To m','Test','QA/QC','Date tested','Parameter','Value','Unit','Method or remark'],...allSamples().flatMap(s=>lines(s).map(r=>[s.tag,s.t.code,s.from,s.to,s.test,s.qaqc,s.done,r.name,r.value,r.unit,r.note]))]));
  if(a==='scsv')save(`core-samples-${today()}.csv`,csv([['Sample tag','Tray','From m','To m','Test','QA/QC','Status','Testing started','Results recorded','Reference'],...allSamples().map(s=>[s.tag,s.t.code,s.from,s.to,s.test,s.qaqc,s.status,s.sent,s.done,s.result])]));
  if(a==='hist')save(`core-history-${today()}.csv`,csv([['Tray','Date','Recorded at','User ID','Action'],...trays().flatMap(t=>Object.values(t.log||{}).map(l=>[t.code,l.d,l.at,l.by,l.text]))]));
  if(a==='json')save(`core-backup-${today()}.json`,JSON.stringify(D(),null,1))});
document.addEventListener('input',e=>{if(e.target.id==='q'){filt.q=e.target.value;render()}if(e.target.id==='iq'){filt.iq=e.target.value;render()}});
document.addEventListener('change',e=>{if(e.target.name==='fhole'){filt.hole=e.target.value;render()}if(e.target.name==='lshow'){labelShow=e.target.value;skip.clear();render()}if(e.target.name==='lsize'){labelSize=e.target.value}if(e.target.dataset.label){e.target.checked?skip.delete(e.target.dataset.label):skip.add(e.target.dataset.label);render()}if(e.target.name==='fist'){filt.ist=e.target.value;render()}if(e.target.name==='fstage'){filt.stage=e.target.value;render()}if(e.target.name==='fcore'){filt.core=e.target.value;render()}if(e.target.name==='fsstat'){filt.sstat=e.target.value;sel.clear();render()}if(e.target.dataset.sample){e.target.checked?sel.add(e.target.dataset.sample):sel.delete(e.target.dataset.sample);render()}});
addEventListener('hashchange',render);

function example(){const d=empty(),ago=n=>{const x=new Date(Date.now()-n*864e5);return x.toISOString().slice(0,10)};
  d.holes={'EX-DDH-001':{name:'EX-DDH-001',prospect:'Example prospect',type:'Diamond',az:90,dip:-60,planned:150},'EX-DDH-002':{name:'EX-DDH-002',prospect:'Example prospect',type:'Diamond',az:270,dip:-70,planned:200}};
  d.racks={'A-01':{code:'A-01',shed:'Shed 1',levels:4,slots:10,maxKg:400},'A-02':{code:'A-02',shed:'Shed 1',levels:4,slots:10,maxKg:400}};
  const add=(hole,n,start,size,recv,placed,core)=>{const c={hole,trays:{}};for(let i=1;i<=n;i++){const stages={};if(i<n*.8)stages.photo={d:recv};if(i<n*.6)stages.geology={d:recv};if(i<n*.3)stages.geotech={d:recv};
    const from=start+(i-1)*3,sm={};if(i%4===1){const st=i<5?'Tested':i<10?'Under testing':'To be tested';sm.a={tag:`MM-${hole}-T${pad(i)}-S01`,from,to:from+1,test:i<10?'Geochemical assay':'Petrography',qaqc:'Original',status:st,marked:recv,lab:st==='To be tested'?'':'Example lab',sent:st==='To be tested'?'':recv,done:st==='Tested'?ago(2):'',result:'',results:st==='Tested'?{r1:{name:'Cu',value:'0.42',unit:'%',note:'Example'},r2:{name:'Au',value:'0.15',unit:'g/t',note:'Example'}}:{},void:false}}
    c.trays['t'+i]={no:i,from,to:start+i*3,core,review:'',samples:sm,size,cond:i%4===1?'Half':'Whole',rec:96,rqd:70,lith:i<n/2?'Andesite':'Quartz diorite porphyry',alt:i<n/2?'Propylitic':'Potassic',min:i<n/2?'Pyrite':'Chalcopyrite',notes:'',received:recv,rack:placed?'A-0'+placed:'',level:placed?1+Math.floor((i-1)/10):null,slot:placed?1+(i-1)%10:null,stages,loan:null,log:{a:{d:recv,at:recv,by:'example',text:'Received'}}}}d.chunks[hole+'~0']=c};
  add('EX-DDH-001',24,0,'HQ',ago(210),1,'Diamond core');add('EX-DDH-002',12,0,'PQ',ago(45),2,'Oriented diamond core');add('EX-RC-001',6,0,'RC chips',ago(3),0,'RC chips');
  d.chunks['EX-DDH-001~0'].trays.t23.loan={who:'Example university',d:ago(20),reason:'Viewing or loan'};
  d.holes['EX-RC-001']={name:'EX-RC-001',prospect:'Example prospect',type:'RC',planned:60};
  d.holes['EX-DDH-003']={name:'EX-DDH-003',prospect:'Example prospect B',type:'Diamond',az:180,dip:-65,planned:120};
  d.holes['EX-DDH-004']={name:'EX-DDH-004',prospect:'Example prospect B',type:'Diamond',az:45,dip:-55,planned:90};
  d.racks['B-01']={code:'B-01',shed:'Shed 2',levels:4,slots:10,maxKg:400};
  add('EX-DDH-003',18,0,'NQ',ago(400),0,'Metallurgical core');add('EX-DDH-004',14,0,'HQ',ago(120),0,'Geotechnical core');
  for(const [hole,lvl] of [['EX-DDH-003',1],['EX-DDH-004',3]])Object.values(d.chunks[hole+'~0'].trays).forEach((t,i)=>Object.assign(t,{rack:'B-01',level:lvl+Math.floor(i/10),slot:1+i%10}));
  const w=d.chunks['EX-DDH-003~0'].trays;w.t17.loan={who:'Store B',d:ago(15),reason:'Moved to another store'};Object.assign(w.t17,{rack:'',level:null,slot:null});
  for(const t of Object.values(d.chunks['EX-DDH-004~0'].trays).slice(0,6))t.labelled=ago(100);
  let n=0;for(const c of Object.values(d.chunks))for(const t of Object.values(c.trays))for(const s of Object.values(t.samples||{})){if(s.status==='To be tested')continue;n++;
    const base={sample:s.tag,hole:c.hole,from:s.from,to:s.to,made:ago(40+n*3),review:'',notes:'',status:'In store',outWho:'',outDate:'',outReason:'',void:false,log:{a:{d:ago(40+n*3),at:ago(40+n*3),by:'example',text:'Stored'}}};
    d.stores['r'+n]={...base,kind:'reject',code:s.tag+'-R',weight:+(2+n%5*.7).toFixed(1),packs:1+n%2,location:'Reject store, Bay '+(1+n%3)+', Shelf '+'ABC'[n%3]};
    d.stores['p'+n]={...base,kind:'pulp',code:s.tag+'-P',weight:100+n%3*50,packs:1,location:'Pulp store, Cabinet '+(1+n%2)+', Drawer '+(1+n%4)}}
  Object.assign(d.stores.r2,{status:'Out',outWho:'Example university',outDate:ago(10),outReason:'Metallurgical testwork'});d.stores.p3.review=ago(5);Object.assign(d.stores.r4,{status:'Disposed',outDate:ago(12),outReason:'Example disposal'});d.stores.r6.review=ago(2);
  d.inspections={a:{date:ago(10),area:'Shed 1',result:'Satisfactory',note:''}};return d}

async function start(){
  const c=window.claude;
  if(!c){dl={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=filename;a.click()}};dbState='off';demo=example();return render()}
  [db,userApi,dl]=await Promise.all([c.use('db'),c.use('user'),c.use('downloads')]);
  if(userApi){me=await userApi.id();const w=await userApi.can('data.write');canWrite=w!==false;canAdmin=await userApi.canEdit()}
  if(!db){dbState='off';demo=example();return render()}
  const slow=setTimeout(()=>{dbState='slow';render()},10000);
  for(const col of Object.keys(live))db.collection(col).limit(1000).onSnapshot(s=>{
    live[col]=Object.fromEntries(s.docs.map(x=>[x.id,x.data()]));
    if(!s.metadata.fromCache)ready[col]=1;
    if(Object.keys(ready).length===Object.keys(live).length){clearTimeout(slow);const first=dbState!=='ok';dbState='ok';
      let started=false;try{started=!!localStorage.getItem('core-real')}catch(e){}
      if(first&&!started&&Object.values(live).every(x=>!Object.keys(x).length))demo=example();
      if(!first&&demo&&(Object.keys(live.holes).length||Object.keys(live.racks).length))demo=null}
    if(dbState!=='loading'){render();fromAddress()}},()=>{dbState='slow';render()})}
render();$('#main').innerHTML='<div class="panel">Loading the register…</div>';
start();
