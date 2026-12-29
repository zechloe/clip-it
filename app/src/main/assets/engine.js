/* Joins the screens to the phone: real files in, real files out. "N" is the app underneath. */
const replies={};let replyN=0;
window.nativeReply=(k,v)=>{replies[k]?.(v);delete replies[k]};
const prepare=id=>new Promise(ok=>{const k='r'+(++replyN);replies[k]=ok;N.prepare(id,k)});
const meta=id=>{const s=N.media(id);return s?JSON.parse(s):null};

/* ---------- Loading a file into the screen ---------- */
const loading={};
function load(id){if(id==='sil')return Promise.resolve();return loading[id]||(loading[id]=load1(id).catch(e=>{delete loading[id];throw e}))}
const picture=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
async function load1(id){const m=meta(id);if(!m)throw new Error('gone');
 if(m.k==='photo'){const img=await picture('/pic/'+id);IMGS[id]=img;VID[id]={id,n:m.n,dur:3,res:Math.min(m.w,m.h),fps:30,img,real:1,photo:1};return}
 if(!await prepare(id))throw new Error('unreadable');
 if(m.hasA){const b=await(await fetch('/pcm/'+id)).arrayBuffer(),s=new Int16Array(b),d=new Float32Array(s.length);for(let i=0;i<s.length;i++)d[i]=s[i]/32768;
  AUD[id]={data:d,sr:32000,dur:d.length/32000,name:m.n}}
 if(m.k==='video'){const el=document.createElement('video');el.preload='auto';el.playsInline=true;el.muted=true;
  await new Promise((ok,no)=>{el.onloadeddata=ok;el.onerror=no;setTimeout(()=>no(new Error('slow')),20000);el.src='/m/'+id;el.load()});
  el.onseeked=()=>{if(!playing)paint()};el.onloadeddata=null;
  const v=VID[id]={id,n:m.n,dur:m.dur,res:Math.min(m.w,m.h),fps:m.fps||30,br:m.bytes?m.bytes*8/m.dur:0,el,real:1};
  picture('/thumb/'+id).then(i=>{v.thumb=i;paint()},()=>{});el.currentTime=Math.min(.05,m.dur/2)}}
const sourcesOf=p=>[...new Set([...p.clips.map(c=>c.src),p.music?.src,...(p.over||[]).map(q=>q.src),p.wm?.src].filter(x=>x&&x!=='sil'))];
function cantOpen(text){$('#toast').classList.remove('on');sheet(`<h3>Couldn’t Open This File</h3><p>${text}</p><button class="btn" data-a="shut">Close</button>`)}
let busyOpening=false;
const free=async()=>{while(busyOpening)await new Promise(r=>setTimeout(r,100))};
async function loadAll(ids){toast('Opening…');const e=$('#toast');clearTimeout(tt);try{for(const id of ids)await load(id)}finally{e.classList.remove('on')}}

/* ---------- Choosing files: the phone's own picker ---------- */
const modeOf=w=>['audio','addA','music'].includes(w)?'audio':w==='convert'?'av':['extract','pip'].includes(w)?'video':['wm','cover'].includes(w)?'image':'any';
const many=w=>['video','audio','addV','addA','convert'].includes(w);
chooser=mode=>{want=mode;N.pick(modeOf(mode),many(mode))};
A.phone=()=>N.pick(modeOf(want),many(want));
const bare=n=>n.replace(/\.\w+$/,'');
function home0_(){hist=[];cur='home';pick=sel=null}
window.nativePicked=async(list,failed)=>{const w=want;await free();
 if(!list.length){if(failed)cantOpen('Try an MP3, WAV, M4A, MP4 or photo.');return}
 let ok=list;
 if(['video','addV'].includes(w))ok=list.filter(m=>m.k!=='audio');
 if(['extract','pip'].includes(w))ok=list.filter(m=>m.k==='video');
 if(w==='convert')ok=list.filter(m=>m.k!=='photo');
 if(['wm','cover'].includes(w))ok=list.filter(m=>m.k==='photo');
 if(['audio','addA','music'].includes(w))ok=list.filter(m=>m.hasA);
 if(!ok.length)return cantOpen(w==='extract'?'Choose a video.':w==='convert'?'Choose a video or a sound file.':'That kind of file doesn’t fit here.');
 busyOpening=true;
 try{await loadAll(ok.map(m=>m.id));used(w,ok)}
 catch(e){console.log('open failed',e.message||e);cantOpen('“'+esc(ok[0].n)+'” couldn’t be read. Try an MP3, WAV, M4A, MP4 or photo.')}
 finally{busyOpening=false}
 if(failed)toast('Some files couldn’t be read')};
