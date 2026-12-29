#!/bin/bash
# Runs on a test phone. Every sound and picture here is made up on the spot.
set -euo pipefail
A=app.mediaeditor
mkdir -p screens media out
show() {
  r=$?
  adb logcat -d -b crash | tail -40 || true
  adb logcat -d -s ClipIt | grep -m3 -A14 "save failed" || true
  adb logcat -d | grep -E "ClipIt|chromium.*(Uncaught|ERROR)|AndroidRuntime" | tail -60 || true
  if [ $r -ne 0 ]; then
    echo "--- what the phone did to the app"; adb logcat -d | grep -E "mediaeditor|Killing [0-9]|has died|lowmemorykiller|Fatal signal|chromium|cr_|devtools" | tail -150 | cut -c1-260 || true
    m=$( (tail -15 test.log; adb logcat -d -b crash | grep -E "AndroidRuntime|FATAL" | tail -12; adb logcat -d | grep -E "ClipIt|Uncaught" | tail -15) 2>/dev/null | cut -c1-300 )
    m=${m//'%'/%25}; m=${m//$'\n'/%0A}
    echo "::error title=Phone test failed::$m"
  fi
  pip install -q pillow >/dev/null 2>&1 || true
  python3 tools/show.py || true
}
trap show EXIT
pip install -q websocket-client
# Clip It works offline. Offline, the test phone's own Google services also stop updating
# themselves mid-test, which makes Android close the app under test.
adb shell svc wifi disable || true
adb shell svc data disable || true
ff() { ffmpeg -loglevel error -y "$@"; }
# a tone with a silent second in the middle
ff -f lavfi -i "sine=f=440:d=8" -af "volume=enable='between(t,3,4.5)':volume=0" -ac 2 media/tone.mp3
ff -f lavfi -i "sine=f=330:d=5" -ac 1 -ar 22050 media/low.wav
ff -f lavfi -i "sine=f=550:d=6" -ac 2 -ar 48000 -c:a aac media/voice.m4a
ff -f lavfi -i testsrc2=s=1280x720:d=6:r=30 -f lavfi -i "sine=f=600:d=6" -c:v libx264 -pix_fmt yuv420p -g 30 -c:a aac -shortest media/wide.mp4
# filmed upright: stored sideways with a turn mark, as phones do
ff -f lavfi -i testsrc2=s=640x360:d=4:r=30 -f lavfi -i "sine=f=800:d=4" -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest media/side.mp4
ff -display_rotation -90 -i media/side.mp4 -c copy media/tall.mp4
ff -f lavfi -i testsrc=s=600x400 -frames:v 1 media/photo.jpg
ff -f lavfi -i "color=c=orange:s=200x100,format=rgba,drawbox=x=20:y=20:w=60:h=60:color=blue:t=fill" -frames:v 1 media/logo.png
ff -f lavfi -i "sine=f=500:d=5" -c:a flac media/clip.flac
head -c 4096 /dev/urandom > media/broken.mp3
ff -f lavfi -i "sine=f=440:d=1200" -ac 2 -c:a aac -b:a 96k media/long.m4a
ff -f lavfi -i testsrc2=s=640x360:d=600:r=30 -f lavfi -i "sine=f=600:d=600" -c:v libx264 -preset ultrafast -pix_fmt yuv420p -g 30 -c:a aac -shortest media/long.mp4
ff -f lavfi -i testsrc2=s=1920x1080:d=3:r=60 -f lavfi -i "sine=f=600:d=3" -c:v libx264 -preset veryfast -pix_fmt yuv420p -c:a aac -shortest media/full.mp4
# updating: put the released version on first, make things in it, then install the new one over the top
if [ -f "${OLD_APK:-}" ]; then
  adb install -g "$OLD_APK"
  adb shell am start -W -n $A/.MainActivity
  sleep 8
  adb shell mkdir -p /sdcard/Android/data/$A/files
  for f in media/tone.mp3 media/wide.mp4; do adb push "$f" "/sdcard/Android/data/$A/files/" > /dev/null; done
  python3 -u tools/update.py before || {
    echo "::warning::The test phone closed the app; trying that step once more"
    adb shell am start -W -n $A/.MainActivity
    sleep 20
    python3 -u tools/update.py before
  }
  adb shell am force-stop $A
  adb install -r -g app/build/outputs/apk/debug/app-debug.apk
  adb shell am start -W -n $A/.MainActivity
  sleep 8
  python3 -u tools/update.py after
  adb uninstall $A
  # restart the test phone: its own storage service can crash after a reinstall and take the app with it
  adb reboot
  sleep 10
  adb wait-for-device
  for n in $(seq 60); do [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] && break; sleep 5; done
  sleep 30
  adb shell input keyevent 82
else
  echo "::error::No released version to update from"; exit 1
fi
adb install -g app/build/outputs/apk/debug/app-debug.apk
adb shell pm grant $A android.permission.POST_NOTIFICATIONS || true
adb shell pm grant $A android.permission.READ_MEDIA_VIDEO || true
adb shell pm grant $A android.permission.READ_MEDIA_IMAGES || true
adb logcat -c
adb shell am start -W -n $A/.MainActivity
sleep 8
# the phone's storage can take a moment to be ready after a reinstall
for n in 1 2 3 4 5 6; do adb shell mkdir -p /sdcard/Android/data/$A/files && break; sleep 5; done
for f in media/*; do adb push "$f" "/sdcard/Android/data/$A/files/" > /dev/null; done
python3 -u tools/drive.py 2>&1 | tee test.log
if adb logcat -d -b crash | grep -E "FATAL EXCEPTION|$A" ; then echo "::error::The app crashed"; exit 1; fi
