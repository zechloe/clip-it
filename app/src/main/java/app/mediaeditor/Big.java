package app.mediaeditor;

import java.io.IOException;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.ShortBuffer;
import java.nio.channels.FileChannel;

/** Very long sound, read through the file in pieces, because one mapping stops at 2 GB. */
final class Big {
    static int piece = 1 << 26; // bytes; smaller only in tests

    static final class Floats {
        private final FloatBuffer[] p;
        private final int per = piece / 4;

        private Floats(FloatBuffer[] p) {
            this.p = p;
        }

        float get(long i) {
            return p[(int) (i / per)].get((int) (i % per));
        }

        void put(long i, float v) {
            p[(int) (i / per)].put((int) (i % per), v);
        }
    }

    static final class Shorts {
        private final ShortBuffer[] p;
        private final int per = piece / 2;
        final long size;

        private Shorts(ShortBuffer[] p, long size) {
            this.p = p;
            this.size = size;
        }

        short get(long i) {
            return p[(int) (i / per)].get((int) (i % per));
        }
    }

    static Floats floats(FileChannel f, long count) throws IOException {
        int per = piece / 4;
        FloatBuffer[] p = new FloatBuffer[(int) ((count + per - 1) / per)];
        for (int i = 0; i < p.length; i++)
            p[i] = f.map(FileChannel.MapMode.READ_WRITE, (long) i * piece, Math.min(per, count - (long) i * per) * 4)
                    .order(ByteOrder.nativeOrder()).asFloatBuffer();
        return new Floats(p);
    }

    static Shorts shorts(FileChannel f, long count) throws IOException {
        int per = piece / 2;
        ShortBuffer[] p = new ShortBuffer[(int) ((count + per - 1) / per)];
        for (int i = 0; i < p.length; i++)
            p[i] = f.map(FileChannel.MapMode.READ_ONLY, (long) i * piece, Math.min(per, count - (long) i * per) * 2)
                    .order(ByteOrder.nativeOrder()).asShortBuffer();
        return new Shorts(p, count);
    }
}
