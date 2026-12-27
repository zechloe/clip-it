package app.mediaeditor;

import android.content.Context;
import android.graphics.SurfaceTexture;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.net.Uri;
import android.opengl.GLES20;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.view.Surface;

import java.io.IOException;
import java.nio.ByteBuffer;

/** Gives the frame of a video at any moment, as a texture. Forwards is quick; backwards keeps a few frames. */
final class Reader {
    /** The frame to draw: its texture, what kind it is, and how to read it. */
    static final class Frame {
        int tex;
        boolean external;
        float[] matrix;
    }

    private static final int KEPT = 12;
    private final MediaExtractor x = new MediaExtractor();
    private MediaCodec codec;
    private final Gl gl;
    private final int tex;
    private final SurfaceTexture st;
    private final Surface surface;
    private final HandlerThread thread = new HandlerThread("frames");
    private final Object lock = new Object();
    private boolean arrived;
    private final Frame live = new Frame();
    private long shown = Long.MIN_VALUE, frameUs, length;
    private boolean inDone, outDone, queued;
    private final int cw, ch;
    private int[] keptTex, keptFbo;
    private final long[] keptAt = new long[KEPT];
    private int next;

    Reader(Context c, Uri uri, Gl gl, int fps) throws IOException {
        this.gl = gl;
        x.setDataSource(c, uri, null);
        MediaFormat f = null;
        for (int i = 0; i < x.getTrackCount(); i++) {
            MediaFormat t = x.getTrackFormat(i);
            if (t.getString(MediaFormat.KEY_MIME).startsWith("video/")) {
                f = t;
                x.selectTrack(i);
                break;
            }
        }
        if (f == null) throw new IOException("no picture");
        cw = f.getInteger(MediaFormat.KEY_WIDTH);
        ch = f.getInteger(MediaFormat.KEY_HEIGHT);
        frameUs = 1000000L / Math.max(1, Math.min(240, fps));
        length = f.containsKey(MediaFormat.KEY_DURATION) ? f.getLong(MediaFormat.KEY_DURATION) : Long.MAX_VALUE;
        f.setInteger(MediaFormat.KEY_ROTATION, 0); // the turn is applied when drawing
        if (Build.VERSION.SDK_INT >= 31 && f.containsKey(MediaFormat.KEY_COLOR_TRANSFER)) {
            int tr = f.getInteger(MediaFormat.KEY_COLOR_TRANSFER);
            if (tr == MediaFormat.COLOR_TRANSFER_HLG || tr == MediaFormat.COLOR_TRANSFER_ST2084)
                f.setInteger(MediaFormat.KEY_COLOR_TRANSFER_REQUEST, MediaFormat.COLOR_TRANSFER_SDR_VIDEO); // HDR becomes ordinary colour
        }
        tex = Gl.newTexture(true);
        st = new SurfaceTexture(tex);
        thread.start();
        st.setOnFrameAvailableListener(s -> {
            synchronized (lock) {
                arrived = true;
                lock.notifyAll();
            }
        }, new Handler(thread.getLooper()));
        surface = new Surface(st);
        codec = MediaCodec.createDecoderByType(f.getString(MediaFormat.KEY_MIME));
        codec.configure(f, surface, null, 0);
        codec.start();
        live.tex = tex;
        live.external = true;
        live.matrix = new float[16];
    }

    private void latch() throws IOException {
        synchronized (lock) {
            long until = System.currentTimeMillis() + 5000;
            while (!arrived) {
                long left = until - System.currentTimeMillis();
                if (left <= 0) throw new IOException("no frame from the video");
                try {
                    lock.wait(left);
                } catch (InterruptedException e) {
                    throw new IOException("stopped");
                }
            }
            arrived = false;
        }
        st.updateTexImage();
        st.getTransformMatrix(live.matrix);
    }