function used(w,l){const ids=l.map(m=>m.id),id=ids[0];
 if(w==='audio'){home0_();newAudio(ids,l[0].n,true)}
 else if(w==='video'){home0_();newVideo(ids,true);if(total()>600.5)toast('Videos up to 10 minutes work best')}
 else if(w==='addV')change(()=>{for(const i of ids)P.clips.push(vclip(i))});
 else if(w==='addA')change(()=>{for(const i of ids)P.clips.push({id:uid(),src:i,in:0,out:AUD[i].dur,vol:1})});
 else if(w==='music')change(()=>{P.music={src:id,n:bare(l[0].n),len:AUD[id].dur,vol:.6,fi:2,fo:2}});
 else if(w==='pip'){const v=VID[id];newOver({type:'pip',src:id,x:.72,y:.26,w:.4,vol:1,dur:v.dur})}
 else if(w==='convert'){const sound=l.filter(m=>m.hasA);if(!sound.length)return toast('No sound in that file');if(sound.length===1)return convertSheet(sound[0].id);picked=sound.map(m=>m.id);A.convertSel()}
 else if(w==='extract'){if(!l[0].hasA)return toast('No sound in that video');extractPage(id)}
 else if(w==='wm'){const before=wmStart||snap();wmStart=null;if(!P.wm)P.wm={pos:'br',size:.22,op:.6,count:3,x:.5,y:.5};P.wm.src=id;wmSheet(before)}
 else if(w==='cover'){const i=IMGS[id],k=Math.min(1,800/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);
  (P.meta||(P.meta={})).cover=c.toDataURL('image/jpeg',.9);keepProj();A.meta()}}
/* shared into Clip It from another app */
let sharedIn=[];
const askOpen=(l,opts)=>{sharedIn=l;sheet(`<h3>${l.length>1?l.length+' files':esc(l[0].n)}</h3>${opts.map(([v,n],i)=>`<button class="btn${i?' o':''}" data-a="shAs" data-v="${v}">${n}</button>`).join('')}`)};
window.nativeShared=async(list,failed)=>{await free();if(!list.length)return failed&&cantOpen('Try an MP3, WAV, M4A, MP4 or photo.');
 shut();popClose();stop();
 const a=list.filter(m=>m.k==='audio'),v=list.filter(m=>m.k!=='audio');
 if(a.length&&v.length){askOpen(list,[['mix','Edit Video'],['audio','Edit Audio'],['convert','Convert']]);if(failed)toast('Some files couldn’t be read');return}
 if(a.length){askOpen(a,[['audio','Edit Audio'],['convert','Convert']]);if(failed)toast('Some files couldn’t be read');return}
 const sound=v.some(m=>m.k==='video'&&m.hasA),opts=[['video','Edit Video']];
 if(sound)opts.push(['convert','Convert']);if(sound&&v.length===1)opts.push(['extract','Extract Audio']);
 askOpen(v,opts);if(opts.length===1)$('#sheet').insertAdjacentHTML('beforeend','<button class="btn o" data-a="shut">Cancel</button>');if(failed)toast('Some files couldn’t be read')};
