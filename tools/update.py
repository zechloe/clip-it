"""Makes things in the released version, then checks the new version still has them. Run by phone-test.sh."""
import json, sys, time

exec(open("tools/drive.py").read().split("p = Page()")[0])
p = Page()
MINE = "[D.projects.map(x=>x.name),D.saved.map(x=>x.n),D.trash.length,D.look.bg]"

if sys.argv[1] == "before":
    p.js("if(cur==='hello')A.helloDone();window.add=n=>JSON.parse(N.testAdd(n));want='audio';nativePicked([add('tone.mp3')],false);1")
    wait(p, "cur==='edit'&&!busyOpening", 60)
    p.js("change(()=>P.clips[0].fi=2);D.aq.fmt='MP3';A.export();A.doExport();1")
    wait(p, "job&&job.state!=='run'", 120)
    p.js("job=null;hist=[];cur='home';D.look.bg=Object.keys(BGS)[1];look();D.trash.push({id:'tz',name:'In Trash',k:'audio',clips:[],trashed:Date.now()});save();draw();1")
    with open("before.json", "w") as f:
        json.dump(p.js(MINE), f)
    time.sleep(2)
else:
    with open("before.json") as f:
        before = json.load(f)
    now = p.js(MINE)
    check("update keeps projects, saved files, Trash and colours", now == before and before[0] and before[1], (before, now))
    p.js("A.openProj(D.projects[0].id);1")
    wait(p, "cur==='edit'&&!busyOpening", 60)
    check("an old project opens after updating", p.js("P.clips[0].fi") == 2)
    check("no page errors after updating", not p.errors, p.errors[:3])
    if problems:
        raise SystemExit(1)
