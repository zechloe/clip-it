/* Grouped tools, full pages, saved files with search and filters, press-and-hold menus. */
Object.assign(S24,{
 overlay:'<rect x="4" y="4" width="12" height="12" rx="2"/><path d="M20 9v9a2 2 0 0 1-2 2H9"/>',
 video:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.5v5l4.5-2.5z"/>',
 more:'<path stroke-width="3.2" d="M5 12h.01M12 12h.01M19 12h.01"/>',
 sliders:'<path d="M3 7h9M18 7h3M3 17h3M12 17h9"/><circle cx="15" cy="7" r="2.8"/><circle cx="9" cy="17" r="2.8"/>',
 sort:'<path d="M7 5v14M3.5 15.5L7 19l3.5-3.5M13 6h8M13 11h6M13 16h4"/>'
});

/* ---------- Press and hold, and pop-up menus ---------- */
function popClose(){$('#pop').hidden=$('#popshade').hidden=true;document.querySelector('.held')?.classList.remove('held')}
function popup(anchor,items){const p=$('#pop'),app=$('#app').getBoundingClientRect(),r=anchor.getBoundingClientRect();
 p.innerHTML=items.map(([i,l,a,v,on])=>`<button role="menuitem" data-pop="1" data-a="${a}" data-v="${v??''}">${i?sym(i,22):''}<span class="g">${esc(l)}</span>${on?ico('check',20):''}</button>`).join('');
 p.hidden=$('#popshade').hidden=false;
 const w=p.offsetWidth,h=p.offsetHeight,left=clamp(r.width>app.width*.7?r.right-app.left-w-12:r.left-app.left,10,app.width-w-10);
 let top=r.bottom-app.top+6;if(top+h>app.height-10)top=Math.max(10,r.top-app.top-h-6);
 p.style.left=left+'px';p.style.top=top+'px'}
$('#popshade').addEventListener('click',popClose);
document.addEventListener('click',e=>{const b=e.target.closest('[data-pop]');if(b&&b.isConnected)popClose()});
let holdT=null,held=false,holdAt=null;
function itemMenu(el){const[k,id]=el.dataset.hold.split('|');held=true;el.classList.add('held');
 popup(el,k==='file'?[['play','Open','openFile',id],['share','Share','share',id],['edit','Rename','fRename',id],['bin','Delete','fDel',id]]:[['play','Open','openProj',id],['edit','Rename','pRename',id],['bin','Delete','delProj',id]])}
document.addEventListener('pointerdown',e=>{held=false;const el=e.target.closest('[data-hold]');if(!el)return;holdAt=[e.clientX,e.clientY];holdT=setTimeout(()=>holdMenu(el),450)});
document.addEventListener('pointermove',e=>{if(holdT&&Math.hypot(e.clientX-holdAt[0],e.clientY-holdAt[1])>10){clearTimeout(holdT);holdT=null}});
for(const t of['pointerup','pointercancel'])document.addEventListener(t,()=>{clearTimeout(holdT);holdT=null});
document.addEventListener('click',e=>{if(held&&e.target.closest('[data-hold]')){e.stopImmediatePropagation();held=false}},true);
document.addEventListener('contextmenu',e=>{if(e.target.closest('[data-hold]'))e.preventDefault()});

/* ---------- */
const DAY=864e5,fold=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
const dShort=t=>new Date(t||Date.now()).toLocaleDateString('en-CA',{month:'short',day:'numeric'});

/* ---------- Saved Files ---------- */
const F={q:'',order:['audio','video','photo'],sort:'new',type:'all',date:'any',edit:'all'};
const SORTS={new:'Newest',old:'Oldest',az:'Name A–Z',za:'Name Z–A',type:'Type'},TYPES={all:'All Types',audio:'Audio',video:'Video',photo:'Photo'},DATES={any:'Any Date',day:'Today',week:'Past 7 Days',month:'Past 30 Days'};
const editOf=f=>f.n.match(/\(([^)]*)\)(?: \d+)?\.\w+$/)?.[1].replace(/^(part.*|\d+)$/,'part')||'none';
const EDITS=()=>({all:'All Changes',...Object.fromEntries([...new Set(D.saved.map(editOf))].filter(x=>x!=='none').sort().map(x=>[x,x==='PIP'?x:x[0].toUpperCase()+x.slice(1)]))});
function shown(){const age={any:1e9,day:1,week:7,month:30}[F.date],start=new Date().setHours(0,0,0,0);
 let l=(TEST.empty?[]:D.saved).filter(f=>(F.type==='all'||f.k===F.type)&&(F.edit==='all'||editOf(f)===F.edit)&&(F.date==='any'||(F.date==='day'?(f.when||Date.now())>=start:Date.now()-(f.when||Date.now())<age*DAY))&&fold(f.n).includes(fold(F.q)));
 if(!(F.edit in EDITS()))F.edit='all';
 return l.sort((a,b)=>F.sort==='type'?F.order.indexOf(a.k)-F.order.indexOf(b.k)||(b.when||Date.now())-(a.when||Date.now()):F.sort==='az'?a.n.localeCompare(b.n):F.sort==='za'?b.n.localeCompare(a.n):((b.when||Date.now())-(a.when||Date.now()))*(F.sort==='new'?1:-1))}