A.shAs=async w=>{shut();if(w!=='mix'){want=w;return nativePicked(sharedIn,false)}
 const sound=sharedIn.filter(m=>m.k==='audio');want='video';await nativePicked(sharedIn,false);
 if(cur!=='edit'||P.k!=='video')return;
 try{await free();await loadAll([sound[0].id])}catch(e){return toast('Couldn’t add the sound')}
 want='music';used('music',[sound[0]]);if(sound.length>1)toast('Added the first sound as music')};

/* ---------- Opening a project again ---------- */
/* a deleted original gets a black or silent stand-in; the project keeps pointing at the original */
const GONE=new Set();
let blank=null;
function black(){if(!blank){blank=document.createElement('canvas');blank.width=640;blank.height=360;const x=blank.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,640,360)}return blank}
const forget=id=>{delete loading[id];delete VID[id];delete AUD[id];delete IMGS[id]};
function standIn(p,id){forget(id);GONE.add(id);sndCache.clear();
 const dur=Math.max(1,...p.clips.filter(c=>c.src===id).map(c=>c.out),p.music?.src===id?p.music.len:0,...(p.over||[]).filter(q=>q.src===id).map(q=>(q.skip||0)+q.b-q.a));
 const seen=p.k==='video'&&(p.clips.some(c=>c.src===id)||(p.over||[]).some(q=>q.src===id&&q.type==='pip'));
 if(seen)VID[id]={id,n:'File Missing',dur,res:0,fps:30,img:black(),thumb:black(),gone:1};
 if(!seen&&p.wm?.src!==id||p.music?.src===id)AUD[id]={data:new Float32Array(Math.ceil(dur*8000)),sr:8000,dur,gone:1}}
function sayMissing(){const n=P.clips.filter(c=>GONE.has(c.src)).length,audio=P.k==='audio';
 sheet(`<h3>File Missing</h3><p>${!n?'A file used here was deleted. It has been left out.':n===1?`One clip’s file was deleted. ${audio?'It is silent.':'It shows as black.'}`:`${n} clips use a deleted file. ${audio?'They are silent.':'They show as black.'}`}</p><button class="btn" data-a="shut">OK</button>`)}
A.openProj=async v=>{const p=D.projects.find(p=>p.id===v);if(!p||busyOpening)return;busyOpening=true;
 try{const here=[];for(const id of sourcesOf(p)){if(!meta(id))standIn(p,id);else{if(GONE.delete(id))forget(id);here.push(id)}}
  await loadAll(here);P=JSON.parse(JSON.stringify(p));open();if(sourcesOf(p).some(id=>GONE.has(id)))sayMissing()}
 catch(e){console.log('reopen failed',e.message||e);cantOpen('An original file couldn’t be read.')}finally{busyOpening=false}};

/* ---------- Watermark, song cover, any colour ---------- */
let wmStart=null;
A.wm=()=>{const before=snap();if(P.wm)return wmSheet(before);wmStart=before;want='wm';N.pick('image',false)};
A.wmPhone=()=>{want='wm';wmStart=wmBefore;N.pick('image',false)};
A.meta=()=>{const m=P?.meta||{};sheet(`<h3>Song Details</h3><div class="lab">Title</div><input class="line" id="mt" value="${esc(m.title||'')}" aria-label="Title"><div class="lab">Artist</div><input class="line" id="ma" value="${esc(m.artist||'')}" aria-label="Artist">${m.cover?`<div class="center"><img src="${m.cover}" alt="Cover" style="max-width:96px;max-height:96px;border-radius:8px;margin-top:8px"></div>`:''}<button class="btn o" data-a="coverPick">${m.cover?'Change Cover':'Choose Cover'}</button><button class="btn" id="ok">Done</button>`);
 const keep=()=>{const t=$('#mt').value,ar=$('#ma').value;if(t||ar||P.meta){P.meta={...P.meta,title:t,artist:ar};keepProj()}};
 $('#ok').onclick=()=>{keep();exportSheet()};
 A.coverPick=()=>{keep();want='cover';N.pick('image',false)}};
