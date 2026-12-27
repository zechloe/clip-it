package app.mediaeditor;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.ShortBuffer;
import java.nio.channels.FileChannel;

/**
 * Puts the finished sound together: 44.1 kHz, stereo, 16-bit.
 * The screen works out how loud each piece is at every 20 ms (fades, volume, volume points), so saved
 * files sound like the preview; speed, pitch, tone, noise and balance are done here.
 */
final class Mix {
    static final int RATE = 44100;
    static final double STEP = 0.02;

    /** Writes the sound of the plan to a file of raw samples. */
    static File make(Context c, JSONObject plan, File out, Job job) throws IOException, JSONException, Job.Cancelled {
        double dur = plan.getDouble("dur");
        int frames = (int) Math.ceil(dur * RATE);
        File mixFile = new File(out.getPath() + ".float");
        File tmp = new File(out.getPath() + ".stretch");
        try (RandomAccessFile mf = new RandomAccessFile(mixFile, "rw")) {
            mf.setLength(0);
            mf.setLength((long) frames * 8);
            FloatBuffer mix = mf.getChannel().map(FileChannel.MapMode.READ_WRITE, 0, (long) frames * 8).order(ByteOrder.nativeOrder()).asFloatBuffer();
            JSONArray tracks = plan.getJSONArray("tracks");
            for (int i = 0; i < tracks.length(); i++) {
                job.at((double) i / tracks.length() * 0.9);
                track(c, tracks.getJSONObject(i), mix, frames, tmp, job);
            }
            try (RandomAccessFile o = new RandomAccessFile(out, "rw")) {
                o.setLength(0);
                byte[] b = new byte[4096 * 4];
                for (int at = 0; at < frames; at += 4096) {
                    int n = Math.min(4096, frames - at);
                    for (int k = 0; k < n * 2; k++) {
                        float v = mix.get(at * 2 + k);
                        int s = Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
                        b[k * 2] = (byte) s;
                        b[k * 2 + 1] = (byte) (s >> 8);
                    }
                    o.write(b, 0, n * 4);
                    job.at(0.9 + 0.1 * at / frames);
                }
            }
        } finally {
            mixFile.delete();
            tmp.delete();
        }
        return out;
    }

    /** Stereo sound that can be read at any position. */
    private interface Src {
        float get(int frame, int ch);
    }

    private static void track(Context c, JSONObject t, FloatBuffer mix, int frames, File tmp, Job job)
            throws IOException, JSONException, Job.Cancelled {
        String id = t.getString("id");
        if ("sil".equals(id)) return;
        Media.Pcm p = Media.pcm(c, id, null);
        double in = t.getDouble("in"), outT = t.getDouble("out"), speed = t.optDouble("speed", 1);
        int semi = t.optInt("semi", 0);
        boolean rev = t.optBoolean("rev");
        double pitch = Math.pow(2, semi / 12.0);
        int a = (int) Math.round(in * p.rate);
        double srcFrames = Math.max(0, (outT - in) * p.rate);

        // the piece resampled to 44.1 kHz, with pitch and, for now, the length pitch gives it
        double step = (double) p.rate / RATE * pitch;
        int resLen = (int) (srcFrames / step);
        Src res = (i, ch) -> {
            if (i < 0 || i >= resLen) return 0;
            double x = i * step;
            if (rev) x = srcFrames - 1 - x;
            int j = (int) Math.floor(x);
            float f = (float) (x - j);
            float u = ch == 0 ? p.l(a + j) : p.r(a + j), v = ch == 0 ? p.l(a + j + 1) : p.r(a + j + 1);
            return u + (v - u) * f;
        };
        int len = (int) Math.round(t.getDouble("len") * RATE);
        Src src = res;
        RandomAccessFile tf = null;
        try {
            if (Math.abs(resLen - len) > RATE / 50) {
                tf = new RandomAccessFile(tmp, "rw");
                tf.setLength(0);
                tf.setLength((long) Math.max(1, len) * 8);
                FloatBuffer s = tf.getChannel().map(FileChannel.MapMode.READ_WRITE, 0, (long) Math.max(1, len) * 8).order(ByteOrder.nativeOrder()).asFloatBuffer();
                stretch(res, resLen, s, len, job);
                src = (i, ch) -> i < 0 || i >= len ? 0 : s.get(i * 2 + ch);
            }
            write(t, src, len, mix, frames, job);
        } finally {
            if (tf != null) tf.close();
        }
    }

    /** Makes the sound longer or shorter without changing its pitch, by overlapping short pieces that line up. */
    private static void stretch(Src in, int inLen, FloatBuffer out, int outLen, Job job) throws Job.Cancelled {
        int win = 2048, hop = win / 2, seek = 512;
        double ratio = (double) inLen / outLen;
        float[] w = new float[win];
        for (int i = 0; i < win; i++) w[i] = (float) (0.5 - 0.5 * Math.cos(2 * Math.PI * i / win));
        int prev = -1;
        int count = 0;
        for (int at = 0; at < outLen; at += hop) {
            int want = (int) (at * ratio);
            int best = want;
            if (prev >= 0) {
                int follow = prev + hop; // what would have come next
                double top = -1e18;
                for (int d = -seek; d <= seek; d += 8) {
                    double s = 0;
                    for (int i = 0; i < hop; i += 8) s += (in.get(want + d + i, 0) + in.get(want + d + i, 1)) * (in.get(follow + i, 0) + in.get(follow + i, 1));
                    if (s > top) {
                        top = s;
                        best = want + d;
                    }
                }
            }
            prev = best;
            for (int i = 0; i < win && at + i < outLen; i++) {
                float k = (at == 0 && i < hop) ? 1 : w[i];
                int o = (at + i) * 2;
                out.put(o, out.get(o) + in.get(best + i, 0) * k);
                out.put(o + 1, out.get(o + 1) + in.get(best + i, 1) * k);
            }
            if (++count % 200 == 0) job.at(job.progress);
        }
    }

