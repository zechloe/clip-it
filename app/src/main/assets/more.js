/* The added audio, video and shared tools. */
/* ---------- Symbols ---------- */
Object.assign(S24,{
 /* PDF Editor */compress:'<path d="M13 3.5H6.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V10"/><path d="M13 3.5l6.5 6.5H13zM8 12l2.5 2.5L8 17M16 12l-2.5 2.5L16 17"/>',
 /* PDF Editor */marker:'<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/>',
 rec:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/>',
 even:'<path d="M3 5h18M3 19h18M7 9v6M12 9v6M17 9v6"/>',
 gaps:'<path d="M3 8v8M6 5v14M18 5v14M21 8v8M10 12h.01M14 12h.01"/>',
 xfade:'<path d="M3 6c8 0 10 12 18 12M3 18c8 0 10-12 18-12"/>',
 silence:'<path d="M3 12h18M3 7v10M21 7v10"/>',
 copy:'<rect x="8.5" y="8.5" width="12" height="12" rx="2.2"/><path d="M5.5 15.5a2 2 0 0 1-2-2V5.7a2.2 2.2 0 0 1 2.2-2.2h7.8a2 2 0 0 1 2 2"/>',
 paste:'<path d="M9 5H6v16h12V5h-3"/><rect x="9" y="3" width="6" height="4" rx="1"/>',
 repeat:'<path d="M17 3l3 3-3 3M4 12v-2a4 4 0 0 1 4-4h12M7 21l-3-3 3-3M20 12v2a4 4 0 0 1-4 4H4"/>',
 pitch:'<path d="M7 20V4M3.5 7.5L7 4l3.5 3.5M17 4v16M13.5 16.5L17 20l3.5-3.5"/>',
 tone:'<path d="M6 3v18M12 3v18M18 3v18M3.5 15h5M9.5 8h5M15.5 13h5"/>',
 noise:'<path d="M3 12h2l2-6 3 12 2.5-8 2 2H21M4 21L20 3"/>',
 balance:'<path d="M12 4v16M7 20h10M4 7h16M4 7l-2 6a2.5 2.5 0 0 0 4 0zM20 7l-2 6a2.5 2.5 0 0 0 4 0z"/>',
 parts:'<path d="M1.5 6h4v12h-4zM9.9 6h4.2v12H9.9zM18.5 6h4v12h-4z"/>',
 mirror:'<path d="M12 3v18M8 7L3 17h5zM16 7l5 10h-5z"/>',
 freeze:'<path d="M12 3v18M4.2 7.5l15.600 9M19.800 7.5l-15.600 9M9.500 4.500L12 6.500l2.500-2M9.500 19.500l2.500-2 2.500 2"/>',
 reverse:'<path d="M11 6l-8 6 8 6zM21 6l-8 6 8 6z"/>',
 wm:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12.500 14.500h5v3h-5z"/>',
 pip:'<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="11" y="11" width="7.500" height="6.500" rx="1" fill="currentColor"/>',
 cover:'<rect x="4" y="7" width="16" height="10" rx="1" fill="currentColor"/>',
 points:'<path d="M3 17l5-8 6 5 7-9"/><circle cx="8" cy="9" r="1.8" fill="currentColor"/><circle cx="14" cy="14" r="1.8" fill="currentColor"/>',
 details:'<path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="17" r="2.500"/><path d="M20.500 17v-7"/>'
});
/* the multicolour square from WAKU's approved colour order */
const RAIN=[['#f48db8','#ee4f91','#d14680'],['#f7a168','#f36f16','#d66213'],['#f9da73','#f6c628','#d8ae23'],['#73c487','#27a546','#22913e'],['#6a92e1','#1a57d1','#174db8']];
const rainbow=s=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${['#ee4f91','#f36f16','#f6c628','#27a546','#1a57d1'].map((c,i)=>`<path fill="${c}" d="M${4.5+i*3} 4.5h3v15h-3z"/>`).join('')}<rect x="3.5" y="3.5" width="17" height="17" rx="1.5" fill="none" stroke="#fff" stroke-width="2"/></svg>`;
const ico0=(k,s=24)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${S24[k]}</svg>`;
const sym=(k,s=24)=>k==='colour'?rainbow(s):ico0(k,s);
const tool_=(i,l,a,v='')=>`<button data-a="${a}" data-v="${v}">${sym(i)}<span>${l}</span></button>`;

AUD.sil={data:new Float32Array(8000*120),sr:8000,dur:120};

/* ---------- Sound engine ---------- */
const sndCache=new Map();
function stretch(d,ratio){if(Math.abs(ratio-1)<.01)return d;const W=1024,H=512,n=Math.floor(d.length*ratio),o=new Float32Array(n);for(let p=0;p<n;p+=H){const q=Math.floor(p/ratio);for(let i=0;i<W&&p+i<n&&q+i<d.length;i++)o[p+i]+=d[q+i]*(.5-.5*Math.cos(2*Math.PI*i/W))}return o}
function resample(d,r){if(Math.abs(r-1)<.01)return d;const o=new Float32Array(Math.floor(d.length/r));for(let i=0;i<o.length;i++){const x=i*r,j=x|0;o[i]=d[j]+((d[j+1]??d[j])-d[j])*(x-j)}return o}
function clipBuf(c){const a=AUD[c.src],sp=c.speed||1,r=Math.pow(2,(c.semi||0)/12),key=[c.src,c.in,c.out,sp,r].join();let b=sndCache.get(key);
 if(!b){let d=a.data.subarray(c.in*a.sr|0,c.out*a.sr|0);d=resample(stretch(d,r/sp),r);b=ac().createBuffer(1,Math.max(1,d.length),a.sr);b.copyToChannel(new Float32Array(d),0);if(sndCache.size>30)sndCache.clear();sndCache.set(key,b)}return b}
function chain(c){const x=ac(),g=x.createGain(),f=[],add=(type,freq,gain)=>{const n=x.createBiquadFilter();n.type=type;n.frequency.value=freq;if(gain!==undefined)n.gain.value=gain;f.push(n)};
 if(c.bass)add('lowshelf',200,c.bass);if(c.treble)add('highshelf',3000,c.treble);
 if(c.noise){add('highpass',c.noise===2?180:90);add('lowpass',c.noise===2?3800:7000)}
 if(c.pan&&!c.mono&&x.createStereoPanner){const p=x.createStereoPanner();p.pan.value=c.pan/100;f.push(p)}
 let n=g;for(const k of f){n.connect(k);n=k}n.connect(x.destination);return g}