const hsl=(h,s,l)=>{const f=n=>{const k=(n+h/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return'#'+f(0)+f(8)+f(4)};
function toHsl(c){const[r,g,b]=[1,3,5].map(i=>parseInt(c.substr(i,2),16)/255),M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,d=M-m;let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));h=60*(M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4)}return[Math.round(h),Math.round(s*100),Math.round(l*100)]}
A.anyColour=v=>{const[act,cur_]=v.split(','),[h,s,l]=toHsl(cur_);
 sheet(`<h3>Any Colour</h3><div id="cs" style="height:54px;border-radius:12px;border:1px solid var(--edge);background:${cur_}"></div>${[['ch','Colour',h,359],['cz','Strength',s,100],['cl','Brightness',l,100]].map(([i,n,x,max])=>`<div class="lab">${n}</div><input type="range" id="${i}" min="0" max="${max}" value="${x}" aria-label="${n}">`).join('')}<button class="btn" id="ok">Done</button>`);
 let c=cur_;const go_=()=>{c=hsl(+$('#ch').value,$('#cz').value/100,$('#cl').value/100);$('#cs').style.background=c};
 for(const i of['ch','cz','cl'])$('#'+i).oninput=go_;$('#ok').onclick=()=>A[act](c)};

/* ---------- Sound preview, matching what gets saved ---------- */
function clipBuf(c){const a=AUD[c.src],sp=c.speed||1,r=Math.pow(2,(c.semi||0)/12),key=[c.src,c.in,c.out,sp,r,!!c.rev].join();let b=sndCache.get(key);
 if(!b){let d=a.data.subarray(c.in*a.sr|0,c.out*a.sr|0);if(c.rev)d=d.slice().reverse();d=resample(stretch(d,r/sp),r);b=ac().createBuffer(1,Math.max(1,d.length),a.sr);b.copyToChannel(new Float32Array(d),0);if(sndCache.size>30)sndCache.clear();sndCache.set(key,b)}return b}
const audible=o=>AUD[o.c.src]&&!AUD[o.c.src].gone&&!o.c.mute&&!o.c.still&&o.c.vol>0;
function play(from,to){stop();ac().resume();const L=total();if(!L)return;T=from??(T>=L-.05?0:T);stopAt=to??L;playing=true;c0=ac().currentTime+.05;t0=T;
 const list=place();
 list.forEach((o,i)=>{o.xo=list[i+1]?.x||0;const a=Math.max(o.a,T),b=Math.min(o.b,stopAt);if(b<=a||!audible(o))return;const s=ac().createBufferSource(),g=chain(o.c);s.buffer=clipBuf(o.c);ramped(g,c0+a-T,b-a,t=>o.c.vol*gainAt(o,a+t));s.connect(g);s.start(c0+a-T,a-o.a,b-a);nodes.push(s)});
 if(P.k==='video'){const m=P.music;if(m){const b=Math.min(stopAt,m.len);if(b>T)voiceNode(bufFor(m.src),c0,T,b-T,t=>m.vol*ramp(T+t,0,musicEnd(),m.fi,m.fo))}
  for(const q of P.over||[])if(AUD[q.src]){const a=Math.max(q.a,T),b=Math.min(q.b,stopAt);if(b>a)voiceNode(bufFor(q.src),c0+a-T,a-q.a+(q.skip||0),b-a,()=>q.vol??1)}}
 btnPlay();tick()}

/* ---------- Working out what to save ---------- */
const round=n=>Math.round(n*1000)/1000;
function envelope(len,fn){const n=Math.ceil(len/.02)+1,e=[];for(let i=0;i<n;i++)e.push(round(Math.max(0,fn(Math.min(len,i*.02)))));return e}
/* the part of a clip that falls between a and b, as times in its own file */
function slice(o,a,b){const c=o.c,sp=c.speed||1,lo=Math.max(o.a,a),hi=Math.min(o.b,b);if(hi-lo<.005)return null;
 const x=c.rev?{out:c.out-(lo-o.a)*sp,in:c.out-(hi-o.a)*sp}:{in:c.in+(lo-o.a)*sp,out:c.in+(hi-o.a)*sp};return{lo,hi,sp,...x}}
