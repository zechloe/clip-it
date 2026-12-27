/* Clip It: the screens and the editing. Files are read, saved and shared by the app underneath (engine.js). */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fmt=(t,d)=>{t=Math.max(0,t);const m=Math.floor(t/60),s=t-m*60;return m+':'+(d?s.toFixed(1).padStart(4,'0'):String(Math.floor(s)).padStart(2,'0'))};
const parseT=s=>{const p=String(s).trim().split(':').map(Number);if(p.some(isNaN)||!String(s).trim())return null;return p.reduce((a,b)=>a*60+b,0)};

/* ---------- Symbols ---------- */
const S24={
 /* Trip Planning */back:'<path d="M15 3.5L6.5 12l8.5 8.5"/>',chev:'<path d="M9 5l7 7-7 7"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',plus:'<path d="M12 5v14M5 12h14"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 /* My Food Hub */play:'<path fill="currentColor" stroke-width="1" d="M7.5 4.5v15l12-7.5z"/>',pause:'<path stroke-width="3.6" d="M8.5 5.5v13M15.5 5.5v13"/>',
 /* Hair History */trim:'<circle cx="6" cy="7" r="2.6"/><circle cx="6" cy="17" r="2.6"/><path d="M8.2 8.5 20 17M8.2 15.5 20 7"/>',
 /* Hair History */edit:'<path d="M4 20l1-4L16.5 4.5l3 3L8 19zM14.5 6.5l3 3"/>',
 /* new */size:'<path d="M3 8V5h11v3M8.5 5v14M6 19h5M14 14v-2h7v2M17.5 12v7"/>',colour:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="7.8" r="1.2" fill="currentColor"/><circle cx="8" cy="11" r="1.2" fill="currentColor"/><circle cx="16" cy="11" r="1.2" fill="currentColor"/><circle cx="9.5" cy="15.5" r="1.2" fill="currentColor"/>',font:'<path d="M2.5 18L7.5 6l5 12M4.4 13.8h6.2"/><circle cx="17.2" cy="14.8" r="3.2"/><path d="M20.4 11.6V18"/>',split:'<path d="M12 3v18M8 7H4v10h4M16 7h4v10h-4"/>',select:'<path d="M7 4H4v16h3M17 4h3v16h-3M9 12h6"/>',keep:'<rect x="7" y="6" width="10" height="12" rx="1.5"/><path d="M3 8v8M21 8v8" stroke-dasharray="2 2.6"/>',expsel:'<path d="M7 4H4v16h3M17 4h3v16h-3M12 16.6V7.4M8.8 10.6L12 7.4 15.2 10.6"/>',fin:'<path d="M3 19L21 5v14z"/>',fout:'<path d="M21 19L3 5v14z"/>',vol:'<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',mute:'<path d="M4 9v6h4l5 4V5L8 9zM16 9.5l5 5M21 9.5l-5 5"/>',music:'<circle cx="7" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path d="M10 18V6l10-2v12"/>',speed:'<path d="M4 17a8.5 8.5 0 1 1 16 0M12 14l4-5"/><circle cx="12" cy="14" r="1.3"/>',shape:'<rect x="3" y="6" width="11" height="12" rx="1.5"/><rect x="17" y="3" width="4" height="18" rx="1.5"/>',left:'<path d="M20 12H6M11 6l-6 6 6 6"/>',right:'<path d="M4 12h14M13 6l6 6-6 6"/>',zin:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.5 10.5h6M10.5 7.5v6"/>',zout:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.5 10.5h6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'
};
for(const k in PDF_SYM)S24[k]=PDF_SYM[k];
const ico=(k,s=24)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${S24[k]}</svg>`;
const ART={
 edita:'<path d="M14 42v16M26 30v40M74 32v36M86 44v12"/><path class="t" d="M38 18v64M50 34v32M62 24v52"/>',
 proj:'<path d="M10 26a6 6 0 0 1 6-6h22l8 9h38a6 6 0 0 1 6 6v43a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z"/>',
 saved:'<path d="M22 14h48l16 16v48a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z"/>'
};
const SUB=k=>TRACED[k].split('z').slice(0,-1).map(p=>p+'z');
const svgArt=(vb,body,cls='art traced')=>`<svg class="${cls}" width="64" height="64" viewBox="${vb}" aria-hidden="true">${body}</svg>`;
function art(k){
 if(k==='editv') return svgArt('-2 -2 104 104',`<path class="box" d="M60 77H7a5 5 0 0 1-5-5V20a5 5 0 0 1 5-5h73a5 5 0 0 1 5 5v23M2 29h83"/><path d="${SUB('editv').filter((p,i)=>i===3||i>=5).join('')}"/><path class="pen" style="stroke-width:1.21" transform="translate(47.4 34.1) scale(2.65)" d="M4 20l1-4L16.5 4.5l3 3L8 19zM14.5 6.5l3 3"/>`);
 if(k==='saved') /* floppy shape with a check */return svgArt('0 0 100 100',`<path class="box" d="M22 14h48l16 16v48a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z"/><path transform="translate(27 29) scale(.46)" d="${TRACED.check}"/>`);
 return TRACED[k]?svgArt('-2 -2 104 104',`<path d="${TRACED[k]}"/>`):svgArt('0 0 100 100',ART[k],'art')}
const RED='#FA0F00';
function logo(px){ /* clapperboard and note; no tile inside the app */
 return `<svg width="${px}" height="${px}" viewBox="-1 -1 102 102" role="img" aria-label="Logo"><path fill="#fff" d="${SUB('logo').slice(1).join('')}"/><path fill="${RED}" fill-rule="evenodd" d="${TRACED.logo}"/></svg>`;
}

/* ---------- Appearance: Trip Planning's ---------- */
const BGS={coal:['#131315','Charcoal'],berry:['#0f131a','Blueberry Black'],black:['#0d0d0d','Near Black']};
const CARDS={coal:['#202024','Slate'],berry:['#1a212d','Blueberry'],gray:['#262626','Gray']};
const MAINS={butter:['#e2cb8f','Butter'],cream:['#eadfcb','Cream'],stone:['#c9c6c1','Stone'],red:[RED,'Clip It Red']};
const ADDS={stone:['#c9c6c1','Stone'],blue:['#a3b6d0','Powder Blue'],cream:['#eadfcb','Cream'],red:[RED,'Clip It Red']};
/* background, cards, home buttons, main buttons, play and selected, accent */
const PALS={'Butter and Slate':['coal','coal','butter','butter','butter','stone'],'Blueberry and Cream':['berry','berry','cream','cream','cream','blue'],'Clip It Red':['coal','coal','red','stone','red','stone'],'Plain and Quiet':['black','gray','stone','stone','stone','cream']};
const LOOK=['bg','card','home','acc','pop','add'];
const SETS={bg:BGS,card:CARDS,home:MAINS,acc:MAINS,pop:MAINS,add:ADDS};
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.substr(i,2),16)*(1-t)+parseInt(b.substr(i,2),16)*t).toString(16).padStart(2,'0')).join('');
function look(){const l=D.look,bg=BGS[l.bg][0],card=CARDS[l.card][0],acc=MAINS[l.acc][0],add=ADDS[l.add][0],home=MAINS[l.home][0],pop=MAINS[l.pop][0],w='#ffffff',dark=mix(bg,'#000000',.2),tint=acc===RED?MAINS.stone[0]:acc;
 const P={bg,card,acc,add,home,pop,onhome:home===RED?w:dark,onpop:pop===RED?w:dark,on:acc===RED?w:dark,onadd:add===RED?w:dark,well:mix(card,w,.06),soft:mix(card,w,.13),line:mix(card,w,.14),edge:mix(card,w,.33),sub:mix(mix(w,tint,.3),card,.34),tan:mix(add,w,.12),ink:mix(w,tint,.12)};
 for(const k in P)document.documentElement.style.setProperty('--'+k,P[k]);}
const palNow=()=>Object.entries(PALS).find(([,p])=>p.join()===LOOK.map(k=>D.look[k]).join())?.[0]||'My Own Mix';

/* ---------- Saved data ---------- */
const fresh=()=>({look:{bg:'coal',card:'coal',home:'red',acc:'stone',pop:'red',add:'stone'},projects:[],trash:[],saved:[],vq:{res:1080,fps:30},aq:{fmt:'MP3',rate:320}});
let D=fresh();try{const s=JSON.parse(N.load());if(s&&s.look)D=s}catch(e){}
const save=()=>{D.trash.forEach(t=>t.trashed||=Date.now());N.save(JSON.stringify(D))};
/* red only on the home buttons, play and selected items */
if(!D.look.home){const a=D.look.acc;D.look={...D.look,home:a,pop:a,acc:a==='red'?'stone':a};save()}
const TEST={fail:false,empty:false};

/* ---------- Media ---------- */
let AC=null;const ac=()=>AC||(AC=new (window.AudioContext||window.webkitAudioContext)());
const AUD={},VID={};
function bufFor(id){const a=AUD[id];if(!a.buf){a.buf=ac().createBuffer(1,a.data.length,a.sr);a.buf.copyToChannel(a.data,0)}return a.buf}
function peak(id,t0,t1){const a=AUD[id],i0=Math.floor(t0*a.sr),i1=Math.min(a.data.length,Math.ceil(t1*a.sr)),step=Math.max(1,Math.floor((i1-i0)/60));let m=0;for(let i=i0;i<i1;i+=step){const v=Math.abs(a.data[i]);if(v>m)m=v}return m}

/* ---------- Project model ---------- */
let P=null,U=[],Rd=[],T=0,playing=false,sel=null,pick=null,pps=30,nodes=[],t0=0,c0=0,raf=0,tool=null;
const clipLen=c=>(c.out-c.in)/(c.speed||1);
function place(){let t=0,prev=0;return P.clips.map((c,i)=>{const len=clipLen(c),x=i&&P.k==='audio'?Math.min(P.xf||0,prev/2,len/2):0,o={c,a:t-x,b:t-x+len,x};t=o.b;prev=len;return o})}
const total=()=>P.clips.length?place().at(-1).b:0;
const clipAt=t=>place().find(o=>t<o.b-1e-6)||place().slice(-1)[0];
const snap=()=>JSON.stringify(P);
function change(fn){stop();U.push(snap());if(U.length>60)U.shift();Rd=[];const tied=anchors();fn();reanchor(tied);keepInside();T=clamp(T,0,total());if(sel&&(sel.a>=total()||sel.b>total()))sel=null;keepProj();draw()}
function keepInside(){const L=total();for(const q of[...P.texts,...(P.over||[])]){if(q.a>L-.1)q.a=Math.max(0,L-3);q.b=Math.min(q.b,L)}if(P.marks)P.marks=P.marks.filter(m=>m<=L);if(P.vp)for(const p of P.vp)p.t=Math.min(p.t,L)}
function undo(from,to){if(!from.length)return;stop();to.push(snap());P=JSON.parse(from.pop());pick=null;sel=null;T=clamp(T,0,total());keepProj();draw()}
function keepProj(){P.when=Date.now();const i=D.projects.findIndex(p=>p.id===P.id);if(i<0)D.projects.unshift(P);else D.projects[i]=P;save()}
function newAudio(src,name,real){P={id:uid(),k:'audio',name:name.replace(/\.\w+$/,''),real,clips:[{id:uid(),src,in:0,out:AUD[src].dur,vol:1}],texts:[],shape:'',music:null};open()}
function newVideo(ids,real){P={id:uid(),k:'video',name:VID[ids[0]].n.replace(/\.\w+$/,''),real,clips:ids.map(vclip),texts:[],music:null,shape:'orig'};open()}
const vclip=id=>({id:uid(),src:id,in:0,out:VID[id].dur,vol:1,mute:false,speed:1,rot:0,crop:1});
function open(){if(P.fi){P.clips[0].fi=P.fi}if(P.fo){P.clips[P.clips.length-1].fo=P.fo}delete P.fi;delete P.fo;U=[];Rd=[];T=0;sel=null;pick=null;tool=null;pps=P.k==='audio'?30:34;keepProj();go('edit')}
/* cut a timeline range: returns [inside, outside] */
function cutAt(t){const o=place().find(o=>t>o.a+.05&&t<o.b-.05);if(!o)return;const c=o.c,m=c.in+(t-o.a)*(c.speed||1),i=P.clips.indexOf(c);if(c.rev){const k=c.out-(t-o.a)*(c.speed||1);P.clips.splice(i,1,{...c,in:k,fo:0},{...c,id:uid(),out:k,fi:0});return}
 P.clips.splice(i,1,{...c,out:m,fo:0},{...c,id:uid(),in:m,fi:0})}
function inRange(r){cutAt(r.a);cutAt(r.b);return place().filter(o=>(o.a+o.b)/2>r.a&&(o.a+o.b)/2<r.b).map(o=>o.c)}

/* ---------- Playback ---------- */
function stop(){playing=false;cancelAnimationFrame(raf);nodes.forEach(n=>{try{n.stop()}catch(e){}});nodes=[];for(const k in VID)VID[k].el?.pause();btnPlay()}
const ramp=(t,a,b,fi,fo)=>{fi=Math.min(fi||0,b-a);fo=Math.min(fo||0,b-a);let g=1;if(fi&&t<a+fi)g*=(t-a)/fi;if(fo&&t>b-fo)g*=(b-t)/fo;return clamp(g,0,1)};
const vpAt=t=>{const l=P.vp;if(!l?.length)return 1;if(t<=l[0].t)return l[0].v;for(let i=1;i<l.length;i++)if(t<=l[i].t){const a=l[i-1],b=l[i];return a.v+(b.v-a.v)*(t-a.t)/(b.t-a.t||1)}return l.at(-1).v};
const gainAt=(o,t)=>ramp(t,o.a,o.b,o.c.fi,o.c.fo)*(o.x?ramp(t,o.a,o.b,o.x,0):1)*ramp(t,o.a,o.b,0,o.xo||0)*vpAt(t)*(o.c.ng||1);
const musicEnd=()=>Math.min(P.music.len,total());
function sound(buf,when,off,dur,vol,a,speed,o){const c=ac(),s=c.createBufferSource(),g=c.createGain();s.buffer=buf;s.playbackRate.value=speed||1;
 const L=total();for(let i=0;i<=100;i++){const t=a+dur*i/100;g.gain.linearRampToValueAtTime(Math.max(0,vol*gainAt(o,t)),when+dur*i/100)}
 s.connect(g).connect(c.destination);s.start(when,off,dur*(speed||1));nodes.push(s)}
let stopAt=0;
function play(from,to){stop();ac().resume();const L=total();if(!L)return;T=from??(T>=L-.05?0:T);stopAt=to??L;playing=true;c0=ac().currentTime+.05;t0=T;
 if(P.k==='audio')for(const o of place()){const a=Math.max(o.a,T),b=Math.min(o.b,stopAt);if(b>a)sound(bufFor(o.c.src),c0+a-T,o.c.in+(a-o.a),b-a,o.c.vol,a,1,o)}
 if(P.k==='video'&&P.music){const b=Math.min(stopAt,P.music.len);if(b>T){const s=ac().createBufferSource(),g=ac().createGain(),m=P.music,v=t=>m.vol*ramp(t,0,musicEnd(),m.fi,m.fo);s.buffer=bufFor(m.src);for(let i=0;i<=100;i++){const t=T+(b-T)*i/100;g.gain.linearRampToValueAtTime(v(t),c0+t-T)}s.connect(g).connect(ac().destination);s.start(c0,T,b-T);nodes.push(s)}}
 btnPlay();tick()}
function tick(){if(!playing)return;T=Math.max(t0,t0+ac().currentTime-c0);if(T>=stopAt){T=stopAt;stop();paint();return}paint();raf=requestAnimationFrame(tick)}
function btnPlay(){const b=$('#pp');if(b){b.innerHTML=ico(playing?'pause':'play',26);b.setAttribute('aria-label',playing?'Pause':'Play')}}

/* ---------- Painting ---------- */
const css=k=>getComputedStyle(document.documentElement).getPropertyValue('--'+k).trim();
function fit(cv){const r=cv.getBoundingClientRect(),d=devicePixelRatio||1;if(cv.width!==Math.round(r.width*d)||cv.height!==Math.round(r.height*d)){cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d)}const x=cv.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,r.width,r.height);return[x,r.width,r.height]}
function scene(x,v,t,w,h){ /* made-up footage */
 const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,`hsl(${v.hue} 45% 42%)`);g.addColorStop(1,`hsl(${v.hue+30} 40% 18%)`);x.fillStyle=g;x.fillRect(0,0,w,h);
 x.fillStyle=`hsl(${v.hue+40} 60% 75%)`;x.beginPath();x.arc(w*(.15+.7*(t/v.dur)),h*.3,h*.11,0,7);x.fill();
 x.fillStyle=`hsl(${v.hue+60} 35% 12%)`;x.beginPath();x.moveTo(0,h);x.lineTo(w*.3,h*.55);x.lineTo(w*.55,h*.8);x.lineTo(w*.75,h*.6);x.lineTo(w,h*.82);x.lineTo(w,h);x.fill()}
function frameSize(){return{'16:9':[640,360],'9:16':[360,640],'1:1':[480,480]}[P.shape]}
const FONTS={Classic:'sans-serif',Serif:'serif',Mono:'monospace',Script:'cursive',Narrow:"'Arial Narrow',sans-serif-condensed,sans-serif"};
function paintPrev(){const cv=$('#cv');if(!cv)return;const [W,H]=frameSize(),box=$('#prev').getBoundingClientRect(),k=Math.min(box.width/W,box.height/H);cv.style.width=W*k+'px';cv.style.height=H*k+'px';cv.width=W;cv.height=H;const x=cv.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,W,H);
 const o=clipAt(T);if(o){const c=o.c,v=VID[c.src],local=c.in+(T-o.a)*c.speed;x.save();x.translate(W/2,H/2);x.rotate(c.rot*Math.PI/180);x.scale(c.crop,c.crop);
  const turned=c.rot%180!==0;
  if(v.el){const el=v.el,vw=el.videoWidth||16,vh=el.videoHeight||9,s=turned?Math.min(W/vh,H/vw):Math.min(W/vw,H/vh);
   el.muted=c.mute;el.volume=clamp(c.vol*gainAt(o,T),0,1);el.playbackRate=c.speed;
   if(playing){if(el.paused){el.currentTime=local;el.play().catch(()=>{})}else if(Math.abs(el.currentTime-local)>.35)el.currentTime=local}else if(Math.abs(el.currentTime-local)>.05&&!el.seeking)el.currentTime=local;
   x.drawImage(el,-vw*s/2,-vh*s/2,vw*s,vh*s)}
  else if(v.img){const s=Math.min(W/v.img.width,H/v.img.height);x.drawImage(v.img,-v.img.width*s/2,-v.img.height*s/2,v.img.width*s,v.img.height*s)}
  else{const s=turned?Math.min(W/360,H/640):Math.max(W/640,H/360)*(P.shape==='9:16'?.5625:1);x.scale(s,s);x.translate(-320,-180);x.beginPath();x.rect(0,0,640,360);x.clip();scene(x,v,v.photo?v.dur/2:local,640,360)}
  x.restore();const g=gainAt(o,T);if(g<1){x.fillStyle=`rgba(0,0,0,${1-g})`;x.fillRect(0,0,W,H)}for(const k2 in VID)if(k2!==c.src)VID[k2].el?.pause()}
 for(const t of P.texts)if(T>=t.a-.01&&T<=t.b){x.font=`700 ${t.size}px ${FONTS[t.font]}`;x.textAlign='center';x.textBaseline='middle';x.fillStyle=t.col;x.shadowColor='#000b';x.shadowBlur=6;x.fillText(t.s,t.x*W,t.y*H);x.shadowBlur=0;if(pick?.id===t.id){const m=x.measureText(t.s).width;x.strokeStyle=css('acc');x.lineWidth=2;x.setLineDash([7,5]);x.strokeRect(t.x*W-m/2-10,t.y*H-t.size*.7,m+20,t.size*1.4);x.setLineDash([])}}}
const RULE=20;
function paintTL(){const cv=$('#tl');if(!cv)return;const [x,W,H]=fit(cv),mid=W/2,X=t=>mid+(t-T)*pps,L=total(),acc=css('acc'),ink=css('ink'),sub=css('sub'),well=css('well'),add=css('add');
 x.font='11px system-ui';x.textAlign='center';x.fillStyle=sub;const step=pps>60?1:pps>20?5:pps>8?10:30;
 for(let t=Math.max(0,Math.floor((T-mid/pps)/step)*step);t<=Math.min(L,T+mid/pps);t+=step)x.fillText(fmt(t),X(t),13);
 const audio=P.k==='audio',top=audio?RULE+4:RULE+4,h=audio?H-top-8:52;
 for(const o of place()){const a=X(o.a),b=X(o.b);if(b<0||a>W)continue;x.save();x.beginPath();x.roundRect(a+1,top,Math.max(2,b-a-2),h,8);x.clip();x.fillStyle=well;x.fillRect(a,top,b-a,h);
  if(audio){x.fillStyle=ink;for(let px=Math.max(0,Math.floor(a/4)*4);px<Math.min(W,b);px+=4){const t=T+(px-mid)/pps;if(t<o.a||t>=o.b)continue;const sp=o.c.speed||1,s=o.c.in+(t-o.a)*sp,amp=clamp(peak(o.c.src,s,s+4/pps*sp)*o.c.vol*gainAt(o,t)*2.2,0,1),bh=Math.max(2,amp*(h-10));x.fillRect(px,top+h/2-bh/2,2.5,bh)}}
  else{const v=VID[o.c.src],tw=78;for(let px=a;px<b;px+=tw){if(px+tw<0||px>W)continue;x.save();x.beginPath();x.rect(px,top,tw-1,h);x.clip();x.translate(px,top);if(v.thumb)x.drawImage(v.thumb,0,0,tw,h);else if(v.img)x.drawImage(v.img,0,0,tw,h);else{x.fillStyle=css('soft');x.fillRect(0,0,tw,h)}x.restore()}
   const tag=tagOf(o.c);if(tag){x.fillStyle='#000a';x.fillRect(Math.max(a,0)+4,top+4,x.measureText(tag).width+10,16);x.fillStyle='#fff';x.textAlign='left';x.fillText(tag,Math.max(a,0)+9,top+16)}}
  if(audio){const tg=tagOf(o.c);if(tg){x.font='11px system-ui';x.fillStyle='#000c';x.fillRect(Math.max(a,0)+4,top+h-22,x.measureText(tg).width+10,16);x.fillStyle='#fff';x.textAlign='left';x.fillText(tg,Math.max(a,0)+9,top+h-10)}}
  x.restore();if(pick?.id===o.c.id){x.strokeStyle=acc;x.lineWidth=2.5;x.beginPath();x.roundRect(a+1,top,b-a-2,h,8);x.stroke()}}
 if(!audio){let y=top+h+6;for(const t of P.texts){const a=X(t.a),w=Math.max(14,(t.b-t.a)*pps);x.fillStyle=pick?.id===t.id?acc:css('soft');x.beginPath();x.roundRect(a,y,w,22,6);x.fill();x.save();x.clip();x.fillStyle=pick?.id===t.id?css('on'):ink;x.textAlign='left';x.fillText(t.s,a+6,y+15);x.restore();t._y=y;y+=26}
  for(const q of P.over||[]){const a=X(q.a),w=Math.max(14,(q.b-q.a)*pps),on=pick?.id===q.id;x.fillStyle=on?acc:css('soft');x.beginPath();x.roundRect(a,y,w,22,6);x.fill();x.save();x.clip();x.fillStyle=on?css('on'):ink;x.textAlign='left';x.fillText({pip:'PIP',box:'Cover',voice:'Voice'}[q.type],a+6,y+15);x.restore();q._y=y;y+=26}
  if(P.music){const a=X(0),w=Math.min(L,P.music.len)*pps;x.fillStyle=pick?.id==='music'?acc:add;x.globalAlpha=pick?.id==='music'?1:.55;x.beginPath();x.roundRect(a,y,w,22,6);x.fill();x.globalAlpha=1;x.fillStyle=css('onadd');x.textAlign='left';x.fillText('♪ '+P.music.n,Math.max(a,0)+6,y+15);P.music._y=y}}
 if(sel){const a=X(sel.a),b=X(sel.b);x.fillStyle=acc;x.globalAlpha=.24;x.fillRect(a,top,b-a,h);x.globalAlpha=1;x.fillRect(a-2,top-4,4,h+8);x.fillRect(b-2,top-4,4,h+8);for(const p of[a,b]){x.beginPath();x.arc(p,top+h/2,11,0,7);x.fill()}}
 drawFades(x,X,top,h);drawExtras(x,X,top,h);
 x.fillStyle='#fff';x.fillRect(mid-1,RULE-2,2,H-RULE)}
/* drag dots for fade in and fade out */
function fadeItems(top,h){if(sel)return[];const l=[];
 for(const o of place())if(pick?.id===o.c.id||(P.k==='audio'&&!pick&&(o.b-o.a)*pps>=70))l.push({o:o.c,a:o.a,b:o.b,y:top+10,top,h});
 if(P.k==='video'&&P.music&&pick?.id==='music'&&P.music._y)l.push({o:P.music,a:0,b:musicEnd(),y:P.music._y+11,top:P.music._y,h:22});return l}
let dots=[];
function drawFades(x,X,top,h){dots=[];const col=css('add');
 const shown=place().map(o=>({o:o.c,a:o.a,b:o.b,top,h}));if(P.k==='video'&&P.music)shown.push({o:P.music,a:0,b:musicEnd(),top:P.music._y,h:22});
 x.strokeStyle=col;x.lineWidth=2;
 for(const f of shown){const len=f.b-f.a,fi=Math.min(f.o.fi||0,len),fo=Math.min(f.o.fo||0,len);x.beginPath();if(fi){x.moveTo(X(f.a),f.top+f.h);x.lineTo(X(f.a+fi),f.top)}if(fo){x.moveTo(X(f.b-fo),f.top);x.lineTo(X(f.b),f.top+f.h)}x.stroke()}
 for(const f of fadeItems(top,h)){const len=f.b-f.a;for(const k of f.keys||['fi','fo']){const v=Math.min(f.o[k]||0,len),t=k==='fi'?f.a+v:f.b-v,px=clamp(X(t),X(f.a)+9,Math.max(X(f.a)+9,X(f.b)-9));
   dots.push({o:f.o,k,a:f.a,b:f.b,x:px,y:f.y});x.fillStyle=col;x.beginPath();x.arc(px,f.y,8,0,7);x.fill();x.strokeStyle='#000';x.stroke();x.strokeStyle=col;
   if(drag?.fade&&drag.fade.o===f.o&&drag.fade.k===k){const tx=(k==='fi'?'Fade In ':'Fade Out ')+v.toFixed(1)+' sec';x.font='bold 12px system-ui';const w=x.measureText(tx).width+14,lx=clamp(px-w/2,4,x.canvas.clientWidth-w-4),ly=f.y+14;x.fillStyle='#fff';x.beginPath();x.roundRect(lx,ly,w,22,6);x.fill();x.fillStyle='#000';x.textAlign='left';x.fillText(tx,lx+7,ly+15);x.font='11px system-ui'}}}}
function fadeSheet(get,keys){const o=get(),lab={fi:'Fade In',fo:'Fade Out'};sheet(`<h3>${keys.length>1?'Fade':lab[keys[0]]}</h3>${keys.map(k=>`<div class="lab">${lab[k]} (seconds)</div><input class="line" id="${k}" inputmode="decimal" value="${+(o[k]||0).toFixed(1)}" aria-label="${lab[k]}">`).join('')}<button class="btn" id="ok">Done</button>`);
 $('#ok').onclick=()=>{const v=keys.map(k=>+$('#'+k).value.replace(',','.'));if(v.some(n=>!(n>=0)))return toast('Check the numbers');shut();change(()=>{const t=get();keys.forEach((k,i)=>t[k]=v[i])})}}
function paint(){if(!P||cur!=='edit')return;if(P.k==='video')paintPrev();paintTL();const tm=$('#time');if(tm)tm.textContent=fmt(T,1)+' / '+fmt(total(),1)}

/* ---------- Screens ---------- */
let cur='home',hist=[],Q='';
function go(v){stop();if(cur!==v)hist.push(cur);cur=v;draw()}
function back(){stop();if(cur==='edit'&&(pick||sel)){pick=null;sel=null;return draw()}cur=hist.pop()||'home';if(cur==='edit'||cur==='job')cur='home';draw()}
const head=(title,right='')=>`<button class="ib" data-a="back" aria-label="Back">${ico('back')}</button><h1>${esc(title)}</h1>${right}`;
const rows=l=>`<div class="card list">${l}</div>`;
const row=(t,s,a,v,i)=>`<button class="row" data-a="${a}" data-v="${v??''}">${i?ico(i,26):''}<span class="g"><b>${esc(t)}</b>${s?`<span class="sub">${esc(s)}</span>`:''}</span>${ico('chev',18)}</button>`;
const TILES=[['Convert','convert','new','convert'],['Extract Audio','extract','new','extract'],['Edit Video','editv','new','video'],['Edit Audio','edita','new','audio'],['Projects','proj','go','projects'],['Saved Files','saved','go','saved']];
function homeRes(){const q=Q.toLowerCase().replace(/[^a-z0-9]/g,'');
 if(!q)return`<div class="hub">${TILES.map(([l,k,a,v])=>`<button class="${v==='convert'?'main':''}" data-a="${a}" data-v="${v}">${art(k)}<span>${l}</span></button>`).join('')}</div>`;
 const hit=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'').includes(q);
 const r=[...(TEST.empty?[]:D.projects).filter(p=>hit(p.name)).map(p=>row(p.name,'Project','openProj',p.id)),...(TEST.empty?[]:D.saved).filter(f=>hit(f.n)).map(f=>row(f.n,'Saved File','openFile',f.id)),...TILES.filter(t=>hit(t[0])).map(t=>row(t[0],'',t[2],t[3]))];
 return r.length?rows(r.join('')):'<p class="empty">Nothing matches.</p>'}
const V={
 home:()=>({top:`<span class="ib">${logo(38)}</span><h1 style="font-size:19px">Clip It</h1><button class="ib" data-a="go" data-v="settings" aria-label="Settings">${ico('gear',26)}</button>`,html:`<div class="search">${ico('search',22)}<input id="q" placeholder="Search Everything" value="${esc(Q)}" autocomplete="off"></div><div id="res">${homeRes()}</div>`}),
 projects:()=>{const l=TEST.empty?[]:D.projects;return{top:head('Projects'),html:l.length?l.map(p=>`<div class="card list"><div class="row">${ico(p.k==='audio'?'music':'photo',26)}<button class="g" data-a="openProj" data-v="${p.id}"><b>${esc(p.name)}</b><span class="sub">${p.k==='audio'?'Audio':'Video'} · Unfinished</span></button><button class="ib" data-a="delProj" data-v="${p.id}" aria-label="Delete">${ico('bin')}</button></div></div>`).join(''):'<p class="empty">No unfinished projects.</p>'}},
 saved:()=>{const l=TEST.empty?[]:D.saved;return{top:head('Saved Files'),html:l.length?rows(l.map(f=>row(f.n,f.info,'file',f.id,f.k==='audio'?'music':'photo')).join('')):'<p class="empty">No saved files yet.</p>'}},
 settings:()=>({top:head('Settings'),html:`<h2 style="margin-top:4px">App</h2>${rows(row('Appearance',palNow(),'go','look')+row('Phone Permissions','','go','perms'))}${rows(row('Trash',D.trash.length+(D.trash.length===1?' item':' items'),'go','trash'))}<h2>Help</h2>${rows(row('How It Works','','go','help'))}<div class="ver">Clip It 1.0.0</div>`}),
 look:()=>({top:head('Appearance'),html:`<h2 style="margin-top:4px">Palettes</h2><div class="pals">${Object.entries(PALS).map(([n,p])=>`<button class="${n===palNow()?'on':''}" style="background:${BGS[p[0]][0]}" data-a="pal" data-v="${n}"><span style="background:${CARDS[p[1]][0]}">${n}</span><i style="background:${MAINS[p[2]][0]}"></i><i style="background:${MAINS[p[3]][0]}"></i><i style="background:${ADDS[p[5]][0]}"></i></button>`).join('')}</div>${[['Background','bg'],['Cards','card'],['Home Buttons','home'],['Main Buttons','acc'],['Play and Selected','pop'],['Accent Buttons','add']].map(([t,k])=>{const c=SETS[k][D.look[k]];return`<div class="card"><b>${t}</b><div class="pk"><button class="ib" data-a="lk" data-v="${k},-1" aria-label="Previous">${ico('back',20)}</button><div class="sq" style="background:${c[0]}"></div><button class="ib" data-a="lk" data-v="${k},1" aria-label="Next">${ico('chev',20)}</button></div><div class="sub center">${c[1]}</div></div>`}).join('')}`}),
 help:()=>({top:head('How It Works'),html:[['Audio','Drag to scroll. Tap Select, then drag the two round handles or tap a time to type it.'],['Video','Tap a clip for its tools. Drag text on the picture to move it.'],['Convert','Turns a video into an MP3 or WAV.'],['Extract Audio','Saves the original sound as M4A. Fast, no quality loss.'],['Fades','Drag the small dot at the start or end of a clip inward. For video, tap the clip first. Tap Fade to type an exact length.'],['Saving','Always a new file. Your original is never changed.']].map(([a,b])=>`<h2>${a}</h2><div class="card">${b}</div>`).join('')}),
 trash:()=>({top:head('Trash'),html:D.trash.length?'<div class="sub center">Items delete themselves after 30 days.</div>'+rows(D.trash.map(p=>`<div class="row"><span class="g"><b>${esc(p.file?p.n:p.name)}</b><span class="sub">${p.file?'Saved File':'Project'} · ${daysLeft(p)}</span></span><button class="btn o" style="width:auto;margin:0;min-height:42px" data-a="restore" data-v="${p.id}">Restore</button></div>`).join('')):'<p class="empty">The Trash is empty.</p>'}),
 edit:()=>editor(),
 job:()=>jobView()
};
const tb=(i,l,a,v='')=>`<button data-a="${a}" data-v="${v}">${ico(i)}<span>${l}</span></button>`;
function toolbar(){const bk=`<button class="back" data-a="desel" aria-label="Done">${ico('back',20)}</button>`;
 if(sel){const a=P.k==='audio';return bk+(tool==='trim'?tb('check','Apply Trim','keep'):tb('bin','Delete','delSel')+tb('keep','Keep Only','keep')+tb('expsel','Export Part','expSel')+tb('play','Play Part','playSel')+(a?tb('vol','Volume','volume')+tb('mute','Silence','silence'):''))}
 if(pick){if(pick.id==='music')return bk+tb('vol','Volume','mVol')+tb('fin','Fades','mFade')+tb('bin','Delete','mDel');
  if(pick.type==='text')return bk+tb('edit','Edit Text','tEdit')+tb('size','Size','tSize')+tb('colour','Colour','tCol')+tb('font','Font','tFont')+tb('clock','Timing','tTime')+tb('bin','Delete','tDel');
  return bk+tb('split','Split','split')+tb('trim','Trim','trim')+tb('fin','Fade','cFade')+tb('bin','Delete','cDel')+tb('vol','Volume','volume')+tb(pick.mute?'vol':'mute',pick.mute?'Unmute':'Mute','cMute')+tb('speed','Speed','speed')+tb('crop','Crop','crop')+tb('rotate','Rotate','rotate')+tb('left','Move Left','move','-1')+tb('right','Move Right','move','1')}
 if(P.k==='audio')return tb('select','Select','select')+tb('trim','Trim','trim')+tb('split','Split','split')+tb('fin','Fade In','fade','fi')+tb('fout','Fade Out','fade','fo')+tb('vol','Volume','volume')+tb('join','Join','addA');
 return tb('plus','Add Clip','addV')+tb('text','Text','tAdd')+tb('music','Music','music')+tb('select','Select Part','select')+tb('split','Split','split')+tb('shape','Shape','shape')}
function editor(){const a=P.k==='audio';
 const clipPick=pick&&pick.type==='clip'?P.clips.find(c=>c.id===pick.id):null;if(clipPick)pick.mute=clipPick.mute;
 return{cls:'editor '+P.k,top:`<button class="ib" data-a="leave" aria-label="Close">${ico('x')}</button><h1 data-a="rename" style="font-size:17px">${esc(P.name)}</h1><button class="exp" data-a="export">Export</button>`,
  html:`${a?'':'<div id="prev"><canvas id="cv"></canvas></div>'}${a?'<canvas id="tl" aria-label="Waveform"></canvas>':''}<div class="ctl"><span class="time" id="time"></span>${a?`<button class="ib" data-a="zoom" data-v="0.66" aria-label="Zoom out">${ico('zout')}</button>`:''}<button class="ib play" id="pp" data-a="pp" aria-label="Play">${ico('play',26)}</button>${a?`<button class="ib" data-a="zoom" data-v="1.5" aria-label="Zoom in">${ico('zin')}</button>`:''}<span class="r"><button class="ib" data-a="undo" aria-label="Undo" ${U.length?'':'disabled'}>${ico('undo')}</button><button class="ib" data-a="redo" aria-label="Redo" ${Rd.length?'':'disabled'}>${ico('redo')}</button></span></div>${a?'':`<canvas id="tl" style="height:${Math.min(200,82+26*(P.texts.length+(P.over||[]).length+(P.music?1:0)))}px" aria-label="Timeline"></canvas>`}${sel?`<div class="selbar"><span class="sub">From</span><button class="tbox" data-a="typeT" data-v="a">${fmt(sel.a,1)}</button><span class="sub">to</span><button class="tbox" data-a="typeT" data-v="b">${fmt(sel.b,1)}</button><span class="sub g" style="text-align:right">${(sel.b-sel.a).toFixed(1)} sec</span></div>`:''}`,
  foot:`<div class="tools">${toolbar()}</div>`,after(){paint();btnPlay()}}}
function draw(){const v=V[cur]();$('#app').className=v.cls||'';$('#top').innerHTML=v.top;$('#view').innerHTML=v.html;$('#foot').innerHTML=v.foot||'';v.after?.()}

/* ---------- Sheets ---------- */
function sheet(h){stop();$('#sheet').className=/<input class="line" id=/.test(h)?'typing':'';$('#sheet').innerHTML=h;$('#sheet').hidden=$('#shade').hidden=false}
function shut(){$('#sheet').hidden=$('#shade').hidden=true}
let tt;function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2200)}
const seg=(a,v,l)=>`<div class="seg">${l.map(([k,n,off])=>`<button class="${k==v?'on':''}" data-a="${a}" data-v="${k}" ${off?'disabled':''}>${n}</button>`).join('')}</div>`;
const slider=(label,val,min,max,step,fn,show)=>{sheet(`<h3>${label}</h3><div class="big" style="margin:6px 0" id="sv">${show(val)}</div><input type="range" id="sl" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${label}"><button class="btn" id="ok">Done</button>`);$('#sl').oninput=e=>$('#sv').textContent=show(+e.target.value);$('#ok').onclick=()=>{const n=+$('#sl').value;shut();fn(n)}};
function ask(label,val,fn){sheet(`<h3>${label}</h3><input class="line" id="in" ${/^\d+(\.\d+)?$/.test(val)?'inputmode="decimal"':''} value="${esc(val)}" aria-label="${label}" autocomplete="off"><button class="btn" id="ok">Done</button>`);const i=$('#in');i.focus();i.select();const ok=()=>{const v=i.value;shut();fn(v)};$('#ok').onclick=ok;i.onkeydown=e=>{if(e.key==='Enter')ok()}}

