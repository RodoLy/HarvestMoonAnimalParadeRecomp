"""The Android app asking for a fast screen (ScreenRate.java), run on a computer with a pretended Android."""

import pathlib
import shutil
import subprocess

import pytest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = ROOT / "android" / "java" / "io" / "github" / "hmaprecomp" / "animalparade" / "ScreenRate.java"

pytestmark = pytest.mark.skipif(shutil.which("javac") is None, reason="needs a Java compiler")

# What ScreenRate uses of Android and SDL, with just enough behind it.
PRETENDED = {
    "android/os/Build.java": """package android.os;
public class Build {
    public static class VERSION { public static int SDK_INT = 34; }
    public static class VERSION_CODES { public static final int R = 30; }
}""",
    "android/os/Looper.java": """package android.os;
public class Looper { public static Looper getMainLooper() { return null; } }""",
    "android/os/Handler.java": """package android.os;
public class Handler {
    public Runnable next;
    public static Handler last;
    public Handler(Looper looper) { last = this; }
    public boolean post(Runnable r) { next = r; return true; }
    public boolean postDelayed(Runnable r, long ms) { next = r; return true; }
    public void removeCallbacks(Runnable r) { next = null; }
}""",
    "android/util/DisplayMetrics.java": """package android.util;
public class DisplayMetrics { public int widthPixels, heightPixels, densityDpi; }""",
    "android/view/Display.java": """package android.view;
public class Display {
    public static class Mode {
        final int id, w, h;
        final float rate;
        public Mode(int id, int w, int h, float rate) {
            this.id = id; this.w = w; this.h = h; this.rate = rate;
        }
        public int getModeId() { return id; }
        public int getPhysicalWidth() { return w; }
        public int getPhysicalHeight() { return h; }
        public float getRefreshRate() { return rate; }
    }
    public Mode[] modes;
    public Mode now;
    public Mode getMode() { return now; }
    public Mode[] getSupportedModes() { return modes; }
    public float getRefreshRate() { return now.rate; }
    public void getRealMetrics(android.util.DisplayMetrics m) {
        m.widthPixels = now.h; m.heightPixels = now.w; m.densityDpi = 320;
    }
}""",
    "android/view/Surface.java": """package android.view;
public class Surface {
    public static final int FRAME_RATE_COMPATIBILITY_DEFAULT = 0;
    public float rate;
    public int asked;
    public boolean isValid() { return true; }
    public void setFrameRate(float rate, int compatibility) { this.rate = rate; ++asked; }
}""",
    "android/view/SurfaceHolder.java": """package android.view;
public class SurfaceHolder {
    public interface Callback {
        void surfaceCreated(SurfaceHolder holder);
        void surfaceChanged(SurfaceHolder holder, int format, int width, int height);
        void surfaceDestroyed(SurfaceHolder holder);
    }
    public Surface surface = new Surface();
    public Callback callback;
    public void addCallback(Callback callback) { this.callback = callback; }
    public Surface getSurface() { return surface; }
}""",
    "android/view/SurfaceView.java": """package android.view;
public class SurfaceView {
    public final SurfaceHolder holder = new SurfaceHolder();
    public SurfaceHolder getHolder() { return holder; }
    public int getWidth() { return 1920; }
    public int getHeight() { return 1080; }
}""",
    "android/view/WindowManager.java": """package android.view;
public class WindowManager {
    public static class LayoutParams { public int preferredDisplayModeId; }
    public Display display = new Display();
    public Display getDefaultDisplay() { return display; }
}""",
    "android/view/Window.java": """package android.view;
public class Window {
    public WindowManager.LayoutParams attributes = new WindowManager.LayoutParams();
    public WindowManager.LayoutParams getAttributes() { return attributes; }
    public void setAttributes(WindowManager.LayoutParams attributes) { this.attributes = attributes; }
}""",
    "android/app/Activity.java": """package android.app;
public class Activity {
    public final android.view.Window window = new android.view.Window();
    public final android.view.WindowManager manager = new android.view.WindowManager();
    public android.view.Window getWindow() { return window; }
    public android.view.WindowManager getWindowManager() { return manager; }
}""",
    "org/libsdl/app/SDLActivity.java": """package org.libsdl.app;
public class SDLActivity {
    public static float rate;
    public static int resized;
    public static void nativeSetScreenResolution(int w, int h, int dw, int dh, float density, float rate) {
        if (w != 1920 || h != 1080 || dw != w || dh != h || density != 2f) throw new AssertionError("size");
        SDLActivity.rate = rate;
    }
    public static void onNativeResize() { ++resized; }
}""",
    "io/github/hmaprecomp/animalparade/WholeScreen.java": """package io.github.hmaprecomp.animalparade;
class WholeScreen { static void note(String text) { System.out.println("log: " + text); } }""",
    "io/github/hmaprecomp/animalparade/Try.java": """package io.github.hmaprecomp.animalparade;

import android.app.Activity;
import android.os.Handler;
import android.view.Display;
import android.view.Surface;
import android.view.SurfaceView;
import org.libsdl.app.SDLActivity;

public class Try {
    static float chosen, fastest;
    static boolean heeds; // whether the pretended device does as it is asked

    static Activity activity = new Activity();
    static SurfaceView game = new SurfaceView();
    static ScreenRate rate;

    // Half a second goes by.
    static void look() {
        Handler.last.next.run();
        Display display = activity.manager.display;
        int id = activity.window.attributes.preferredDisplayModeId;
        for (Display.Mode mode : display.modes) {
            if (heeds && mode.getModeId() == id) display.now = mode;
        }
    }

    static void show(String when) {
        Surface surface = game.holder.surface;
        System.out.println(when + ": surface " + Math.round(surface.rate) + " (" + surface.asked + "), mode "
                + activity.window.attributes.preferredDisplayModeId + ", SDL " + Math.round(SDLActivity.rate)
                + " (" + SDLActivity.resized + "), fastest " + Math.round(fastest));
    }

    // Android makes the game a new surface, as when it comes back from another app.
    static void newSurface() {
        game.holder.surface = new Surface();
        game.holder.callback.surfaceCreated(game.holder);
    }

    public static void main(String[] args) {
        Display display = activity.manager.display;
        display.modes = new Display.Mode[] { new Display.Mode(1, 1080, 1920, 60.000004f),
            new Display.Mode(2, 1080, 1920, 120.00001f), new Display.Mode(3, 720, 1280, 144f) };
        display.now = display.modes[0];
        rate = new ScreenRate(activity, game);
        rate.resume();

        chosen = 60; look(); look(); show("60 chosen");
        chosen = 120; look(); look(); look(); show("120 chosen, not heeded");
        display.now = display.modes[1]; look(); show("the player sets the device to 120");
        display.now = display.modes[0]; look(); look(); show("and back to 60");
        heeds = true; chosen = 180; look(); look(); show("180 chosen, heeded");
        newSurface(); look(); look(); show("a new surface");
        chosen = 0; look(); look(); show("turned off");
        chosen = 120; look(); look(); newSurface();
        chosen = 60; look(); look(); show("60 again with a new surface");
        android.os.Build.VERSION.SDK_INT = 29;
        newSurface(); chosen = 120; look(); look(); show("120 chosen on Android 10");
        android.os.Build.VERSION.SDK_INT = 34;
        rate.pause();
        System.out.println("paused: " + (Handler.last.next == null));
        rate.resume(); Display.Mode was = display.now; display.now = null;
        Runnable last = Handler.last.next; Handler.last.next = null; last.run();
        System.out.println("no mode: " + (Handler.last.next == null));
        display.now = was;

        float[] phone = { 60f, 90f, 120f, 144f, 165f };
        for (float each : new float[] { 80, 100, 119.88f, 120, 144, 180 }) {
            System.out.println(each + " -> " + phone[ScreenRate.fitting(phone, each)]);
        }
        float[] thor = { 120f, 60f };
        System.out.println("180 -> " + thor[ScreenRate.fitting(thor, 180)]);
    }
}""",
}