function audioPlan(a,b){const list=place(),tracks=[];
 list.forEach((o,i)=>{o.xo=list[i+1]?.x||0;const s=audible(o)&&slice(o,a,b);if(!s)return;const c=o.c;
  tracks.push({id:c.src,in:s.in,out:s.out,at:s.lo-a,len:s.hi-s.lo,speed:s.sp,semi:c.semi||0,rev:!!c.rev,bass:c.bass||0,treble:c.treble||0,noise:c.noise||0,pan:c.pan||0,mono:!!c.mono,env:envelope(s.hi-s.lo,d=>c.vol*gainAt(o,s.lo+d))})});
 if(P.k==='video'){const m=P.music,add=(id,from,to,skip,fn)=>{const lo=Math.max(from,a),hi=Math.min(to,b);if(hi-lo<.005||!AUD[id]||AUD[id].gone)return;tracks.push({id,in:lo-from+skip,out:hi-from+skip,at:lo-a,len:hi-lo,env:envelope(hi-lo,d=>fn(lo+d))})};
  if(m&&m.vol>0)add(m.src,0,Math.min(m.len,total()),0,t=>m.vol*ramp(t,0,musicEnd(),m.fi,m.fo));
  for(const q of P.over||[])if(q.src&&(q.vol??1)>0)add(q.src,q.a,q.b,q.skip||0,()=>q.vol??1)}
 return{dur:b-a,tracks}}
/* draws something at the saved size, on an otherwise see-through picture */
function layer(w,h,W,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),k=w/W;x.scale(k,k);draw(x,k);return c.toDataURL('image/png')}
function sizeFor(res){const[W,H]=frameSize(),k=res/Math.min(W,H);return{W,H,w:Math.round(W*k/2)*2,h:Math.round(H*k/2)*2}}
/* "Smaller File": the lowest rate that should still look good, never above what the videos already use */
const SMALL={480:1.2e6,720:2.5e6,1080:4e6,1440:7e6,2160:1.5e7};
function videoRate(res,fps){const f=fps===60?1.5:fps===24?.85:1;if(!D.small)return Math.round(VBR[res]*f);
 const own=P.clips.map(c=>VID[c.src]).filter(v=>v&&!v.photo&&!v.gone),known=own.length&&own.every(v=>v.br);
 return Math.round(Math.max(150000,Math.min(SMALL[res]*f,known?Math.max(...own.map(v=>v.br))-128000:Infinity)))}
function videoPlan(a,b,res,fps){const{W,H,w,h}=sizeFor(res),seg=[];
 for(const o of place()){const s=slice(o,a,b);if(!s)continue;const c=o.c;
  seg.push({id:c.src,gone:GONE.has(c.src),at:s.lo-a,len:s.hi-s.lo,in:s.in,out:s.out,speed:s.sp,rev:!!c.rev,still:!!c.still,stillAt:c.at||0,rot:c.rot||0,fx:!!c.fx,z:c.z||1,px:c.px||0,py:c.py||0,fi:Math.min(c.fi||0,o.b-o.a),fo:Math.min(c.fo||0,o.b-o.a),fa:o.a-a,fb:o.b-a})}
 const inside=q=>q.b>a+.005&&q.a<b-.005,over=(P.over||[]).filter(inside),layers=[],span=q=>({from:Math.max(0,q.a-a),to:Math.min(b,q.b)-a});
 for(const q of over)if(q.type==='box')layers.push({...span(q),png:layer(w,h,W,x=>drawBox(x,q,overBox(q,W,H)))});
 for(const t of P.texts.filter(inside))layers.push({...span(t),png:layer(w,h,W,(x,k)=>drawText(x,t,W,H,k))});
 if(P.wm&&IMGS[P.wm.src])layers.push({from:0,to:b-a,png:layer(w,h,W,x=>drawWm(x,W,H))});
 const pips=over.filter(q=>q.type==='pip'&&!GONE.has(q.src)).map(q=>({id:q.src,...span(q),skip:(q.skip||0)+Math.max(0,a-q.a),x:q.x,y:q.y,w:q.w}));
 return{w,h,fps,dur:b-a,bg:P.bg||'#000000',bitrate:videoRate(res,fps),max:D.small?Math.round((b-a)*(videoRate(res,fps)+192000)/8*1.2):0,seg,pips,layers,audio:audioPlan(a,b)}}