    /** The same filters the screen's preview uses (Web Audio's biquads). */
    private static final class Biquad {
        private final double b0, b1, b2, a1, a2;
        private double x1, x2, y1, y2;

        Biquad(String type, double f, double gainDb) {
            double w = 2 * Math.PI * f / RATE, cos = Math.cos(w), sin = Math.sin(w), A = Math.pow(10, gainDb / 40);
            double n0, n1, n2, d0, d1, d2;
            if (type.equals("lowshelf") || type.equals("highshelf")) {
                double al = sin / 2 * Math.sqrt(2), r = 2 * Math.sqrt(A) * al, s = type.equals("lowshelf") ? 1 : -1;
                n0 = A * ((A + 1) - s * (A - 1) * cos + r);
                n1 = s * 2 * A * ((A - 1) - s * (A + 1) * cos);
                n2 = A * ((A + 1) - s * (A - 1) * cos - r);
                d0 = (A + 1) + s * (A - 1) * cos + r;
                d1 = s * -2 * ((A - 1) + s * (A + 1) * cos);
                d2 = (A + 1) + s * (A - 1) * cos - r;
            } else {
                double al = sin / (2 * Math.pow(10, 1.0 / 20)), s = type.equals("lowpass") ? 1 : -1;
                n0 = (1 - s * cos) / 2;
                n1 = s * (1 - s * cos);
                n2 = (1 - s * cos) / 2;
                d0 = 1 + al;
                d1 = -2 * cos;
                d2 = 1 - al;
            }
            b0 = n0 / d0;
            b1 = n1 / d0;
            b2 = n2 / d0;
            a1 = d1 / d0;
            a2 = d2 / d0;
        }

        float run(float x) {
            double y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
            x2 = x1;
            x1 = x;
            y2 = y1;
            y1 = y;
            return (float) y;
        }
    }

    private static void write(JSONObject t, Src src, int len, FloatBuffer mix, int frames, Job job)
            throws JSONException, Job.Cancelled {
        int bass = t.optInt("bass"), treble = t.optInt("treble"), noise = t.optInt("noise"), pan = t.optInt("pan");
        boolean mono = t.optBoolean("mono");
        Biquad[][] f = new Biquad[2][];
        for (int ch = 0; ch < 2; ch++) {
            java.util.ArrayList<Biquad> l = new java.util.ArrayList<>();
            if (bass != 0) l.add(new Biquad("lowshelf", 200, bass));
            if (treble != 0) l.add(new Biquad("highshelf", 3000, treble));
            if (noise != 0) {
                l.add(new Biquad("highpass", noise == 2 ? 180 : 90, 0));
                l.add(new Biquad("lowpass", noise == 2 ? 3800 : 7000, 0));
            }
            f[ch] = l.toArray(new Biquad[0]);
        }
        JSONArray e = t.getJSONArray("env");
        float[] env = new float[e.length()];
        for (int i = 0; i < env.length; i++) env[i] = (float) e.getDouble(i);
        if (env.length == 0) return;
        float pl = 1, pr = 1;
        if (!mono && pan != 0) {
            if (pan > 0) pl = 1 - pan / 100f;
            else pr = 1 + pan / 100f;
        }
        int at = (int) Math.round(t.getDouble("at") * RATE);
        double level = 0;
        for (int i = 0; i < len; i++) {
            if ((i & 0x3fff) == 0) job.at(job.progress);
            int o = at + i;
            float l = src.get(i, 0), r = src.get(i, 1);
            for (Biquad b : f[0]) l = b.run(l);
            for (Biquad b : f[1]) r = b.run(r);
            if (noise != 0) { // quiet stretches, where the hiss is all there is, are turned down further
                double a = Math.max(Math.abs(l), Math.abs(r));
                level = a > level ? level + (a - level) * 0.01 : level * 0.9995;
                double floor = noise == 2 ? 0.03 : 0.012;
                if (level < floor) {
                    float g = (float) Math.max(noise == 2 ? 0.15 : 0.4, level / floor);
                    l *= g;
                    r *= g;
                }
            }
            if (mono) l = r = (l + r) / 2;
            if (o < 0 || o >= frames) continue;
            double x = i / (STEP * RATE);
            int j = (int) x;
            float g = j >= env.length - 1 ? env[env.length - 1] : (float) (env[j] + (env[j + 1] - env[j]) * (x - j));
            mix.put(o * 2, mix.get(o * 2) + l * g * pl);
            mix.put(o * 2 + 1, mix.get(o * 2 + 1) + r * g * pr);
        }
    }
}