const fileRow=f=>`<button class="row" data-a="openFile" data-v="${f.id}" data-hold="file|${f.id}">${ico(f.k==='audio'?'music':f.k==='video'?'video':'photo',26)}<span class="g"><b>${esc(f.n)}</b><span class="sub">${esc(f.info)} · ${dShort(f.when)}</span></span></button>`;
const listHtml=()=>{const l=shown();return l.length?(F.sort==='type'?F.order.map(k=>{const g=l.filter(f=>f.k===k);return g.length?`<h2>${TYPES[k]}</h2>${rows(g.map(fileRow).join(''))}`:''}).join(''):rows(l.map(fileRow).join(''))):`<p class="empty">${D.saved.length&&!TEST.empty?'Nothing matches.':'No saved files yet.'}</p>`};
V.saved=()=>{shown();return{top:head('Saved Files'),html:`<div class="tools2"><div class="search">${ico('search',22)}<input id="fq" placeholder="Search" aria-label="Search saved files" value="${esc(F.q)}" autocomplete="off"><span class="sub" id="fn">${shown().length}</span></div><button class="pill" data-a="fMenu" data-v="sort">${sym('sort',18)}${SORTS[F.sort]}</button></div><div class="filters">${[['type',TYPES,'Type','all'],['date',DATES,'Date','any'],['edit',EDITS(),'Change','all']].map(([k,o,l,d])=>`<button class="pill ${F[k]!==d?'on':''}" data-a="fMenu" data-v="${k}">${F[k]===d?l:o[F[k]]} ▾</button>`).join('')}</div><div id="fl">${listHtml()}</div>`}};
document.addEventListener('input',e=>{if(e.target.id==='fq'){F.q=e.target.value;$('#fl').innerHTML=listHtml();$('#fn').textContent=shown().length}});

function typeMenu(got){const b=$('[data-a=fMenu][data-v=sort]');popup(b,['audio','video','photo'].map(k=>[k==='audio'?'music':k,TYPES[k]+(got.includes(k)?' · 1st':''),got.includes(k)?'typeSort':'typePick',[...got,k].join(',')]));$('#pop').insertAdjacentHTML('afterbegin',`<div class="ph">${got.length?'Now Tap the Second':'Tap the First'}</div>`)}

/* ---------- Projects ---------- */
const projLen=p=>p.clips.reduce((a,c)=>a+(c.out-c.in)/(c.speed||1),0);
const projRow=p=>`<button class="row" data-a="openProj" data-v="${p.id}" data-hold="proj|${p.id}">${ico(p.k==='audio'?'music':'video',26)}<span class="g"><b>${esc(p.name)}</b><span class="sub">${p.k==='audio'?'Audio':'Video'} · ${fmt(projLen(p))} · ${dShort(p.when)}</span></span></button>`;
V.projects=()=>{const l=TEST.empty?[]:D.projects;return{top:head('Projects'),html:l.length?rows(l.map(projRow).join('')):'<p class="empty">No unfinished projects.</p>'}};

/* ---------- Choosing a file: its own page ---------- */
const PAGE={video:'Edit Video',audio:'Edit Audio',convert:'Convert',extract:'Extract Audio'};
const pickRow=(a,v,n,d,i,end)=>`<button class="row" data-a="${a}" data-v="${v}">${ico(i,26)}<span class="g"><b>${esc(n)}</b><span class="sub">${d}</span></span>${end??ico('chev',18)}</button>`;
let picked=[];
V.pick=()=>({top:head(PAGE[want]),html:`<button class="btn" data-a="phone">${ico('plus',22)}Choose From Phone</button>`});

