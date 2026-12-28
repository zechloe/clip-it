package app.mediaeditor;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.StatFs;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/** Saves in the background, with progress in a notification. One thing at a time. */
public class ExportService extends Service {
    private static final String CHANNEL = "saving", DONE = "done";
    private static final int ID = 1, DONE_ID = 2;

    /* what the screen reads */
    private static JSONObject spec;
    private static Job job;
    private static String state = "none", message = "";
    private static long begun, ended;
    private static JSONArray results = new JSONArray();

    static synchronized boolean busy() {
        return "run".equals(state);
    }

    static synchronized String start(Context c, String json) throws JSONException {
        if (busy()) return "busy";
        spec = new JSONObject(json);
        job = new Job();
        state = "run";
        begun = android.os.SystemClock.elapsedRealtime();
        message = "";
        results = new JSONArray();
        c.startForegroundService(new Intent(c, ExportService.class));
        return "";
    }

    static synchronized String status() throws JSONException {
        JSONObject o = new JSONObject();
        o.put("state", state).put("message", message).put("results", results);
        if (job != null) o.put("p", job.progress * 100);
        if ("done".equals(state)) o.put("took", (ended - begun) / 1000.0);
        if (spec != null) o.put("verb", spec.optString("verb")).put("name", spec.optString("name")).put("info", spec.optString("info"));
        return o.toString();
    }

    static synchronized void cancel() {
        if (job != null) job.cancelled = true;
    }

    static synchronized void forget() {
        if (!busy()) {
            state = "none";
            spec = null;
            results = new JSONArray();
        }
    }