/* ---------- Choosing files: engine.js ---------- */
let want=null,chooser=null;

/* ---------- Export, Convert, processing ---------- */
const MB=b=>b<1e6?Math.max(1,Math.round(b/1e3))+' KB':(b/1e6).toFixed(b<1e8?1:0)+' MB';
const RES=[480,720,1080,1440,2160],RN={480:'480p',720:'720p',1080:'1080p',1440:'2K',2160:'4K'},VBR={480:2.5e6,720:5e6,1080:1e7,1440:1.6e7,2160:3.5e7};
let X=null;
function audioQ(dur){const q=D.aq,size=q.fmt==='WAV'?dur*176400:dur*q.rate*125;return`<div class="lab">Format</div>${seg('fmt',q.fmt,[['MP3','MP3'],['WAV','WAV']])}${q.fmt==='MP3'?`<div class="lab">Quality (kbps)</div>${seg('rate',q.rate,[128,192,256,320].map(r=>[r,r]))}`:''}<div class="row"><span class="g sub">Expected Size</span><b>${MB(size)}</b></div>`}
function exportSheet(){const q=D.vq,dur=X.dur;
 if(X.k==='audio'){sheet(`<h3>${X.title}</h3>${audioQ(dur)}<button class="btn" data-a="doExport">${X.btn}</button>`);return}
 const top=Math.max(...P.clips.map(c=>VID[c.src].res)),tf=Math.max(...P.clips.map(c=>VID[c.src].fps)),cap=Math.max(1080,RES.find(r=>r>=top)||2160);
 const res=Math.min(q.res,RES.find(r=>r>=top)||2160),fps=Math.min(q.fps,tf>30?60:30);X.res=res;X.fps=fps;
 sheet(`<h3>${X.title}</h3><div class="lab">Resolution</div>${seg('res',res,RES.map(r=>[r,RN[r],r>(RES.find(x=>x>=top)||2160)]))}<div class="lab">Frame Rate</div>${seg('fps',fps,[24,30,60].map(f=>[f,f,f>30&&tf<60]))}<div class="row"><span class="g sub">Expected Size</span><b>${MB(dur*(VBR[res]*(fps===60?1.5:fps===24?.85:1)+192000)/8)}</b></div><button class="btn" data-a="doExport">${X.btn}</button>`)}