/* ---------- Export options: their own page ---------- */
function audioQ(dur){const q=D.aq,lossy=q.fmt==='MP3'||q.fmt==='M4A',size=q.fmt==='WAV'?dur*176400:q.fmt==='FLAC'?dur*105000:dur*q.rate*125;
 return`<div class="lab">Format</div>${seg('fmt',q.fmt,[['MP3','MP3'],['WAV','WAV'],['M4A','M4A'],['FLAC','FLAC']])}${already()}${lossy?`<div class="lab">Quality (kbps). Lower is a smaller file.</div>${seg('rate',q.rate,[64,96,128,192,256,320].map(r=>[r,r]))}`:''}<div class="row"><span class="g sub">Expected Size</span><b>${MB(size)}</b></div>`}
function exportSheet(){const q=D.vq,dur=X.dur;
 if(X.k==='audio'){X.html=`<h3>${X.title}</h3>${audioQ(dur)}${D.aq.fmt!=='WAV'&&!X.names&&!X.src&&P?.k==='audio'?'<button class="btn o" data-a="meta">Song Details</button>':''}${timeRow()}${goneNote()}<button class="btn" data-a="doExport">${X.btn}</button>`;return showOptions()}
 const top=Math.max(...P.clips.map(c=>VID[c.src].res))||1080,tf=Math.max(...P.clips.map(c=>VID[c.src].fps)),max=RES.find(r=>r>=top)||2160;
 const res=Math.min(q.res,max),fps=Math.min(q.fps,tf>30?60:30);X.res=res;X.fps=fps;
 const size=dur*(videoRate(res,fps)+192000)/8;
 X.html=`<h3>${X.title}</h3><div class="lab">Resolution</div>${seg('res',res,RES.map(r=>[r,RN[r],r>max]))}<div class="lab">Frame Rate</div>${seg('fps',fps,[24,30,60].map(f=>[f,f,f>30&&tf<60]))}<div class="lab">${ico('compress',18)} Smaller File</div>${seg('small',D.small?1:0,[[0,'Off'],[1,'On']])}<div class="row"><span class="g sub">Expected Size</span><b>${MB(size)}</b></div>${timeRow()}${goneNote()}<button class="btn" data-a="doExport">${X.btn}</button>`;showOptions()}
const showOptions=()=>{shut();if(cur==='options')draw();else go('options')};
V.options=()=>{const d=document.createElement('div');d.innerHTML=X.html;const h=d.querySelector('h3'),b=d.querySelector('[data-a=doExport]'),title=h.textContent;h.remove();b.remove();b.style.margin='0';
 return{cls:'opts',top:head(title),html:(X.file?`<div class="card list">${X.file}</div>`:'')+d.innerHTML,foot:b.outerHTML}};

/* ---------- Expected time and time taken ---------- */
const took=s=>s<60?Math.max(1,Math.round(s))+' sec':Math.floor(s/60)+' min '+Math.round(s%60)+' sec';
/* a first guess, then corrected by how long past exports really took on this phone */
function guess(){const d=X.dur;if(X.k!=='audio')return d*({480:.2,720:.3,1080:.5,1440:.9,2160:1.5}[X.res]||.5)*(X.fps===60?1.5:X.fps===24?.85:1);
 return X.extract?d/(D.xf==='MP3'?15:100):d/(D.aq.fmt==='WAV'?30:15)}
const calKey=()=>X.k!=='audio'?'v':X.extract&&D.xf!=='MP3'?'x':'a';
const timeRow=()=>`<div class="row"><span class="g sub">Expected Time</span><b>About ${took(guess()*(D.cal?.[calKey()]||1))}</b></div>`;
/* what type a file already is, for Convert */
const typeOf=n=>(n.match(/\.(\w+)$/)?.[1]||'').toUpperCase();
function already(){if(!X.from)return'';const f=D.aq.fmt,n=X.from.filter(t=>t===f).length;return n?`<div class="sub" role="status" style="margin-top:6px">${n===X.from.length?'Already '+f:n+(n===1?' file is':' files are')+' already '+f}</div>`:''}
function goneNote(){if(X.src||X.srcs||!P)return'';const clips=P.clips.some(c=>GONE.has(c.src));
 return sourcesOf(P).some(id=>GONE.has(id))?`<div class="card" role="alert"><b>File Missing</b><div class="sub">${clips?`Part of this export will be ${P.k==='audio'?'silent':'black'}.`:'Something used here was deleted, so it will be left out.'}</div></div>`:''}

