#!/usr/bin/env bash
# Installs the app (with the game's stand-in) in the emulator that is running, opens its launcher and then the
# game's screen, and says how it went. Pictures of both go to OUT, and also to the log as text (base64).
#
# Usage: run.sh APP.apk OUT
set -uo pipefail
apk=$1
out=$2
package=io.github.hmaprecomp.animalparade
wrong=0
mkdir -p "$out"

say() { echo "== $*"; }
check() { if [[ "$1" -eq 0 ]]; then echo "ok: $2"; else echo "WRONG: $2"; wrong=1; fi; }

# A picture of the screen, small enough for the log.
picture() {
    adb exec-out screencap -p > "$out/$1.png"
    python3 - "$out/$1.png" "$1" <<'PY'
import base64, io, sys
from PIL import Image
picture = Image.open(sys.argv[1]).convert('RGB')
print('picture %s: %dx%d' % (sys.argv[2], *picture.size))
picture.thumbnail((900, 900))
data = io.BytesIO()
picture.save(data, 'JPEG', quality=62)
text = base64.b64encode(data.getvalue()).decode()
print('BEGIN PICTURE', sys.argv[2])
for at in range(0, len(text), 3000):
    print(text[at:at + 3000])
print('END PICTURE', sys.argv[2])
PY
}

say "the device"
adb root > /dev/null; sleep 3; adb wait-for-device
adb shell getprop ro.build.version.release
adb shell getprop ro.product.cpu.abilist
adb shell dumpsys package com.android.webview com.google.android.webview | grep -m 2 versionName
adb shell settings put global window_animation_scale 0
adb shell settings put system screen_off_timeout 1800000
# A second display of the shape of an AYN Thor's, which Android draws in a window over the first.
adb shell settings put global overlay_display_devices 1240x1080/320
sleep 3

say "installing"
adb install -r "$apk"
check $? "the app installs"

say "the launcher"
adb logcat -c
adb shell am start -W -n "$package/.LauncherActivity"
sleep 25
[[ -n "$(adb shell pidof "$package" | tr -d '\r')" ]]
check $? "the launcher is open"
picture launcher
adb logcat -d -v brief -s AndroidRuntime:E chromium:* AnimalParade:* | tail -n 40
adb logcat -d -s AndroidRuntime:E | grep -q "$package"
[[ $? -ne 0 ]]
check $? "nothing of the launcher's stopped"

say "the game's screen"
adb logcat -c
adb shell am start -W -n "$package/.GameActivity"
sleep 10
picture game
# The clock an hour back, while the stand-in counts how long its waits take.
adb shell "date @\$((\$(date +%s) - 3600))" > /dev/null
sleep 8
picture game-later
sleep 30
adb logcat -d -v brief -s android10:* AnimalParade:* AndroidRuntime:E DEBUG:F SDL:* libc:F > "$out/game.txt"
cat "$out/game.txt"
! grep -q "WRONG\|FATAL\|Fatal signal\|UnsatisfiedLinkError" "$out/game.txt"
check $? "nothing went wrong in the game's screen"
grep -q "the end" "$out/game.txt"
check $? "the stand-in ran to its end"

exit $wrong
