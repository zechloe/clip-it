package app.mediaeditor;

import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaFormat;
import android.media.MediaMuxer;

import org.json.JSONObject;

import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;

/** Writes mixed sound (44.1 kHz stereo 16-bit) as MP3, WAV, M4A or FLAC, with the song details if given. */
final class Encode {
    static void write(File pcm, String format, int kbps, JSONObject meta, File out, Job job) throws Exception {
        switch (format) {
            case "WAV":
                wav(pcm, out, job);
                break;
            case "MP3":
                mp3(pcm, kbps, meta, out, job);
                break;
            case "M4A":
                m4a(pcm, kbps, out, job);
                if (meta != null) Tags.m4a(out, meta);
                break;
            case "FLAC":
                flac(pcm, meta, out, job);
                break;
            default:
                throw new IOException("format " + format);
        }
    }

    private static void wav(File pcm, File out, Job job) throws Exception {
        long n = pcm.length();
        ByteBuffer h = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN);
        h.put("RIFF".getBytes()).putInt((int) (36 + n)).put("WAVEfmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) 2)
                .putInt(Mix.RATE).putInt(Mix.RATE * 4).putShort((short) 4).putShort((short) 16).put("data".getBytes()).putInt((int) n);
        try (RandomAccessFile in = new RandomAccessFile(pcm, "r"); OutputStream o = new FileOutputStream(out)) {
            o.write(h.array());
            byte[] b = new byte[1 << 16];
            long done = 0;
            for (int k; (k = in.read(b)) > 0; ) {
                o.write(b, 0, k);
                done += k;
                job.at((double) done / n);
            }
        }
    }

    private static void mp3(File pcm, int kbps, JSONObject meta, File out, Job job) throws Exception {
        byte[] tag = meta == null ? new byte[0] : Tags.id3(meta);
        long h = Mp3.open(Mix.RATE, kbps);
        if (h == 0) throw new IOException("lame");
        try (RandomAccessFile in = new RandomAccessFile(pcm, "r"); RandomAccessFile o = new RandomAccessFile(out, "rw")) {
            o.setLength(0);
            o.write(tag);
            byte[] raw = new byte[4096 * 4], got = new byte[65536];
            short[] s = new short[4096 * 2];
            long total = in.length(), done = 0;
            for (int k; (k = in.read(raw)) > 0; ) {
                for (int i = 0; i < k / 2; i++) s[i] = (short) ((raw[i * 2] & 255) | (raw[i * 2 + 1] << 8));
                int n = Mp3.add(h, s, k / 4, got);
                if (n < 0) throw new IOException("lame " + n);
                o.write(got, 0, n);
                done += k;
                job.at((double) done / total);
            }
            int n = Mp3.add(h, s, 0, got);
            if (n > 0) o.write(got, 0, n);
            n = Mp3.tag(h, got);
            if (n > 0 && n <= got.length) {
                o.seek(tag.length);
                o.write(got, 0, n);
            }
        } finally {
            Mp3.close(h);
        }
    }

    /** Feeds the samples to an Android encoder and hands on what comes out. */
    private interface Sink {
        void format(MediaFormat f) throws Exception;

        void sample(ByteBuffer b, MediaCodec.BufferInfo info) throws Exception;
    }

