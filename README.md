# Clip It

A small audio and video editor for Android that works entirely on the phone. It has no internet permission, no account, no ads and no watermarks of its own.

- Audio: trim, cut, join, fades, volume, speed, pitch, tone, noise reduction, recording; MP3, WAV, M4A and FLAC.
- Video: trim, split, join, reorder, text, overlays, music, resize; 480p to 4K MP4.
- Saving always makes a new file. Originals are never changed.

Install from the Releases page: open the APK on the phone.

The code is in `app/`: the screens are a small web page in `app/src/main/assets`, and reading, editing and saving files is done by the Java beside it. Tests run on an emulator on every pull request.

Third-party code is listed in `LICENSES.md`.