function ramped(g,when,dur,fn){g.gain.setValueAtTime(Math.max(0,fn(0)),when);for(let i=1;i<=100;i++)g.gain.linearRampToValueAtTime(Math.max(0,fn(dur*i/100)),when+dur*i/100)}
function voiceNode(src,when,off,dur,fn){const s=ac().createBufferSource(),g=ac().createGain();s.buffer=src;ramped(g,when,dur,fn);s.connect(g).connect(ac().destination);s.start(when,off,dur);nodes.push(s)}
function play(from,to){stop();ac().resume();const L=total();if(!L)return;T=from??(T>=L-.05?0:T);stopAt=to??L;playing=true;c0=ac().currentTime+.05;t0=T;
 const list=place();
 if(P.k==='audio')list.forEach((o,i)=>{o.xo=list[i+1]?.x||0;const a=Math.max(o.a,T),b=Math.min(o.b,stopAt);if(b<=a)return;const s=ac().createBufferSource(),g=chain(o.c);s.buffer=clipBuf(o.c);ramped(g,c0+a-T,b-a,t=>o.c.vol*gainAt(o,a+t));s.connect(g);s.start(c0+a-T,a-o.a,b-a);nodes.push(s)});
 if(P.k==='video'){const m=P.music;if(m){const b=Math.min(stopAt,m.len);if(b>T)voiceNode(bufFor(m.src),c0,T,b-T,t=>m.vol*ramp(T+t,0,musicEnd(),m.fi,m.fo))}
  for(const q of P.over||[])if(q.type==='voice'){const a=Math.max(q.a,T),b=Math.min(q.b,stopAt);if(b>a)voiceNode(bufFor(q.src),c0+a-T,a-q.a,b-a,()=>q.vol)}}
 btnPlay();tick()}

/* ---------- Picture ---------- */
const RATIOS={orig:'Original','9:16':'9:16','4:5':'4:5','1:1':'1:1','5:4':'5:4','16:9':'16:9','3:4':'3:4','4:3':'4:3'};
const vsize=v=>v.el?[v.el.videoWidth||16,v.el.videoHeight||9]:v.img?[v.img.naturalWidth||v.img.width,v.img.naturalHeight||v.img.height]:[640,360];
function frameSize(){let w,h;if(!P.shape||P.shape==='orig')[w,h]=vsize(VID[P.clips[0].src]);else[w,h]=P.shape.split(':').map(Number);const k=640/Math.max(w,h);return[Math.round(w*k),Math.round(h*k)]}
const localT=o=>{const c=o.c,sp=c.speed||1;return c.still?c.at:c.rev?c.out-(T-o.a)*sp:c.in+(T-o.a)*sp};
const IMGS={};
function wmBox(W,H){const w=P.wm,img=IMGS[w.src]||{width:2,height:1},ww=W*w.size,hh=ww*img.height/img.width,m=Math.min(W,H)*.04;
 const at={tl:[m,m],tr:[W-ww-m,m],bl:[m,H-hh-m],br:[W-ww-m,H-hh-m],mid:[(W-ww)/2,(H-hh)/2],free:[w.x*W-ww/2,w.y*H-hh/2]}[w.pos]||[m,m];return{img,x:at[0],y:at[1],w:ww,h:hh}}
function drawWm(x,W,H){const w=P.wm;if(!w||!IMGS[w.src])return;x.save();x.globalAlpha=w.op;
 if(w.pos==='rep'){const img=IMGS[w.src],cell=W/w.count,ww=cell*Math.min(.9,w.size*3),hh=ww*img.height/img.width,ry=Math.max(hh*2.2,cell*.6);x.translate(W/2,H/2);x.rotate(-Math.PI/9);const R=Math.hypot(W,H)/2;let n=0;for(let y=-R;y<R;y+=ry,n++)for(let xx=-R-(n%2)*cell/2;xx<R;xx+=cell)x.drawImage(img,xx+(cell-ww)/2,y,ww,hh)}
 else{const b=wmBox(W,H);x.drawImage(b.img,b.x,b.y,b.w,b.h)}x.restore()}
const overAt=()=>(P.over||[]).filter(q=>q.type!=='voice'&&T>=q.a-.01&&T<=q.b);
function overBox(q,W,H){if(q.type==='pip'){const v=VID[q.src],[vw,vh]=vsize(v),w=q.w*W,h=w*vh/vw;return{x:q.x*W-w/2,y:q.y*H-h/2,w,h}}return{x:(q.x-q.w/2)*W,y:(q.y-q.h/2)*H,w:q.w*W,h:q.h*H}}
function footage(x,v,t,w,h){const s=v.el||v.img;if(s)x.drawImage(s,-w/2,-h/2,w,h)}
/* one frame of the video, drawn the same way for the preview and for Save Photo; "marks" shows what is picked */
function drawFrame(x,W,H,marks){x.fillStyle=P.bg||'#000';x.fillRect(0,0,W,H);
 const o=clipAt(T);if(o){const c=o.c,v=VID[c.src],local=localT(o),[vw,vh]=vsize(v),turned=(c.rot||0)%180!==0,s=(turned?Math.min(W/vh,H/vw):Math.min(W/vw,H/vh))*(c.z||1);
  x.save();x.translate(W/2+(c.px||0)*W,H/2+(c.py||0)*H);x.scale(c.fx?-1:1,1);x.rotate((c.rot||0)*Math.PI/180);footage(x,v,local,vw*s,vh*s);x.restore();
  const g=ramp(T,o.a,o.b,c.fi,c.fo);if(g<1){x.fillStyle=`rgba(0,0,0,${1-g})`;x.fillRect(0,0,W,H)}}
 const ring=b=>{if(!marks)return;x.strokeStyle=css('acc');x.lineWidth=3;x.setLineDash([8,6]);x.strokeRect(b.x,b.y,b.w,b.h);x.setLineDash([])};
 const over=overAt();
 for(const q of[...over.filter(q=>q.type==='pip'),...over.filter(q=>q.type!=='pip')]){const b=overBox(q,W,H);
  if(q.type==='pip'){x.save();x.translate(b.x+b.w/2,b.y+b.h/2);footage(x,VID[q.src],0,b.w,b.h);x.restore()}else drawBox(x,q,b);
  if(pick?.id===q.id)ring(b)}
 for(const t of P.texts)if(T>=t.a-.01&&T<=t.b){const m=drawText(x,t,W,H,1);if(pick?.id===t.id)ring({x:t.x*W-m/2-10,y:t.y*H-t.size*.7,w:m+20,h:t.size*1.4})}
 drawWm(x,W,H)}