function convertSheet(id){const v=VID[id];X={k:'audio',dur:v.dur,title:'Convert',btn:'Convert',name:v.n.replace(/\.\w+$/,''),verb:'Converting'};exportSheet()}
let job=null;
function updJob(){if(!job)return;if(job.state!=='run'){if(cur==='job')draw();lockDraw();return}const b=$('#jb'),p=$('#jp');if(b){b.style.width=job.p+'%';p.textContent=Math.floor(job.p)+'%'}lockDraw()}
function jobView(){const j=job;
 if(j.state==='done')return{top:head('Finished'),html:`<div class="big">${ico('check',80)}</div><div class="card center"><b>${esc(j.name)}</b><div class="sub">${esc(j.info)}</div></div>`,foot:'<div class="two"><button class="btn o" data-a="share">Share</button><button class="btn" data-a="jobOpen">Open</button></div>'};
 if(j.state==='fail')return{top:head('Didn’t Save'),html:`<div class="big">${ico('x',80)}</div><div class="card"><b>${esc(j.msg||'Couldn’t save.')}</b><div class="sub">${j.msg==='Not enough storage.'?'Free up some space, then try again. ':''}No broken file was left behind, and your original is unchanged.</div></div>`,foot:'<button class="btn" data-a="retry">Try Again</button>'};
 return{top:`<span class="ib"></span><h1>${j.verb}</h1>`,html:`<div class="big" id="jp">${Math.floor(j.p)}%</div><div class="bar"><i id="jb" style="width:${j.p}%"></i></div><p class="empty">${esc(j.name)}<br>You can leave the app or lock your phone.</p>`,foot:'<button class="btn o" data-a="cancel">Cancel</button>'}}
