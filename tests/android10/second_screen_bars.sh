#!/usr/bin/env bash
# The second screen on a display that has Android's back and home, as an AYN Thor's lower one: goes through
# what brings them out (a swipe, the screen going off and on, Android's own interface starting again, another
# app on that display) and checks that they go away again, and that the place of the menu's buttons can be
# touched all the time, also while they are out. Pictures of that display go to the log as text (base64).
# "flat" makes Android say that those buttons take up nothing, although it draws them all the same.
#
# Usage: second_screen_bars.sh APP.apk OUT NAME [flat]
set -uo pipefail
apk=$1
out=$2
name=$3
flat=${4:-}
package=io.github.hmaprecomp.animalparade
wrong=0
seen=0
mkdir -p "$out"

say() { echo "== $*"; }
check() { if [[ "$1" -eq 0 ]]; then echo "ok: $name: $2"; else echo "WRONG: $name: $2"; wrong=1; fi; }

# The display Android draws in a window over the first one: its part of the picture.
picture() {
    adb exec-out screencap -p > "$out/$name-$1.png"
    python3 - "$out/$name-$1.png" "$name-$1" <<'PY'
import base64, io, sys
from PIL import Image
picture = Image.open(sys.argv[1]).convert('RGB')
data = io.BytesIO()
picture.crop((0, 0, 640, 560)).save(data, 'JPEG', quality=70)
text = base64.b64encode(data.getvalue()).decode()
print('BEGIN PICTURE', sys.argv[2])
for at in range(0, len(text), 3000):
    print(text[at:at + 3000])
print('END PICTURE', sys.argv[2])
PY
}

# Whether Android has them out over that display.
buttons_out() {
    adb shell dumpsys window windows | tr -d '\r' | awk -v want="NavigationBar$display" '
        /^  Window #/ { on = index($0, want) > 0 } on && /isVisible=true/ { out = 1 } END { exit !out }'
}

# What the app and its stand-in game have said since the last time.
news() {
    adb logcat -d -v brief -s android10:* AnimalParade:* AndroidRuntime:E | grep -v "^---------" | tail -n +$((seen + 1)) > "$out/new.txt"
    seen=$((seen + $(wc -l < "$out/new.txt")))
    sed 's/^/    /' "$out/new.txt" | tail -n 25
}

finger() { adb shell input -d "$display" tap "$1" "$2"; }

# They went away, and a finger on the menu's buttons reaches the game.
clean() {
    say "$name: $1"
    picture "$1"
    ! buttons_out
    check $? "$1: back and home are not over the menu"
    finger 310 $above; sleep 1
    news
    grep -q "a finger on the second screen at 310, $above" "$out/new.txt"
    check $? "$1: the menu's buttons can be touched"
}

say "$name: the device"
adb root > /dev/null; sleep 3; adb wait-for-device
adb shell settings put global window_animation_scale 1
adb shell settings put system screen_off_timeout 1800000
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell cmd overlay enable com.android.internal.systemui.navbar.threebutton
for part in height:0x1 frame_height:0x3001; do
    if [[ "$flat" == flat ]]; then
        adb shell cmd overlay fabricate --target android --name "flat_${part%%:*}" "android:dimen/navigation_bar_${part%%:*}" 0x05 "${part#*:}"
        adb shell cmd overlay enable --user 0 "com.android.shell:flat_${part%%:*}"
    else
        adb shell cmd overlay disable --user 0 "com.android.shell:flat_${part%%:*}" > /dev/null 2>&1
    fi
done
sleep 3
adb install -r "$apk" > /dev/null
check $? "the app installs"
adb shell settings put global overlay_display_devices '1240x1080/320,should_show_system_decorations'
sleep 12
display=$(adb shell dumpsys display | tr -d '\r' | grep -o "mDisplayId=[0-9]*" | cut -d= -f2 | sort -un | tail -n 1)
say "$name: the other display is number $display"
buttons_out
check $? "Android has back and home there"
# Back and home are 96 pixels tall here, 48 dp: the menu's buttons go above that.
above=960

adb logcat -c
adb shell setprop debug.standin.seconds 240
adb shell am start -W -n "$package/.GameActivity" > /dev/null
sleep 14
clean start
adb logcat -d -s android10:* | grep -q "room for Android's buttons at the bottom: 96"
check $? "the menu leaves their place free"

adb shell input -d 0 tap 1500 800; sleep 3
clean main-screen-touched

adb shell input -d "$display" swipe 620 1072 620 760 150; sleep 1
say "$name: swipe"
picture swipe
buttons_out
check $? "a swipe from the edge brings them out"
finger 310 $above; sleep 1
news
grep -q "a finger on the second screen at 310, $above" "$out/new.txt"
check $? "with them out the menu's buttons can be touched"
sleep 6
clean swipe-later

adb shell input keyevent 223; sleep 5
adb shell input keyevent 224; sleep 1; adb shell wm dismiss-keyguard; sleep 9
clean screen-off-and-on

adb shell pkill -f com.android.systemui; sleep 20
clean interface-again

adb shell am start --display "$display" -a android.settings.SETTINGS > /dev/null; sleep 7
clean other-app

adb shell input -d "$display" keyevent 3; sleep 7
clean home

adb shell am force-stop "$package"
adb shell setprop debug.standin.seconds 0
adb shell settings delete global overlay_display_devices > /dev/null
sleep 3
exit $wrong