/* ---------- Convert and Extract Audio ---------- */
const srcOf=id=>VID[id]?{n:VID[id].n,dur:VID[id].dur,ico:'video'}:{n:AUD[id].name,dur:AUD[id].dur,ico:'music'};
const fileCard=(n,dur,i='video')=>`<div class="row">${ico(i,26)}<span class="g"><b>${esc(n)}</b><span class="sub">${fmt(dur)}</span></span></div>`;
function convertSheet(id){const v=srcOf(id);X={k:'audio',src:id,dur:v.dur,title:'Convert',btn:'Convert',name:bare(v.n)+' (converted)',verb:'Converting',from:[typeOf(v.n)],file:fileCard(v.n,v.dur,v.ico)};exportSheet()}
function extractPage(id){const v=VID[id];X={k:'audio',src:id,dur:v.dur,title:'Extract Audio',btn:'Extract',name:bare(v.n)+' (extracted)',verb:'Extracting Audio',extract:true,file:fileCard(v.n,v.dur)};drawExtract()}
function drawExtract(){const mp3=D.xf==='MP3';
 X.html=`<h3>Extract Audio</h3><div class="lab">Format</div><select class="line" id="xf" aria-label="Format"><option value="M4A"${mp3?'':' selected'}>M4A (original sound)</option><option value="MP3"${mp3?' selected':''}>MP3</option></select><div class="row"><span class="g sub">Expected Size</span><b>${MB(X.dur*(mp3?D.aq.rate*125:24000))}</b></div>${timeRow()}<button class="btn" data-a="doExport">Extract</button>`;showOptions()}
document.addEventListener('change',e=>{if(e.target.id==='xf'){D.xf=e.target.value;save();drawExtract()}});
/* ---------- What the file name says was done ---------- */
function changes(){const c=P.clips,l=new Set();
 const srcs=new Set(c.filter(k=>k.src!=='sil').map(k=>k.src));if(srcs.size>1)l.add('joined');
 const full=k=>k.src==='sil'||k.still?0:(VID[k.src]||AUD[k.src])?.dur||0;
 for(const id of srcs){const used=c.filter(k=>k.src===id&&!k.still).reduce((a,k)=>a+k.out-k.in,0);if(used<full(c.find(k=>k.src===id))-.15)l.add('trimmed')}
 if(c.some(k=>k.fi||k.fo)||P.music&&P.music.touched)l.add('faded');
 if(c.some(k=>k.mute||k.vol===0))l.add('muted');else if(c.some(k=>k.vol!==undefined&&k.vol!==1)||P.vp||c.some(k=>k.ng))l.add('volume');
 if(c.some(k=>k.speed>1))l.add('sped up');if(c.some(k=>k.speed&&k.speed<1))l.add('slowed');
 if(c.some(k=>k.semi))l.add('pitch');if(c.some(k=>k.noise))l.add('cleaned');if(c.some(k=>k.rev))l.add('reversed');
 if(P.k==='video'){if(P.shape&&P.shape!=='orig'||c.some(k=>(k.z||1)!==1))l.add('resized');if(P.texts.length)l.add('text');if(P.music)l.add('music');if(P.wm)l.add('watermarked');
  for(const q of P.over||[])l.add({pip:'PIP',box:'covered',voice:'voiceover'}[q.type])}
 return[...l]}
const suffix=()=>{const l=changes();return l.length===1?l[0]:'edited'};