function lockDraw(){const l=$('#lock');if(l.hidden||!job)return;l.innerHTML=`<div class="card" style="text-align:left"><div style="display:flex;gap:10px;align-items:center">${logo(28)}<b class="g">${job.state==='done'?'Your File Is Ready':job.state==='fail'?'Didn’t Save':job.verb}</b>${job.state==='run'?Math.floor(job.p)+'%':''}</div>${job.state==='run'?`<div class="bar"><i style="width:${job.p}%"></i></div>`:`<div class="sub">${job.state==='done'?'Tap to open '+esc(job.name):'Not enough storage.'}</div>`}<button class="btn" data-a="unlock">${job.state==='done'?'Open':'Unlock'}</button></div>`}

/* ---------- Actions ---------- */
const clipP=()=>P.clips.find(c=>c.id===pick?.id);
const textP=()=>P.texts.find(t=>t.id===pick?.id);
const targets=()=>pick?.type==='clip'?[clipP()]:sel?inRange(sel):P.clips;
function makeSel(){const L=total(),w=Math.min(L/3,4),a=clamp(T-w/2,0,L-w);sel={a,b:a+w};pick=null}
const COLS=['#ffffff','#111111','#ffd84d','#ff5a4d','#7fb2ff','#63d689','#ff7db8'];
const A={
 back,go:v=>go(v),shut,
 new:v=>chooser(v),
 addA:()=>chooser('addA'),addV:()=>chooser('addV'),music:()=>chooser('music'),
 pal:v=>{const p=PALS[v];D.look=Object.fromEntries(LOOK.map((k,i)=>[k,p[i]]));look();save();draw()},
 lk:v=>{const[k,n]=v.split(','),K=Object.keys(SETS[k]);D.look[k]=K[(K.indexOf(D.look[k])+ +n+K.length)%K.length];look();save();draw()},
 openProj:v=>{P=D.projects.find(p=>p.id===v);open()},
 delProj:v=>{const i=D.projects.findIndex(p=>p.id===v);D.trash.unshift(D.projects.splice(i,1)[0]);save();draw();toast('Moved to Trash')},
 restore:v=>{const i=D.trash.findIndex(p=>p.id===v);D.projects.unshift(D.trash.splice(i,1)[0]);save();draw()},
 file:v=>{const f=D.saved.find(f=>f.id===v);sheet(`<h3>${esc(f.n)}</h3><div class="sub">${esc(f.info)}</div><div class="two"><button class="btn o" data-a="share">Share</button><button class="btn" data-a="openFile">Open</button></div>`)},
 leave:()=>{stop();hist=[];cur='home';pick=sel=null;draw();toast('Kept in Projects')},
 rename:()=>ask('Name',P.name,v=>{if(v.trim())change(()=>P.name=v.trim())}),
 pp:()=>playing?(stop(),paint()):play(),
 zoom:v=>{pps=clamp(pps*+v,4,200);paint()},
 undo:()=>undo(U,Rd),redo:()=>undo(Rd,U),
 desel:()=>{pick=sel=tool=null;stop();draw()},
 select:()=>{tool=null;makeSel();stop();draw()},
 playSel:()=>play(sel.a,sel.b),
 typeT:k=>ask(k==='a'?'Start Time (minutes:seconds)':'End Time (minutes:seconds)',fmt(sel[k],1),v=>{const t=parseT(v);if(t===null)return toast('Type a time like 1:05.5');const n={...sel,[k]:clamp(t,0,total())};if(n.b-n.a<.1)return toast('Start must be before end');sel=n;draw()}),
 delSel:()=>{if(sel.b-sel.a>total()-.1)return toast('That would delete everything');change(()=>{const r=inRange(sel).map(c=>c.id);P.clips=P.clips.filter(c=>!r.includes(c.id));cutTexts(sel.a,sel.b);T=sel.a;sel=null})},
 keep:()=>change(()=>{const r=inRange(sel).map(c=>c.id),a=sel.a,b=sel.b;P.clips=P.clips.filter(c=>r.includes(c.id));cutTexts(b,1e9);cutTexts(0,a);T=0;sel=null;tool=null}),
 expSel:()=>{X={k:P.k,dur:sel.b-sel.a,title:'Export Part',btn:'Export Part',name:P.name+' (part)',verb:'Saving'};exportSheet()},
 silence:()=>change(()=>inRange(sel).forEach(c=>c.vol=0)),
 trim:()=>{tool='trim';if(pick?.type==='clip'){const o=place().find(o=>o.c.id===pick.id);const c=o.c;sheet(`<h3>Trim Clip</h3><div class="lab">Start</div><input class="line" id="ta" value="${fmt(c.in,1)}" aria-label="Start"><div class="lab">End</div><input class="line" id="tbx" value="${fmt(c.out,1)}" aria-label="End"><button class="btn" id="ok">Done</button>`);$('#ok').onclick=()=>{const a=parseT($('#ta').value),b=parseT($('#tbx').value),m=(VID[c.src]||AUD[c.src]).dur;if(a===null||b===null||b-a<.2||a<0||b>m+.05)return toast('Check the times');shut();tool=null;change(()=>{const k=clipP();k.in=a;k.out=Math.min(b,m)})};return}
  sel={a:0,b:total()};pick=null;draw();toast('Drag the handles, then Apply Trim')},
 split:()=>{const o=clipAt(T);if(!o||T-o.a<.1||o.b-T<.1)return toast('Move the line to where you want the split');change(()=>{cutAt(T);pick=null})},
 fade:k=>{const i=()=>P.clips.find(c=>c.id===pick?.id)||P.clips[k==='fi'?0:P.clips.length-1];fadeSheet(i,[k])},
 cFade:()=>fadeSheet(clipP,['fi','fo']),
 volume:()=>{const t=pick?.type==='clip'?clipP():sel?null:P.clips[0];slider('Volume',Math.round((t?t.vol:1)*100),0,200,5,n=>change(()=>targets().forEach(c=>c.vol=n/100)),v=>v+'%')},
 cDel:()=>{if(P.clips.length<2)return toast('This is the only clip');change(()=>{const o=place().find(o=>o.c.id===pick.id);P.clips.splice(P.clips.indexOf(o.c),1);cutTexts(o.a,o.b);pick=null})},
 cMute:()=>change(()=>{const c=clipP();c.mute=!c.mute}),
 speed:()=>sheet(`<h3>Speed</h3><div class="chips">${[.25,.5,.75,1,1.25,1.5,2,3].map(s=>`<button class="chip ${clipP().speed===s?'on':''}" data-a="setSpeed" data-v="${s}">${s}×</button>`).join('')}</div>`),
 setSpeed:v=>{shut();change(()=>clipP().speed=+v)},
 crop:()=>slider('Crop',Math.round(clipP().crop*100),100,300,5,n=>change(()=>clipP().crop=n/100),v=>v+'%'),
 rotate:()=>change(()=>{const c=clipP();c.rot=(c.rot+90)%360}),
 move:v=>{const i=P.clips.findIndex(c=>c.id===pick.id),j=i+ +v;if(j<0||j>=P.clips.length)return toast(j<0?'Already first':'Already last');change(()=>{[P.clips[i],P.clips[j]]=[P.clips[j],P.clips[i]];T=place()[j].a})},
 shape:()=>sheet(`<h3>Shape</h3>${seg('setShape',P.shape,[['9:16','Tall'],['16:9','Wide'],['1:1','Square']])}`),
 setShape:v=>{shut();change(()=>P.shape=v)},
 tAdd:()=>ask('Text','',v=>{if(!v.trim())return;const id=uid();change(()=>{P.texts.push({id,s:v.trim(),x:.5,y:.75,size:48,col:'#ffffff',font:'Classic',a:T,b:Math.min(total(),T+3)});if(total()-T<.5){const t=P.texts.at(-1);t.a=Math.max(0,total()-3);t.b=total();T=t.a}pick={id,type:'text'}})}),
 tEdit:()=>ask('Text',textP().s,v=>{if(v.trim())change(()=>textP().s=v.trim())}),
 tSize:()=>slider('Size',textP().size,20,140,2,n=>change(()=>textP().size=n),v=>v),
 tCol:()=>sheet(`<h3>Colour</h3><div class="chips">${COLS.map(c=>`<button class="sw ${textP().col===c?'on':''}" style="background:${c}" data-a="setCol" data-v="${c}" aria-label="${c}"></button>`).join('')}<input type="color" value="${textP().col}" aria-label="Any colour" onchange="A.setCol(this.value)"></div>`),
 setCol:v=>{shut();change(()=>textP().col=v)},
 tFont:()=>sheet(`<h3>Font</h3><div class="chips">${Object.keys(FONTS).map(f=>`<button class="chip ${textP().font===f?'on':''}" style="font-family:${FONTS[f].replace(/"/g,'')}" data-a="setFont" data-v="${f}">${f}</button>`).join('')}</div>`),
 setFont:v=>{shut();change(()=>textP().font=v)},
 tTime:()=>{const t=textP();sheet(`<h3>Timing</h3><div class="lab">Appears</div><input class="line" id="ta" value="${fmt(t.a,1)}" aria-label="Appears"><div class="lab">Disappears</div><input class="line" id="tbx" value="${fmt(t.b,1)}" aria-label="Disappears"><button class="btn" id="ok">Done</button>`);$('#ok').onclick=()=>{const a=parseT($('#ta').value),b=parseT($('#tbx').value);if(a===null||b===null||b<=a||a>=total())return toast('Check the times');shut();change(()=>{const k=textP();k.a=a;k.b=Math.min(b,total())})}},
 tDel:()=>change(()=>{P.texts=P.texts.filter(t=>t.id!==pick.id);pick=null}),
 mVol:()=>slider('Music Volume',Math.round(P.music.vol*100),0,100,5,n=>change(()=>P.music.vol=n/100),v=>v+'%'),
 mFade:()=>fadeSheet(()=>P.music,['fi','fo']),
 mDel:()=>change(()=>{P.music=null;pick=null}),
 export:()=>{X={k:P.k,dur:total(),title:'Export',btn:'Export',name:P.name+' (edited)',verb:'Saving'};exportSheet()},
 res:v=>{D.vq.res=+v;save();exportSheet()},fps:v=>{D.vq.fps=+v;save();exportSheet()},fmt:v=>{D.aq.fmt=v;save();exportSheet()},rate:v=>{D.aq.rate=+v;save();exportSheet()},
 cancel:()=>{clearInterval(job.iv);job=null;cur=hist.pop()||'home';draw();toast('Cancelled. No file was made.')},
 jobOpen:()=>{hist=[];cur='home';job=null;draw();go('saved')},
 lock:()=>{$('#lock').hidden=false;lockDraw()},
 unlock:()=>{$('#lock').hidden=true;if(job?.state==='done')A.jobOpen();else draw()}
};
function cutTexts(a,b){for(const q of P.over||[])if(q.a>=a-.001&&q.a<b&&q.b>b)q.skip=(q.skip||0)+b-q.a;const d=b-a,keep=t=>!(t.a>=a&&t.b<=b),move=t=>{const f=x=>x<=a?x:x>=b?x-d:a;t.a=f(t.a);t.b=f(t.b)};P.texts=P.texts.filter(keep);P.texts.forEach(move);P.over=(P.over||[]).filter(keep);P.over.forEach(move);P.marks=(P.marks||[]).filter(m=>m<a||m>b).map(m=>m>b?m-d:m);if(P.vp)P.vp=P.vp.filter(v=>v.t<a||v.t>b).map(v=>({...v,t:v.t>b?v.t-d:v.t}))}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled&&A[b.dataset.a])A[b.dataset.a](b.dataset.v,b)});
document.addEventListener('input',e=>{if(e.target.id==='q'){Q=e.target.value;$('#res').innerHTML=homeRes()}});
$('#shade').onclick=()=>{if($('#zs'))return $('#ok').click();if($('#sheet [data-a=wmDone]'))return A.wmDone();shut();tool=null;if(recStop)recStop()};
/* ---------- Touch: timeline and preview ---------- */
const ptr=new Map();let drag=null;
document.addEventListener('pointerdown',e=>{const c=e.target;if(c.id==='tl'){c.setPointerCapture(e.pointerId);ptr.set(e.pointerId,e.clientX);stop();const r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,X=t=>r.width/2+(t-T)*pps;
  if(ptr.size===2){const[a,b]=[...ptr.values()];drag={pinch:Math.abs(a-b)||1,pps};return}
  const h=sel&&(Math.abs(x-X(sel.a))<24?'a':Math.abs(x-X(sel.b))<24?'b':null);const dot=!h&&dots.filter(d=>Math.abs(x-d.x)<22&&Math.abs(y-d.y)<20).sort((m,n)=>Math.abs(x-m.x)-Math.abs(x-n.x))[0];
  drag=dot?(dot.vp!==undefined?{vp:dot,before:snap(),x:e.clientX,y0:e.clientY}:{fade:dot,before:snap(),x:e.clientX,y}):{h,x:e.clientX,T,y,px:x,moved:false}}
 });