function drawBox(x,q,b){x.fillStyle=q.col;if(q.round){x.beginPath();x.ellipse(b.x+b.w/2,b.y+b.h/2,b.w/2,b.h/2,0,0,7);x.fill()}else x.fillRect(b.x,b.y,b.w,b.h)}
function drawText(x,t,W,H,k){x.font=`700 ${t.size}px ${FONTS[t.font]}`;x.textAlign='center';x.textBaseline='middle';x.fillStyle=t.col;x.shadowColor='#000b';x.shadowBlur=6*k;x.fillText(t.s,t.x*W,t.y*H);x.shadowBlur=0;return x.measureText(t.s).width}
function paintPrev(){const cv=$('#cv');if(!cv)return;const [W,H]=frameSize(),box=$('#prev').getBoundingClientRect(),k=Math.min(box.width/W,box.height/H);cv.style.width=W*k+'px';cv.style.height=H*k+'px';cv.width=W;cv.height=H;
 const o=clipAt(T);if(o){const c=o.c,v=VID[c.src],local=localT(o);
  if(v.el){const el=v.el;el.muted=true;el.playbackRate=clamp(c.speed||1,.25,4);
   if(playing&&!c.rev&&!c.still){if(el.paused){el.currentTime=local;el.play().catch(()=>{})}else if(Math.abs(el.currentTime-local)>.35)el.currentTime=local}else{el.pause();if(Math.abs(el.currentTime-local)>.05&&!el.seeking)el.currentTime=local}}
  for(const k2 in VID)if(k2!==c.src)VID[k2].el?.pause()}
 for(const q of overAt())if(q.type==='pip'){const v=VID[q.src];if(v.el){const t=Math.min(v.dur,T-q.a+(q.skip||0));v.el.muted=true;if(playing){if(v.el.paused){v.el.currentTime=t;v.el.play().catch(()=>{})}else if(Math.abs(v.el.currentTime-t)>.35)v.el.currentTime=t}else if(Math.abs(v.el.currentTime-t)>.05&&!v.el.seeking)v.el.currentTime=t}}
 drawFrame(cv.getContext('2d'),W,H,true)}

/* ---------- Touch on the picture: drag and pinch ----------
   Nothing is picked until the finger moves or lifts, so a second finger can still say what was meant.
   A pinch resizes the selected PIP, text, cover or watermark even when the fingers are outside it. */
const fingers=new Map();
const cvEl=()=>$('#cv');
function toPic(cx,cy){const r=cvEl().getBoundingClientRect();return[(cx-r.left)/r.width*cvEl().width,(cy-r.top)/r.height*cvEl().height]}
function things(){ /* everything that can be touched on the picture, top one first */
 const W=cvEl().width,H=cvEl().height,x=cvEl().getContext('2d'),l=[];
 for(const t of[...P.texts].reverse())if(T>=t.a-.01&&T<=t.b){x.font=`700 ${t.size}px ${FONTS[t.font]}`;const w=x.measureText(t.s).width+20,h=t.size*1.4;l.push({kind:'text',id:t.id,b:{x:t.x*W-w/2,y:t.y*H-h/2,w,h}})}
 if(P.wm&&P.wm.pos!=='rep')l.push({kind:'wm',id:'wm',b:wmBox(W,H)});
 for(const q of[...overAt()].reverse())l.push({kind:q.type,id:q.id,b:overBox(q,W,H)});
 return l}
function under(cx,cy){const[x,y]=toPic(cx,cy),k=cvEl().width/cvEl().getBoundingClientRect().width;
 return things().find(({b})=>{const px=Math.max(12*k,(48*k-b.w)/2),py=Math.max(12*k,(48*k-b.h)/2);return x>=b.x-px&&x<=b.x+b.w+px&&y>=b.y-py&&y<=b.y+b.h+py})}
const theClip=()=>({kind:'clip',id:clipAt(T).c.id});
const picked_=()=>pick&&things().find(t=>t.id===pick.id);
const objOf=t=>t.kind==='wm'?P.wm:t.kind==='text'?P.texts.find(o=>o.id===t.id):t.kind==='clip'?P.clips.find(o=>o.id===t.id):P.over.find(o=>o.id===t.id);
const sizeOf=(o,k)=>k==='clip'?o.z||1:k==='text'||k==='wm'?o.size:o.w;
function choose(t){ /* select it without rebuilding the picture, so the touch is not lost */
 const next=t.kind==='wm'?null:{id:t.id,type:t.kind},had=sel;sel=null;tool=null;
 if(!had&&pick?.id===next?.id)return paint();pick=next;if(had)draw();else retool()}
function start(t,cx,cy){choose(t);const o=objOf(t);if(t.kind==='wm'&&o.pos!=='free'){const W=cvEl().width,H=cvEl().height,b=wmBox(W,H);o.x=(b.x+b.w/2)/W;o.y=(b.y+b.h/2)/H}
 Object.assign(drag,{obj:o,kind:t.kind,cx,cy,x0:t.kind==='clip'?o.px||0:o.x,y0:t.kind==='clip'?o.py||0:o.y,active:true})}
function shift(dx,dy){const d=drag,o=d.obj,r=cvEl().getBoundingClientRect(),nx=d.x0+dx/r.width,ny=d.y0+dy/r.height;
 if(d.kind==='clip'){o.px=clamp(nx,-1,1);o.py=clamp(ny,-1,1);if(Math.abs(o.px)<.02)o.px=0;if(Math.abs(o.py)<.02)o.py=0}else{o.x=clamp(nx,0,1);o.y=clamp(ny,0,1);if(d.kind==='wm')o.pos='free'}}