/* ---------- Grouped tools ---------- */
let menu=null,menuKey='';
const GROUPS={
 sound:[['vol','Volume','volume'],['even','Even Out','even'],['pitch','Pitch','pitch'],['tone','Tone','tone'],['noise','Noise','noise'],['balance','Balance','balance']],
 vaudio:[['music','Music','music'],['rec','Record','record'],['points','Volume Points','toPoints']],
 overlay:[['pip','PIP','pip'],['wm','Watermark','wm'],['cover','Cover','cover'],['colour','Background','bgc']]
};
function toolbar(){const key=(pick?.id||'')+(sel?'s':'')+(P.id||'');if(key!==menuKey){menu=null;menuKey=key}
 const a=P.k==='audio',bk=(to='desel')=>`<button class="back" data-a="${to}" aria-label="Back">${ico('back',20)}</button>`,up=bk('up');
 if(menu==='fade')return up+bar([['fin','Fade In','fadeK','fi'],['fout','Fade Out','fadeK','fo']]);
 if(menu==='points')return up+bar([['plus','Add Point','points'],...(P.vp?.length?[['bin','Remove All','clearPoints']]:[])]);
 if(sel){if(tool==='trim')return bk()+bar([['check','Apply Trim','keep']]);
  if(menu==='sound')return up+bar([['mute','Mute','silence'],['speed','Speed','speed'],...GROUPS.sound]);
  return bk()+bar([['bin','Delete','delSel'],['keep','Keep Only','keep'],['expsel','Export Part','expSel'],['play','Play Part','playSel'],...(a?[['copy','Copy','copy'],['repeat','Repeat','repeat'],['sliders','Sound','open','sound']]:[])])}
 if(pick){const t=pick.type;
  if(pick.id==='music')return bk()+bar([['vol','Volume','mVol'],['fin','Fade','open','fade'],['bin','Delete','mDel']]);
  if(t==='text')return bk()+bar([['edit','Edit Text','tEdit'],['size','Size','tSize'],['colour','Colour','tCol'],['font','Font','tFont'],['clock','Timing','tTime'],['bin','Delete','tDel']]);
  if(t==='pip')return bk()+bar([['size','Size','oSize','w'],['vol','Volume','oVol'],['clock','Timing','tTime'],['bin','Delete','oDel']]);
  if(t==='box')return bk()+bar([['size','Width','oSize','w'],['size','Height','oSize','h'],['shape','Round','oRound'],['colour','Colour','oCol'],['clock','Timing','tTime'],['bin','Delete','oDel']]);
  if(t==='voice')return bk()+bar([['vol','Volume','oVol'],['clock','Timing','tTime'],['bin','Delete','oDel']]);
  const c=clipP();
  if(menu==='sound')return up+bar([...(a?[]:[[c.mute?'vol':'mute',c.mute?'Unmute':'Mute','cMute']]),...(a?[['speed','Speed','speed']]:[]),...GROUPS.sound]);
  if(menu==='video')return up+bar([['speed','Speed','speed'],['crop','Zoom','zoomC'],['rotate','Rotate','rotate'],['mirror','Mirror','mirror'],['freeze','Freeze','freeze'],['reverse','Reverse','reverse'],['photo','Save Photo','still']]);
  if(menu==='more')return up+bar([['join','Duplicate','dup'],...(a?[['copy','Copy','copy']]:[]),['left','Move Left','move','-1'],['right','Move Right','move','1']]);
  return bk()+bar([['split','Split','split'],['trim','Trim','trim'],['fin','Fade','open','fade'],['sliders','Sound','open','sound'],...(a?[]:[['video','Video','open','video']]),['bin','Delete','cDel'],['more','More','open','more']])}
 if(a){
  if(menu==='sound')return up+bar([['vol','Volume','volume'],['speed','Speed','speed'],...GROUPS.sound.slice(1),['points','Volume Points','toPoints']]);
  if(menu==='add')return up+bar([['join','Join File','addA'],['rec','Record','record'],['silence','Add Silence','addSil'],['paste','Paste','paste']]);
  if(menu==='more')return up+bar([['gaps','Remove Gaps','gaps'],['xfade','Crossfade','xfade'],['marker','Markers','marks'],['parts','Split Files','parts']]);
  return bar([['select','Select','select'],['trim','Trim','trim'],['split','Split','split'],['fin','Fade','open','fade'],['sliders','Sound','open','sound'],['plus','Add','open','add'],['more','More','open','more']])}
 if(GROUPS[menu])return up+bar(GROUPS[menu]);
 return bar([['trim','Edit','editClip'],['music','Audio','open','vaudio'],['text','Text','tAdd'],['overlay','Overlay','open','overlay'],['shape','Resize','shape'],['select','Select','select'],['marker','Markers','marks']])}