/* ---------- Saving ---------- */
A.convertSel=()=>{if(!picked.length)return;if(picked.length===1)return convertSheet(picked[0]);const ids=[...picked],l=ids.map(srcOf);X={k:'audio',srcs:ids,dur:l.reduce((a,v)=>a+v.dur,0),title:`Convert ${ids.length} Files`,btn:'Convert',name:ids.length+' files',verb:'Converting',names:l.map(v=>bare(v.n)+' (converted)'),from:l.map(v=>typeOf(v.n)),file:l.map(v=>fileCard(v.n,v.dur,v.ico)).join('')};exportSheet()};
A.partsMk=()=>{shut();const marks=(P.marks||[]).filter(m=>m>.2&&m<total()-.2);if(!marks.length)return toast('Add markers first');partsExport(marks.length+1,[0,...marks,total()])};
A.expSel=()=>{X={k:P.k,range:[sel.a,sel.b],dur:sel.b-sel.a,title:'Export Part',btn:'Export Part',name:P.name+' (part)',verb:'Saving'};exportSheet()};
function inUse(n,taken){return taken.has(n)||D.saved.some(f=>f.n===n)}
function freeName(n,taken){const dot=n.lastIndexOf('.');let m=n,i=2;while(inUse(m,taken))m=n.slice(0,dot)+' '+(i++)+n.slice(dot);taken.add(m);return m}
const wholeOf=id=>{const d=(VID[id]||AUD[id]).dur;return{dur:d,tracks:[{id,in:0,out:d,at:0,len:d,env:[1,1]}]}};
function buildSpec(){const a=X.k==='audio',mp3=X.extract&&D.xf==='MP3',asIs=X.extract&&!mp3,fmt_=mp3?'MP3':D.aq.fmt,ext=asIs?'m4a':a?fmt_.toLowerCase():'mp4',taken=new Set(),names=(X.names||[X.name]).map(n=>freeName(Store_clean(n)+'.'+ext,taken));
 const lossy=['MP3','M4A'].includes(fmt_),info=asIs?'M4A · '+fmt(X.dur):a?`${fmt_}${lossy?' '+D.aq.rate:''} · ${fmt(X.dur)}`:`${RN[X.res]} · ${X.fps} fps · ${fmt(X.dur)}`;
 let need=0;
 const outputs=names.map((name,i)=>{const o={name,kind:X.k,format:asIs?'EXTRACT':a?fmt_:'MP4',kbps:D.aq.rate};
  if(asIs){o.id=X.src;need=Math.max(need,X.dur*40000)}
  else if(a){const whole=X.srcs?X.srcs[i]:X.src;
   if(whole)o.plan=wholeOf(whole);
   else{const r=X.cuts?[X.cuts[i],X.cuts[i+1]]:X.range||[0,total()];o.plan=audioPlan(...r);if(P.meta&&fmt_!=='WAV'&&!X.names)o.meta=P.meta}
   need=Math.max(need,o.plan.dur*(fmt_==='WAV'?176400:fmt_==='FLAC'?150000:D.aq.rate*125)+o.plan.dur*530000)}
  else{const r=X.range||[0,total()];o.plan=videoPlan(r[0],r[1],X.res,X.fps);need=o.plan.dur*((o.plan.bitrate+192000)/8+530000)}
  return o});
 return{raw:guess(),cal:calKey(),verb:X.verb,name:names.length>1?names.length+' files':names[0],info,need:Math.round(need),outputs}}
