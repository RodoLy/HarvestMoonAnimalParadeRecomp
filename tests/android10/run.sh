#!/usr/bin/env bash
# Installs the app (with the game's stand-in) in the emulator that is running, goes through its launcher's tabs,
# opens the list of files where the disc is chosen, and then the game's screen, and says how it went. Pictures
# of all that go to OUT, and also to the log as text (base64).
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

# A finger on the button that says $1, wherever it is.
press() {
    adb shell uiautomator dump /sdcard/screen.xml > /dev/null
    local at
    at=$(adb exec-out cat /sdcard/screen.xml | python3 -c '
import re, sys
for thing in re.findall(r"<node [^>]*>", sys.stdin.read()):
    if re.search(r"text=\"%s\"" % re.escape(sys.argv[1]), thing, re.I):
        left, top, right, bottom = map(int, re.findall(r"\d+", re.search(r"bounds=\"([^\"]*)\"", thing).group(1)))
        print((left + right) // 2, (top + bottom) // 2)
        break
' "$1")
    [[ -n "$at" ]] || { echo "there is no button that says: $1"; return 1; }
    # shellcheck disable=SC2086
    adb shell input tap $at
}

say "the device"
adb root > /dev/null; sleep 3; adb wait-for-device
adb shell getprop ro.build.version.release
adb shell getprop ro.product.cpu.abilist
adb shell dumpsys package com.android.webview com.google.android.webview | grep -m 2 versionName
adb shell settings put global window_animation_scale 0
adb shell settings put system screen_off_timeout 1800000
# Android's own message the first time an app fills the screen, which would be over the pictures.
adb shell settings put secure immersive_mode_confirmations confirmed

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
# The arrow at the right of the tabs goes to the next one; it is always at the same place.
for tab in options mods cheats controls; do
    adb shell input tap 1764 141
    sleep 3
    picture "$tab"
done
adb shell input tap 1764 141
sleep 2
# "Choose the disc", and then the button of the screen that explains it.
adb shell input tap 1672 343
sleep 6
picture disc
press "Choose your disc image"
sleep 6
picture files
adb shell dumpsys activity activities | grep "ResumedActivity" | grep -q "documentsui"
check $? "Android's list of files opens, to choose the disc"
adb shell input keyevent KEYCODE_BACK
sleep 3
adb shell input keyevent KEYCODE_BACK
sleep 5
adb shell dumpsys activity activities | grep "ResumedActivity" | grep -q "$package/.LauncherActivity"
check $? "back in the launcher after closing it"
adb logcat -d -v brief -s AndroidRuntime:E chromium:* AnimalParade:* | tail -n 40
adb logcat -d -s AndroidRuntime:E | grep -q "$package"
[[ $? -ne 0 ]]
check $? "nothing of the launcher's stopped"

say "the game's screen"
# A second display of the shape of an AYN Thor's, which Android draws in a window over the first.
adb shell settings put global overlay_display_devices 1240x1080/320
sleep 3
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