    private static void encode(File pcm, MediaFormat format, Sink sink, Job job) throws Exception {
        MediaCodec codec = MediaCodec.createEncoderByType(format.getString(MediaFormat.KEY_MIME));
        try (RandomAccessFile in = new RandomAccessFile(pcm, "r")) {
            codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
            codec.start();
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            long total = in.length(), done = 0;
            boolean inDone = false;
            long idle = 0;
            while (true) {
                if (!inDone) {
                    int i = codec.dequeueInputBuffer(5000);
                    if (i >= 0) {
                        ByteBuffer b = codec.getInputBuffer(i);
                        byte[] chunk = new byte[Math.min(b.capacity(), 8192) / 4 * 4];
                        int k = in.read(chunk);
                        long us = done / 4 * 1000000L / Mix.RATE;
                        if (k <= 0) {
                            codec.queueInputBuffer(i, 0, 0, us, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                            inDone = true;
                        } else {
                            b.clear();
                            b.put(chunk, 0, k);
                            codec.queueInputBuffer(i, 0, k, us, 0);
                            done += k;
                            job.at((double) done / total);
                        }
                    }
                }
                int o = codec.dequeueOutputBuffer(info, 5000);
                if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) sink.format(codec.getOutputFormat());
                else if (o >= 0) {
                    idle = 0;
                    ByteBuffer b = codec.getOutputBuffer(o);
                    b.position(info.offset);
                    b.limit(info.offset + info.size);
                    if (info.size > 0) sink.sample(b, info);
                    codec.releaseOutputBuffer(o, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break;
                } else if (inDone && ++idle > 2000) {
                    throw new IOException("the sound encoder stopped");
                }
            }
        } finally {
            codec.release();
        }
    }

    static void m4a(File pcm, int kbps, File out, Job job) throws Exception {
        MediaFormat f = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, Mix.RATE, 2);
        f.setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC);
        f.setInteger(MediaFormat.KEY_BIT_RATE, Math.max(64, Math.min(320, kbps)) * 1000);
        f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384);
        MediaMuxer mux = new MediaMuxer(out.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
        final int[] track = {-1};
        try {
            encode(pcm, f, new Sink() {
                public void format(MediaFormat g) {
                    track[0] = mux.addTrack(g);
                    mux.start();
                }

                public void sample(ByteBuffer b, MediaCodec.BufferInfo info) {
                    if ((info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) mux.writeSampleData(track[0], b, info);
                }
            }, job);
            mux.stop();
        } finally {
            mux.release();
        }
    }

    private static void flac(File pcm, JSONObject meta, File out, Job job) throws Exception {
        MediaFormat f = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_FLAC, Mix.RATE, 2);
        f.setInteger(MediaFormat.KEY_FLAC_COMPRESSION_LEVEL, 5);
        f.setInteger(MediaFormat.KEY_BIT_RATE, 0);
        f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384);
        ByteArrayOutputStream head = new ByteArrayOutputStream();
        File frames = new File(out.getPath() + ".frames");
        try {
            try (OutputStream body = new BufferedOutputStream(new FileOutputStream(frames))) {
                encode(pcm, f, new Sink() {
                    public void format(MediaFormat g) {
                    }

                    public void sample(ByteBuffer b, MediaCodec.BufferInfo info) throws IOException {
                        byte[] d = new byte[b.remaining()];
                        b.get(d);
                        if ((info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0) head.write(d);
                        else body.write(d);
                    }
                }, job);
            }
            byte[] h = head.toByteArray();
            if (h.length < 42 || h[0] != 'f') throw new IOException("no FLAC header");
            // STREAMINFO: how many samples there are
            long n = pcm.length() / 4;
            h[8 + 13] = (byte) ((h[8 + 13] & 0xf0) | ((n >> 32) & 0x0f));
            for (int i = 0; i < 4; i++) h[8 + 14 + i] = (byte) (n >> (24 - 8 * i));
            byte[] info = new byte[34];
            System.arraycopy(h, 8, info, 0, 34);
            try (OutputStream o = new BufferedOutputStream(new FileOutputStream(out))) {
                o.write("fLaC".getBytes(StandardCharsets.US_ASCII));
                byte[] extra = meta == null ? null : Tags.vorbis(meta);
                o.write(new byte[]{(byte) (extra == null ? 0x80 : 0), 0, 0, 34});
                o.write(info);
                if (extra != null) {
                    o.write(extra);
                }
                try (RandomAccessFile in = new RandomAccessFile(frames, "r")) {
                    byte[] b = new byte[1 << 16];
                    for (int k; (k = in.read(b)) > 0; ) o.write(b, 0, k);
                }
            }
        } finally {
            frames.delete();
        }
    }
}
