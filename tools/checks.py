"""Path and tool checks that only need the app's page. Run on the test phone by drive.py.

m gives: js(code), check(name, ok, detail), step(name), video(), audio(), drag(x0, y0, x1)."""
import time

HOME = "shut();popClose();stop();job=null;hist=[];cur='home';pick=sel=null;menu=null;menuKey='';draw();1"
# one press of Done, typing into a box first when asked
def ok(value=None):
    return ("" if value is None else "$('#in').value='%s';" % value) + "$('#ok').click();"

def slide(**v):
    return "".join("$('#s_%s').value=%s;" % (k, x) for k, x in v.items()) + "$('#ok').click();"

def run(m):
    js, check, step = m.js, m.check, m.step

    def outside():
        js("$('#shade').click();1")

    @step("home and pages")
    def _():
        js(HOME)
        for i in range(js("document.querySelectorAll('.hub button').length")):
            js(HOME)
            name = js("(()=>{const b=document.querySelectorAll('.hub button')[%d];b.click();return b.textContent})()" % i)
            check("home button " + name, js("cur") != "home", name)
            js("nativeBack();1")
            check("Back from " + name, js("cur") == "home", js("cur"))
        for page in ("settings", "look", "perms", "trash", "help", "guide", "projects", "saved"):
            js(HOME + ";go('%s');1" % page)
            js("nativeBack();1")
            check("Back from " + page, js("cur") == "home", js("cur"))

    @step("search everything")
    def _():
        js(HOME + ";D.projects.push({id:'px',name:'Zebra Project',k:'audio',clips:[]});Q='zebra';draw();1")
        check("finds a project", "Zebra Project" in js("$('#res').textContent"), js("$('#res').textContent"))
        js("Q='convert';draw();1")
        check("finds a tool", "Convert" in js("$('#res').textContent"))
        js("Q='nothinglikethis';draw();1")
        check("says nothing matches", "Nothing matches" in js("$('#res').textContent"))
        js("Q='';D.projects=D.projects.filter(p=>p.id!=='px');draw();1")

    @step("guide and help search")
    def _():
        js(HOME + ";go('guide');gq='rev';$('#gl').innerHTML=guideList();1")
        check("Tool Guide search", "Reverse" in js("$('#gl').textContent"))
        js("document.querySelector('#gl [data-a=gInfo]').click();1")
        check("tool pop-up", js("!$('#sheet').hidden"))
        outside()
        check("tap outside closes it", js("$('#sheet').hidden"))
        js("gq='';hq='';go('help');1")
        for word in ("trim", "watermark", "fade"):
            js("hq='%s';$('#hl').innerHTML=helpList();1" % word)
            check("How It Works finds " + word, "Nothing matches" not in js("$('#hl').textContent"))
        js("hq='';1")

    @step("appearance")
    def _():
        was = js("JSON.stringify(D.look)")
        js(HOME + ";go('look');document.querySelectorAll('.pals button')[1].click();1")
        now = js("JSON.stringify(D.look)")
        check("a palette changes the colours", now != was)
        js("save();1")
        check("colours are kept", js("JSON.stringify(JSON.parse(N.load()).look)") == now)
        js("D.look=JSON.parse(%r);look();save();draw();1" % was)

    @step("boxes close without changing anything")
    def _():
        m.audio()
        before = js("JSON.stringify(P.clips)")
        for a in ("speed", "pitch", "tone", "noise", "balance", "volume", "addSil", "marks", "parts", "points"):
            js("A.%s();1" % a)
            outside()
            check(a + " box: tap outside", js("$('#sheet').hidden&&JSON.stringify(P.clips)") == before)
            js("A.%s();nativeBack();1" % a)
            check(a + " box: Back", js("$('#sheet').hidden&&cur==='edit'"))

    @step("select, keep, split, trim")
    def _():
        m.audio()
        L = js("total()")
        js("A.select();1")
        r = js("(()=>{const b=$('#tl').getBoundingClientRect();return[b.x+b.width/2+(sel.b-T)*pps,b.y+b.height/2,sel.b]})()")
        m.drag(r[0], r[1], r[0] + 40)
        check("drag a Select handle", js("sel.b") > r[2], (r[2], js("sel.b")))
        js("A.typeT('a');" + ok("0:01") + "A.typeT('b');" + ok("0:03") + "1")
        check("type the times", js("[sel.a,sel.b]") == [1, 3], js("[sel.a,sel.b]"))
        js("A.playSel();1")
        time.sleep(1)
        check("Play Part plays it", 1 < js("T") <= 3.1, js("T"))
        js("stop();A.keep();1")
        check("Keep Only", abs(js("total()") - 2) < 0.05, js("total()"))
        js("A.undo();1")
        check("Undo", abs(js("total()") - L) < 0.05)
        js("A.redo();1")
        check("Redo", abs(js("total()") - 2) < 0.05)
        js("A.undo();T=2;A.split();1")
        check("Split", js("P.clips.length") == 2)
        js("pick={id:P.clips[0].id,type:'clip'};draw();A.trim();$('#ta').value='0:00.5';$('#tbx').value='0:01.5';$('#ok').click();1")
        check("Trim", abs(js("clipLen(P.clips[0])") - 1) < 0.05, js("P.clips[0]"))

    @step("copy, paste, repeat, move")
    def _():
        m.audio()
        L = js("total()")
        js("sel={a:1,b:2};A.copy();T=total();A.paste();1")
        check("copy and paste", abs(js("total()") - L - 1) < 0.1, js("total()"))
        js("A.undo();sel={a:1,b:2};A.repeat();" + ok("3") + "1")
        check("repeat", abs(js("total()") - L - 2) < 0.1, js("total()"))
        js("A.undo();T=2;A.split();pick={id:P.clips[0].id,type:'clip'};A.dup();1")
        check("duplicate", js("P.clips.length") == 3)
        js("A.undo();pick={id:P.clips[0].id,type:'clip'};1")
        first = js("P.clips[0].id")
        js("A.move('1');1")
        check("move right", js("P.clips[1].id") == first)
        js("A.move('-1');1")
        check("move left", js("P.clips[0].id") == first)

    @step("sound tools one at a time")
    def _():
        m.audio()
        track = "audioPlan(0,total()).tracks[0]"
        for name, do, test in (
            ("volume", "A.volume();$('#sl').value=50;$('#ok').click();", "Math.abs(P.clips[0].vol-.5)<.01"),
            ("speed", "A.setSpeed('2');", track + ".speed===2"),
            ("pitch", "A.pitch();" + slide(semi=3), track + ".semi===3"),
            ("tone", "A.tone();" + slide(bass=4, treble=-4), track + ".bass===4&&" + track + ".treble===-4"),
            ("noise", "A.setNoise('2');", track + ".noise===2"),
            ("balance", "A.balance();$('#bs').value=50;$('#ok').click();", track + ".pan===50"),
            ("mono", "A.balance();$('#mo').click();$('#ok').click();", track + ".mono===true"),
            ("even out", "A.even();", "P.clips[0].ng>0"),
            ("volume point", "T=2;A.points();$('#ps').value=20;A.addPoint();", "P.vp.length===1"),
            ("marker", "T=3;A.addMark();", "P.marks[0]===3"),
        ):
            js(do + "1")
            check(name, js(test), js("JSON.stringify(P.clips[0])"))
            js("A.undo();pick=sel=null;draw();1")
        js("pick={id:P.clips[0].id,type:'clip'};A.cMute();1")
        check("mute", js("audioPlan(0,total()).tracks.length") == 0)
        js("A.undo();A.setSnap('0');1")
        check("snapping off", js("D.snap===false"))
        js("A.setSnap('1');T=2;A.addMark();T=4;A.addMark();A.partsMk();1")
        check("split at markers", js("X.names.length") == 3, js("X&&X.names"))
        js("A.zoom('1.5');1")
        check("zoom", js("pps") > 0)

    @step("fade dots")
    def _():
        m.audio()
        js("menu='fade';draw();1")
        r = js("(()=>{const b=$('#tl').getBoundingClientRect(),d=dots.find(d=>d.k==='fi');return d?[b.x+d.x,b.y+d.y]:null})()")
        check("fade dot is there", r)
        m.drag(r[0], r[1], r[0] + 60)
        check("drag a fade dot", js("P.clips[0].fi") > 0.2, js("P.clips[0]"))

    @step("video tools one at a time")
    def _():
        m.video()
        seg = "videoPlan(0,total(),720,30).seg[0]"
        pk = "pick={id:P.clips[0].id,type:'clip'};"
        for name, do, test in (
            ("mirror", "A.mirror();", seg + ".fx===true"),
            ("rotate", "A.rotate();", seg + ".rot===90"),
            ("zoom", "A.zoomC();$('#zs').value=150;$('#zs').dispatchEvent(new Event('input'));$('#ok').click();", seg + ".z===1.5"),
            ("speed", "A.setSpeed('2');", seg + ".speed===2"),
            ("reverse", "A.reverse();", seg + ".rev===true"),
            ("freeze", "T=1;A.freeze();" + ok("2"), "videoPlan(0,total(),720,30).seg.some(s=>s.still)"),
            ("resize", "A.setShape('1:1');", "videoPlan(0,total(),720,30).w===720&&videoPlan(0,total(),720,30).h===720"),
            ("background", "A.setBg('#111111');", "videoPlan(0,total(),720,30).bg==='#111111'"),
            ("split", "T=1;A.split();", "P.clips.length===3"),
            ("delete clip", "A.cDel();", "P.clips.length===1"),
        ):
            js(pk + "draw();" + do + "1")
            check("video " + name, js(test), js("JSON.stringify(P.clips[0])"))
            js("A.undo();pick=sel=null;draw();1")
        js("T=0;A.tAdd();" + ok("Sample") + "1")
        js("A.tEdit();" + ok("Changed") + "A.tSize();$('#sl').value=80;$('#ok').click();A.setCol('#ffd84d');A.setFont('Serif');1")
        t = js("P.texts[0]")
        check("text words, size, colour, font", [t["s"], t["size"], t["col"], t["font"]] == ["Changed", 80, "#ffd84d", "Serif"], t)
        js("A.tTime();$('#ta').value='0:01';$('#tbx').value='0:02';$('#ok').click();1")
        check("text timing", js("[P.texts[0].a,P.texts[0].b]") == [1, 2], js("P.texts[0]"))

    @step("what was broken before")
    def _():
        # Trash: a restored item starts its 30 days again
        js(HOME + ";D.trash.unshift({id:'tz',name:'Old One',k:'audio',clips:[],trashed:Date.now()-40*864e5});A.restore('tz');A.delProj('tz');1")
        check("deleted again gets 30 days", js("daysLeft(D.trash[0])") == "30 days left", js("daysLeft(D.trash[0])"))
        js("D.trash[0].trashed=Date.now()-31*864e5;emptyOld();1")
        check("emptied after 30 days", not js("D.trash.some(x=>x.id==='tz')"))
        # Remove Gaps on a reversed clip (the tone is silent from 3 to 4.5 seconds)
        m.audio()
        js("P.clips[0].rev=true;draw();A.gaps();$('#ok').click();1")
        kept = js("P.clips.map(c=>[c.in,c.out])")
        check("Remove Gaps, reversed", len(kept) == 2 and kept[0][0] > 4 and kept[1][1] < 3.5, kept)
        # tapping outside keeps a zoom
        m.video()
        js("pick={id:P.clips[0].id,type:'clip'};draw();A.zoomC();$('#zs').value=200;$('#zs').dispatchEvent(new Event('input'));1")
        outside()
        check("zoom kept and can be undone", js("P.clips[0].z===2&&U.length===1"))
        js("const b=snap();P.wm={src:P.clips[0].src,pos:'br',size:.22,op:.6,count:3,x:.5,y:.5};wmSheet(b);1")
        outside()
        check("watermark kept and can be undone", js("!!P.wm&&U.length===2"))
        # a recording is not thrown away by a stray tap, and leaving the app keeps it
        m.audio()
        n = js("P.clips.length")
        js("A.record();A.recGo();1")
        time.sleep(2)
        outside()
        js("nativeBack();1")
        check("still recording", js("recording&&!$('#sheet').hidden"))
        js("nativePause();1")
        for _i in range(40):
            if js("P.clips.length") > n:
                break
            time.sleep(0.5)
        check("leaving keeps the recording", js("!recording&&P.clips.length") == n + 1)

    @step("lists")
    def _():
        js(HOME + ";window.kept=D.saved.slice();D.saved=[{id:'f1',n:'Beta (part).mp3',k:'audio',uri:'x1',info:'x',when:Date.now()},{id:'f2',n:'Alpha.mp4',k:'video',uri:'x2',info:'x',when:Date.now()-40*864e5}];go('saved');1")
        js("$('#fq').value='alp';$('#fq').dispatchEvent(new Event('input',{bubbles:true}));1")
        check("saved files search", js("shown().map(f=>f.id).join()") == "f2")
        js("F.q='';F.sort='az';1")
        check("sort by name", js("shown().map(f=>f.id).join()") == "f2,f1")
        js("F.sort='new';F.type='video';1")
        check("type filter", js("shown().map(f=>f.id).join()") == "f2")
        js("F.type='all';F.date='week';1")
        check("date filter", js("shown().map(f=>f.id).join()") == "f1")
        js("F.date='any';F.edit='part';1")
        check("change filter", js("shown().map(f=>f.id).join()") == "f1")
        js("F.edit='all';D.saved=window.kept;D.projects.unshift({id:'p9',name:'Before',k:'audio',clips:[]});go('projects');A.delProj('p9');1")
        check("delete a project", js("D.trash[0].id==='p9'"))
        js("A.restore('p9');D.projects=D.projects.filter(p=>p.id!=='p9');save();1")

    @step("failed save")
    def _():
        js(HOME + ";job={state:'fail',msg:'Not enough storage.'};go('job');1")
        check("says why and offers Try Again", "Free up some space" in js("$('#view').textContent") and js("$('#foot').textContent") == "Try Again")
        js("job=null;1")

    js(HOME)