const two=()=>{const[a,b]=[...fingers.values()];return{len:Math.hypot(a[0]-b[0],a[1]-b[1])||1,mx:(a[0]+b[0])/2,my:(a[1]+b[1])/2}};
document.addEventListener('pointerdown',e=>{if(e.target.id!=='cv')return;stop();if(e.isPrimary)fingers.clear();fingers.set(e.pointerId,[e.clientX,e.clientY]);try{e.target.setPointerCapture(e.pointerId)}catch(_){}
 if(fingers.size===1){drag={cv:true,before:snap(),moved:false,active:false,cx:e.clientX,cy:e.clientY,hit:under(e.clientX,e.clientY),had:picked_()};return}
 if(fingers.size!==2||!drag?.cv)return;
 const[a,b]=[...fingers.values()],g=two(),mid=under(g.mx,g.my),had=drag.had;
 /* what was already selected wins; then whatever sits between or under the fingers */
 const t=had||(pick?.type==='clip'?mid:mid||under(...a)||under(...b))||theClip();
 if(drag.moved){P=JSON.parse(drag.before);drag.moved=false}
 start(t,g.mx,g.my);drag.pinch0=g.len;drag.size0=sizeOf(drag.obj,drag.kind);drag.h0=drag.obj.h;drag.w0=drag.obj.w;paint()});
function cvMove(e){if(!fingers.has(e.pointerId))return;fingers.set(e.pointerId,[e.clientX,e.clientY]);const d=drag;
 if(d.pinch0){if(fingers.size<2)return;const g=two(),n=d.size0*g.len/d.pinch0,o=d.obj;
  if(d.kind==='clip')o.z=clamp(n,.2,5);else if(d.kind==='text')o.size=Math.round(clamp(n,20,160));else if(d.kind==='wm')o.size=clamp(n,.08,.9);else{const w=clamp(n,.08,1);if(d.kind==='box')o.h=clamp(d.h0*w/d.w0,.04,1);o.w=w}
  shift(g.mx-d.cx,g.my-d.cy);d.moved=true;paint();return}
 const dx=e.clientX-d.cx,dy=e.clientY-d.cy;
 if(!d.active){if(Math.hypot(dx,dy)<8)return;
  /* a drag near the selected item moves it; anywhere else moves what is under the finger */
  const near=d.had&&(()=>{const[x,y]=toPic(d.cx,d.cy),b=d.had.b;return x>=b.x-40&&x<=b.x+b.w+40&&y>=b.y-40&&y<=b.y+b.h+40})();
  start(near&&(!d.hit||d.hit.id===d.had.id)?d.had:d.hit||theClip(),d.cx,d.cy)}
 shift(e.clientX-d.cx,e.clientY-d.cy);d.moved=true;paint()}
function cvUp(d){fingers.clear();if(d.moved){U.push(d.before);Rd=[];keepProj()}else if(!d.active)choose(d.hit||theClip());draw()}
const lift=e=>{fingers.delete(e.pointerId)};document.addEventListener('pointerup',lift);document.addEventListener('pointercancel',lift);

/* ---------- Timeline: markers, volume points, snapping ---------- */
function drawExtras(x,X,top,h){
 x.fillStyle=css('acc');for(const m of P.marks||[]){const px=X(m);x.beginPath();x.moveTo(px-6,1);x.lineTo(px+6,1);x.lineTo(px+6,14);x.lineTo(px,10);x.lineTo(px-6,14);x.fill()}
 if(!P.vp?.length||sel||menu!=='points')return;const y=v=>top+h-6-(h-12)*v/2;x.strokeStyle='#ff7db8';x.lineWidth=2;x.beginPath();x.moveTo(X(0),y(P.vp[0].v));for(const p of P.vp)x.lineTo(X(p.t),y(p.v));x.lineTo(X(total()),y(P.vp.at(-1).v));x.stroke();
 P.vp.forEach((p,i)=>{x.fillStyle='#ff7db8';x.beginPath();x.arc(X(p.t),y(p.v),7,0,7);x.fill();dots.push({vp:i,x:X(p.t),y:y(p.v),top,h})})}
function vpMove(e){const d=drag.vp,r=$('#tl').getBoundingClientRect(),p=P.vp[d.vp],lo=P.vp[d.vp-1]?.t??0,hi=P.vp[d.vp+1]?.t??total();
 p.t=clamp(T+(e.clientX-r.left-r.width/2)/pps,lo,hi);p.v=Math.round(clamp((d.top+d.h-6-(e.clientY-r.top))/(d.h-12)*2,0,2)*20)/20;paint()}
function snapT(t){if(D.snap===false)return t;const c=[0,total(),...(P.marks||[]),...place().flatMap(o=>[o.a,o.b])];const n=c.reduce((b,v)=>Math.abs(v-t)<Math.abs(b-t)?v:b,c[0]);return Math.abs(n-t)*pps<=9?n:t}
const tagOf=c=>[c.src==='sil'?'Silence':'',c.mute?'Muted':'',c.still?'Freeze':'',c.rev?'Reversed':'',c.speed&&c.speed!==1?c.speed+'×':'',c.semi?'Pitch '+(c.semi>0?'+':'')+c.semi:'',c.bass||c.treble?'Tone':'',c.noise?'Less Noise':'',c.ng?'Evened':'',c.mono?'Mono':c.pan?'Balance':'',c.fx?'Mirrored':''].filter(Boolean).join(' · ');

