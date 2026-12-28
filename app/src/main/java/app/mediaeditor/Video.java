package app.mediaeditor;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.util.Base64;
import android.view.Surface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.HashMap;

/**
 * Makes the finished video: H.264 picture and AAC sound in an MP4.
 * For every frame it works out which clip is showing and where it is, the same way the screen's preview does.
 */
final class Video {
    static void make(Context c, JSONObject plan, File out, Job job) throws Exception {
        File sound = new File(out.getPath() + ".m4a"), picture = new File(out.getPath() + ".mp4"), pcm = new File(out.getPath() + ".pcm");
        try {
            JSONObject audio = plan.getJSONObject("audio");
            boolean hasSound = audio.getJSONArray("tracks").length() > 0;
            if (hasSound) {
                job.part(0, 0.12);
                Mix.make(c, audio, pcm, job);
                job.part(0.12, 0.03);
                Encode.m4a(pcm, 192, sound, job);
                pcm.delete();
            }
            double start = hasSound ? 0.15 : 0;
            long limit = plan.optLong("max");
            if (limit <= 0) {
                job.part(start, 0.97 - start);
                picture(c, plan, picture, plan.getInt("bitrate"), job);
            } else {
                // "Smaller File": phones often overshoot the asked rate, so check and make it again if needed. The resolution is never changed.
                long room = (long) ((limit - (hasSound ? sound.length() : 0)) * 0.97);
                int rate = plan.getInt("bitrate");
                for (int go = 0; go < 3; go++) {
                    job.part(start, (0.97 - start) / 2);
                    picture.delete();
                    picture(c, plan, picture, rate, job);
                    long got = picture.length();
                    if (got <= room) break;
                    start += (0.97 - start) / 2;
                    double over = (double) Math.max(1, room) / got;
                    rate = (int) Math.max(80000, rate * over * 0.9);
                }
            }
            job.part(0.97, 0.03);
            join(picture, hasSound ? sound : null, out, job);
        } finally {
            sound.delete();
            picture.delete();
            pcm.delete();
        }
    }

    /** The largest size near the asked one that this phone's encoder takes. */
    private static int[] size(int w, int h, int fps) throws IOException {
        MediaCodecList list = new MediaCodecList(MediaCodecList.REGULAR_CODECS);
        for (double k = 1; k > 0.2; k *= 0.85) {
            int a = (int) Math.round(w * k / 2) * 2, b = (int) Math.round(h * k / 2) * 2;
            for (MediaCodecInfo i : list.getCodecInfos()) {
                if (!i.isEncoder()) continue;
                for (String t : i.getSupportedTypes()) {
                    if (!t.equalsIgnoreCase(MediaFormat.MIMETYPE_VIDEO_AVC)) continue;
                    MediaCodecInfo.VideoCapabilities v = i.getCapabilitiesForType(t).getVideoCapabilities();
                    if (v.isSizeSupported(a, b)) return new int[]{a, b};
                }
            }
        }
        throw new IOException("This size isn’t supported on this phone.");
    }

    private static final class Out {
        MediaCodec codec;
        MediaMuxer mux;
        int track = -1;

        void drain(boolean end) throws IOException {
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            int idle = 0;
            while (true) {
                int o = codec.dequeueOutputBuffer(info, end ? 5000 : 0);
                if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    track = mux.addTrack(codec.getOutputFormat());
                    mux.start();
                } else if (o >= 0) {
                    idle = 0;
                    ByteBuffer b = codec.getOutputBuffer(o);
                    if (info.size > 0 && (info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
                        b.position(info.offset);
                        b.limit(info.offset + info.size);
                        mux.writeSampleData(track, b, info);
                    }
                    codec.releaseOutputBuffer(o, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) return;
                } else if (!end) {
                    return;
                } else if (++idle > 2000) {
                    throw new IOException("the video encoder stopped");
                }
            }
        }
    }

