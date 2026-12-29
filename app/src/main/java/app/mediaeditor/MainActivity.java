package app.mediaeditor;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.media.MediaRecorder;
import android.net.Uri;
import java.util.Arrays;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.view.HapticFeedbackConstants;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The screens are a page shown in a WebView; everything that touches files happens here. */
public class MainActivity extends Activity {
    private static final String HOME = "https://app.mediaeditor/";
    private WebView web;
    private FrameLayout root;
    private final ExecutorService work = Executors.newFixedThreadPool(3);
    private MediaRecorder recorder;
    private File recording;
    private boolean ready;
    private static boolean tidied;
    private final List<Uri> shared = new ArrayList<>();

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#131315"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#131315"));
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        // the page gets exactly the space between the bars, and above the keyboard while it is up
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            int l, t, r, bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets bars = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                l = bars.left;
                t = bars.top;
                r = bars.right;
                bottom = Math.max(bars.bottom, in.getInsets(WindowInsets.Type.ime()).bottom);
            } else {
                l = in.getSystemWindowInsetLeft();
                t = in.getSystemWindowInsetTop();
                r = in.getSystemWindowInsetRight();
                bottom = in.getSystemWindowInsetBottom();
            }
            v.setPadding(l, t, r, bottom);
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : in.consumeSystemWindowInsets();
        });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setBlockNetworkLoads(true); // nothing is ever fetched from the internet
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        web.addJavascriptInterface(new Bridge(), "N");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest q) {
                return serve(q);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest r) {
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                recreate();
                return true;
            }
        });
        web.loadUrl(HOME + "index.html");
        // once per start of the app, before anything new comes in
        if (!tidied && !ExportService.busy()) Media.tidy(this);
        tidied = true;
        if (b == null) take(getIntent());
    }

    /* ---------- the page's files, and the user's media ---------- */

    private WebResourceResponse serve(WebResourceRequest q) {
        Uri u = q.getUrl();
        List<String> p = u.getPathSegments();
        try {
            if (!"app.mediaeditor".equals(u.getHost()) || p.isEmpty()) return none();
            if (p.size() == 1) {
                String n = p.get(0);
                String type = n.endsWith(".html") ? "text/html" : n.endsWith(".css") ? "text/css" : n.endsWith(".js") ? "text/javascript"
                        : MimeTypeMap.getSingleton().getMimeTypeFromExtension(MimeTypeMap.getFileExtensionFromUrl(n));
                return new WebResourceResponse(type, "utf-8", getAssets().open(n));
            }
            String kind = p.get(0), id = p.get(1);
            if (kind.equals("pcm")) return new WebResourceResponse("application/octet-stream", null, new FileInputStream(Media.preview(this, id)));
            if (kind.equals("pic")) { // any photo the phone can read, as one the page can read
                Bitmap b = Media.bitmap(this, Media.uri(this, id), 2560);
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                b.compress(b.hasAlpha() ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, 92, o);
                return new WebResourceResponse(b.hasAlpha() ? "image/png" : "image/jpeg", null, new ByteArrayInputStream(o.toByteArray()));
            }
            if (kind.equals("thumb")) return new WebResourceResponse("image/jpeg", null, new FileInputStream(Media.thumb(this, id)));
            if (kind.equals("m")) {
                JSONObject m = Media.get(this, id);
                String mime = m.optString("k").equals("video") ? "video/mp4" : "audio/mpeg";
                InputStream in = Media.stream(this, Media.uri(this, id));
                long total = in.available();
                Map<String, String> h = new HashMap<>();
                h.put("Accept-Ranges", "bytes");
                String range = q.getRequestHeaders().get("Range");
                if (range == null || !range.startsWith("bytes=")) {
                    h.put("Content-Length", String.valueOf(total));
                    return new WebResourceResponse(mime, null, 200, "OK", h, in);
                }
                String[] r = range.substring(6).split("-", -1);
                long from = r[0].isEmpty() ? 0 : Long.parseLong(r[0]);
                long to = r.length > 1 && !r[1].isEmpty() ? Long.parseLong(r[1]) : total - 1;
                h.put("Content-Range", "bytes " + from + "-" + to + "/" + total);
                h.put("Content-Length", String.valueOf(to - from + 1));
                // the WebView itself skips to the asked part of the stream
                return new WebResourceResponse(mime, null, 206, "Partial Content", h, in);
            }
        } catch (Exception | OutOfMemoryError e) {
            Log.w("ClipIt", "couldn't serve " + u, e);
        }
        return none();
    }

    private static WebResourceResponse none() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    /* ---------- talking to the page ---------- */

    private void js(String code) {
        runOnUiThread(() -> web.evaluateJavascript(code, null));
    }

    private void reply(String cb, Object value) {
        js("nativeReply(" + JSONObject.quote(cb) + "," + value + ")");
    }

    private class Bridge {
        @JavascriptInterface
        public String load() {
            try {
                return new String(Files.readAllBytes(new File(getFilesDir(), "state.json").toPath()), StandardCharsets.UTF_8);
            } catch (IOException e) {
                return "";
            }
        }

        @JavascriptInterface
        public void save(String json) {
            try {
                File t = new File(getFilesDir(), "state.tmp");
                Files.write(t.toPath(), json.getBytes(StandardCharsets.UTF_8));
                if (!t.renameTo(new File(getFilesDir(), "state.json"))) Log.w("ClipIt", "state not saved");
            } catch (IOException e) {
                Log.w("ClipIt", e);
            }
        }

        @JavascriptInterface
        public void ready() {
            runOnUiThread(() -> {
                ready = true;
                deliver();
            });
        }

        /** mode: audio, video, image, av (video or sound) or any; several: more than one may be chosen. */
        @JavascriptInterface
        public void pick(String mode, boolean several) {
            runOnUiThread(() -> {
                if (mode.equals("image") || mode.equals("video") || mode.equals("any")) {
                    // asked once, the first time; Gallery opens whatever the answer is
                    SharedPreferences seen = getSharedPreferences("asked", MODE_PRIVATE);
                    if (!canReadMedia() && !seen.getBoolean("media", false)) {
                        seen.edit().putBoolean("media", true).apply();
                        waiting = mode;
                        waitingSeveral = several;
                        requestPermissions(mediaPermissions(), 3);
                        return;
                    }
                    if (gallery(mode, several)) return;
                }
                files(mode, several);
            });
        }

        @JavascriptInterface
        public String media(String id) {
            try {
                JSONObject m = Media.get(MainActivity.this, id);
                try (InputStream in = Media.stream(MainActivity.this, Media.uri(MainActivity.this, id))) {
                    in.read();
                }
                return m.toString();
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void export(String json) {
            runOnUiThread(() -> {
                try {
                    String no = ExportService.start(MainActivity.this, json);
                    if (!no.isEmpty()) js("toast('Still saving the last file')");
                } catch (Exception e) {
                    Log.e("ClipIt", "export", e);
                    js("toast('Couldn’t start saving')");
                }
            });
        }

        @JavascriptInterface
        public String job() {
            try {
                return ExportService.status();
            } catch (JSONException e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void jobCancel() {
            ExportService.cancel();
        }

        @JavascriptInterface
        public void jobForget() {
            ExportService.forget();
        }

        @JavascriptInterface
        public String finished() {
            return ExportService.finished(MainActivity.this);
        }

        /** The phone's own touch buzz, so no vibration permission is needed. */
        @JavascriptInterface
        public void buzz(boolean light) {
            runOnUiThread(() -> web.performHapticFeedback(light ? HapticFeedbackConstants.CLOCK_TICK : HapticFeedbackConstants.LONG_PRESS));
        }

        /** Unpacks a file's sound ahead of the screen asking for it. */
        @JavascriptInterface
        public void prepare(String id, String cb) {
            work.execute(() -> {
                boolean ok = true;
                try {
                    JSONObject m = Media.get(MainActivity.this, id);
                    if (m.optBoolean("hasA")) Media.preview(MainActivity.this, id);
                } catch (Exception | OutOfMemoryError e) {
                    Log.w("ClipIt", "prepare " + id, e);
                    ok = false;
                }
                reply(cb, ok);
            });
        }

        @JavascriptInterface
        public String saveImage(String name, String dataUrl) {
            try {
                byte[] d = Base64.decode(dataUrl.substring(dataUrl.indexOf(',') + 1), Base64.DEFAULT);
                Uri u = Store.save(MainActivity.this, new ByteArrayInputStream(d), name);
                return new JSONObject().put("n", Media.nameOf(MainActivity.this, u)).put("uri", u.toString()).toString();
            } catch (Exception e) {
                Log.w("ClipIt", e);
                return "";
            }
        }

        private boolean show(Intent i) {
            try {
                startActivity(i);
                return true;
            } catch (RuntimeException e) {
                return false;
            }
        }

        private boolean exists(Uri u) {
            try (InputStream in = Media.stream(MainActivity.this, u)) {
                return in != null;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean open(String uri, String name) {
            Uri u = Uri.parse(uri);
            return exists(u) && show(new Intent(Intent.ACTION_VIEW).setDataAndType(u, Store.mime(name)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        }

        @JavascriptInterface
        public boolean share(String uris, String name) {
            try {
                JSONArray a = new JSONArray(uris);
                ArrayList<Uri> l = new ArrayList<>();
                for (int i = 0; i < a.length(); i++) if (exists(Uri.parse(a.getString(i)))) l.add(Uri.parse(a.getString(i)));
                if (l.isEmpty()) return false;
                Intent s = l.size() == 1 ? new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, l.get(0))
                        : new Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, l);
                String type = Store.mime(name);
                for (Uri u : l) { // a mix of kinds is shared as the widest type that fits them all
                    String t = getContentResolver().getType(u);
                    if (t == null || t.equals(type) || type.equals("*/*")) continue;
                    String major = type.substring(0, type.indexOf('/') + 1);
                    type = t.startsWith(major) ? major + "*" : "*/*";
                }
                s.setType(type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                ClipData c = ClipData.newRawUri(name, l.get(0));
                for (int i = 1; i < l.size(); i++) c.addItem(new ClipData.Item(l.get(i)));
                s.setClipData(c);
                if (l.size() == 1) s.putExtra(Intent.EXTRA_TITLE, name);
                return show(Intent.createChooser(s, null));
            } catch (JSONException e) {
                return false;
            }
        }

        /** Renames a saved file; returns its new name, or nothing if the phone refused. */
        @JavascriptInterface
        public String rename(String uri, String name) {
            try {
                android.content.ContentValues v = new android.content.ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, Store.clean(name));
                Uri u = Uri.parse(uri);
                if (getContentResolver().update(u, v, null, null) < 1) return "";
                return Media.nameOf(MainActivity.this, u);
            } catch (RuntimeException e) {
                return "";
            }
        }

        /** Only used for Clip It's own saved files, when the Trash empties after 30 days. */
        @JavascriptInterface
        public void delete(String uri) {
            try {
                getContentResolver().delete(Uri.parse(uri), null, null);
            } catch (RuntimeException e) {
                Log.w("ClipIt", e);
            }
        }

        @JavascriptInterface
        public String perms() {
            boolean mic = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            boolean note = getSystemService(NotificationManager.class).areNotificationsEnabled();
            return "{\"mic\":" + mic + ",\"note\":" + note + ",\"media\":" + canReadMedia() + "}";
        }

        @JavascriptInterface
        public void ask(String which) {
            runOnUiThread(() -> {
                List<String> l = new ArrayList<>();
                if (which.equals("media") || which.equals("all")) l.addAll(Arrays.asList(mediaPermissions()));
                if (canReadMedia()) l.removeAll(Arrays.asList(mediaPermissions()));
                if ((which.equals("mic") || which.equals("all")) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
                    l.add(Manifest.permission.RECORD_AUDIO);
                if ((which.equals("note") || which.equals("all")) && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                    l.add(Manifest.permission.POST_NOTIFICATIONS);
                if (l.isEmpty()) js("nativePerms()");
                else requestPermissions(l.toArray(new String[0]), 2);
            });
        }

        /** Opens Android's page for this app, for a permission that was refused for good. */
        @JavascriptInterface
        public void settings() {
            show(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        }

        @JavascriptInterface
        public boolean recStart() {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return false;
            try {
                File dir = new File(getFilesDir(), "rec");
                dir.mkdirs();
                recording = new File(dir, "Recording " + System.currentTimeMillis() + ".m4a");
                recorder = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(MainActivity.this) : new MediaRecorder();
                recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
                recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
                recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
                recorder.setAudioSamplingRate(44100);
                recorder.setAudioEncodingBitRate(192000);
                recorder.setOutputFile(recording.getPath());
                recorder.prepare();
                recorder.start();
                return true;
            } catch (Exception e) {
                Log.w("ClipIt", e);
                stopRecorder();
                return false;
            }
        }

        @JavascriptInterface
        public String recStop(boolean keep) {
            boolean ok = stopRecorder();
            try {
                if (!ok || !keep) {
                    if (recording != null && recording.exists() && !recording.delete()) Log.w("ClipIt", "recording not removed");
                    return "";
                }
                return Media.add(MainActivity.this, Uri.fromFile(recording), "Recording.m4a").toString();
            } catch (Exception e) {
                Log.w("ClipIt", e);
                return "";
            }
        }

        @JavascriptInterface
        public void theme(String colour) {
            runOnUiThread(() -> {
                int c = Color.parseColor(colour);
                root.setBackgroundColor(c);
                web.setBackgroundColor(c);
                getWindow().setStatusBarColor(c);
                getWindow().setNavigationBarColor(c);
                if (Build.VERSION.SDK_INT >= 30) {
                    WindowInsetsController w = getWindow().getInsetsController();
                    if (w != null) w.setSystemBarsAppearance(0, WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
                }
            });
        }

        /** For the automated test on GitHub only: takes a file without the phone's file picker. */
        @JavascriptInterface
        public String testAdd(String name) {
            if (!BuildConfig.DEBUG) return "";
            try {
                return Media.add(MainActivity.this, Uri.fromFile(new File(getExternalFilesDir(null), name)), name).toString();
            } catch (Exception e) {
                Log.e("ClipIt", "testAdd " + name, e);
                return "";
            }
        }
    }

    private boolean stopRecorder() {
        if (recorder == null) return false;
        boolean ok = true;
        try {
            recorder.stop();
        } catch (RuntimeException e) {
            ok = false; // stopped before anything was heard
        }
        recorder.release();
        recorder = null;
        return ok;
    }

    /* ---------- files coming in ---------- */

    private void add(List<Uri> uris, boolean fromShare) {
        work.execute(() -> {
            JSONArray out = new JSONArray();
            boolean failed = false;
            for (Uri u : uris) {
                try {
                    Uri use = u;
                    if (fromShare) use = linkOrKeep(u);
                    else {
                        try {
                            getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        } catch (SecurityException e) {
                            use = linkOrKeep(u);
                        }
                    }
                    out.put(Media.add(this, use, Media.nameOf(this, u)));
                } catch (Exception | OutOfMemoryError e) {
                    Log.w("ClipIt", "couldn't read " + u, e);
                    failed = true;
                }
            }
            js((fromShare ? "nativeShared(" : "nativePicked(") + out + "," + failed + ")");
        });
    }

    private void files(String mode, boolean several) {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                String[] types = mode.equals("audio") ? new String[]{"audio/*"} : mode.equals("video") ? new String[]{"video/*"}
                        : mode.equals("image") ? new String[]{"image/*"} : mode.equals("av") ? new String[]{"video/*", "audio/*"}
                        : new String[]{"video/*", "image/*"};
                i.setType(types.length == 1 ? types[0] : "*/*");
                if (types.length > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types);
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, several);
                try {
                    startActivityForResult(i, 1);
                } catch (RuntimeException e) {
                    js("nativePicked([],true)");
                }
    }

    private String waiting;
    private boolean waitingSeveral;

    private static String[] mediaPermissions() {
        if (Build.VERSION.SDK_INT >= 33) return new String[]{Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO};
        return new String[]{Manifest.permission.READ_EXTERNAL_STORAGE};
    }

    private boolean canReadMedia() {
        for (String p : mediaPermissions())
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) return false;
        return true;
    }

    /** A photo or video in the phone's own library can be used where it is; anything else is copied in. */
    private Uri linkOrKeep(Uri u) throws java.io.IOException {
        if (canReadMedia()) {
            String path = String.valueOf(u.getPath());
            if ("media".equals(u.getAuthority()) && (path.contains("/images/") || path.contains("/video/"))) return u;
            Uri same = original(u);
            if (same != null) return same;
        }
        return Media.keep(this, u);
    }

    /** Gallery can hand over its own address for a file. This finds the one original with that name and size. */
    private Uri original(Uri u) {
        String type = getContentResolver().getType(u);
        if (type == null || !(type.startsWith("image/") || type.startsWith("video/"))) return null;
        Uri library = type.startsWith("video/") ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        String[] want = {android.provider.OpenableColumns.DISPLAY_NAME, android.provider.OpenableColumns.SIZE};
        try (android.database.Cursor c = getContentResolver().query(u, want, null, null, null)) {
            if (c == null || !c.moveToFirst() || c.isNull(0) || c.isNull(1) || c.getLong(1) <= 0) return null;
            try (android.database.Cursor m = getContentResolver().query(library, new String[]{MediaStore.MediaColumns._ID},
                    MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + MediaStore.MediaColumns.SIZE + "=?",
                    new String[]{c.getString(0), String.valueOf(c.getLong(1))}, null)) {
                // two alike: copy rather than guess
                return m != null && m.getCount() == 1 && m.moveToFirst() ? android.content.ContentUris.withAppendedId(library, m.getLong(0)) : null;
            }
        } catch (RuntimeException e) {
            Log.w("ClipIt", "original not found", e);
            return null;
        }
    }

    private static final String GALLERY = "com.sec.android.gallery3d";

    /** Opens Samsung Gallery; false if this phone has none, so the file picker is used instead. */
    private boolean gallery(String mode, boolean several) {
        String type = mode.equals("image") ? "image/*" : mode.equals("video") ? "video/*" : "*/*";
        Uri library = mode.equals("video") ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        Intent one = new Intent(Intent.ACTION_PICK).setDataAndType(library, type);
        // the way that lets Samsung Gallery pick several
        Intent more = new Intent(Intent.ACTION_GET_CONTENT).setType(type).addCategory(Intent.CATEGORY_OPENABLE)
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        for (Intent i : several ? new Intent[]{more, one} : new Intent[]{one, more}) {
            if (mode.equals("any")) i.setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "video/*"});
            if (several) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try {
                startActivityForResult(i.setPackage(GALLERY), 1);
                return true;
            } catch (RuntimeException e) {
                Log.w("ClipIt", "no Gallery", e);
            }
        }
        return false;
    }

    /** Samsung Gallery may answer with its own list instead of the usual one. */
    private static List<Uri> chosen(Intent data) {
        List<Uri> l = new ArrayList<>();
        Bundle extras = data.getExtras();
        Object own = extras == null ? null : extras.get("selectedItems");
        if (own instanceof List)
            for (Object o : (List<?>) own)
                if (o instanceof Uri) l.add((Uri) o);
                else if (o instanceof String) l.add(Uri.parse((String) o));
        if (l.isEmpty() && data.getClipData() != null)
            for (int i = 0; i < data.getClipData().getItemCount(); i++) l.add(data.getClipData().getItemAt(i).getUri());
        if (l.isEmpty() && data.getData() != null) l.add(data.getData());
        l.removeIf(u -> u == null || !"content".equals(u.getScheme()));
        return l;
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code != 1) return;
        List<Uri> l = new ArrayList<>();
        if (result == RESULT_OK && data != null) l = chosen(data);
        if (l.isEmpty()) js("nativePicked([],false)");
        else add(l, false);
    }

    @SuppressWarnings("deprecation")
    private void take(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        List<Uri> l = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(i.getAction())) {
            Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) l.add(u);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) {
            ArrayList<Uri> a = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (a != null) l.addAll(a);
        } else if (Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null) {
            l.add(i.getData());
        }
        if (i.getBooleanExtra("job", false) && ready) js("nativeShowJob()");
        // only what another app hands over, never this app's own private files
        l.removeIf(u -> !"content".equals(u.getScheme()));
        if (l.isEmpty()) return;
        shared.addAll(l);
        deliver();
    }

    private void deliver() {
        if (!ready || shared.isEmpty()) return;
        List<Uri> l = new ArrayList<>(shared);
        shared.clear();
        add(l, true);
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        take(i);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code == 3) {
            if (waiting != null && !gallery(waiting, waitingSeveral)) files(waiting, waitingSeveral);
            waiting = null;
            return;
        }
        js("nativePerms(true)");
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.nativeBack?nativeBack():false", v -> {
            if (!"true".equals(v)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("window.nativePause&&nativePause()", null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.evaluateJavascript("window.nativeResume&&nativeResume()", null);
    }

    @Override
    protected void onDestroy() {
        stopRecorder();
        work.shutdown();
        super.onDestroy();
    }
}
