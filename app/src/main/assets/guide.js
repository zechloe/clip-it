/* Tool Guide, no two saved files with one name, and text that stays with its clip. */
const uniq=n=>{const dot=n.lastIndexOf('.');let m=n,i=2;while(D.saved.some(f=>f.n===m))m=n.slice(0,dot)+' '+(i++)+n.slice(dot);return m};
/* each tool: symbol, name, what it does */
const T_={
 split:['split','Split','Cuts the clip in two where the white line is.'],
 trim:['trim','Trim','Shortens the start or end.'],
 fade:['fin','Fade','Opens Fade In and Fade Out, and shows the dots you can drag.'],
 fin:['fin','Fade In','The sound, and picture, come up gently from nothing.'],
 fout:['fout','Fade Out','The sound, and picture, die away gently at the end.'],
 sound:['sliders','Sound','Opens the tools that change how it sounds.'],
 vol:['vol','Volume','Makes it louder or quieter.'],
 mute:['mute','Mute','Turns the sound off. The picture and timing stay.'],
 speed:['speed','Speed','Plays it faster or slower.'],
 even:['even','Even Out','Brings quiet and loud parts closer to the same loudness.'],
 pitch:['pitch','Pitch','Makes voices and music higher or deeper.'],
 tone:['tone','Tone','Adds or removes bass and treble.'],
 noise:['noise','Noise','Reduces steady background noise, like a hum or hiss. It can’t remove every noise.'],
 balance:['balance','Balance','Moves the sound toward the left or right side, or makes both the same.'],
 points:['points','Volume Points','Sets different loudness at different moments. Drag the pink dots.'],
 select:['select','Select','Highlights a part. Drag the two round handles to size it.'],
 del:['bin','Delete','Removes it. Undo brings it back.'],
 keep:['keep','Keep Only','Keeps the highlighted part and removes everything else.'],
 expsel:['expsel','Export Part','Saves just the highlighted part as a new file.'],
 playsel:['play','Play Part','Plays just the highlighted part.'],
 copy:['copy','Copy','Copies it so you can paste it somewhere else.'],
 paste:['paste','Paste','Puts the copied part where the white line is.'],
 repeat:['repeat','Repeat','Plays the highlighted part several times in a row.'],
 add:['plus','Add','Opens the ways to add more sound.'],
 join:['join','Join File','Adds another file to the end.'],
 rec:['rec','Record','Records your voice with the microphone.'],
 silence:['silence','Add Silence','Puts a quiet gap where the white line is.'],
 more:['more','More','Opens the rest of the tools.'],
 gaps:['gaps','Remove Gaps','Finds silent stretches and cuts them out.'],
 xfade:['xfade','Crossfade','Blends the end of one clip into the start of the next.'],
 marks:['marker','Markers','Drops a flag on the timeline. The line and handles can stick to it.'],
 parts:['parts','Split Files','Saves one long recording as several files.'],
 dup:['join','Duplicate','Makes a second copy of the clip right after it.'],
 left:['left','Move Left','Moves the clip earlier. You can also press and hold a clip and drag it.'],
 right:['right','Move Right','Moves the clip later.'],
 play:['play','Play','Plays or pauses.'],
 zin:['zin','Zoom In','Stretches the timeline to show more detail.'],
 zout:['zout','Zoom Out','Shrinks the timeline to show more at once.'],
 undo:['undo','Undo','Takes back your last change.'],
 redo:['redo','Redo','Puts back what you undid.'],
 edit:['trim','Edit','Opens the tools for the clip under the white line.'],
 vaudio:['music','Audio','Opens music, recording and volume points.'],
 music:['music','Music','Adds a song under the video.'],
 text:['text','Text','Adds words on the picture.'],
 overlay:['overlay','Overlay','Opens the things you can put on top of the video.'],
 resize:['shape','Resize','Changes the video’s shape, like tall or square. The picture is not stretched.'],
 addclip:['plus','Add Clip','Adds another video or photo to the end.'],
 video:['video','Video','Opens the tools that change the picture.'],
 zoom:['crop','Zoom','Makes the picture bigger or smaller and moves it.'],
 rotate:['rotate','Rotate','Turns the picture a quarter turn.'],
 mirror:['mirror','Mirror','Flips the picture left to right.'],
 freeze:['freeze','Freeze','Holds the current frame still for a few seconds.'],
 reverse:['reverse','Reverse','Plays the clip backwards.'],
 photo:['photo','Save Photo','Saves the current frame as a picture.'],
 pip:['pip','PIP','Puts a small video or photo in a corner of the main one.'],
 wm:['wm','Watermark','Puts your logo or picture over the video, as see-through as you like.'],
 cover:['cover','Cover','A box that hides something in the picture.'],
 bg:['colour','Background','Picks the colour behind the picture where there is space around it.'],
 etext:['edit','Edit Text','Changes the words.'],
 size:['size','Size','Makes the text bigger or smaller.'],
 colour:['colour','Colour','Changes the text colour.'],
 font:['font','Font','Changes the lettering style.'],
 time:['clock','Timing','Sets when it appears and disappears.']
};
const GUIDE={
 audio:[['Main','select trim split fade sound add more'],['Fade','fin fout'],['Sound','vol speed even pitch tone noise balance points'],['Add','join rec silence paste'],['More','gaps xfade marks parts'],['After Select','del keep expsel playsel copy repeat'],['On a Clip','dup left right'],['Controls','play zin zout undo redo']],
 video:[['Main','edit vaudio text overlay resize select marks addclip'],['On a Clip','split trim fade sound video del more'],['Video','speed zoom rotate mirror freeze reverse photo'],['Sound','mute vol even pitch tone noise balance'],['Audio','music rec points'],['Overlay','pip wm cover bg'],['Text','etext size colour font time'],['After Select','del keep expsel playsel'],['More','dup left right'],['Controls','play undo redo']]
};
let gtab='audio',gq='';
const gBtn=k=>`<button data-a="gInfo" data-v="${k}">${sym(T_[k][0],28)}<span>${T_[k][1]}</span></button>`;
function guideList(){const q=fold(gq);
 if(!q)return`${seg('gTab',gtab,[['audio','Audio'],['video','Video']])}<div class="sub center" style="margin-top:8px">Tap a tool to see what it does.</div>${GUIDE[gtab].map(([h,l])=>`<h2>${h}</h2><div class="card guide">${l.split(' ').map(gBtn).join('')}</div>`).join('')}`;
 const out=['audio','video'].map(tab=>{const seen=new Set(),l=GUIDE[tab].flatMap(([,x])=>x.split(' ')).filter(k=>{const n=T_[k][1];if(seen.has(n)||!fold(n).includes(q))return false;return seen.add(n)});
  return l.length?`<h2>${tab==='audio'?'Audio':'Video'}</h2><div class="card guide">${l.map(gBtn).join('')}</div>`:''}).join('');
 return out||'<p class="empty">Nothing matches.</p>'}