    private void seek(long us) {
        x.seekTo(Math.max(0, us), MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
        // flushing a decoder that has had nothing yet throws away its setup, and it then never gives a frame
        if (queued) codec.flush();
        queued = false;
        inDone = false;
        outDone = false;
        shown = Long.MIN_VALUE;
    }

    /** Decodes until the frame at "want". Frames from "keepFrom" on are copied for going backwards. */
    private boolean decode(long want, long keepFrom) throws IOException {
        MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
        int idle = 0;
        while (!outDone) {
            if (!inDone) {
                int i = codec.dequeueInputBuffer(2000);
                if (i >= 0) {
                    ByteBuffer b = codec.getInputBuffer(i);
                    int n = x.readSampleData(b, 0);
                    queued = true;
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
            if (o < 0) {
                if (++idle > 1500) throw new IOException("the video decoder stopped");
                continue;
            }
            idle = 0;
            boolean end = (info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0;
            outDone = end;
            long at = info.presentationTimeUs;
            boolean hit = info.size > 0 && at >= want - frameUs / 2;
            boolean keep = info.size > 0 && keepFrom >= 0 && at >= keepFrom;
            codec.releaseOutputBuffer(o, hit || keep);
            if (hit || keep) {
                latch();
                shown = at;
                if (keep) copy(at);
            }
            if (hit) return true;
        }
        return false;
    }

    Frame at(long want, boolean backwards) throws IOException {
        want = Math.max(0, Math.min(want, length - frameUs * 3 / 2));
        if (backwards) return back(want);
        if (shown != Long.MIN_VALUE && shown >= want - frameUs / 2 && shown <= want + frameUs * 2) return live;
        if (shown == Long.MIN_VALUE || want < shown || want > shown + 1500000) seek(want);
        if (!decode(want, -1) && shown == Long.MIN_VALUE) { // past the real end: take a slightly earlier frame
            for (long early = want - 200000; shown == Long.MIN_VALUE && early > -200000; early -= 500000) {
                seek(early);
                decode(Math.max(0, early), -1);
            }
            if (shown == Long.MIN_VALUE) throw new IOException("no frame");
        }
        return live;
    }

    private Frame kept(long want) {
        int best = -1;
        for (int i = 0; i < KEPT; i++) {
            if (keptAt[i] < 0) continue;
            long d = Math.abs(keptAt[i] - want);
            if (d <= frameUs * 3 / 4 && (best < 0 || d < Math.abs(keptAt[best] - want))) best = i;
        }
        if (best < 0) return null;
        Frame f = new Frame();
        f.tex = keptTex[best];
        f.matrix = Gl.IDENTITY;
        return f;
    }

    private Frame back(long want) throws IOException {
        if (keptTex == null) makeKept();
        Frame f = kept(want);
        if (f != null) return f;
        java.util.Arrays.fill(keptAt, -1);
        next = 0;
        seek(want);
        decode(want, Math.max(0, want - frameUs * (KEPT - 2)));
        f = kept(want);
        return f != null ? f : live;
    }

    private int keptW, keptH;

    private void makeKept() {
        double k = Math.min(1.0, 1920.0 / Math.max(cw, ch));
        keptW = (int) (cw * k);
        keptH = (int) (ch * k);
        keptTex = new int[KEPT];
        keptFbo = new int[KEPT];
        GLES20.glGenFramebuffers(KEPT, keptFbo, 0);
        for (int i = 0; i < KEPT; i++) {
            keptAt[i] = -1;
            keptTex[i] = Gl.newTexture(false);
            GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, keptW, keptH, 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null);
            GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, keptFbo[i]);
            GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER, GLES20.GL_COLOR_ATTACHMENT0, GLES20.GL_TEXTURE_2D, keptTex[i], 0);
        }
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0);
    }

    private void copy(long at) {
        int i = next++ % KEPT;
        keptAt[i] = at;
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, keptFbo[i]);
        GLES20.glViewport(0, 0, keptW, keptH);
        gl.draw(tex, true, true, new float[]{0, 0, keptW, 0, 0, keptH, keptW, keptH}, live.matrix, 1, keptW, keptH);
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0);
        GLES20.glViewport(0, 0, gl.w, gl.h);
    }

    void release() {
        try {
            if (codec != null) {
                codec.stop();
                codec.release();
            }
        } catch (RuntimeException ignored) {
        }
        x.release();
        surface.release();
        st.release();
        thread.quitSafely();
        Gl.delete(tex);
        if (keptTex != null) {
            for (int t : keptTex) Gl.delete(t);
            GLES20.glDeleteFramebuffers(KEPT, keptFbo, 0);
        }
    }
}