    /** Saved files are written down until the screen has added them to Saved Files, even if Android closes the app first. */
    private static synchronized void remember(Context c, JSONObject made) throws IOException, JSONException {
        File f = new File(c.getFilesDir(), "finished.json");
        JSONArray a = f.exists() ? new JSONArray(new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8)) : new JSONArray();
        Files.write(f.toPath(), a.put(made).toString().getBytes(StandardCharsets.UTF_8));
    }

    static synchronized String finished(Context c) {
        File f = new File(c.getFilesDir(), "finished.json");
        try {
            if (!f.exists()) return "[]";
            String s = new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
            f.delete();
            return s;
        } catch (IOException e) {
            return "[]";
        }
    }

    private static synchronized void end(String s, String m) {
        state = s;
        message = m;
        ended = android.os.SystemClock.elapsedRealtime();
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Saving", NotificationManager.IMPORTANCE_LOW));
        nm.createNotificationChannel(new NotificationChannel(DONE, "File Ready", NotificationManager.IMPORTANCE_DEFAULT));
        JSONObject s = spec;
        Job j = job;
        if (s == null || j == null || intent == null) {
            stopSelf();
            return START_NOT_STICKY;
        }
        int type = Build.VERSION.SDK_INT >= 35 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING : ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC;
        startForeground(ID, progress(s, 0), type);
        new Thread(() -> run(s, j, nm), "save").start();
        return START_NOT_STICKY;
    }

    @Override
    public void onTimeout(int startId, int type) { // Android's daily limit for background work
        cancel();
        stopSelf();
    }

    private PendingIntent openApp() {
        Intent i = new Intent(this, MainActivity.class).putExtra("job", true).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(this, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification progress(JSONObject s, int p) {
        return new Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.note).setContentTitle(s.optString("verb"))
                .setContentText(s.optString("name")).setProgress(100, p, false).setOngoing(true).setOnlyAlertOnce(true)
                .setContentIntent(openApp()).build();
    }

    private void run(JSONObject s, Job j, NotificationManager nm) {
        PowerManager.WakeLock wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "clipit:save");
        wake.acquire(60 * 60 * 1000L);
        Thread watch = new Thread(() -> {
            try {
                while (true) {
                    Thread.sleep(700);
                    if (busy()) nm.notify(ID, progress(s, (int) (j.progress * 100)));
                }
            } catch (InterruptedException ignored) {
            }
        });
        watch.start();
        File work = new File(getCacheDir(), "work");
        Uri last = null;
        String lastName = "";
        try {
            work.mkdirs();
            StatFs disk = new StatFs(work.getPath());
            if (disk.getAvailableBytes() < s.optLong("need") * 2 + 50_000_000L)
                throw new IOException("Not enough storage.");
            JSONArray outs = s.getJSONArray("outputs");
            for (int i = 0; i < outs.length(); i++) {
                JSONObject o = outs.getJSONObject(i);
                String name = o.getString("name"), format = o.getString("format");
                File f = new File(work, "out" + i + name.substring(name.lastIndexOf('.')));
                File pcm = new File(work, "mix.pcm");
                Job part = new Part(j, (double) i / outs.length(), 1.0 / outs.length());
                try {
                    if ("MP4".equals(format)) {
                        Video.make(this, o.getJSONObject("plan"), f, part);
                    } else if ("EXTRACT".equals(format)) {
                        extract(this, o.getString("id"), f, pcm, part);
                    } else {
                        part.part(0, 0.5);
                        Mix.make(this, o.getJSONObject("plan"), pcm, part);
                        part.part(0.5, 0.5);
                        Encode.write(pcm, format, o.optInt("kbps", 320), o.optJSONObject("meta"), f, part);
                    }
                    part.part(0, 1);
                    part.at(1);
                    last = Store.save(this, f, name);
                } finally {
                    f.delete();
                    pcm.delete();
                }
                lastName = Media.nameOf(this, last);
                JSONObject made = new JSONObject().put("n", lastName).put("uri", last.toString()).put("k", o.getString("kind"))
                        .put("info", s.optString("info")).put("when", System.currentTimeMillis());
                synchronized (ExportService.class) {
                    results.put(made);
                    remember(this, made);
                }
            }
            end("done", "");
        } catch (Job.Cancelled e) {
            end("cancel", "");
        } catch (Throwable e) {
            Log.e("ClipIt", "save failed: " + e, e);
            end("fail", plain(e) + (BuildConfig.DEBUG ? " [" + e + " @ " + (e.getStackTrace().length > 0 ? e.getStackTrace()[0] : "") + "]" : ""));
        } finally {
            watch.interrupt();
            try {
                watch.join(2000);
            } catch (InterruptedException ignored) {
            }
            if (wake.isHeld()) wake.release();
            stopForeground(STOP_FOREGROUND_REMOVE);
            notifyEnd(nm, last, lastName);
            stopSelf();
        }
    }

    /** One of several files: its progress is a slice of the whole. */
    private static final class Part extends Job {
        private final Job whole;
        private final double from, size;

        Part(Job whole, double from, double size) {
            this.whole = whole;
            this.from = from;
            this.size = size;
        }

        @Override
        void at(double p) throws Cancelled {
            super.at(p);
            cancelled = whole.cancelled;
            super.at(p);
            whole.progress = from + size * progress;
        }
    }

    private static String plain(Throwable e) {
        String m = String.valueOf(e.getMessage());
        if (m.contains("ENOSPC") || m.contains("No space") || m.startsWith("Not enough storage")) return "Not enough storage.";
        if (e instanceof java.io.FileNotFoundException || e instanceof SecurityException || m.contains("unknown file"))
            return "An original file couldn’t be found. It may have been moved or deleted.";
        if (e instanceof OutOfMemoryError) return "This one is too big for the phone’s memory. Try a shorter part.";
        if (m.startsWith("This size")) return m;
        return "Something in this file couldn’t be processed.";
    }

    private void notifyEnd(NotificationManager nm, Uri last, String name) {
        String s;
        synchronized (ExportService.class) {
            s = state;
        }
        if ("cancel".equals(s)) return;
        Notification.Builder b = new Notification.Builder(this, DONE).setSmallIcon(R.drawable.note).setAutoCancel(true);
        if ("done".equals(s) && last != null) {
            Intent view = new Intent(Intent.ACTION_VIEW).setDataAndType(last, Store.mime(name)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            b.setContentTitle("Your File Is Ready").setContentText(name)
                    .setContentIntent(PendingIntent.getActivity(this, 1, view, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        } else {
            b.setContentTitle("Didn’t Save").setContentText(message).setContentIntent(openApp());
        }
        nm.notify(DONE_ID, b.build());
    }

    /** The original sound, copied out as it is. Only if M4A can't hold it is it encoded again. */
    static void extract(Context c, String id, File out, File pcm, Job job) throws Exception {
        MediaExtractor x = new MediaExtractor();
        MediaMuxer mux = null;
        try {
            x.setDataSource(c, Media.uri(c, id), null);
            MediaFormat f = null;
            for (int i = 0; i < x.getTrackCount(); i++) {
                MediaFormat t = x.getTrackFormat(i);
                if (t.getString(MediaFormat.KEY_MIME).startsWith("audio/")) {
                    f = t;
                    x.selectTrack(i);
                    break;
                }
            }
            if (f == null) throw new IOException("no sound");
            if (MediaFormat.MIMETYPE_AUDIO_AAC.equals(f.getString(MediaFormat.KEY_MIME))) {
                mux = new MediaMuxer(out.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
                int track = mux.addTrack(f);
                mux.start();
                ByteBuffer b = ByteBuffer.allocate(1 << 20);
                MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
                long dur = f.containsKey(MediaFormat.KEY_DURATION) ? f.getLong(MediaFormat.KEY_DURATION) : 0;
                for (int n; (n = x.readSampleData(b, 0)) >= 0; x.advance()) {
                    info.set(0, n, x.getSampleTime(), MediaCodec.BUFFER_FLAG_KEY_FRAME);
                    mux.writeSampleData(track, b, info);
                    if (dur > 0) job.at((double) x.getSampleTime() / dur);
                }
                mux.stop();
            } else {
                double dur = Media.get(c, id).getDouble("dur");
                JSONArray env = new JSONArray().put(1).put(1);
                JSONObject plan = new JSONObject().put("dur", dur).put("tracks", new JSONArray()
                        .put(new JSONObject().put("id", id).put("in", 0).put("out", dur).put("at", 0).put("len", dur).put("env", env)));
                job.part(0, 0.5);
                Mix.make(c, plan, pcm, job);
                job.part(0.5, 0.5);
                Encode.m4a(pcm, 256, out, job);
            }
        } finally {
            if (mux != null) mux.release();
            x.release();
        }
    }
}