V.guide=()=>({top:head('Tool Guide'),html:`<div class="search" style="flex:none;margin-bottom:6px">${ico('search',22)}<input id="gq" placeholder="Search" aria-label="Search tools" value="${esc(gq)}" autocomplete="off"></div><div id="gl">${guideList()}</div>`});
document.addEventListener('input',e=>{if(e.target.id==='gq'){gq=e.target.value;$('#gl').innerHTML=guideList()}});
Object.assign(A,{
 gTab:v=>{gtab=v;draw();$('#view').scrollTop=0},
 gInfo:k=>{const[i,n,d]=T_[k];sheet(`<div style="display:flex;justify-content:center">${sym(i,44)}</div><h3 style="margin-top:8px">${n}</h3><p>${d}</p><button class="btn" data-a="shut">Close</button>`);$('#sheet').className='dlg'}
});
/* ---------- Text and overlays stay with their clip ---------- */
const layout=()=>P.k==='video'?place().map(o=>({id:o.c.id,src:o.c.src,a:o.a,b:o.b,in:o.c.in,out:o.c.out,sp:o.c.speed||1,rev:!!o.c.rev,still:!!o.c.still})):[];
const srcTime=(o,off)=>o.still?off:o.rev?o.out-off*o.sp:o.in+off*o.sp;
function anchors(){if(!P||P.k!=='video')return null;const l=layout();return{l,sig:JSON.stringify(l),items:[...P.texts,...(P.over||[])].map(q=>{const o=l.find(o=>q.a>=o.a-.001&&q.a<o.b);return o&&{id:q.id,o,off:q.a-o.a}}).filter(Boolean)}}
function reanchor(was){if(!was)return;const l=layout();if(JSON.stringify(l)===was.sig)return;const old=new Set(was.l.map(o=>o.id));
 for(const k of was.items){const q=P.texts.find(q=>q.id===k.id)||(P.over||[]).find(q=>q.id===k.id);if(!q)continue;
  const src=srcTime(k.o,k.off),same=l.find(o=>o.id===k.o.id),has=o=>o.src===k.o.src&&!o.still&&src>=o.in-.001&&src<o.out-.001;
  let n=same,off=k.off;
  if(!k.o.still){if(!same||!has(same))n=l.find(o=>!old.has(o.id)&&has(o))||same;
   if(n&&n.rev===k.o.rev)off=n.rev?(n.out-src)/n.sp:(src-n.in)/n.sp;else off=k.off}
  if(!n)continue; /* its clip was deleted: it keeps the place the cut gave it */
  const dur=(q.b-q.a)*(q.type==='voice'?1:k.o.sp/n.sp);q.a=n.a+clamp(off,0,Math.max(0,n.b-n.a-.1));q.b=q.a+dur}}