@pytest.fixture(scope="module")
def said(tmp_path_factory):
    folder = tmp_path_factory.mktemp("screen_rate")
    for name, text in PRETENDED.items():
        (folder / name).parent.mkdir(parents=True, exist_ok=True)
        (folder / name).write_text(text, encoding="utf-8")
    text = SOURCE.read_text(encoding="utf-8")
    for native, does in {
        "private static native float nativeChosen()": "return Try.chosen;",
        "private static native void nativeSetFastest(float hertz)": "Try.fastest = hertz;",
    }.items():
        assert text.count(native + ";") == 1
        text = text.replace(native + ";", native.replace(" native ", " ") + " { " + does + " }")
    (folder / "io/github/hmaprecomp/animalparade/ScreenRate.java").write_text(text, encoding="utf-8")
    sources = [str(path) for path in folder.rglob("*.java")]
    out = str(folder / "out")
    subprocess.run(["javac", "-encoding", "UTF-8", "-d", out, *sources], check=True, capture_output=True)
    run = ["java", "-cp", out, "io.github.hmaprecomp.animalparade.Try"]
    return subprocess.run(run, check=True, capture_output=True, text=True).stdout.splitlines()


def after(said, when):
    return next(line.split(": ", 1)[1] for line in said if line.startswith(when + ": "))


def test_asks_for_nothing_up_to_60(said):
    # SDL is told the speed once, and the game which one is the fastest at this resolution.
    assert after(said, "60 chosen") == "surface 0 (0), mode 0, SDL 60 (1), fastest 120"


def test_asks_once_when_the_device_does_not_heed(said):
    assert after(said, "120 chosen, not heeded") == "surface 120 (1), mode 2, SDL 60 (1), fastest 120"


def test_tells_the_game_when_the_player_changes_the_device(said):
    assert after(said, "the player sets the device to 120").endswith("SDL 120 (2), fastest 120")
    assert after(said, "and back to 60").endswith("SDL 60 (3), fastest 120")


def test_asks_for_the_fastest_when_none_is_enough(said):
    assert after(said, "180 chosen, heeded") == "surface 120 (1), mode 2, SDL 120 (4), fastest 120"


def test_asks_again_for_a_new_surface(said):
    assert after(said, "a new surface").startswith("surface 120 (1), mode 2, SDL 120")


def test_takes_the_wish_back(said):
    assert after(said, "turned off").startswith("surface 0 (2), mode 0")
    assert after(said, "60 again with a new surface").startswith("surface 0 (1), mode 0")


def test_android_10_only_has_the_screens_mode(said):
    assert after(said, "120 chosen on Android 10").startswith("surface 0 (0), mode 2, SDL 120")


def test_stops_while_the_game_is_away(said):
    assert "paused: true" in said


def test_a_device_that_fails_does_not_close_the_game(said):
    assert "no mode: true" in said
    assert any("Could not ask for a faster screen: java.lang.NullPointerException" in line for line in said)


def test_picks_the_slowest_that_shows_them_all(said):
    assert [line for line in said if " -> " in line] == [
        "80.0 -> 90.0",
        "100.0 -> 120.0",
        "119.88 -> 120.0",
        "120.0 -> 120.0",
        "144.0 -> 144.0",
        "180.0 -> 165.0",
        "180 -> 120.0",
    ]