const retool=()=>{$('.tools').innerHTML=toolbar();$('.tools').scrollLeft=0;paint()};
function fadeItems(top,h){if(sel||menu!=='fade')return[];const l=place();
 if(pick?.id==='music')return P.music?._y?[{o:P.music,a:0,b:musicEnd(),y:P.music._y+11,top:P.music._y,h:22}]:[];
 const one=l.find(o=>o.c.id===pick?.id);if(one)return[{o:one.c,a:one.a,b:one.b,y:top+10,top,h}];
 if(P.k!=='audio'||!l.length)return[];const f=l[0],z=l.at(-1);
 return[{o:f.c,a:f.a,b:f.b,y:top+10,top,h,keys:['fi']},{o:z.c,a:z.a,b:z.b,y:top+10,top,h,keys:['fo']}]}
/* ---------- Permissions: one page, like My Food Hub's ---------- */
const PERMS=[['mic','Microphone','Records your voice and voiceovers'],['note','Notifications','Shows progress and tells you when a file is ready'],['media','Photos and Videos','Uses your originals instead of copying them']];
const perms=()=>{try{return JSON.parse(N.perms())}catch(e){return{}}};
const permList=()=>{const p=perms();return`<div class="card list">${PERMS.map(([k,n,d])=>`<div class="row"><span class="g"><b>${n}</b><span class="sub">${d}</span></span>${p[k]?`<span class="al done">${ico('check',18)}Allowed</span>`:`<button class="al" data-a="allow" data-v="${k}">Allow ›</button>`}</div>`).join('')}</div>`};
const allOk=()=>{const p=perms();return PERMS.every(([k])=>p[k])};
V.hello=()=>({top:'',html:`<div class="shield"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z"/><path d="M8.6 12.2l2.4 2.4 4.4-4.6"/></svg></div><h1 style="white-space:normal;text-align:center;margin:16px 0 4px;font-size:22px">Clip It Needs a Few Permissions</h1><div class="sub center">Allow these once and you’re set.</div>${permList()}`,
 foot:allOk()?'<button class="btn" style="margin:0" data-a="helloDone">Done</button>':'<div class="two"><button class="btn o" style="margin:0" data-a="helloDone">Not Now</button><button class="btn" style="margin:0" data-a="allowAll">Allow All</button></div>'});
V.perms=()=>({top:head('Phone Permissions'),html:permList()+(allOk()?'':'<button class="btn" data-a="allowAll">Allow All</button>')});

/* ---------- Loading: every 1%, with a gliding bar ---------- */
const step=p=>Math.floor(p);
function updJob(){if(!job)return;if(job.state!=='run'){if(cur==='job')draw();lockDraw();return}const b=$('#jb'),p=$('#jp');if(b){b.style.width=job.p+'%';p.textContent=step(job.p)+'%'}lockDraw()}
function lockDraw(){const l=$('#lock');if(l.hidden||!job)return;const run=job.state==='run',key=job.state+step(job.p);if(l.dataset.k===key&&l.firstChild){const i=l.querySelector('.bar i');if(i)i.style.width=job.p+'%';return}l.dataset.k=key;
 l.innerHTML=`<div class="card" style="text-align:left"><div style="display:flex;gap:10px;align-items:center">${logo(28)}<b class="g">${job.state==='done'?'Your File Is Ready':job.state==='fail'?'Didn’t Save':job.verb}</b>${run?step(job.p)+'%':''}</div>${run?`<div class="bar"><i style="width:${job.p}%"></i></div>`:`<div class="sub">${job.state==='done'?'Tap to open '+esc(job.name):'Not enough storage.'}</div>`}<button class="btn" data-a="unlock">${job.state==='done'?'Open':'Unlock'}</button></div>`}
/* ---------- Actions ---------- */
Object.assign(A,{
 new:v=>{want=v;picked=[];go('pick')},
 pickC:v=>{picked=picked.includes(v)?picked.filter(x=>x!==v):[...picked,v];draw()},
  export:()=>{X={k:P.k,dur:total(),title:'Export',btn:'Export',name:`${P.name} (${suffix()})`,verb:'Saving'};exportSheet()},
   open:v=>{menu=v;retool()},
 up:()=>{menu=null;retool()},
 toPoints:()=>{menu='points';retool()},
 editClip:()=>{const o=clipAt(T)||place()[0];if(!o)return;pick={id:o.c.id,type:'clip'};sel=null;draw()},
 fadeK:k=>{if(pick?.id==='music')return fadeSheet(()=>P.music,[k]);A.fade(k)},
 fMenu:(k,b)=>{const o={sort:SORTS,type:TYPES,date:DATES,edit:EDITS()}[k];popup(b,Object.entries(o).map(([v,l])=>[null,k==='sort'&&v==='type'?'Type ›':l,v==='type'&&k==='sort'?'typeSort':'fSet',k+'|'+v,F[k]===v]))},
 typeSort:()=>typeMenu([]),
 typePick:v=>{const got=v.split(',');if(got.length<2)return typeMenu(got);F.order=[...got,...['audio','video','photo'].filter(k=>!got.includes(k))];F.sort='type';draw()},
 fSet:v=>{const[k,x]=v.split('|');F[k]=x;draw()},
 pRename:v=>{const p=D.projects.find(p=>p.id===v);ask('Name',p.name,n=>{if(n.trim())p.name=n.trim();save();draw()})},
 helloDone:()=>{D.hello=1;save();cur='home';hist=[];draw()}
});