/* ---------- Toolbars ---------- */
const bar=l=>l.map(a=>tool_(...a)).join('');
const SOUND=[['vol','Volume','volume'],['even','Even Out','even'],['speed','Speed','speed'],['pitch','Pitch','pitch'],['tone','Tone','tone'],['noise','Noise','noise'],['balance','Balance','balance']];
function toolbar(){const bk=`<button class="back" data-a="desel" aria-label="Done">${ico('back',20)}</button>`,a=P.k==='audio';
 if(sel)return bk+(tool==='trim'?bar([['check','Apply Trim','keep']]):bar([['bin','Delete','delSel'],['keep','Keep Only','keep'],['expsel','Export Part','expSel'],['play','Play Part','playSel'],...(a?[['copy','Copy','copy'],['repeat','Repeat','repeat'],['mute','Silence','silence'],...SOUND]:[])]));
 if(pick){const t=pick.type;
  if(pick.id==='music')return bk+bar([['vol','Volume','mVol'],['fin','Fades','mFade'],['bin','Delete','mDel']]);
  if(t==='text')return bk+bar([['edit','Edit Text','tEdit'],['size','Size','tSize'],['colour','Colour','tCol'],['font','Font','tFont'],['clock','Timing','tTime'],['bin','Delete','tDel']]);
  if(t==='pip')return bk+bar([['size','Size','oSize','w'],['vol','Volume','oVol'],['clock','Timing','tTime'],['bin','Delete','oDel']]);
  if(t==='box')return bk+bar([['size','Width','oSize','w'],['size','Height','oSize','h'],['shape','Round or Square','oRound'],['colour','Colour','oCol'],['clock','Timing','tTime'],['bin','Delete','oDel']]);
  if(t==='voice')return bk+bar([['vol','Volume','oVol'],['clock','Timing','tTime'],['bin','Delete','oDel']]);
  const c=clipP(),move=[['left','Move Left','move','-1'],['right','Move Right','move','1']],base=[['split','Split','split'],['trim','Trim','trim'],['fin','Fade','cFade'],['bin','Delete','cDel'],['join','Duplicate','dup']];
  if(a)return bk+bar([...base,['copy','Copy','copy'],...SOUND,...move]);
  return bk+bar([...base,['vol','Volume','volume'],[c.mute?'vol':'mute',c.mute?'Unmute':'Mute','cMute'],['speed','Speed','speed'],['crop','Zoom','zoomC'],['mirror','Mirror','mirror'],['rotate','Rotate','rotate'],['freeze','Freeze','freeze'],['reverse','Reverse','reverse'],['photo','Save Photo','still'],...SOUND.slice(1).filter(s=>s[2]!=='speed'),...move])}
 if(a)return bar([['select','Select','select'],['trim','Trim','trim'],['split','Split','split'],['fin','Fade In','fade','fi'],['fout','Fade Out','fade','fo'],...SOUND,['points','Volume Points','points'],['gaps','Remove Gaps','gaps'],['silence','Add Silence','addSil'],['paste','Paste','paste'],['join','Join','addA'],['xfade','Crossfade','xfade'],['rec','Record','record'],['marker','Markers','marks'],['parts','Split Files','parts']]);
 return bar([['plus','Add Clip','addV'],['text','Text','tAdd'],['music','Music','music'],['rec','Record','record'],['shape','Resize','shape'],['pip','PIP','pip'],['wm','Watermark','wm'],['cover','Cover','cover'],['colour','Background','bgc'],['points','Volume Points','points'],['select','Select Part','select'],['split','Split','split'],['marker','Markers','marks']])}

/* ---------- Tool actions ---------- */
const item=()=>P.texts.find(t=>t.id===pick?.id)||(P.over||[]).find(q=>q.id===pick?.id);
const textP2=item;
function sounds(fn){change(()=>{targets().forEach(fn);if(sel)sel=null})}
const first=()=>pick?.type==='clip'?clipP():P.clips[0];
const sliders=(title,list,fn)=>{sheet(`<h3>${title}</h3>${list.map(([k,l,v,min,max,step,show])=>`<div class="lab">${l} <b id="v_${k}">${show(v)}</b></div><input type="range" id="s_${k}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${l}">`).join('')}<button class="btn" id="ok">Done</button>`);
 list.forEach(([k,,,,,,show])=>$('#s_'+k).oninput=e=>$('#v_'+k).textContent=show(+e.target.value));$('#ok').onclick=()=>{const v=Object.fromEntries(list.map(([k])=>[k,+$('#s_'+k).value]));shut();fn(v)}};