    private static void picture(Context c, JSONObject plan, File out, int rate, Job job) throws Exception {
        int fps = plan.getInt("fps");
        int[] s = size(plan.getInt("w"), plan.getInt("h"), fps);
        int w = s[0], h = s[1];
        double dur = plan.getDouble("dur");
        int bg = (int) Long.parseLong(plan.optString("bg", "#000000").substring(1), 16);
        JSONArray segs = plan.getJSONArray("seg"), pips = plan.getJSONArray("pips"), layers = plan.getJSONArray("layers");

        MediaFormat f = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, w, h);
        f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
        f.setInteger(MediaFormat.KEY_BIT_RATE, rate);
        f.setInteger(MediaFormat.KEY_FRAME_RATE, fps);
        f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1);

        Out enc = new Out();
        Gl gl = null;
        Surface input = null;
        HashMap<String, Reader> readers = new HashMap<>();
        HashMap<String, Integer> pictures = new HashMap<>();
        HashMap<String, int[]> sizes = new HashMap<>();
        try {
            enc.codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC);
            enc.codec.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
            input = enc.codec.createInputSurface();
            enc.codec.start();
            enc.mux = new MediaMuxer(out.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            gl = new Gl(input, w, h);
            Bitmap dot = Bitmap.createBitmap(2, 2, Bitmap.Config.ARGB_8888);
            dot.eraseColor(0xff000000);
            int black = Gl.texture(dot);
            float[] full = {0, 0, w, 0, 0, h, w, h};

            int total = (int) Math.max(1, Math.round(dur * fps));
            int[] layerTex = new int[layers.length()];
            int si = 0;
            for (int n = 0; n < total; n++) {
                job.at((double) n / total);
                double t = (double) n / fps;
                while (si < segs.length() - 1 && t >= segs.getJSONObject(si).getDouble("at") + segs.getJSONObject(si).getDouble("len") - 1e-6) si++;
                JSONObject g = segs.getJSONObject(si);
                gl.clear(bg);

                // the clip; one whose original was deleted shows as black
                if (g.optBoolean("gone")) gl.draw(black, false, false, full, Gl.IDENTITY, 1, w, h);
                else {
                    String id = g.getString("id");
                    double at = g.getDouble("at"), len = g.getDouble("len"), speed = g.optDouble("speed", 1);
                    boolean rev = g.optBoolean("rev"), still = g.optBoolean("still");
                    JSONObject m = Media.get(c, id);
                    boolean photo = "photo".equals(m.optString("k"));
                    Reader.Frame fr = null;
                    int tex = 0, vw, vh, turn = 0;
                    if (photo) {
                        if (!pictures.containsKey(id)) {
                            Bitmap b = Media.bitmap(c, Media.uri(c, id), Math.min(4096, Math.max(w, h) * 2));
                            pictures.put(id, Gl.texture(b));
                            sizes.put(id, new int[]{b.getWidth(), b.getHeight()});
                            b.recycle();
                        }
                        tex = pictures.get(id);
                        vw = sizes.get(id)[0];
                        vh = sizes.get(id)[1];
                    } else {
                        Reader r = readers.get("c" + id);
                        if (r == null) {
                            r = new Reader(c, Media.uri(c, id), gl, m.optInt("fps", 30));
                            readers.put("c" + id, r);
                        }
                        double src = still ? g.getDouble("stillAt") : rev ? g.getDouble("out") - (t - at) * speed : g.getDouble("in") + (t - at) * speed;
                        fr = r.at((long) (src * 1e6), rev && !still);
                        vw = m.getInt("cw");
                        vh = m.getInt("ch");
                        turn = m.optInt("rot");
                    }
                    int rot = g.optInt("rot");
                    int dw = turn % 180 == 0 ? vw : vh, dh = turn % 180 == 0 ? vh : vw;
                    boolean side = rot % 180 != 0;
                    double k = (side ? Math.min((double) w / dh, (double) h / dw) : Math.min((double) w / dw, (double) h / dh)) * g.optDouble("z", 1);
                    float[] quad = corners(vw * k, vh * k, turn, rot, g.optBoolean("fx"),
                            w / 2.0 + g.optDouble("px") * w, h / 2.0 + g.optDouble("py") * h);
                    if (photo) gl.draw(tex, false, false, quad, Gl.IDENTITY, 1, w, h);
                    else gl.draw(fr.tex, fr.external, true, quad, fr.matrix, 1, w, h);

                    double light = ramp(t, g.optDouble("fa", at), g.optDouble("fb", at + len), g.optDouble("fi"), g.optDouble("fo"));
                    if (light < 1) gl.draw(black, false, false, full, Gl.IDENTITY, (float) (1 - light), w, h);
                }

                // small videos on top
                for (int i = 0; i < pips.length(); i++) {
                    JSONObject q = pips.getJSONObject(i);
                    if (t < q.getDouble("from") - 0.01 || t > q.getDouble("to") + 0.01) continue;
                    String pid = q.getString("id");
                    JSONObject pm = Media.get(c, pid);
                    int pt = 0, pw, ph, pturn = 0;
                    Reader.Frame pf = null;
                    if ("photo".equals(pm.optString("k"))) {
                        if (!pictures.containsKey(pid)) {
                            Bitmap b = Media.bitmap(c, Media.uri(c, pid), 1920);
                            pictures.put(pid, Gl.texture(b));
                            sizes.put(pid, new int[]{b.getWidth(), b.getHeight()});
                            b.recycle();
                        }
                        pt = pictures.get(pid);
                        pw = sizes.get(pid)[0];
                        ph = sizes.get(pid)[1];
                    } else {
                        Reader r = readers.get("p" + i);
                        if (r == null) {
                            r = new Reader(c, Media.uri(c, pid), gl, pm.optInt("fps", 30));
                            readers.put("p" + i, r);
                        }
                        pf = r.at((long) (Math.max(0, t - q.getDouble("from") + q.optDouble("skip")) * 1e6), false);
                        pw = pm.getInt("cw");
                        ph = pm.getInt("ch");
                        pturn = pm.optInt("rot");
                    }
                    int sw = pturn % 180 == 0 ? pw : ph, sh = pturn % 180 == 0 ? ph : pw;
                    double bw = q.getDouble("w") * w, pk = bw / sw;
                    float[] pq = corners(pw * pk, ph * pk, pturn, 0, false, q.getDouble("x") * w, q.getDouble("y") * h);
                    if (pf == null) gl.draw(pt, false, false, pq, Gl.IDENTITY, 1, w, h);
                    else gl.draw(pf.tex, pf.external, true, pq, pf.matrix, 1, w, h);
                }

                // cover boxes, text and watermark: drawn by the screen as see-through pictures
                for (int i = 0; i < layers.length(); i++) {
                    JSONObject q = layers.getJSONObject(i);
                    boolean on = t >= q.getDouble("from") - 0.01 && t <= q.getDouble("to") + 0.01;
                    if (on && layerTex[i] == 0) {
                        String png = q.getString("png");
                        byte[] d = Base64.decode(png.substring(png.indexOf(',') + 1), Base64.DEFAULT);
                        Bitmap b = BitmapFactory.decodeByteArray(d, 0, d.length);
                        layerTex[i] = Gl.texture(b);
                        b.recycle();
                    }
                    if (on) gl.draw(layerTex[i], false, false, full, Gl.IDENTITY, 1, w, h);
                    else if (layerTex[i] != 0 && t > q.getDouble("to") + 0.01) {
                        Gl.delete(layerTex[i]);
                        layerTex[i] = 0;
                    }
                }

                gl.frame((long) n * 1000000L / fps);
                enc.drain(false);
            }
            enc.codec.signalEndOfInputStream();
            enc.drain(true);
            enc.mux.stop();
        } finally {
            for (Reader r : readers.values()) r.release();
            if (gl != null) gl.release();
            if (enc.codec != null) {
                try {
                    enc.codec.stop();
                } catch (RuntimeException ignored) {
                }
                enc.codec.release();
            }
            if (input != null) input.release();
            if (enc.mux != null) {
                try {
                    enc.mux.release();
                } catch (RuntimeException ignored) {
                }
            }
        }
    }

    private static double ramp(double t, double a, double b, double fi, double fo) {
        fi = Math.min(fi, b - a);
        fo = Math.min(fo, b - a);
        double g = 1;
        if (fi > 0 && t < a + fi) g *= (t - a) / fi;
        if (fo > 0 && t > b - fo) g *= (b - t) / fo;
        return Math.max(0, Math.min(1, g));
    }

    /**
     * Where the four corners of a picture go. w and h are its size as stored; "turn" is the turn saved in the
     * file, "rot" the one chosen in the app, both clockwise; mirror flips left to right afterwards.
     */
    private static float[] corners(double w, double h, int turn, int rot, boolean mirror, double cx, double cy) {
        double a = Math.toRadians(turn + rot), cos = Math.round(Math.cos(a)), sin = Math.round(Math.sin(a));
        float[] out = new float[8];
        double[][] p = {{-w / 2, -h / 2}, {w / 2, -h / 2}, {-w / 2, h / 2}, {w / 2, h / 2}};
        for (int i = 0; i < 4; i++) {
            double x = p[i][0] * cos - p[i][1] * sin, y = p[i][0] * sin + p[i][1] * cos;
            out[i * 2] = (float) (cx + (mirror ? -x : x));
            out[i * 2 + 1] = (float) (cy + y);
        }
        return out;
    }

    /** Copies the picture and the sound into one MP4 without touching either. */
    private static void join(File picture, File sound, File out, Job job) throws Exception {
        MediaExtractor v = new MediaExtractor(), a = sound == null ? null : new MediaExtractor();
        MediaMuxer mux = null;
        try {
            v.setDataSource(picture.getPath());
            v.selectTrack(0);
            mux = new MediaMuxer(out.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            int vt = mux.addTrack(v.getTrackFormat(0)), at = -1;
            if (a != null) {
                a.setDataSource(sound.getPath());
                a.selectTrack(0);
                at = mux.addTrack(a.getTrackFormat(0));
            }
            mux.start();
            ByteBuffer b = ByteBuffer.allocate(8 << 20);
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            while (true) {
                long tv = v.getSampleTime(), ta = a == null ? -1 : a.getSampleTime();
                if (tv < 0 && ta < 0) break;
                boolean video = tv >= 0 && (ta < 0 || tv <= ta);
                MediaExtractor x = video ? v : a;
                int n = x.readSampleData(b, 0);
                if (n >= 0) {
                    info.set(0, n, x.getSampleTime(), (x.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0 ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
                    mux.writeSampleData(video ? vt : at, b, info);
                }
                x.advance();
                job.at(0);
            }
            mux.stop();
        } finally {
            if (mux != null) mux.release();
            v.release();
            if (a != null) a.release();
        }
    }
}
