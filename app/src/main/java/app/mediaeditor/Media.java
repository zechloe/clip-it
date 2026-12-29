package app.mediaeditor;

import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.media.AudioFormat;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.OpenableColumns;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Arrays;
import java.util.ArrayList;
import java.util.List;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.UUID;

/**
 * Every file the app has been given, by a short id. Originals are only ever read.
 * The list lives in files/media.json.
 */
final class Media {
    private static JSONObject all;

    private static File listFile(Context c) {
        return new File(c.getFilesDir(), "media.json");
    }

    static synchronized JSONObject all(Context c) {
        if (all == null) {
            try {
                all = new JSONObject(new String(Files.readAllBytes(listFile(c).toPath()), StandardCharsets.UTF_8));
            } catch (IOException | JSONException e) {
                all = new JSONObject();
            }
        }
        return all;
    }

    static synchronized JSONObject get(Context c, String id) throws IOException {
        JSONObject m = all(c).optJSONObject(id);
        if (m == null) throw new IOException("unknown file");
        return m;
    }

    static Uri uri(Context c, String id) throws IOException {
        return Uri.parse(get(c, id).optString("uri"));
    }

    /** Looks at a file and remembers it. */
    static JSONObject add(Context c, Uri uri, String name) throws IOException, JSONException {
        String n = name != null ? name : nameOf(c, uri);
        JSONObject m = new JSONObject();
        String id = "m" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        m.put("id", id).put("uri", uri.toString()).put("n", n);
        try (android.content.res.AssetFileDescriptor d = c.getContentResolver().openAssetFileDescriptor(uri, "r")) {
            if (d != null && d.getLength() > 0) m.put("bytes", d.getLength());
        } catch (Exception ignored) {
        }
        String mime = c.getContentResolver().getType(uri);
        if (mime == null) mime = guess(n);
        if (mime.startsWith("image/")) {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            try (InputStream in = c.getContentResolver().openInputStream(uri)) {
                BitmapFactory.decodeStream(in, null, o);
            }
            if (o.outWidth <= 0) throw new IOException("picture");
            Bitmap b = bitmap(c, uri, 64); // picks up the turn stored in the photo
            boolean turned = (b.getWidth() > b.getHeight()) != (o.outWidth > o.outHeight);
            m.put("k", "photo").put("dur", 3).put("w", turned ? o.outHeight : o.outWidth).put("h", turned ? o.outWidth : o.outHeight)
                    .put("rot", 0).put("fps", 30).put("hasA", false);
        } else {
            probe(c, uri, m);
        }
        synchronized (Media.class) {
            all(c).put(id, m);
            save(c);
        }
        return m;
    }

    private static synchronized void save(Context c) throws IOException {
        File t = new File(c.getFilesDir(), "media.tmp");
        Files.write(t.toPath(), all.toString().getBytes(StandardCharsets.UTF_8));
        if (!t.renameTo(listFile(c))) throw new IOException("list");
    }

    private static String guess(String n) {
        String l = n.toLowerCase();
        if (l.matches(".*\\.(jpg|jpeg|png|webp|heic|gif)$")) return "image/*";
        if (l.matches(".*\\.(mp4|mov|mkv|webm|3gp)$")) return "video/*";
        return "audio/*";
    }

    static String nameOf(Context c, Uri uri) {
        if ("file".equals(uri.getScheme())) return new File(uri.getPath()).getName();
        try (Cursor q = c.getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (q != null && q.moveToFirst() && q.getString(0) != null) return q.getString(0);
        } catch (RuntimeException ignored) {
        }
        return "File";
    }