const sgn=v=>(v>0?'+':'')+v;
const colours=(a,cur)=>`<div class="chips"><button class="sw multi" aria-label="Any colour" data-a="anyColour" data-v="${a},${cur||'#ffffff'}">${rainbow(36)}</button>${COLS.map(c=>`<button class="sw ${cur===c?'on':''}" style="background:${c}" data-a="${a}" data-v="${c}" aria-label="${c}"></button>`).join('')}</div>`;
let clipboard=null;
function insertAt(t,clips){cutAt(t);let i=place().findIndex(o=>o.a>=t-.06);if(i<0)i=P.clips.length;P.clips.splice(i,0,...clips.map(c=>({...c,id:uid()})))}
function newOver(q){const id=uid(),L=total();let a=T,b=Math.min(L,T+(q.dur||3));if(b-a<.5){a=Math.max(0,L-(q.dur||3));b=L}delete q.dur;change(()=>{(P.over||(P.over=[])).push({id,a,b,...q});T=a;pick={id,type:q.type}})}
let recT=null;
Object.assign(A,{
 tCol:()=>sheet(`<h3>Colour</h3>${colours('setCol',item().col)}`),
 volume:()=>slider('Volume',Math.round((sel?1:first().vol)*100),0,200,5,n=>sounds(c=>c.vol=n/100),v=>v+'%'),
 even:()=>{const on=!first().ng;sounds(c=>{if(!on||c.src==='sil'||!AUD[c.src]){delete c.ng;if(on)c.ng=1;return}const a=AUD[c.src],d=a.data.subarray(c.in*a.sr|0,c.out*a.sr|0);let s=0,n=0;for(let i=0;i<d.length;i+=7)if(Math.abs(d[i])>.004){s+=d[i]*d[i];n++}c.ng=clamp(.09/Math.sqrt(s/(n||1)||1),.3,4)});toast(on?'Loudness evened out':'Back to original loudness')},
 speed:()=>sheet(`<h3>Speed</h3><div class="chips">${[.25,.5,.75,1,1.25,1.5,2,3].map(s=>`<button class="chip ${(sel?1:first().speed||1)===s?'on':''}" data-a="setSpeed" data-v="${s}">${s}×</button>`).join('')}</div>`),
 setSpeed:v=>{shut();sounds(c=>c.speed=+v)},
 pitch:()=>sliders('Pitch',[['semi','Semitones',sel?0:first().semi||0,-12,12,1,sgn]],v=>sounds(c=>c.semi=v.semi)),
 tone:()=>sliders('Tone',[['bass','Bass',sel?0:first().bass||0,-12,12,1,sgn],['treble','Treble',sel?0:first().treble||0,-12,12,1,sgn]],v=>sounds(c=>Object.assign(c,v))),
 noise:()=>sheet(`<h3>Noise Reduction</h3>${seg('setNoise',sel?0:first().noise||0,[[0,'Off'],[1,'Light'],[2,'Strong']])}`),
 setNoise:v=>{shut();sounds(c=>c.noise=+v)},
 balance:()=>{const m=!sel&&first().mono;sheet(`<h3>Left and Right</h3><div class="lab">Balance <b id="bv">${sel?0:first().pan||0}</b></div><input type="range" id="bs" min="-100" max="100" step="10" value="${sel?0:first().pan||0}" aria-label="Balance" oninput="$('#bv').textContent=this.value"><div class="lab">Channels</div><div class="chips"><button class="chip ${m?'':'on'}" id="st">Stereo</button><button class="chip ${m?'on':''}" id="mo">Mono</button></div><button class="btn" id="ok">Done</button>`);let mono=m;const set=v=>{mono=v;$('#mo').classList.toggle('on',v);$('#st').classList.toggle('on',!v)};$('#st').onclick=()=>set(false);$('#mo').onclick=()=>set(true);$('#ok').onclick=()=>{const pan=+$('#bs').value;shut();sounds(c=>Object.assign(c,{pan,mono}))}},
 points:()=>{const v=Math.round(vpAt(T)*100);sheet(`<h3>Volume Points</h3><div class="sub">At ${fmt(T,1)}</div><div class="big" style="margin:6px 0" id="pv">${v}%</div><input type="range" min="0" max="200" step="5" value="${v}" id="ps" aria-label="Volume at this point" oninput="$('#pv').textContent=this.value+'%'"><button class="btn" data-a="addPoint">Add Point Here</button>${P.vp?.length?'<button class="btn o" data-a="clearPoints">Remove All Points</button>':''}`)},
 addPoint:()=>{const v=+$('#ps').value/100;shut();change(()=>{P.vp=(P.vp||[]).filter(p=>Math.abs(p.t-T)>.2);P.vp.push({t:T,v});P.vp.sort((a,b)=>a.t-b.t)})},
 clearPoints:()=>{shut();change(()=>delete P.vp)},
 gaps:()=>sliders('Remove Silent Gaps',[['len','Gaps longer than',.5,.2,3,.1,v=>v.toFixed(1)+' sec']],v=>{const cuts=[];for(const o of place()){const c=o.c,a=AUD[c.src],sp=c.speed||1,W=a.sr/50|0;let start=null;const end=c.out*a.sr|0;for(let i=c.in*a.sr|0;i<=end;i+=W){let q=i<end;if(q)for(let j=i;j<i+W&&j<end;j+=4)if(Math.abs(a.data[j])>.003){q=false;break}if(q){if(start===null)start=i}else if(start!==null){const s=o.a+(start/a.sr-c.in)/sp,e=o.a+(i/a.sr-c.in)/sp;if(e-s>=v.len)cuts.push([s+.08,e-.08]);start=null}}}
   if(!cuts.length)return toast('No gaps that long');change(()=>{for(const[s,e]of cuts.reverse()){const ids=inRange({a:s,b:e}).map(c=>c.id);P.clips=P.clips.filter(c=>!ids.includes(c.id));cutTexts(s,e)}});toast(cuts.length+(cuts.length===1?' gap removed':' gaps removed'))}),
 addSil:()=>ask('Seconds of Silence','2',v=>{const n=+v.replace(',','.');if(!(n>0&&n<=120))return toast('Type 1 to 120 seconds');change(()=>insertAt(T,[{src:'sil',in:0,out:n,vol:1}]))}),
 copy:()=>{const list=sel?JSON.parse(snap()):null;if(sel){const keep=snap(),ids=inRange(sel).map(c=>c.id);clipboard=JSON.parse(JSON.stringify(P.clips.filter(c=>ids.includes(c.id))));P=JSON.parse(keep);sel=null}else clipboard=[{...clipP()}];pick=null;draw();toast('Copied. Move the line, then Paste.')},
 paste:()=>{if(!clipboard)return toast('Copy a part first');change(()=>insertAt(T,clipboard))},
 repeat:()=>ask('Play This Part How Many Times?','2',v=>{const n=Math.round(+v);if(!(n>=2&&n<=50))return toast('Type 2 to 50');change(()=>{const b=sel.b,ids=inRange(sel).map(c=>c.id),part=P.clips.filter(c=>ids.includes(c.id)),i=P.clips.indexOf(part.at(-1))+1;for(let k=1;k<n;k++)P.clips.splice(i,0,...part.map(c=>({...c,id:uid()})));sel=null;T=b})}),
 dup:()=>change(()=>{const c=clipP(),i=P.clips.indexOf(c);P.clips.splice(i+1,0,{...c,id:uid()})}),
 xfade:()=>{if(P.clips.length<2)return toast('Join or split first, then crossfade');sliders('Crossfade',[['xf','Overlap',P.xf||0,0,5,.5,v=>v?v+' sec':'Off']],v=>change(()=>P.xf=v.xf))},
 marks:()=>sheet(`<h3>Markers</h3><button class="btn" data-a="addMark">${(P.marks||[]).some(m=>Math.abs(m-T)<.3)?'Remove Marker Here':'Add Marker Here'}</button><div class="lab">Snapping</div>${seg('setSnap',D.snap===false?0:1,[[1,'On'],[0,'Off']])}`),
 addMark:()=>{shut();change(()=>{const l=P.marks||[],near=l.filter(m=>Math.abs(m-T)<.3);P.marks=near.length?l.filter(m=>!near.includes(m)):[...l,T].sort((a,b)=>a-b)})},
 setSnap:v=>{D.snap=!!+v;save();shut();toast('Snapping '+(D.snap?'on':'off'))},
 parts:()=>sheet(`<h3>Split Into Files</h3><button class="btn" data-a="partsEq">Equal Parts</button><button class="btn o" data-a="partsMk">At Markers</button>`),
 partsEq:()=>ask('How Many Files?','3',v=>{const n=Math.round(+v);if(!(n>=2&&n<=99))return toast('Type 2 to 99');partsExport(n)}),
 partsMk:()=>{shut();const n=(P.marks||[]).filter(m=>m>.2&&m<total()-.2).length+1;if(n<2)return toast('Add markers first');partsExport(n)},
 /* video */
 zoomC:()=>{const c=clipP();sheet(`<h3>Zoom and Move</h3><div class="sub">You can also pinch and drag the picture. Its shape stays locked.</div><div class="lab">Size <b id="zv">${Math.round((c.z||1)*100)}%</b></div><input type="range" id="zs" min="20" max="400" step="5" value="${Math.round((c.z||1)*100)}" aria-label="Size"><div class="two"><button class="btn o" data-a="fitC">Fit</button><button class="btn o" data-a="fillC">Fill</button></div><button class="btn" id="ok">Done</button>`);const b=snap();$('#zs').oninput=e=>{clipP().z=+e.target.value/100;$('#zv').textContent=e.target.value+'%';paint()};$('#ok').onclick=()=>{U.push(b);Rd=[];shut();keepProj();draw()}},
 fitC:()=>{shut();change(()=>Object.assign(clipP(),{z:1,px:0,py:0}))},
 fillC:()=>{shut();change(()=>{const c=clipP(),[W,H]=frameSize(),[vw,vh]=vsize(VID[c.src]),t=c.rot%180!==0,a=t?vh:vw,b=t?vw:vh;Object.assign(c,{z:Math.max(W/a,H/b)/Math.min(W/a,H/b),px:0,py:0})})},
 shape:()=>sheet(`<h3>Resize</h3><div class="chips">${Object.entries(RATIOS).map(([k,n])=>`<button class="chip ${(P.shape||'orig')===k?'on':''}" data-a="setShape" data-v="${k}">${n}</button>`).join('')}</div><div class="sub" style="margin-top:10px">Then pinch and drag the picture to fit it.</div>`),
 mirror:()=>change(()=>{const c=clipP();c.fx=!c.fx}),
 reverse:()=>{change(()=>{const c=clipP();c.rev=!c.rev});toast(clipP().rev?'Reversed. Saving takes longer.':'Playing forwards again')},
 freeze:()=>ask('Hold This Frame for How Many Seconds?','2',v=>{const n=+v.replace(',','.');if(!(n>0&&n<=60))return toast('Type up to 60 seconds');change(()=>{const o=clipAt(T),at=localT(o),c=o.c;insertAt(T,[{...c,still:true,at,in:0,out:n,speed:1,rev:false,fi:0,fo:0}])})}),
 pip:()=>chooser('pip'),
 cover:()=>newOver({type:'box',x:.5,y:.5,w:.35,h:.18,col:'#111111',round:false}),
 oSize:k=>{const q=item();slider(k==='h'?'Height':q.type==='box'?'Width':'Size',Math.round(q[k]*100),8,100,2,n=>change(()=>item()[k]=n/100),v=>v+'%')},
 oVol:()=>slider('Volume',Math.round((item().vol??1)*100),0,100,5,n=>change(()=>item().vol=n/100),v=>v+'%'),
 oRound:()=>change(()=>{const q=item();q.round=!q.round}),
 oCol:()=>sheet(`<h3>Colour</h3>${colours('setOCol',item().col)}`),
 setOCol:v=>{shut();change(()=>item().col=v)},
 oDel:()=>change(()=>{P.over=P.over.filter(q=>q.id!==pick.id);pick=null}),
 tTime:()=>{const t=item();sheet(`<h3>Timing</h3><div class="lab">Appears</div><input class="line" id="ta" value="${fmt(t.a,1)}" aria-label="Appears"><div class="lab">Disappears</div><input class="line" id="tbx" value="${fmt(t.b,1)}" aria-label="Disappears"><button class="btn" id="ok">Done</button>`);$('#ok').onclick=()=>{const a=parseT($('#ta').value),b=parseT($('#tbx').value);if(a===null||b===null||b<=a||a>=total())return toast('Check the times');shut();change(()=>{const k=item();k.a=a;k.b=Math.min(b,total())})}},
 bgc:()=>sheet(`<h3>Background Colour</h3>${colours('setBg',P.bg||'#000000')}`),
 setBg:v=>{shut();change(()=>P.bg=v)},
 wmSet:v=>{const[k,n]=v.split(':');P.wm[k]=n;wmSheet(wmBefore);paint()},
 wmDone:()=>{shut();U.push(wmBefore);Rd=[];keepProj();draw()},
 wmOff:()=>{shut();U.push(wmBefore);Rd=[];delete P.wm;keepProj();draw()},
 /* recording */
 /* converting several */
 pickC:(v,b)=>{b.classList.toggle('on');b.querySelector('.mk').innerHTML=b.classList.contains('on')?ico('check'):''},
 convertSel:()=>{const ids=[...document.querySelectorAll('[data-a=pickC].on')].map(b=>b.dataset.v);if(!ids.length)return toast('Choose at least one');shut();if(ids.length===1)return convertSheet(ids[0]);
  X={k:'audio',dur:ids.reduce((a,i)=>a+VID[i].dur,0),title:`Convert ${ids.length} Videos`,btn:'Convert',name:ids.length+' files',verb:'Converting',names:ids.map(i=>VID[i].n.replace(/\.\w+$/,''))};exportSheet()},
 /* export */
 tgt:v=>{D.tgt=+v;save();exportSheet()},
 tgtOwn:()=>ask('Largest File Size in MB',D.tgt||20,v=>{const n=+v.replace(',','.');if(n>0)D.tgt=n;save();exportSheet()}),
 meta:()=>{const m=P?.meta||{};sheet(`<h3>Song Details</h3><div class="lab">Title</div><input class="line" id="mt" value="${esc(m.title||'')}" aria-label="Title"><div class="lab">Artist</div><input class="line" id="ma" value="${esc(m.artist||'')}" aria-label="Artist"><div class="lab">Cover</div><input class="line" type="file" accept="image/*" id="mc" aria-label="Cover picture"><button class="btn" id="ok">Done</button>`);$('#ok').onclick=()=>{if(P)P.meta={title:$('#mt').value,artist:$('#ma').value};save();exportSheet()}},
 export:()=>{X={k:P.k,dur:total(),title:'Export',btn:'Export',name:P.name+' (edited)',verb:'Saving'};exportSheet()},
 /* saved files */
 fRename:v=>{const f=D.saved.find(f=>f.id===v),dot=f.n.lastIndexOf('.');ask('Name',f.n.slice(0,dot),n=>{if(n.trim())f.n=n.trim()+f.n.slice(dot);save();draw()})},
 fDel:v=>{shut();const i=D.saved.findIndex(f=>f.id===v);D.trash.unshift({...D.saved.splice(i,1)[0],file:true});save();draw();toast('Moved to Trash')},
 restore:v=>{const i=D.trash.findIndex(p=>p.id===v),x=D.trash.splice(i,1)[0];if(x.file){delete x.file;D.saved.unshift(x)}else D.projects.unshift(x);save();draw()}
});
let wmBefore=null;
function wmSheet(before){wmBefore=before;const w=P.wm,chip=(v,n)=>`<button class="chip ${w.pos===v?'on':''}" data-a="wmSet" data-v="pos:${v}">${n}</button>`;
 sheet(`<h3>Watermark</h3><button class="btn o" data-a="wmPhone">Change Picture</button><div class="lab">Place</div><div class="chips">${chip('tl','Top Left')}${chip('tr','Top Right')}${chip('bl','Bottom Left')}${chip('br','Bottom Right')}${chip('mid','Middle')}${chip('rep','Repeat All Over')}</div><div class="lab">Transparency <b id="wt">${Math.round((1-w.op)*100)}%</b></div><input type="range" id="wo" min="0" max="95" step="5" value="${Math.round((1-w.op)*100)}" aria-label="Transparency"><div class="lab">Size</div><input type="range" id="ws" min="8" max="60" step="2" value="${Math.round(w.size*100)}" aria-label="Size">${w.pos==='rep'?`<div class="lab">Repeats Across <b id="wc">${w.count}</b></div><input type="range" id="wn" min="2" max="8" step="1" value="${w.count}" aria-label="Repeats across">`:''}<div class="two"><button class="btn o" data-a="wmOff">Remove</button><button class="btn" data-a="wmDone">Done</button></div>`);
 $('#wo').oninput=e=>{w.op=1-e.target.value/100;$('#wt').textContent=e.target.value+'%';paint()};$('#ws').oninput=e=>{w.size=e.target.value/100;paint()};if($('#wn'))$('#wn').oninput=e=>{w.count=+e.target.value;$('#wc').textContent=w.count;paint()};paint()}