/* ---------- How It Works: search every description ---------- */
const HELP=[['Convert','<b>Best for:</b> changing a file’s type, from a video or a sound file.<br>MP4 to MP3, MP4 to M4A, MP4 to WAV, MP4 to FLAC.<br>M4A to MP3, MP3 to M4A, MP3 to WAV, WAV to MP3, FLAC to MP3.<br>Pick several to convert them together.'],['Extract Audio','<b>Best for:</b> keeping a video’s sound exactly as it is.<br>MP4 to M4A (original sound), MP4 to MP3.'],['Edit Video','<b>Best for:</b> cutting, joining and changing videos.<br>MP4 and photos in, MP4 out.'],['Edit Audio','<b>Best for:</b> trimming, fading and joining sound.<br>Opens MP3, M4A, WAV and FLAC. Saves as MP3, M4A, WAV or FLAC.<br>Only changing the type? Use Convert.'],['Projects','<b>Best for:</b> carrying on with an edit. It appears here once you change something, and every change is saved as you go.'],['Saved Files','<b>Best for:</b> finding what you exported: MP4, MP3, M4A, WAV, FLAC and photos.<br>Tap to open. Press and hold for Share, Rename and Delete.'],['Audio','Drag to scroll. Tap Select, then drag the two round handles or tap a time to type it.'],['Video','Tap a clip, or Edit, for its tools. Drag text on the picture to move it.'],['Fades','Tap Fade, then drag the small dot inward, or tap Fade In or Fade Out to type a length.'],['Resize','Pick the new shape, then pinch and drag the picture. The video keeps its own shape.'],['Overlays','Drag text, watermark, PIP or cover on the picture. Pinch to resize.'],['Volume Points','Add points, then drag the pink dots up or down.'],['Even Out','Brings quiet and loud parts closer to the same loudness.'],['Markers','Flags on the timeline. With snapping on, the line and handles stick to them.'],['Text and Overlays','They stay with their clip when you move, trim or speed it up.'],['Trash','Items delete themselves after 30 days.'],['Saving','Always a new file. Your original is never changed.'],['Trim Handles','Tap a clip, then drag a white end. It snaps to the white line.'],['Moving Clips','Press and hold a clip, then drag it left or right. Undo takes back one move.'],['Missing Files','If an original was deleted, the project still opens. Its clip is black or silent.'],['Export Time','You see the expected time before exporting and the time it took after.'],['Trim Preview','While you drag a handle, the picture shows the cut and the clip shows its length.']];
let hq='';
const hCard=(a,b)=>`<h2>${a}</h2><div class="card">${b}</div>`;
function helpList(){const q=fold(hq.trim()),hit=(a,b)=>!q||fold(a+' '+b.replace(/<[^>]*>/g,' ')).includes(q),main=HELP.filter(([a,b])=>hit(a,b)),seen=new Set(main.map(m=>m[0]));
 const tools=q?Object.values(T_).filter(([,n,d])=>{if(seen.has(n)||!hit(n,d))return false;return seen.add(n)}).map(([,n,d])=>[n,d]):[];
 return[...main,...tools].map(([a,b])=>hCard(a,b)).join('')||'<p class="empty">Nothing matches.</p>'}
V.help=()=>({top:head('How It Works'),html:`<div class="search" style="flex:none;margin-bottom:6px">${ico('search',22)}<input id="hq" placeholder="Search" aria-label="Search How It Works" value="${esc(hq)}" autocomplete="off"></div><div id="hl">${helpList()}</div>`});
document.addEventListener('input',e=>{if(e.target.id==='hq'){hq=e.target.value;$('#hl').innerHTML=helpList()}});
