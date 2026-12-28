/* The timeline's hand gestures: press and hold to reorder, white handles to trim. */
/* ---------- Press and hold a clip, then drag it left or right ---------- */
let RO=null,roT=null,roI=null;
const RS=56,RG=8;
const roAt=()=>clamp(Math.round((RO.fx-RO.x0-RS/2)/(RS+RG)),0,P.clips.length-1);
function paintReorder(){const cv=$('#tl');if(!cv)return;const[x,W,H]=fit(cv),audio=P.k==='audio',top=audio?RULE+4+Math.max(0,(H-RULE-12-RS)/2):RULE+4,list=P.clips.filter((c,i)=>i!==RO.i),j=roAt();
 const wave=(c,px,py)=>{x.fillStyle=css('ink');const n=(RS-8)/3,step=(c.out-c.in)/n;for(let k=0;k<n;k++){const s=c.in+k*step,h=Math.max(2,clamp(peak(c.src,s,s+step),0,1)*(RS-22));x.fillRect(px+4+k*3,py+(RS-h)/2,2,h)}};
 const tile=(c,px,py)=>{const v=audio?null:VID[c.src];x.save();x.beginPath();x.roundRect(px,py,RS,RS,6);x.clip();x.fillStyle=css('well');x.fillRect(px,py,RS,RS);if(audio)wave(c,px,py);x.translate(px,py);
  if(!v){}else if(v.thumb||v.img){const m=v.thumb||v.img,k=Math.max(RS/m.width,RS/m.height);x.drawImage(m,(RS-m.width*k)/2,(RS-m.height*k)/2,m.width*k,m.height*k)}x.restore();};
 list.forEach((c,i)=>tile(c,RO.x0+(i<j?i:i+1)*(RS+RG),top));
 const px=clamp(RO.fx-RS/2,2,W-RS-2);x.save();x.translate(px+RS/2,top+RS/2);x.scale(1.12,1.12);x.translate(-px-RS/2,-top-RS/2);tile(P.clips[RO.i],px,top);
 x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.roundRect(px,top,RS,RS,6);x.stroke();x.restore();
 x.fillStyle='#fff';x.fillRect(W/2-1,RULE-2,2,H-RULE)}
const roCancel=()=>{clearTimeout(roT);roT=null};
function roEnd(drop){roCancel();if(!RO)return;const{i,iv}=RO,j=roAt();clearInterval(iv);RO=null;
 if(drop&&j!==i){pick={id:P.clips[i].id,type:'clip'};change(()=>{const[c]=P.clips.splice(i,1);P.clips.splice(j,0,c);T=place()[j].a})}else draw()}
/* ---------- Drag the white handles to trim; they snap to the white line ---------- */
const HW=16;let TR=null;
/* the phone's own touch buzz: firm when a clip lifts, light when a handle snaps */
const buzz=light=>{try{N.buzz(!!light)}catch(e){}};
const trimClip=()=>!sel&&pick?.type==='clip'?place().find(o=>o.c.id===pick.id):null;
function paintHandles(){const cv=$('#tl'),o=trimClip();if(!cv||!o)return;const x=cv.getContext('2d'),W=cv.clientWidth,H=cv.clientHeight,top=RULE+4,h=P.k==='audio'?H-top-8:52,X=t=>W/2+(t-T)*pps,a=X(o.a),b=X(o.b);
 x.save();x.strokeStyle='#fff';x.lineWidth=2.5;x.beginPath();x.rect(a,top,b-a,h);x.stroke();
 for(const[px,r]of[[a-HW,[7,0,0,7]],[b,[0,7,7,0]]]){x.fillStyle='#fff';x.beginPath();x.roundRect(px,top-1,HW,h+2,r);x.fill();x.fillStyle='#777';x.beginPath();x.roundRect(px+HW/2-1.5,top+h/2-8,3,16,2);x.fill()}
 if(TR&&TR.c===o.c){const s=(o.b-o.a).toFixed(1)+'s';x.font='bold 12px system-ui';x.textAlign='left';const w=x.measureText(s).width+12,lx=clamp(TR.side==='l'?a+4:b-w-4,4,W-w-4);x.fillStyle='#000c';x.beginPath();x.roundRect(lx,top+4,w,18,5);x.fill();x.fillStyle='#fff';x.fillText(s,lx+6,top+17)}
 x.fillStyle='#fff';x.fillRect(W/2-1,RULE-2,2,H-RULE);x.restore()}
