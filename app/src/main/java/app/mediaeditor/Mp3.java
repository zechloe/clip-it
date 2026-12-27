package app.mediaeditor;

/** LAME makes the MP3 files; Android can't by itself. */
final class Mp3 {
    static {
        System.loadLibrary("mp3");
    }

    static native long open(int rate, int kbps);

    static native int add(long h, short[] stereo, int frames, byte[] out);

    static native int tag(long h, byte[] out);

    static native void close(long h);
}
