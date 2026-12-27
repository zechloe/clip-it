package app.mediaeditor;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/** Saved files go to the phone's Music, Movies or Pictures folder, under "Clip It". Always as new files. */
final class Store {
    static final String FOLDER = "Clip It";

    static String mime(String name) {
        String n = name.toLowerCase();
        if (n.endsWith(".mp3")) return "audio/mpeg";
        if (n.endsWith(".wav")) return "audio/x-wav";
        if (n.endsWith(".m4a")) return "audio/mp4";
        if (n.endsWith(".flac")) return "audio/flac";
        if (n.endsWith(".mp4")) return "video/mp4";
        return "image/jpeg";
    }

    static String clean(String name) {
        return name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim();
    }

    static Uri save(Context c, File from, String name) throws IOException {
        try (InputStream in = new FileInputStream(from)) {
            return save(c, in, name);
        }
    }

    static Uri save(Context c, InputStream in, String name) throws IOException {
        String type = mime(name);
        Uri where;
        String dir;
        if (type.startsWith("audio/")) {
            where = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            dir = Environment.DIRECTORY_MUSIC;
        } else if (type.startsWith("video/")) {
            where = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            dir = Environment.DIRECTORY_MOVIES;
        } else {
            where = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            dir = Environment.DIRECTORY_PICTURES;
        }
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, clean(name));
        v.put(MediaStore.MediaColumns.MIME_TYPE, type);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, dir + "/" + FOLDER);
        v.put(MediaStore.MediaColumns.IS_PENDING, 1); // nobody sees it until it is whole
        ContentResolver r = c.getContentResolver();
        Uri u = r.insert(where, v);
        if (u == null) throw new IOException("The phone wouldn’t make the file.");
        boolean done = false;
        try {
            try (OutputStream out = r.openOutputStream(u)) {
                byte[] b = new byte[1 << 16];
                for (int k; (k = in.read(b)) > 0; ) out.write(b, 0, k);
            }
            v.clear();
            v.put(MediaStore.MediaColumns.IS_PENDING, 0);
            r.update(u, v, null, null);
            done = true;
            return u;
        } finally {
            if (!done) r.delete(u, null, null);
        }
    }
}