function trimStart(e){const o=trimClip();if(!o||!drag||drag.pinch||drag.fade||drag.vp)return false;const r=e.target.getBoundingClientRect(),px=e.clientX-r.left,y=e.clientY-r.top,X=t=>r.width/2+(t-T)*pps,h=P.k==='audio'?r.height-RULE-12:52;
 if(y<RULE||y>RULE+4+h)return false;const dl=Math.abs(px-(X(o.a)-HW/2)),dr=Math.abs(px-(X(o.b)+HW/2));if(Math.min(dl,dr)>22)return false;
 const c=o.c,free=c.still||c.src==='sil'||!!VID[c.src]?.photo;drag=null;TR={id:e.pointerId,side:dl<dr?'l':'r',c,x:e.clientX,T,a:o.a,len:o.b-o.a,in:c.in,out:c.out,max:free?600:(VID[c.src]||AUD[c.src]).dur,before:snap(),tied:anchors()};return true}
function trimMove(e){const{c,side,len,a}=TR,sp=c.speed||1,dx=(e.clientX-TR.x)/pps;
 const atEnd=(side==='r')!==!!c.rev,room=atEnd?(TR.max-TR.out)/sp:TR.in/sp;
 let n=side==='r'?len+dx:len-dx;const line=side==='r'?TR.T-a:len+a-TR.T;
 const near=Math.abs(n-line)*pps<10;if(near){n=line;if(!TR.snapped)buzz(true)}TR.snapped=near;n=clamp(n,Math.min(.2,len),len+room);
 if(atEnd)c.out=TR.in+n*sp;else c.in=TR.out-n*sp;
 T=side==='l'?TR.T+(n-len):TR.T;paint();
 if(P.k==='video'){const keep=T,o=place().find(o=>o.c===c);T=side==='l'?o.a:Math.max(o.a,o.b-.02);paintPrev();T=keep}}
function trimEnd(){const t=TR;TR=null;if(t.c.in!==t.in||t.c.out!==t.out){U.push(t.before);Rd=[];reanchor(t.tied);keepInside();keepProj()}T=clamp(T,0,total());draw()}
document.addEventListener('pointermove',e=>{if(TR&&e.pointerId===TR.id)trimMove(e)});
for(const n of['pointerup','pointercancel'])document.addEventListener(n,e=>{if(TR&&e.pointerId===TR.id)trimEnd()});
document.addEventListener('pointerdown',e=>{if(e.target.id!=='tl')return;roCancel();roI={id:e.pointerId,x:e.clientX,y:e.clientY};
 if(trimStart(e))return;
 if(sel||!drag||drag.fade||drag.vp||drag.pinch||drag.h||P.clips.length<2)return;
 const r=e.target.getBoundingClientRect(),y=e.clientY-r.top,t=T+(e.clientX-r.left-r.width/2)/pps;
 if(y<RULE||P.k==='video'&&y>RULE+56)return;const i=place().findIndex(o=>t>=o.a&&t<o.b);if(i<0)return;
 roT=setTimeout(()=>{roT=null;const cv=$('#tl');if(!cv||!drag||drag.moved||ptr.size!==1)return;drag=null;buzz();
  const fx=roI.x-cv.getBoundingClientRect().left;RO={i,fx,x0:fx-i*(RS+RG)-RS/2,iv:setInterval(()=>{const W=cv.clientWidth,end=P.clips.length*(RS+RG);
   if(RO.fx<34&&RO.x0<8)RO.x0+=6;else if(RO.fx>W-34&&RO.x0+end>W-8)RO.x0-=6;else return;paintTL()},30)};paintTL()},400)});
document.addEventListener('pointermove',e=>{if(!roI||e.pointerId!==roI.id)return;
 if(roT&&Math.hypot(e.clientX-roI.x,e.clientY-roI.y)>8)roCancel();
 roI.x=e.clientX;if(RO){RO.fx=e.clientX-$('#tl').getBoundingClientRect().left;paintTL()}});
document.addEventListener('pointerup',e=>{if(roI&&e.pointerId===roI.id){roEnd(true);roI=null}});
document.addEventListener('pointercancel',e=>{if(roI&&e.pointerId===roI.id){roEnd(false);roI=null}});
document.addEventListener('contextmenu',e=>{if(e.target.id==='tl')e.preventDefault()});