document.addEventListener('pointermove',e=>{if(!drag)return;
 if(drag.cv)return cvMove(e);
 if(!ptr.has(e.pointerId))return;ptr.set(e.pointerId,e.clientX);
 if(drag.pinch){if(ptr.size===2){const[a,b]=[...ptr.values()];pps=clamp(drag.pps*Math.abs(a-b)/drag.pinch,4,200);paint()}return}
 const dx=e.clientX-drag.x;if(Math.abs(dx)>4)drag.moved=true;
 if(drag.vp){if(drag.moved||Math.abs(e.clientY-drag.y0)>4){drag.moved=true;vpMove(e)}return}
 if(drag.fade){if(!drag.moved)return;const d=drag.fade,r=$('#tl').getBoundingClientRect(),t=T+(e.clientX-r.left-r.width/2)/pps,len=d.b-d.a,other=Math.min(d.o[d.k==='fi'?'fo':'fi']||0,len);d.o[d.k]=Math.round(clamp(d.k==='fi'?t-d.a:d.b-t,0,len-other)*10)/10;paint();return}
 if(drag.h){const r=$('#tl').getBoundingClientRect(),t=clamp(T+(e.clientX-r.left-r.width/2)/pps,0,total());sel[drag.h]=drag.h==='a'?Math.min(t,sel.b-.1):Math.max(t,sel.a+.1);paint();const b=document.querySelector(`[data-a=typeT][data-v=${drag.h}]`);if(b)b.textContent=fmt(sel[drag.h],1)}
 else{T=clamp(drag.T-dx/pps,0,total());paint()}});