    private static void probe(Context c, Uri uri, JSONObject m) throws IOException, JSONException {
        MediaExtractor x = new MediaExtractor();
        try {
            x.setDataSource(c, uri, null);
            MediaFormat v = null, a = null;
            for (int i = 0; i < x.getTrackCount(); i++) {
                MediaFormat f = x.getTrackFormat(i);
                String t = f.getString(MediaFormat.KEY_MIME);
                if (t == null) continue;
                if (v == null && t.startsWith("video/")) v = f;
                if (a == null && t.startsWith("audio/")) a = f;
            }
            if (v == null && a == null) throw new IOException("no sound or picture");
            long us = 0;
            if (v != null && v.containsKey(MediaFormat.KEY_DURATION)) us = v.getLong(MediaFormat.KEY_DURATION);
            if (a != null && a.containsKey(MediaFormat.KEY_DURATION)) us = Math.max(us, a.getLong(MediaFormat.KEY_DURATION));
            double dur = us / 1e6;
            MediaMetadataRetriever r = new MediaMetadataRetriever();
            try {
                r.setDataSource(c, uri);
                String d = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                if (d != null) dur = Long.parseLong(d) / 1000.0;
                if (v != null) {
                    int w = v.getInteger(MediaFormat.KEY_WIDTH), h = v.getInteger(MediaFormat.KEY_HEIGHT);
                    String rs = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION);
                    int rot = rs == null ? 0 : Integer.parseInt(rs);
                    m.put("cw", w).put("ch", h).put("rot", rot).put("w", rot % 180 == 0 ? w : h).put("h", rot % 180 == 0 ? h : w);
                }
            } finally {
                try {
                    r.release();
                } catch (Exception ignored) {
                }
            }
            if (dur <= 0) throw new IOException("empty");
            m.put("k", v != null ? "video" : "audio").put("dur", dur).put("hasA", a != null);
            if (v != null) {
                int fps = 30;
                int vt = -1;
                for (int i = 0; i < x.getTrackCount(); i++) {
                    if (x.getTrackFormat(i).getString(MediaFormat.KEY_MIME).startsWith("video/")) {
                        vt = i;
                        break;
                    }
                }
                x.selectTrack(vt);
                long first = x.getSampleTime(), last = first;
                int count = 0;
                while (count < 90 && x.getSampleTime() >= 0) {
                    last = Math.max(last, x.getSampleTime());
                    count++;
                    if (!x.advance()) break;
                }
                if (count > 5 && last > first) fps = (int) Math.round((count - 1) * 1e6 / (last - first));
                m.put("fps", fps);
            }
        } finally {
            x.release();
        }
    }

    /** A picture no bigger than max on its long side, turned the right way up. */
    static Bitmap bitmap(Context c, Uri uri, int max) throws IOException {
        ImageDecoder.Source s = ImageDecoder.createSource(c.getContentResolver(), uri);
        return ImageDecoder.decodeBitmap(s, (d, info, src) -> {
            int w = info.getSize().getWidth(), h = info.getSize().getHeight();
            double k = Math.min(1.0, (double) max / Math.max(w, h));
            d.setTargetSize(Math.max(1, (int) (w * k)), Math.max(1, (int) (h * k)));
            d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
        });
    }

    /* ---------- the sound, unpacked ---------- */

    /** Sound as 16-bit stereo samples in a file, mapped into memory. */
    static final class Pcm {
        final Big.Shorts s;
        final int rate, frames;

        Pcm(Big.Shorts s, int rate) {
            this.s = s;
            this.rate = rate;
            this.frames = (int) (s.size / 2);
        }

        float l(int i) {
            return i < 0 || i >= frames ? 0 : s.get(i * 2L) / 32768f;
        }

        float r(int i) {
            return i < 0 || i >= frames ? 0 : s.get(i * 2L + 1) / 32768f;
        }
    }

    static Pcm pcm(Context c, String id, Job job) throws IOException, Job.Cancelled {
        File dir = new File(c.getCacheDir(), "pcm");
        dir.mkdirs();
        synchronized (Media.lock(id)) {
            File[] have = dir.listFiles((d, n) -> n.startsWith(id + "_") && n.endsWith(".raw"));
            File f;
            if (have != null && have.length > 0) f = have[0];
            else f = decode(c, uri(c, id), dir, id, job);
            int rate = Integer.parseInt(f.getName().replaceAll(".*_(\\d+)\\.raw$", "$1"));
            try (RandomAccessFile in = new RandomAccessFile(f, "r")) {
                return new Pcm(Big.shorts(in.getChannel(), in.length() / 2), rate);
            }
        }
    }

    private static final java.util.HashMap<String, Object> LOCKS = new java.util.HashMap<>();

    private static synchronized Object lock(String id) {
        return LOCKS.computeIfAbsent(id, k -> new Object());
    }

    private static File decode(Context c, Uri uri, File dir, String id, Job job) throws IOException, Job.Cancelled {
        MediaExtractor x = new MediaExtractor();
        MediaCodec codec = null;
        File tmp = new File(dir, id + ".part");
        try {
            x.setDataSource(c, uri, null);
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
            int rate = f.getInteger(MediaFormat.KEY_SAMPLE_RATE), ch = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            long total = f.containsKey(MediaFormat.KEY_DURATION) ? f.getLong(MediaFormat.KEY_DURATION) : 0;
            boolean raw = "audio/raw".equals(f.getString(MediaFormat.KEY_MIME));
            int enc = f.containsKey(MediaFormat.KEY_PCM_ENCODING) ? f.getInteger(MediaFormat.KEY_PCM_ENCODING) : AudioFormat.ENCODING_PCM_16BIT;
            if (!raw) {
                codec = MediaCodec.createDecoderByType(f.getString(MediaFormat.KEY_MIME));
                codec.configure(f, null, null, 0);
                codec.start();
            }
            try (OutputStream out = new BufferedOutputStream(new FileOutputStream(tmp), 1 << 16)) {
                MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
                boolean inDone = false;
                ByteBuffer rawBuf = raw ? ByteBuffer.allocateDirect(1 << 18) : null;
                long idle = 0;
                while (true) {
                    if (raw) {
                        rawBuf.clear();
                        int n = x.readSampleData(rawBuf, 0);
                        if (n < 0) break;
                        rawBuf.limit(n).position(0);
                        stereo(rawBuf.order(ByteOrder.LITTLE_ENDIAN), ch, enc, out);
                        if (total > 0 && job != null) job.at((double) x.getSampleTime() / total);
                        x.advance();
                        continue;
                    }
                    if (!inDone) {
                        int i = codec.dequeueInputBuffer(5000);
                        if (i >= 0) {
                            int n = x.readSampleData(codec.getInputBuffer(i), 0);
                            if (n < 0) {
                                codec.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                                inDone = true;
                            } else {
                                codec.queueInputBuffer(i, 0, n, x.getSampleTime(), 0);
                                x.advance();
                            }
                        }
                    }
                    int o = codec.dequeueOutputBuffer(info, 5000);
                    if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        MediaFormat g = codec.getOutputFormat();
                        rate = g.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                        ch = g.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                        if (g.containsKey(MediaFormat.KEY_PCM_ENCODING)) enc = g.getInteger(MediaFormat.KEY_PCM_ENCODING);
                    } else if (o >= 0) {
                        idle = 0;
                        if (info.size > 0) {
                            ByteBuffer b = codec.getOutputBuffer(o);
                            b.position(info.offset);
                            b.limit(info.offset + info.size);
                            stereo(b.slice().order(ByteOrder.nativeOrder()), ch, enc, out);
                        }
                        codec.releaseOutputBuffer(o, false);
                        if (total > 0 && job != null) job.at((double) info.presentationTimeUs / total);
                        if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break;
                    } else if (++idle > 2000) {
                        throw new IOException("the sound decoder stopped");
                    }
                }
            }
            File done = new File(dir, id + "_" + rate + ".raw");
            if (tmp.length() == 0 || !tmp.renameTo(done)) throw new IOException("no sound");
            return done;
        } finally {
            tmp.delete();
            if (codec != null) codec.release();
            x.release();
        }
    }

    private static void stereo(ByteBuffer b, int ch, int enc, OutputStream out) throws IOException {
        int bytes = enc == AudioFormat.ENCODING_PCM_FLOAT ? 4 : enc == AudioFormat.ENCODING_PCM_8BIT ? 1 : enc == AudioFormat.ENCODING_PCM_32BIT ? 4
                : enc == AudioFormat.ENCODING_PCM_24BIT_PACKED ? 3 : 2;
        int n = b.remaining() / (bytes * ch);
        ByteBuffer o = ByteBuffer.allocate(n * 4).order(ByteOrder.nativeOrder());
        for (int i = 0; i < n; i++) {
            for (int k = 0; k < 2; k++) {
                int at = (i * ch + Math.min(k, ch - 1)) * bytes;
                short v;
                if (enc == AudioFormat.ENCODING_PCM_FLOAT) v = (short) Math.max(-32768, Math.min(32767, Math.round(b.getFloat(at) * 32767)));
                else if (bytes == 1) v = (short) (((b.get(at) & 255) - 128) << 8);
                else if (bytes == 3) v = (short) ((b.get(at + 1) & 255) | (b.get(at + 2) << 8));
                else if (bytes == 4) v = (short) (b.getInt(at) >> 16);
                else v = b.getShort(at);
                o.putShort(v);
            }
        }
        out.write(o.array());
    }

    /** One channel at a lower rate, for the screen's waveform and playback. */
    static File preview(Context c, String id) throws IOException, Job.Cancelled {
        File f = new File(new File(c.getCacheDir(), "pcm"), id + ".mono");
        Pcm p = pcm(c, id, null);
        synchronized (Media.lock(id + "p")) {
            if (f.exists()) return f;
            int rate = 32000, n = (int) ((long) p.frames * rate / p.rate);
            File t = new File(f.getPath() + ".part");
            try (OutputStream out = new BufferedOutputStream(new FileOutputStream(t), 1 << 16)) {
                double step = (double) p.rate / rate;
                for (int i = 0; i < n; i++) {
                    int a = (int) (i * step), b = Math.max(a + 1, (int) ((i + 1) * step));
                    float s = 0;
                    for (int j = a; j < b; j++) s += p.l(j) + p.r(j);
                    int v = Math.max(-32768, Math.min(32767, Math.round(s / (2 * (b - a)) * 32767)));
                    out.write(v & 255);
                    out.write((v >> 8) & 255);
                }
            }
            if (!t.renameTo(f)) throw new IOException("preview");
            return f;
        }
    }

    /** Small picture of a video for the timeline. */
    static File thumb(Context c, String id) throws IOException {
        File f = new File(c.getCacheDir(), id + ".jpg");
        if (f.exists()) return f;
        Bitmap b;
        if ("photo".equals(get(c, id).optString("k"))) {
            b = bitmap(c, uri(c, id), 240);
        } else {
            MediaMetadataRetriever r = new MediaMetadataRetriever();
            try {
                r.setDataSource(c, uri(c, id));
                b = r.getScaledFrameAtTime(100000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, 240, 160);
            } finally {
                try {
                    r.release();
                } catch (Exception ignored) {
                }
            }
        }
        if (b == null) throw new IOException("no picture");
        try (OutputStream out = new FileOutputStream(f)) {
            b.compress(Bitmap.CompressFormat.JPEG, 80, out);
        }
        return f;
    }

    /** Copies a file shared from another app, whose permission would not last. */
    static Uri keep(Context c, Uri from) throws IOException {
        File dir = new File(c.getFilesDir(), "imports");
        dir.mkdirs();
        String n = nameOf(c, from).replaceAll("[/\\\\]", "_");
        File to = new File(dir, System.currentTimeMillis() + "_" + n);
        try (InputStream in = c.getContentResolver().openInputStream(from); OutputStream out = new FileOutputStream(to)) {
            if (in == null) throw new IOException("closed");
            byte[] b = new byte[1 << 16];
            for (int k; (k = in.read(b)) > 0; ) out.write(b, 0, k);
        }
        return Uri.fromFile(to);
    }

    /**
     * Removes the app's own copies, recordings and temporary sound files that no project or Trash item uses any more.
     * Originals are never touched. If the saved list can't be read, nothing is removed.
     */
    static void tidy(Context c) {
        List<File> copies = new ArrayList<>();
        for (String d : new String[]{"imports", "rec"}) {
            File[] l = new File(c.getFilesDir(), d).listFiles();
            if (l != null) copies.addAll(Arrays.asList(l));
        }
        File[] sound = new File(c.getCacheDir(), "pcm").listFiles();
        if (copies.isEmpty() && (sound == null || sound.length == 0)) return;
        try {
            String state = new String(Files.readAllBytes(new File(c.getFilesDir(), "state.json").toPath()), StandardCharsets.UTF_8);
            new JSONObject(state); // stop here if it is damaged
            java.util.HashSet<String> used = new java.util.HashSet<>();
            java.util.regex.Matcher id = java.util.regex.Pattern.compile("m[0-9a-f]{10}").matcher(state);
            java.util.HashSet<String> ids = new java.util.HashSet<>();
            while (id.find()) {
                ids.add(id.group());
                JSONObject m = all(c).optJSONObject(id.group());
                if (m != null) used.add(String.valueOf(Uri.parse(m.optString("uri")).getLastPathSegment()));
            }
            for (File f : copies)
                if (!used.contains(f.getName()) && !f.delete()) android.util.Log.w("ClipIt", "copy not removed");
            // temporary sound copies: kept only for files a project or Trash still uses
            if (sound != null)
                for (File f : sound)
                    if (!ids.contains(f.getName().split("[_.]")[0]) && !f.delete()) android.util.Log.w("ClipIt", "sound copy not removed");
        } catch (IOException | JSONException e) {
            android.util.Log.w("ClipIt", "tidy skipped", e);
        }
    }

    static InputStream stream(Context c, Uri uri) throws IOException {
        if ("file".equals(uri.getScheme())) return new FileInputStream(uri.getPath());
        android.content.res.AssetFileDescriptor d = c.getContentResolver().openAssetFileDescriptor(uri, "r");
        if (d == null) throw new IOException("closed");
        return d.createInputStream();
    }
}
