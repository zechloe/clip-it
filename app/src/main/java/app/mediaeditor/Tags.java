package app.mediaeditor;

import android.util.Base64;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;

/** Song title, artist and cover picture, written the way each kind of file keeps them. */
final class Tags {
    private static byte[] cover(JSONObject m) {
        String c = m.optString("cover");
        int i = c.indexOf(',');
        return i < 0 ? null : Base64.decode(c.substring(i + 1), Base64.DEFAULT);
    }

    private static byte[] join(byte[]... parts) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        for (byte[] p : parts) o.write(p, 0, p.length);
        return o.toByteArray();
    }

    private static byte[] int4(int v) {
        return new byte[]{(byte) (v >> 24), (byte) (v >> 16), (byte) (v >> 8), (byte) v};
    }

    private static byte[] ascii(String s) {
        return s.getBytes(StandardCharsets.ISO_8859_1);
    }

    /* ---------- MP3: ID3v2.3 ---------- */

    private static byte[] frame(String id, byte[] body) {
        return join(ascii(id), int4(body.length), new byte[2], body);
    }

    private static byte[] text(String id, String s) {
        return frame(id, join(new byte[]{1, (byte) 0xff, (byte) 0xfe}, s.getBytes(StandardCharsets.UTF_16LE)));
    }

    static byte[] id3(JSONObject m) {
        ByteArrayOutputStream f = new ByteArrayOutputStream();
        String t = m.optString("title"), a = m.optString("artist");
        byte[] c = cover(m);
        if (!t.isEmpty()) f.writeBytes(text("TIT2", t));
        if (!a.isEmpty()) f.writeBytes(text("TPE1", a));
        if (c != null) f.writeBytes(frame("APIC", join(new byte[]{0}, ascii("image/jpeg"), new byte[]{0, 3, 0}, c)));
        if (f.size() == 0) return new byte[0];
        int n = f.size();
        return join(ascii("ID3"), new byte[]{3, 0, 0, (byte) ((n >> 21) & 127), (byte) ((n >> 14) & 127), (byte) ((n >> 7) & 127), (byte) (n & 127)}, f.toByteArray());
    }

    /* ---------- FLAC: comment and picture blocks ---------- */

    private static byte[] le4(int v) {
        return new byte[]{(byte) v, (byte) (v >> 8), (byte) (v >> 16), (byte) (v >> 24)};
    }

    private static byte[] block(int type, boolean last, byte[] body) {
        return join(new byte[]{(byte) (type | (last ? 0x80 : 0)), (byte) (body.length >> 16), (byte) (body.length >> 8), (byte) body.length}, body);
    }

    static byte[] vorbis(JSONObject m) {
        ByteArrayOutputStream list = new ByteArrayOutputStream();
        int count = 0;
        for (String[] k : new String[][]{{"TITLE", "title"}, {"ARTIST", "artist"}}) {
            String v = m.optString(k[1]);
            if (v.isEmpty()) continue;
            byte[] b = (k[0] + "=" + v).getBytes(StandardCharsets.UTF_8);
            list.writeBytes(join(le4(b.length), b));
            count++;
        }
        byte[] c = cover(m);
        byte[] comments = join(le4(4), ascii("clip"), le4(count), list.toByteArray());
        if (c == null) return block(4, true, comments);
        byte[] mime = ascii("image/jpeg");
        byte[] pic = join(int4(3), int4(mime.length), mime, int4(0), int4(0), int4(0), int4(0), int4(0), int4(c.length), c);
        return join(block(4, false, comments), block(6, true, pic));
    }

    /* ---------- M4A: the list iTunes reads, added inside "moov" ---------- */

    private static byte[] box(String type, byte[]... body) {
        byte[] b = join(body);
        return join(int4(b.length + 8), ascii(type), b);
    }

    private static byte[] item(String type, int kind, byte[] value) {
        return box(type, box("data", int4(kind), int4(0), value));
    }

    static void m4a(File f, JSONObject m) throws IOException {
        String t = m.optString("title"), a = m.optString("artist");
        byte[] c = cover(m);
        ByteArrayOutputStream list = new ByteArrayOutputStream();
        if (!t.isEmpty()) list.writeBytes(item("\u00a9nam", 1, t.getBytes(StandardCharsets.UTF_8)));
        if (!a.isEmpty()) list.writeBytes(item("\u00a9ART", 1, a.getBytes(StandardCharsets.UTF_8)));
        if (c != null) list.writeBytes(item("covr", 13, c));
        if (list.size() == 0) return;
        byte[] udta = box("udta", box("meta", int4(0), box("hdlr", int4(0), int4(0), ascii("mdir"), ascii("appl"), int4(0), int4(0), new byte[1]),
                box("ilst", list.toByteArray())));
        insert(f, udta);
    }

    /** Puts a box at the end of "moov". Android writes "moov" before the sound, so the sound's positions move along. */
    static void insert(File f, byte[] udta) throws IOException {
        File tmp = new File(f.getPath() + ".tag");
        try (RandomAccessFile r = new RandomAccessFile(f, "r")) {
            long at = 0, len = r.length();
            while (at + 8 <= len) {
                r.seek(at);
                long size = r.readInt() & 0xffffffffL;
                byte[] type = new byte[4];
                r.readFully(type);
                if (size < 8 || at + size > len) return;
                if (!new String(type, StandardCharsets.ISO_8859_1).equals("moov")) {
                    at += size;
                    continue;
                }
                byte[] moov = new byte[(int) size];
                r.seek(at);
                r.readFully(moov);
                shift(moov, 8, moov.length, at + size, udta.length);
                try (RandomAccessFile w = new RandomAccessFile(tmp, "rw")) {
                    w.setLength(0);
                    copy(r, w, 0, at);
                    w.writeInt((int) (size + udta.length));
                    w.write(moov, 4, moov.length - 4);
                    w.write(udta);
                    copy(r, w, at + size, len - at - size);
                }
                break;
            }
        }
        if (tmp.exists() && !tmp.renameTo(f)) throw new IOException("tags");
    }

    private static void copy(RandomAccessFile from, RandomAccessFile to, long at, long n) throws IOException {
        byte[] b = new byte[1 << 16];
        from.seek(at);
        while (n > 0) {
            int k = from.read(b, 0, (int) Math.min(b.length, n));
            if (k <= 0) throw new IOException("tags");
            to.write(b, 0, k);
            n -= k;
        }
    }

    /** Adds "by" to every stored position that lies after "moov". */
    private static void shift(byte[] d, int from, int to, long after, int by) {
        ByteBuffer m = ByteBuffer.wrap(d);
        for (int at = from; at + 8 <= to; ) {
            int size = m.getInt(at);
            if (size < 8 || at + size > to) return;
            String type = new String(d, at + 4, 4, StandardCharsets.ISO_8859_1);
            if (type.equals("trak") || type.equals("mdia") || type.equals("minf") || type.equals("stbl")) shift(d, at + 8, at + size, after, by);
            if (type.equals("stco")) {
                for (int i = 0, n = m.getInt(at + 12); i < n; i++) {
                    long v = m.getInt(at + 16 + i * 4) & 0xffffffffL;
                    if (v >= after) m.putInt(at + 16 + i * 4, (int) (v + by));
                }
            }
            if (type.equals("co64")) {
                for (int i = 0, n = m.getInt(at + 12); i < n; i++) {
                    long v = m.getLong(at + 16 + i * 8);
                    if (v >= after) m.putLong(at + 16 + i * 8, v + by);
                }
            }
            at += size;
        }
    }
}