function partsExport(n){X={k:'audio',dur:total(),title:`Export ${n} Files`,btn:'Export',name:P.name,verb:'Saving',names:Array.from({length:n},(_,i)=>`${P.name} (${i+1})`)};exportSheet()}

/* ---------- Export choices ---------- */
function audioQ(dur){const q=D.aq,lossy=q.fmt==='MP3'||q.fmt==='M4A',size=q.fmt==='WAV'?dur*176400:q.fmt==='FLAC'?dur*105000:dur*q.rate*125;
 return`<div class="lab">Format</div>${seg('fmt',q.fmt,[['MP3','MP3'],['WAV','WAV'],['M4A','M4A'],['FLAC','FLAC']])}${lossy?`<div class="lab">Quality (kbps). Lower is a smaller file.</div>${seg('rate',q.rate,[64,96,128,192,256,320].map(r=>[r,r]))}`:''}<div class="row"><span class="g sub">Expected Size</span><b>${MB(size)}</b></div>`}
function exportSheet(){const q=D.vq,dur=X.dur;
 if(X.k==='audio'){sheet(`<h3>${X.title}</h3>${audioQ(dur)}${D.aq.fmt!=='WAV'&&!X.names&&P?.k==='audio'?'<button class="btn o" data-a="meta">Song Details</button>':''}<button class="btn" data-a="doExport">${X.btn}</button>`);return}
 const top=Math.max(...P.clips.map(c=>VID[c.src].res)),tf=Math.max(...P.clips.map(c=>VID[c.src].fps)),max=RES.find(r=>r>=top)||2160;
 const res=Math.min(q.res,max),fps=Math.min(q.fps,tf>30?60:30);X.res=res;X.fps=fps;
 const full=dur*(VBR[res]*(fps===60?1.5:fps===24?.85:1)+192000)/8,t=D.tgt||0,size=t?Math.min(full,t*1e6):full;
 sheet(`<h3>${X.title}</h3><div class="lab">Resolution</div>${seg('res',res,RES.map(r=>[r,RN[r],r>max]))}<div class="lab">Frame Rate</div>${seg('fps',fps,[24,30,60].map(f=>[f,f,f>30&&tf<60]))}<div class="lab">${ico('compress',18)} Smaller File (MB)</div>${seg('tgt',[0,10,25,50].includes(t)?t:-1,[[0,'Off'],[10,'10'],[25,'25'],[50,'50']])}<button class="btn o" data-a="tgtOwn">${[0,10,25,50].includes(t)?'Type a Size':'Up to '+t+' MB'}</button><div class="row"><span class="g sub">Expected Size</span><b>${MB(size)}</b></div><button class="btn" data-a="doExport">${X.btn}</button>`)}

/* ---------- Screens ---------- */
const help0=V.help;
V.help=()=>{const v=help0();v.html+=[['Resize','Pick the new shape, then pinch and drag the picture. The video keeps its own shape.'],['Overlays','Drag text, watermark, small video or cover on the picture. Pinch to resize.'],['Volume Points','Add points, then drag the pink dots up or down.'],['Markers','Flags on the timeline. With snapping on, the line and handles stick to them and to clip edges.']].map(([a,b])=>`<h2>${a}</h2><div class="card">${b}</div>`).join('');return v};