const Store_clean=n=>n.replace(/[\\/:*?"<>|\x00-\x1f]/g,' ').trim()||'Clip';
let lastSpec=null,poll=null;
function startJob(spec){lastSpec=spec;job={verb:spec.verb,name:spec.name,info:spec.info,raw:spec.raw,cal:spec.cal,p:0,state:'run'};N.export(JSON.stringify(spec));go('job');watch()}
function watch(){clearInterval(poll);poll=setInterval(check,250)}
function collect(){let l=[];try{l=JSON.parse(N.finished())}catch(e){}if(!l.length)return;for(const f of l)if(!D.saved.some(s=>s.uri===f.uri))D.saved.unshift({id:uid(),n:f.n,uri:f.uri,k:f.k,info:f.info,when:f.when});save()}
function check(){const s=JSON.parse(N.job());collect();if(!job){clearInterval(poll);return}
 if(s.state==='run'){job.p=s.p||0;return updJob()}
 clearInterval(poll);N.jobForget();
 if(s.state==='done'){job.state='done';job.p=100;job.took=s.took||0;
  if(job.took>2&&job.raw>0){D.cal=D.cal||{};D.cal[job.cal]=clamp(((D.cal[job.cal]||1)+job.took/job.raw)/2,.05,30);save()}job.results=s.results;job.kind=s.results[0]?.k;job.name=s.results.length>1?s.results.length+' files':s.results[0]?.n||job.name;if(cur!=='job')toast('Your File Is Ready')}
 else if(s.state==='fail'){job.state='fail';job.msg=s.message;if(cur!=='job'){hist.push(cur);cur='job'}}
 else{job=null;return}
 updJob()}
A.doExport=()=>{const s=JSON.parse(N.job());if(s.state==='run')return toast('Still saving the last file');
 let spec;try{shut();spec=buildSpec()}catch(e){console.log('plan failed',e.stack||e);return toast('Couldn’t prepare this file')}startJob(spec)};
A.retry=()=>{while(['job'].includes(hist.at(-1)))hist.pop();cur=hist.pop()||'home';if(lastSpec)startJob(lastSpec);else draw()};
A.cancel=()=>{N.jobCancel();clearInterval(poll);const wait=setInterval(()=>{if(JSON.parse(N.job()).state!=='run'){clearInterval(wait);collect();N.jobForget()}},200);job=null;cur=hist.pop()||'home';if(cur==='job')cur='home';draw();toast('Cancelled')};
window.nativeShowJob=()=>{if(job&&cur!=='job'){shut();popClose();go('job')}};

/* ---------- Saved files, on the phone ---------- */
const fileOf=id=>D.saved.find(f=>f.id===id);
const cantFind=()=>toast('That file can’t be found');
A.openFile=id=>{shut();const f=fileOf(id);if(!f||!N.open(f.uri,f.n))cantFind()};
A.share=id=>{shut();const f=fileOf(id),l=f?[f]:job?.results||[];if(!l.length||!N.share(JSON.stringify(l.map(x=>x.uri)),l[0].n))cantFind()};
A.shareMany=ids=>{const l=ids.map(fileOf).filter(Boolean);if(!l.length||!N.share(JSON.stringify(l.map(x=>x.uri)),l[0].n))cantFind()};
A.jobOpen=()=>{const r=job?.results||[];if(r.length===1){if(!N.open(r[0].uri,r[0].n))cantFind();return}hist=[];cur='home';job=null;draw();go('saved')};
A.fRename=id=>{const f=fileOf(id),dot=f.n.lastIndexOf('.');ask('Name',f.n.slice(0,dot),n=>{const name=Store_clean(n)+f.n.slice(dot);if(!n.trim()||name===f.n)return;const got=N.rename(f.uri,name);if(!got)return toast('Couldn’t rename it');f.n=got;save();draw()})};
A.still=()=>{const res=Math.min(2160,VID[clipAt(T).c.src].res||1080),{W,H,w,h}=sizeFor(res),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.scale(w/W,h/H);drawFrame(x,W,H,false);
 const s=N.saveImage(freeName(Store_clean(P.name)+' (frame).jpg',new Set()),c.toDataURL('image/jpeg',.95));if(!s)return toast('Couldn’t save the photo');const f=JSON.parse(s);
 D.saved.unshift({id:uid(),n:f.n,uri:f.uri,k:'photo',info:'Photo at '+fmt(T,1),when:Date.now()});save();toast('Saved as a photo')};

/* ---------- Recording ---------- */
let recording=false;
A.record=()=>sheet(`<h3>${P.k==='video'?'Record a Voiceover':'Record'}</h3><div class="big" style="margin:6px 0" id="rt">0:00.0</div><button class="btn" id="rb" data-a="recGo">Start</button>`);
A.recGo=async()=>{if(!recording){if(!N.recStart()){N.ask('mic');return}recording=true;const from=Date.now();$('#rb').textContent='Stop';clearInterval(recT);recT=setInterval(()=>{const e=$('#rt');if(e)e.textContent=fmt((Date.now()-from)/1000,1)},100);return}
 recording=false;clearInterval(recT);const s=N.recStop(true);shut();if(!s)return toast('Nothing was recorded');const m=JSON.parse(s);
 try{await loadAll([m.id])}catch(e){return toast('Couldn’t read the recording')}
 if(P.k==='audio')change(()=>{P.clips.push({id:uid(),src:m.id,in:0,out:AUD[m.id].dur,vol:1})});else newOver({type:'voice',src:m.id,vol:1,dur:AUD[m.id].dur})};
const shut0=shut;
shut=()=>{if(recording){recording=false;clearInterval(recT);N.recStop(false)}shut0()};
A.shut=shut;
/* tapping outside a box or pressing Back: keeps a zoom or watermark change, and never throws away a recording */
const dismiss=()=>{if(recording)return toast('Press Stop first');if($('#zs'))return $('#ok').click();if($('#sheet [data-a=wmDone]'))return A.wmDone();shut()};
$('#shade').onclick=dismiss;

/* ---------- Permissions ---------- */
let asked=null;
A.allow=k=>{asked=k;N.ask(k)};
A.allowAll=()=>{asked='all';N.ask('all')};
window.nativePerms=fromAsk=>{const p=perms(),missing=asked&&(asked==='all'?!(p.mic&&p.note&&p.media):!p[asked]);
 /* Android stops showing its own question after a refusal, so the next tap opens the app's page */
 if(missing){D.refused=D.refused||{};if(!fromAsk||D.refused[asked])N.settings();D.refused[asked]=1;save()}
 asked=null;if(['hello','perms','settings'].includes(cur))draw()};

/* ---------- The phone's Back button, leaving and returning ---------- */
window.nativeBack=()=>{if(!$('#pop').hidden){popClose();return true}if(!$('#sheet').hidden){dismiss();if(!recording)draw();return true}
 if(SEL){endSel();return true}
 if(cur==='home'||cur==='hello')return false;
 if(cur==='job'&&job?.state==='run'){stop();hist=[];cur='home';draw();return true}
 if(cur==='edit'&&!pick&&!sel){if(menu){A.up();return true}A.leave();return true}
 A.back();return true};
window.nativePause=()=>{if(recording)A.recGo();stop();if(cur==='edit')paint()};
window.nativeResume=()=>{if(['hello','perms','settings'].includes(cur))draw();collect();if(job?.state==='run')check()};
addEventListener('resize',()=>{if(cur==='edit')paint()});

/* ---------- Start ---------- */
const look0=look;
look=()=>{look0();N.theme(BGS[D.look.bg][0])};
look();cur=D.hello?'home':'hello';collect();
{const s=JSON.parse(N.job());if(s.state==='run'){job={verb:s.verb,name:s.name,info:s.info,p:s.p||0,state:'run'};cur='job';hist=['home'];watch()}else if(s.state&&s.state!=='none')N.jobForget()}
emptyOld();draw();N.ready();
