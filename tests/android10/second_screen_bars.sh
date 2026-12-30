#!/usr/bin/env bash
# The second screen on a display that has Android's back and home, as an AYN Thor's lower one: goes through
# what can bring them out (a swipe, the screen going off and on, Android's own interface starting again,
# another app on that display) and says each time whether they are drawn, whether the app knows, and whether a
# finger on their place reaches the game. Pictures of that display go to the log as text (base64).
#
# "flat" makes Android say that those buttons take up nothing, although they are drawn all the same.
#
# Usage: second_screen_bars.sh APP.apk OUT NAME [flat]
set -uo pipefail
apk=$1
out=$2
name=$3
flat=${4:-}
package=io.github.hmaprecomp.animalparade
mkdir -p "$out"

say() { echo "== $*"; }

# The display Android draws in a window over the first one: its part of the picture, at its own size again.
picture() {
    adb exec-out screencap -p > "$out/$name-$1.png"
    python3 - "$out/$name-$1.png" "$name-$1" <<'PY'
import base64, io, sys
from PIL import Image
picture = Image.open(sys.argv[1]).convert('RGB')
w, h = picture.size
part = picture.crop((0, 0, round(w * 0.36), round(h * 0.56)))
data = io.BytesIO()
part.save(data, 'JPEG', quality=70)
text = base64.b64encode(data.getvalue()).decode()
print('BEGIN PICTURE', sys.argv[2])
for at in range(0, len(text), 3000):
    print(text[at:at + 3000])
print('END PICTURE', sys.argv[2])
PY
}

# What Android has about the bars of that display.
state() {
    say "$name: $1"
    picture "$1"
    adb shell dumpsys window displays > "$out/displays.txt"
    echo "    on the first display: $(tr -d '\r' < "$out/displays.txt" | sed -n '/mDisplayId=0/,/mDisplayId='"$display"'/p' | grep -m 1 mCurrentFocus | sed 's/^ *//' | cut -c1-140); $(tr -d '\r' < "$out/displays.txt" | grep -m 1 -i "TopFocusedDisplay" | sed 's/^ *//')"
    python3 - "$out/displays.txt" "$display" <<'PY'
import re, sys
text = open(sys.argv[1], errors='replace').read().replace('\r', '')
part = [p for p in re.split(r'(?m)^  Display: ', text) if p.startswith('mDisplayId=' + sys.argv[2])]
for line in (part[0].splitlines() if part else ['no such display']):
    if re.search(r'mCurrentFocus|mFocusedWindow|mTopFullscreenOpaque|mSystemUiControl|ransient|mNavigationBar=|'
                 r'(type|Source).*(NAVIGATION_BAR|navigationBars)|mControlTarget|ClientVisible|ServerVisible|mFakeControl', line):
        print('   ', line.strip()[:230])
PY
    adb shell dumpsys window windows | tr -d '\r' | awk -v want="NavigationBar$display" '
        /^  Window #/ { on = index($0, want) > 0; if (on) print "    " $0 }
        on && /mViewVisibility|isOnScreen|isVisible|mHasSurface|Surface: shown|shown=/ { print "    " $0 }' | cut -c1-200 | head -8
    adb logcat -d -v brief -s android10:* AnimalParade:* AndroidRuntime:E | grep -v "^---------" | tail -n +$((seen + 1)) > "$out/new.txt"
    seen=$((seen + $(wc -l < "$out/new.txt")))
    sed 's/^/    /' "$out/new.txt" | tail -n 25
}

finger() { adb shell input -d "$display" tap "$1" "$2"; }

adb root > /dev/null; sleep 3; adb wait-for-device
adb shell settings put global window_animation_scale 1
adb shell settings put system screen_off_timeout 1800000
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell cmd overlay enable com.android.internal.systemui.navbar.threebutton
if [[ "$flat" == flat ]]; then
    adb shell cmd overlay fabricate --target android --name flat android:dimen/navigation_bar_height 0x05 0x1
    adb shell cmd overlay enable --user 0 com.android.shell:flat
else
    adb shell cmd overlay disable --user 0 com.android.shell:flat > /dev/null 2>&1
fi
sleep 3
adb install -r "$apk" > /dev/null || { echo "it does not install"; exit 1; }
adb shell settings put global overlay_display_devices '1240x1080/320,should_show_system_decorations'
sleep 12
display=$(adb shell dumpsys display | tr -d '\r' | grep -o "mDisplayId=[0-9]*" | cut -d= -f2 | sort -un | tail -n 1)
say "the other display is number $display"
seen=0
adb logcat -c
adb shell setprop debug.standin.seconds 400
state before
adb shell am start -W -n "$package/.GameActivity" > /dev/null
sleep 14
state start
finger 310 1040; finger 930 1040; finger 310 910; finger 620 500; sleep 1
adb shell input keyboard keyevent 30; sleep 1
state fingers
adb shell input -d 0 tap 1500 800; sleep 3
adb shell input keyboard keyevent 31; sleep 1
finger 310 1040; sleep 1
state main-touched
adb shell input -d "$display" swipe 620 1072 620 760 150; sleep 1
state swipe
sleep 6
finger 310 910; sleep 1
state swipe-later
adb shell input keyevent 223; sleep 5
adb shell input keyevent 224; sleep 1; adb shell wm dismiss-keyguard; sleep 9
state wake
adb shell pkill -f com.android.systemui; sleep 20
finger 310 1040; finger 310 910; sleep 1
state interface
adb shell am start --display "$display" -a android.settings.SETTINGS > /dev/null; sleep 7
finger 310 1040; finger 310 910; sleep 1
state other-app
adb shell input -d "$display" keyevent 3; sleep 7
finger 310 1040; finger 310 910; sleep 1
state home
adb shell am force-stop "$package"
adb shell settings delete global overlay_display_devices > /dev/null
sleep 3