/* a tap on Done must not drop the keyboard first and move the button away */
document.addEventListener('mousedown',e=>{const s=$('#sheet');if(!s.hidden&&s.classList.contains('typing')&&e.target.closest('#sheet button'))e.preventDefault()});

/* ---------- Trash empties itself after 30 days ---------- */
const daysLeft=p=>{const n=Math.max(1,Math.ceil(30-(Date.now()-(p.trashed||Date.now()))/DAY));return n+(n===1?' day left':' days left')};
function emptyOld(){[...D.projects,...D.saved].forEach(x=>delete x.trashed);/* clears dates an older version left behind */const old=p=>p.trashed&&Date.now()-p.trashed>=30*DAY;D.trash.filter(p=>p.file&&p.uri&&old(p)).forEach(p=>N.delete(p.uri));D.trash=D.trash.filter(p=>!old(p));save()}

/* Back from the finished screen returns to where you were, not to the save options */
A.back=()=>{popClose();if(cur==='job'&&job&&job.state!=='run'){while(['options','pick','job'].includes(hist.at(-1)))hist.pop();cur=hist.pop()||'home';job=null;return draw()}
 if(cur==='options'){cur=hist.pop()||'home';return draw()}if(cur==='pick')picked=[];back()};


/* ---------- Selecting several, as in Trip Planning: press and hold checks the item and opens its menu,
   tapping others adds them, and the icon turns into a check. ---------- */
let SEL=null;
function mark(on){return `<span class="mark">${on?ico('check',17):''}</span>`.replace('class="mark"',on?'class="mark on"':'class="mark"')}
const selRows=()=>[...document.querySelectorAll('#view [data-hold]')];
function paintSel(){if(SEL&&(SEL.at!==cur||!SEL.keys.size)){SEL=null;popClose()}$('#popshade').classList.toggle('open',!!SEL);if(!SEL)return;
 for(const el of selRows()){const on=SEL.keys.has(el.dataset.hold);el.firstElementChild.outerHTML=mark(on);el.lastElementChild.tagName==='svg'&&el.lastElementChild.remove();el.setAttribute('aria-pressed',on)}
 const files=[...SEL.keys].every(k=>k.startsWith('file|'));
 $('#top').innerHTML=`<button class="ib" data-sel="x" aria-label="Stop Selecting"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><h1>${SEL.keys.size} Selected</h1>${files?`<button class="ib selbtn" data-sel="share" aria-label="Share">${sym('share',22)}</button>`:''}<button class="ib selbtn" data-sel="del" aria-label="Delete">${sym('bin',22)}</button>`}
const listDraw=()=>{$('#fl')&&paintSel()};
document.addEventListener('input',e=>{if(e.target.id==='fq'&&SEL)listDraw()});
function endSel(){if(!SEL)return;SEL=null;popClose();draw()}
function toggleSel(k){popClose();SEL.keys.has(k)?SEL.keys.delete(k):SEL.keys.add(k);SEL.keys.size?draw():endSel()}
function shareSel(){const ids=[...SEL.keys].map(k=>k.split('|')[1]);endSel();A.shareMany(ids)}
function delSel(){const ids=[...SEL.keys].map(k=>k.split('|'));SEL=null;popClose();
 for(const[k,id]of ids){const L=k==='file'?D.saved:D.projects,i=L.findIndex(x=>x.id===id);if(i<0)continue;const x=L.splice(i,1)[0];D.trash.unshift(k==='file'?{...x,file:true}:x)}
 save();draw();toast(`${ids.length} moved to Trash`)}
function holdMenu(el){const k=el.dataset.hold;if(SEL){held=true;return toggleSel(k)}
 SEL={keys:new Set([k]),at:cur};paintSel();const now=selRows().find(e=>e.dataset.hold===k);itemMenu(now)}
document.addEventListener('click',e=>{if(!SEL)return;const stop=()=>{e.preventDefault();e.stopPropagation()};
 const s=e.target.closest('[data-sel]');if(s){stop();return s.dataset.sel==='x'?endSel():s.dataset.sel==='share'?shareSel():delSel()}
 if(e.target.closest('#sheet,#shade'))return;
 /* a menu choice acts on the one item and ends selecting */
 if(e.target.closest('#pop')){if(e.target.closest('[data-pop]')){SEL=null;draw()}return}
 stop();const r=e.target.closest('#view [data-hold]');r?toggleSel(r.dataset.hold):endSel()},true);
$('#view').addEventListener('scroll',()=>{SEL&&popClose()});