const up=e=>{ptr.delete(e.pointerId);if(!drag)return;const d=drag;if(ptr.size)return;drag=null;
 if(d.cv)return cvUp(d);
 if(d.fade||d.vp){if(d.moved){U.push(d.before);Rd=[];keepProj()}draw();return}
 if(d.pinch)return;
 if(d.fade){if(d.moved){U.push(d.before);Rd=[];keepProj()}draw();return}
 if(d.h){sel[d.h]=snapT(sel[d.h]);draw();return}
 if(d.moved&&!d.h){T=snapT(T);paint();return}
 if(!d.moved&&e.type==='pointerup'&&!sel){const t=T+(d.px-$('#tl').getBoundingClientRect().width/2)/pps;
  const tx=P.k==='video'&&P.texts.find(q=>d.y>=q._y&&d.y<=q._y+22&&t>=q.a&&t<=q.b);
  if(tx){pick={id:tx.id,type:'text'};T=clamp(T,tx.a,tx.b)}
  else if(P.music&&d.y>=P.music._y&&d.y<=P.music._y+22&&t>=0)pick={id:'music'};
  else if((P.over||[]).some(q=>d.y>=q._y&&d.y<=q._y+22&&t>=q.a&&t<=q.b)){const q=P.over.find(q=>d.y>=q._y&&d.y<=q._y+22&&t>=q.a&&t<=q.b);pick={id:q.id,type:q.type}}
  else{const o=d.y>=RULE&&(P.k==='audio'||d.y<=RULE+56)&&place().find(o=>t>=o.a&&t<o.b);pick=o?{id:o.c.id,type:'clip'}:null;if(o)T=clamp(T,o.a,o.b-.01)}
  draw()}};
document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
let resizeAt=0;addEventListener('resize',()=>{cancelAnimationFrame(resizeAt);resizeAt=requestAnimationFrame(paint)});
