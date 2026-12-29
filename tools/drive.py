"""Drives the real app on a test phone through its page. Used by phone-test.sh."""
import json, subprocess, time, traceback, urllib.request
import websocket
import checks

A = "app.mediaeditor"
problems = []

def adb(*c):
    return subprocess.run(["adb", *c], capture_output=True, text=True).stdout.strip()

def sh(c):
    return adb("shell", c)

class Page:
    def __init__(self):
        for _ in range(60):
            pid = sh("pidof " + A)
            if pid:
                adb("forward", "tcp:9333", "localabstract:webview_devtools_remote_" + pid.split()[0])
                try:
                    pages = json.load(urllib.request.urlopen("http://localhost:9333/json"))
                except Exception:
                    pages = []
                for p in pages:
                    if p["url"].endswith("index.html"):
                        self.ws = websocket.create_connection(p["webSocketDebuggerUrl"], suppress_origin=True, timeout=240)
                        self.n = 0
                        self.errors = []
                        self.send("Runtime.enable")
                        time.sleep(2)
                        return
            time.sleep(1)
        raise AssertionError("no page")

    def send(self, method, params=None):
        self.n += 1
        self.ws.send(json.dumps({"id": self.n, "method": method, "params": params or {}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("method") == "Runtime.exceptionThrown":
                self.errors.append(json.dumps(m["params"]["exceptionDetails"])[:400])
            if m.get("id") == self.n:
                return m["result"]

    def js(self, code):
        r = self.send("Runtime.evaluate", {"expression": code, "awaitPromise": True, "returnByValue": True})
        assert "exceptionDetails" not in r, json.dumps(r["exceptionDetails"])[:600]
        return r["result"].get("value")

def shot(name):
    time.sleep(1.2)
    with open("screens/%s.png" % name, "wb") as f:
        f.write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True).stdout)

def wait(p, code, secs=60):
    end = time.time() + secs
    while time.time() < end:
        if p.js(code):
            return
        time.sleep(0.5)
    raise AssertionError("waited %s seconds for %s" % (secs, code))

def check(name, ok, detail=""):
    print(("ok   " if ok else "FAIL ") + name + ("" if ok else "  " + str(detail)))
    if not ok:
        problems.append("%s: %s" % (name, str(detail)[:200]))

def step(name):
    def run(fn):
        try:
            fn()
            print("done " + name)
        except Exception as e:
            traceback.print_exc()
            check(name, False, e)
            try:
                shot("fail-" + name.replace(" ", "-"))
                p.js("job=null;shut();popClose();stop();hist=[];cur='home';pick=sel=null;busyOpening=false;draw()")
            except Exception:
                pass
    return run

def pull(folder, name):
    local = "out/" + name.replace(" ", "_")
    adb("pull", "/sdcard/%s/Clip It/%s" % (folder, name), local)
    r = subprocess.run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", local], capture_output=True, text=True)
    return local, json.loads(r.stdout or "{}")

def stream(info, kind):
    return next((s for s in info.get("streams", []) if s["codec_type"] == kind), None)

def seconds(info):
    return float(info.get("format", {}).get("duration", 0))

def loud(path, start, length):
    r = subprocess.run(["ffmpeg", "-ss", str(start), "-t", str(length), "-i", path, "-vn", "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True)
    for line in r.stderr.splitlines():
        if "mean_volume" in line:
            return float(line.split(":")[1].split()[0])
    return -999

p = Page()
p.js("window.F={};window.add=n=>{const s=N.testAdd(n);if(!s)throw new Error('cannot add '+n);return F[n]=JSON.parse(s)};1")

def give(want, *names):
    got = ",".join("add('%s')" % n for n in names)
    p.js("want='%s';nativePicked([%s],false);1" % (want, got))
    wait(p, "!busyOpening", 90)
    time.sleep(0.5)

def save(label, secs=240):
    """Presses the export button on the options page and waits for the file."""
    p.js("A.doExport();1")
    wait(p, "job&&job.state!=='run'", secs)
    state = p.js("[job.state,job.msg||'',(job.results||[]).map(r=>r.n)]")
    check(label + " saved", state[0] == "done", state)
    names = state[2]
    p.js("job=null;hist=hist.filter(h=>h!=='job'&&h!=='options');cur=P&&hist.includes('edit')?'edit':'home';if(cur==='home')hist=[];draw();1")
    return names

def home():
    p.js("job=null;shut();stop();hist=[];cur='home';pick=sel=null;draw();1")

shot("01-first-open")

@step("start")
def _():
    check("first screen", p.js("cur") in ("hello", "home"), p.js("cur"))
    p.js("A.helloDone();1")
    shot("02-home")

@step("audio open")
def _():
    give("audio", "tone.mp3")
    d = p.js("[cur,P&&P.k,total(),AUD[P.clips[0].src].data.length]")
    check("MP3 opens", d[0] == "edit" and abs(d[2] - 8) < 0.15, d)
    p.js("A.pp();1")
    time.sleep(2)
    t = p.js("T")
    check("preview plays", 0.8 < t < 3.5, t)
    p.js("stop();paint();1")
    shot("03-audio")

@step("audio formats")
def _():
    for f, codec in (("MP3", "mp3"), ("WAV", "pcm_s16le"), ("M4A", "aac"), ("FLAC", "flac")):
        p.js("P.meta={title:'Test Title',artist:'Test Artist'};D.aq.fmt='%s';A.export();1" % f)
        n = save(f)
        path, info = pull("Music", n[0])
        s = stream(info, "audio")
        check(f + " is right", s and s["codec_name"] == codec and abs(seconds(info) - 8) < 0.2, (n, seconds(info), s and s["codec_name"]))
        tags = {k.lower(): v for k, v in {**info.get("format", {}).get("tags", {}), **(s or {}).get("tags", {})}.items()}
        if f != "WAV":
            check(f + " has its title", tags.get("title") == "Test Title", tags)

@step("audio edits")
def _():
    p.js("change(()=>{const c=P.clips[0];c.fi=2;c.fo=2});D.aq.fmt='WAV';delete P.meta;A.export();1")
    n = save("fades")
    path, info = pull("Music", n[0])
    a, b, c = loud(path, 0, 0.4), loud(path, 2.2, 0.6), loud(path, 7.6, 0.4)
    check("fade in and out", a < b - 8 and c < b - 8, (a, b, c))
    p.js("sel={a:3,b:4.5};A.delSel();1")
    check("delete a part", abs(p.js("total()") - 6.5) < 0.05, p.js("total()"))
    p.js("A.undo();sel={a:1,b:3};A.expSel();1")
    n = save("part")
    path, info = pull("Music", n[0])
    check("export part", abs(seconds(info) - 2) < 0.1, seconds(info))
    p.js("sel=null;change(()=>{const c=P.clips[0];c.fi=0;c.fo=0;c.speed=2;c.semi=4;c.bass=6;c.treble=-6;c.noise=1;c.pan=-60});A.export();1")
    n = save("speed pitch tone")
    path, info = pull("Music", n[0])
    check("speed", abs(seconds(info) - 4) < 0.15, seconds(info))
    p.js("A.undo();T=2;change(()=>insertAt(2,[{src:'sil',in:0,out:2,vol:1}]));P.xf=0;A.export();1")
    n = save("silence")
    path, info = pull("Music", n[0])
    check("add silence", abs(seconds(info) - 10) < 0.15 and loud(path, 2.3, 1.4) < -60, (seconds(info), loud(path, 2.3, 1.4)))
    p.js("A.undo();1")
    p.js("A.partsEq();document.querySelector('#in').value='4';document.querySelector('#ok').click();1")
    n = save("parts")
    check("four parts", len(n) == 4 and abs(seconds(pull("Music", n[2])[1]) - 2) < 0.1, n)
    p.js("A.gaps();document.querySelector('#ok').click();1")
    t = p.js("total()")
    check("remove gaps", 6.4 < t < 7.0, t)
    p.js("A.undo();1")

@step("join other kinds")
def _():
    give("addA", "low.wav")
    give("addA", "voice.m4a")
    t = p.js("total()")
    check("join WAV and M4A", abs(t - 19) < 0.3, t)
    p.js("change(()=>P.xf=1);D.aq.fmt='MP3';D.aq.rate=128;A.export();1")
    n = save("crossfade join")
    path, info = pull("Music", n[0])
    check("crossfade", abs(seconds(info) - 17) < 0.3, seconds(info))

@step("record")
def _():
    before = p.js("P.clips.length")
    p.js("A.record();A.recGo();1")
    time.sleep(3)
    p.js("A.recGo();1")
    wait(p, "P.clips.length>%d" % before, 30)
    check("recording added", True)

@step("video open")
def _():
    home()
    give("video", "wide.mp4", "tall.mp4", "photo.jpg")
    d = p.js("[cur,P.k,total(),P.clips.map(c=>[VID[c.src].res,VID[c.src].dur,!!AUD[c.src]]),F['tall.mp4'].w,F['tall.mp4'].h,VID[P.clips[1].src].el.videoWidth]")
    check("videos and photo open", d[1] == "video" and abs(d[2] - 13) < 0.3, d)
    check("upright video stays upright", d[4] == 360 and d[5] == 640 and d[6] == 360, d)
    p.js("T=1;paint();1")
    time.sleep(1)
    shot("04-video")
    p.js("T=7;paint();1")
    time.sleep(1)
    shot("05-upright")
    p.js("T=0;A.pp();1")
    time.sleep(2.5)
    t = p.js("T")
    check("video preview plays", 1 < t < 4, t)
    p.js("stop();paint();1")

def frame(path, t, name):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", str(t), "-i", path, "-frames:v", "1", "screens/%s.png" % name])

@step("video plain export")
def _():
    p.js("D.vq={res:720,fps:30};A.export();1")
    shot("06-export")
    n = save("video", 600)
    path, info = pull("Movies", n[0])
    v, a = stream(info, "video"), stream(info, "audio")
    check("video file", v and a and v["codec_name"] == "h264" and (v["width"], v["height"]) == (1280, 720) and abs(seconds(info) - 13) < 0.3,
          (v and (v["width"], v["height"]), seconds(info)))
    frame(path, 1, "20-wide"); frame(path, 7, "21-tall"); frame(path, 11, "22-photo")

@step("video edits")
def _():
    give("music", "tone.mp3")
    give("pip", "tall.mp4")
    give("wm", "logo.png")
    p.js("P.wm.pos='tl';A.wmDone();1")
    p.js("T=0.5;A.cover();1")
    p.js("T=0.5;change(()=>{P.texts.push({id:'t1',s:'Sample Words',x:.5,y:.8,size:48,col:'#ffffff',font:'Classic',a:0,b:4})});1")
    p.js("""change(()=>{const c=P.clips;c[0].fi=1;c[0].rot=0;c[0].fx=true;c[0].z=1.3;c[1].speed=2;c[2].fo=1;});
      pick={id:P.clips[0].id,type:'clip'};T=2;A.freeze();document.querySelector('#ok').click();
      pick={id:P.clips.at(-2).id,type:'clip'};A.reverse();pick=null;change(()=>{P.shape='9:16';P.bg='#203060'});T=1;paint();1""")
    time.sleep(1)
    shot("07-edited")
    total = p.js("total()")
    p.js("D.vq={res:480,fps:30};A.export();1")
    n = save("edited video", 600)
    path, info = pull("Movies", n[0])
    v = stream(info, "video")
    check("edited video file", v and (v["width"], v["height"]) == (480, 854) and abs(seconds(info) - total) < 0.3, (v and (v["width"], v["height"]), seconds(info), total))
    frame(path, 0.3, "23-fading"); frame(path, 1.5, "24-overlays"); frame(path, total - 2, "25-late")
    p.js("A.still();1")
    time.sleep(2)
    check("save photo", p.js("D.saved[0].k") == "photo", p.js("D.saved[0]"))
    p.js("sel={a:1,b:3};A.expSel();1")
    n = save("video part", 600)
    check("video part", abs(seconds(pull("Movies", n[0])[1]) - 2) < 0.2, n)
    p.js("sel=null;D.vq={res:720,fps:24};A.export();A.small('1');1")
    shot("26-smaller-file")
    expect = p.js("total()*(videoRate(720,24)+192000)/8")
    n = save("smaller video", 600)
    path, info = pull("Movies", n[0])
    v = stream(info, "video")
    check("smaller file", int(info["format"]["size"]) < expect * 1.3 and min(v["width"], v["height"]) == 720, (info["format"]["size"], expect, v["width"], v["height"]))
    p.js("D.small=0;1")

@step("convert and extract")
def _():
    home()
    p.js("A.new('convert');1")
    D = "D.aq.fmt='MP3';D.aq.rate=192;"
    give("convert", "wide.mp4", "tall.mp4")
    p.js(D + "A.res;1")
    n = save("convert two")
    check("two converted", len(n) == 2 and abs(seconds(pull("Music", n[0])[1]) - 6) < 0.2, n)
    home()
    p.js("A.new('extract');1")
    give("extract", "wide.mp4")
    n = save("extract")
    path, info = pull("Music", n[0])
    check("extract keeps the sound", stream(info, "audio")["codec_name"] == "aac" and abs(seconds(info) - 6) < 0.2, (n, seconds(info)))

@step("cancel")
def _():
    home()
    give("video", "wide.mp4")
    p.js("D.vq={res:1080,fps:30};A.export();A.doExport();1")
    time.sleep(1.5)
    shot("08-saving")
    p.js("A.cancel();1")
    wait(p, "JSON.parse(N.job()).state!=='run'", 30)
    time.sleep(2)
    left = sh("ls '/sdcard/Movies/Clip It' | grep -c pending || true")
    check("cancel leaves nothing", left == "0", left)

@step("background")
def _():
    home()
    give("video", "wide.mp4")
    p.js("D.vq={res:720,fps:30};A.export();A.doExport();1")
    sh("input keyevent 3")
    time.sleep(4)
    sh("cmd statusbar expand-notifications")
    shot("09-notification")
    sh("cmd statusbar collapse")
    time.sleep(20)
    sh("am start -n %s/.MainActivity" % A)
    wait(p, "!job||job.state!=='run'", 200)
    check("saves in the background", p.js("job&&job.state") == "done", p.js("job"))
    shot("10-finished")

@step("saved files")
def _():
    home()
    p.js("go('saved');1")
    shot("11-saved")
    f = p.js("D.saved.find(f=>f.k==='audio')")
    ext = f["n"].rsplit(".", 1)[1]
    p.js("A.fRename('%s');document.querySelector('#in').value='Renamed File';document.querySelector('#ok').click();1" % f["id"])
    check("rename", sh("ls '/sdcard/Music/Clip It/Renamed File.%s'" % ext).endswith(ext), p.js("D.saved.find(f=>f.id==='%s').n" % f["id"]))
    p.js("A.openFile('%s');1" % f["id"])
    time.sleep(3)
    shot("12-open")
    sh("input keyevent 4")
    time.sleep(1)
    sh("am start -n %s/.MainActivity" % A)
    time.sleep(1)
    p.js("A.share('%s');1" % f["id"])
    time.sleep(3)
    shot("13-share")
    sh("input keyevent 4")

@step("selecting several")
def _():
    home()
    check("home order", p.js("[...document.querySelectorAll('.hub span')].map(e=>e.textContent)") == ["Convert", "Extract Audio", "Edit Video", "Edit Audio", "Projects", "Saved Files"])
    p.js("go('saved');1")
    n = p.js("D.saved.length")
    p.js("holdMenu(document.querySelector('#view [data-hold]'));held=false;1")
    shot("14-held")
    p.js("popClose();1")
    p.js("document.querySelectorAll('#view [data-hold]')[1].click();1")
    check("two selected", p.js("document.querySelector('#top h1').textContent") == "2 Selected", p.js("document.querySelector('#top').textContent"))
    shot("15-two-selected")
    p.js("document.querySelector('[data-sel=share]').click();1")
    time.sleep(3)
    shot("16-share-two")
    sh("input keyevent 4")
    time.sleep(1)
    p.js("holdMenu(document.querySelector('#view [data-hold]'));held=false;popClose();document.querySelectorAll('#view [data-hold]')[1].click();1")
    p.js("document.querySelector('[data-sel=del]').click();1")
    check("two moved to Trash", p.js("D.saved.length") == n - 2, (n, p.js("D.saved.length")))
    p.js("D.trash.slice(0,2).map(x=>x.id).forEach(i=>A.restore(i));1")
    check("both come back", p.js("D.saved.length") == n)
    p.js("go('saved');holdMenu(document.querySelector('#view [data-hold]'));held=false;1")
    p.js("nativeBack();nativeBack();1")
    check("Back ends selecting", p.js("!SEL&&cur==='saved'"))

@step("keyboard")
def _():
    home()
    give("video", "wide.mp4")
    tall = p.js("innerHeight")
    p.js("A.tAdd();1")
    box = sh("dumpsys window InputMethod | grep -m1 -E 'isVisible|mViewVisibility'")
    r = p.js("(()=>{const b=document.querySelector('#in').getBoundingClientRect();return[b.x+b.width/2,b.y+b.height/2,devicePixelRatio,document.querySelector('#top').getBoundingClientRect().top]})()")
    top = 24 * r[2]
    sh("input tap %d %d" % (r[0] * r[2], r[1] * r[2] + top + 30))
    time.sleep(2.5)
    up = p.js("[innerHeight,document.querySelector('#sheet').getBoundingClientRect().bottom]")
    shot("14-keyboard")
    check("box sits on the keyboard", up[0] < tall - 100 and abs(up[1] - up[0]) < 3, (tall, up, box))
    sh("input keyevent 4")
    time.sleep(2)
    down = p.js("[innerHeight,document.querySelector('#sheet').getBoundingClientRect().bottom]")
    shot("15-keyboard-closed")
    check("box goes back down", abs(down[0] - tall) < 3 and abs(down[1] - down[0]) < 3, (tall, down))

@step("phone picker")
def _():
    home()
    sh("mkdir -p /sdcard/Download")
    adb("push", "media/voice.m4a", "/sdcard/Download/picked.m4a")
    sh("content call --uri content://media --method scan_volume --arg external_primary")
    time.sleep(8)
    p.js("A.new('audio');A.phone();1")
    time.sleep(4)
    shot("16-picker")
    import re
    def tap(pattern):
        sh("uiautomator dump /sdcard/u.xml")
        m = re.search(pattern + r'[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', sh("cat /sdcard/u.xml"))
        if m:
            x1, y1, x2, y2 = map(int, m.groups())
            sh("input tap %d %d" % ((x1 + x2) // 2, (y1 + y2) // 2))
            time.sleep(2)
        return bool(m)
    # "Recent" is often empty on a test phone, so go to Downloads
    tap('content-desc="Show roots"')
    tap('text="Downloads?"')
    shot("16-downloads")
    for _i in range(3):
        sh("uiautomator dump /sdcard/u.xml")
        x = sh("cat /sdcard/u.xml")
        m = re.search(r'text="picked[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)
        if m:
            a, b, c, d = map(int, m.groups())
            sh("input tap %d %d" % ((a + c) // 2, (b + d) // 2))
            break
        time.sleep(2)
    time.sleep(2)
    if sh("dumpsys activity activities | grep -E 'topResumedActivity'").find("documentsui") >= 0:
        sh("uiautomator dump /sdcard/u.xml")
        x = sh("cat /sdcard/u.xml")
        m = re.search(r'text="(?:Open|OPEN|Select|SELECT)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)
        if m:
            a, b, c, d = map(int, m.groups())
            sh("input tap %d %d" % ((a + c) // 2, (b + d) // 2))
    time.sleep(5)
    ok = p.js("cur==='edit'&&P.name.startsWith('picked')")
    check("file chosen with the phone's own picker", ok, p.js("[cur,P&&P.name]"))
    shot("17-picked")

@step("share into the app")
def _():
    home()
    q = sh("content query --uri content://media/external/audio/media --projection _id:_display_name | grep picked | head -1")
    i = q.split("_id=")[1].split(",")[0]
    sh("am start -n %s/.MainActivity -a android.intent.action.SEND -t audio/mp4 --grant-read-uri-permission -d content://media/external/audio/media/%s --eu android.intent.extra.STREAM content://media/external/audio/media/%s" % (A, i, i))
    wait(p, "!$('#sheet').hidden&&!busyOpening", 40)
    check("shared sound asks what to do", p.js("[...document.querySelectorAll('#sheet [data-a=shAs]')].map(b=>b.textContent)") == ["Edit Audio", "Convert"], p.js("$('#sheet').textContent"))
    shot("19-shared-choice")
    p.js("A.shAs('audio');1")
    wait(p, "cur==='edit'&&!busyOpening", 40)
    check("shared file opens", True)
    p.js("change(()=>P.clips[0].fi=1);1")

@step("open with")
def _():
    home()
    listed = sh("cmd package query-activities --brief -a android.intent.action.VIEW -t video/mp4 -d content://media/external/video/media/1")
    check("listed under Open with for videos", A in listed, listed)
    listed = sh("cmd package query-activities --brief -a android.intent.action.VIEW -t audio/mpeg -d content://media/external/audio/media/1")
    check("listed under Open with for songs", A in listed, listed)
    q = sh("content query --uri content://media/external/audio/media --projection _id:_display_name | grep picked | head -1")
    i = q.split("_id=")[1].split(",")[0]
    sh("am start -n %s/.MainActivity -a android.intent.action.VIEW -t audio/mp4 --grant-read-uri-permission -d content://media/external/audio/media/%s" % (A, i))
    wait(p, "!$('#sheet').hidden&&!busyOpening", 40)
    p.js("A.shAs('audio');1")
    wait(p, "cur==='edit'&&!busyOpening", 40)
    check("Open with opens the file", p.js("P.name.startsWith('picked')"), p.js("P.name"))
    p.js("change(()=>P.clips[0].fo=1);1")

@step("screens")
def _():
    home()
    for name in ("settings", "trash", "help", "guide", "projects", "look", "perms"):
        p.js("hist=['home'];cur='home';go('%s');1" % name)
        shot("30-" + name)

def touch(kind, x=0, y=0):
    p.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if kind == "touchEnd" else [{"x": x, "y": y}]})

def drag(x0, y0, x1, hold=0.0):
    touch("touchStart", x0, y0)
    time.sleep(hold)
    for i in range(1, 9):
        touch("touchMove", x0 + (x1 - x0) * i / 8, y0)
        time.sleep(0.05)
    touch("touchEnd")
    time.sleep(0.6)

def brightness(path, t):
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(t), "-i", path, "-frames:v", "1", "-vf", "scale=1:1,format=gray", "-f", "rawvideo", "-"], capture_output=True)
    return r.stdout[0] if r.stdout else -1

@step("projects only after a change")
def _():
    home()
    before = p.js("D.projects.length")
    give("video", "wide.mp4")
    p.js("A.leave();1")
    check("just opening adds no project", p.js("D.projects.length") == before, (before, p.js("D.projects.length")))

@step("drag and trim")
def _():
    home()
    give("video", "wide.mp4", "tall.mp4", "side.mp4")
    ids = p.js("P.clips.map(c=>c.src)")
    r = p.js("(()=>{const b=$('#tl').getBoundingClientRect();return[b.x+b.width/2,b.y+48,b.width,pps]})()")
    drag(r[0] + 40, r[1], r[0] + 190, hold=0.8)
    got = p.js("P.clips.map(c=>c.src)")
    check("press and hold moves a clip", got == ids[1:] + ids[:1], (ids, got))
    shot("40-moved")
    p.js("A.undo();1")
    check("undo takes back the move", p.js("P.clips.map(c=>c.src)") == ids)
    p.js("pick={id:P.clips[0].id,type:'clip'};T=4;draw();1")
    time.sleep(1)
    edge = p.js("$('#tl').getBoundingClientRect().width/2+(clipLen(P.clips[0])-T)*pps+8")
    shot("41-handles")
    drag(edge, r[1], r[0] + 4)
    out = p.js("P.clips[0].out")
    check("white handle trims and snaps to the line", abs(out - 4) < 0.05, out)

@step("deleted original")
def _():
    home()
    for n in ("gone.mp4", "gone.mp3"):
        adb("push", "media/wide.mp4" if n.endswith("mp4") else "media/tone.mp3", "/sdcard/Android/data/%s/files/%s" % (A, n))
    give("video", "wide.mp4", "gone.mp4")
    give("music", "gone.mp3")
    p.js("change(()=>P.music.vol=.5);1")
    pid = p.js("P.id")
    p.js("A.leave();1")
    sh("rm /sdcard/Android/data/%s/files/gone.mp4 /sdcard/Android/data/%s/files/gone.mp3" % (A, A))
    p.js("A.openProj('%s');1" % pid)
    wait(p, "cur==='edit'&&!busyOpening", 40)
    check("says a file is missing", "File Missing" in p.js("$('#sheet').textContent"), p.js("$('#sheet').textContent"))
    shot("42-missing")
    p.js("shut();D.vq={res:480,fps:30};A.export();1")
    check("export warns", "will be black" in p.js("$('#view').textContent"), p.js("$('#view').textContent"))
    shot("43-warning")
    n = save("with a missing file", 600)
    path, info = pull("Movies", n[0])
    a, b = brightness(path, 2), brightness(path, 9)
    check("only the missing clip is black", abs(seconds(info) - 12) < 0.3 and a > 40 and 0 <= b < 25, (seconds(info), a, b))

@step("convert sound files and extract MP3")
def _():
    home()
    p.js("A.new('convert');D.aq.fmt='MP3';D.aq.rate=192;1")
    give("convert", "voice.m4a")
    check("Convert takes a sound file", p.js("cur") == "options", p.js("cur"))
    shot("44-convert-sound")
    n = save("m4a to mp3")
    path, info = pull("Music", n[0])
    check("M4A became MP3", stream(info, "audio")["codec_name"] == "mp3" and abs(seconds(info) - 6) < 0.2, (n, seconds(info)))
    home()
    p.js("A.new('extract');D.xf='MP3';1")
    give("extract", "wide.mp4")
    shot("45-extract")
    n = save("extract as MP3")
    path, info = pull("Music", n[0])
    check("extract as MP3", n[0].endswith(".mp3") and stream(info, "audio")["codec_name"] == "mp3" and abs(seconds(info) - 6) < 0.2, (n, seconds(info)))
    p.js("D.xf='M4A';save();1")
    p.js("go('help');$('#hq').value='m4a to mp3';$('#hq').dispatchEvent(new Event('input',{bubbles:true}));1")
    check("search finds Convert", p.js("[...document.querySelectorAll('#hl h2')].map(e=>e.textContent)") == ["Convert"])
    shot("46-help-search")

@step("closing and reopening")
def _():
    global p
    before = p.js("[D.projects.length,D.saved.length]")
    copies = lambda: sh("run-as %s ls files/imports" % A).split()
    used = copies()
    sh("run-as %s touch files/imports/1_leftover.m4a" % A)
    check("a shared file has a copy", len(used) >= 1 and "1_leftover.m4a" in copies(), copies())
    sh("am force-stop " + A)
    sh("am start -W -n %s/.MainActivity" % A)
    time.sleep(5)
    p = Page()
    after = p.js("[D.projects.length,D.saved.length]")
    check("projects and saved files are kept", before == after, (before, after))
    check("leftover copy removed, used copies kept", sorted(copies()) == sorted(used), (used, copies()))
    p.js("A.openProj(D.projects.find(x=>x.k==='video').id);1")
    wait(p, "cur==='edit'&&!busyOpening", 60)
    check("project reopens", True)
    shot("18-reopened")

class Phone:
    js = staticmethod(lambda code: p.js(code))
    check = staticmethod(check)
    step = staticmethod(step)
    def audio(self):
        home()
        give("audio", "tone.mp3")
        p.js("P.id=uid();draw();1")
    def video(self):
        home()
        give("video", "wide.mp4", "tall.mp4")
    def drag(self, x0, y0, x1):
        drag(x0, y0, x1)

# the app was closed and reopened above, so the helper goes into the page again
p.js("window.F={};window.add=n=>{const s=N.testAdd(n);if(!s)throw new Error('cannot add '+n);return F[n]=JSON.parse(s)};1")
checks.run(Phone())

@step("other files")
def _():
    home()
    give("audio", "clip.flac")
    check("FLAC opens", p.js("cur") == "edit" and abs(p.js("total()") - 5) < 0.2, p.js("cur"))
    home()
    p.js("(async()=>{want='audio';let m;try{m=add('broken.mp3')}catch(e){cantOpen('x');return}await nativePicked([m],false)})();1")
    wait(p, "!busyOpening&&!$('#sheet').hidden", 60)
    check("a broken file says it can't open", "Couldn" in p.js("$('#sheet').textContent"), p.js("$('#sheet').textContent"))
    home()
    for files, want_ in (("add('photo.jpg')", ["Edit Video"]), ("add('wide.mp4'),add('tall.mp4')", ["Edit Video", "Convert"])):
        p.js("nativeShared([%s],false);1" % files)
        wait(p, "!$('#sheet').hidden&&!busyOpening", 40)
        got = p.js("[...document.querySelectorAll('#sheet [data-a=shAs]')].map(b=>b.textContent)")
        check("shared photos and videos ask what to do", got == want_, got)
        p.js("shut();1")
    p.js("nativeShared([add('tone.mp3'),add('wide.mp4')],false);1")
    wait(p, "!$('#sheet').hidden&&!busyOpening", 40)
    p.js("A.shAs('mix');1")
    wait(p, "cur==='edit'&&P.k==='video'&&P.music&&!busyOpening", 60)
    check("a sound and a video shared together are both used", True)

@step("long files and big sizes")
def _():
    home()
    give("audio", "long.m4a")
    p.js("D.aq.fmt='MP3';D.aq.rate=128;A.export();1")
    n = save("20 minute sound", 900)
    check("long sound length", abs(seconds(pull("Music", n[0])[1]) - 1200) < 2)
    home()
    give("video", "long.mp4")
    p.js("D.vq={res:480,fps:30};A.export();1")
    n = save("10 minute video", 1800)
    check("long video length", abs(seconds(pull("Movies", n[0])[1]) - 600) < 2)
    home()
    give("video", "full.mp4")
    p.js("D.vq={res:1080,fps:60};A.export();1")
    n = save("1080p 60", 900)
    v = stream(pull("Movies", n[0])[1], "video")
    check("1080p at 60", v and (v["width"], v["height"]) == (1920, 1080) and v["avg_frame_rate"].startswith("60"), v and (v["width"], v["height"], v["avg_frame_rate"]))

@step("open a video with")
def _():
    home()
    sh("mkdir -p /sdcard/Movies")
    adb("push", "media/wide.mp4", "/sdcard/Movies/openme.mp4")
    sh("content call --uri content://media --method scan_volume --arg external_primary")
    time.sleep(8)
    q = sh("content query --uri content://media/external/video/media --projection _id:_display_name | grep openme | head -1")
    i = q.split("_id=")[1].split(",")[0]
    sh("am start -n %s/.MainActivity -a android.intent.action.VIEW -t video/mp4 --grant-read-uri-permission -d content://media/external/video/media/%s" % (A, i))
    wait(p, "!$('#sheet').hidden&&!busyOpening", 40)
    p.js("A.shAs('video');1")
    wait(p, "cur==='edit'&&P.k==='video'&&!busyOpening", 40)
    check("Open with opens a video", True)

check("no page errors", not p.errors, p.errors[:3])
print()
print("PROBLEMS: %d" % len(problems))
if problems:
    m = "\n".join(problems[:25]).replace("%", "%25").replace("\n", "%0A")
    print("::error title=Phone test problems::" + m)
    raise SystemExit(1)
