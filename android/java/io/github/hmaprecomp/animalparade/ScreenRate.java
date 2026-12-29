// How fast the screen goes.
//
// The screen of a phone often has several speeds (60, 90, 120 Hz), and Android keeps to a slow one until something
// asks for more. So when the player chooses more than 60 FPS in "Frame interpolation", this asks for the speed that
// shows them all, or for the fastest there is, and with 60 or less it takes the wish back. The device has the last
// word: if its own settings keep the screen at 60 Hz, it stays there, and the game says so under that option.
//
// SDL is told the screen's speed when the game gets its surface and never again, so changing it in the device's
// panel with the game open did nothing until the game was closed. This looks every half second and tells it.
//
// Qué tan rápido va la pantalla. Muchos teléfonos tienen varias velocidades y Android se queda en una lenta hasta
// que algo pide más: con más de 60 FPS elegidos, esto pide la que los muestra todos, o la más rápida que haya; con 60
// o menos, retira la petición. El aparato decide. Y como SDL solo se entera de la velocidad al recibir la superficie
// del juego, esto revisa cada medio segundo y le avisa si cambió.

package io.github.hmaprecomp.animalparade;

import android.app.Activity;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.WindowManager;

import org.libsdl.app.SDLActivity;

import java.util.ArrayList;
import java.util.List;

final class ScreenRate {
    private static final long CHECK_EVERY_MS = 500;
    // Up to this many pictures a second there is nothing to ask for.
    private static final float USUAL = 60f;
    // Two speeds this close are the same one (59.94 and 60 Hz).
    private static final float SAME = 1f;

    // runtime/src/platform/android_screen_rate.cpp
    private static native float nativeChosen();
    private static native void nativeSetFastest(float hertz);

    private final Activity activity;
    private final SurfaceView game;
    private final Handler handler = new Handler(Looper.getMainLooper());
    // The speed Android was asked for on the game's surface, 0 for none.
    private float asked;
    // The speed SDL knows, and the fastest one the game's settings know.
    private float told;
    private float fastest;

    private final Runnable check = new Runnable() {
        @Override
        public void run() {
            try {
                look();
            } catch (RuntimeException e) {
                // The game goes on at the speed the screen is at.
                WholeScreen.note("Could not ask for a faster screen: " + e);
                return;
            }
            handler.postDelayed(this, CHECK_EVERY_MS);
        }
    };

    ScreenRate(Activity activity, SurfaceView game) {
        this.activity = activity;
        this.game = game;
        game.getHolder().addCallback(new SurfaceHolder.Callback() {
            @Override
            public void surfaceCreated(SurfaceHolder holder) {
                // A new one, for which nothing has been asked.
                asked = 0;
            }

            @Override
            public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            }

            @Override
            public void surfaceDestroyed(SurfaceHolder holder) {
            }
        });
    }

    void resume() {
        handler.removeCallbacks(check);
        handler.post(check);
    }

    void pause() {
        handler.removeCallbacks(check);
    }

    private void look() {
        float chosen;
        try {
            chosen = nativeChosen();
        } catch (UnsatisfiedLinkError e) {
            // The game's library is not loaded yet.
            return;
        }
        Display display = activity.getWindowManager().getDefaultDisplay();
        List<Display.Mode> modes = modes(display);
        float[] rates = rates(modes);
        ask(chosen > USUAL + SAME ? modes.get(fitting(rates, chosen)) : null, chosen);
        float most = rates[fitting(rates, Float.MAX_VALUE)];
        if (most != fastest) {
            fastest = most;
            nativeSetFastest(most);
        }
        float now = display.getRefreshRate();
        if (Math.abs(now - told) >= SAME && game.getWidth() > 0 && game.getHeight() > 0) {
            tell(display, now, rates);
        }
    }

    // The speeds the screen has at the resolution it is at.
    private static List<Display.Mode> modes(Display display) {
        Display.Mode current = display.getMode();
        List<Display.Mode> modes = new ArrayList<>();
        for (Display.Mode mode : display.getSupportedModes()) {
            if (mode.getPhysicalWidth() == current.getPhysicalWidth()
                    && mode.getPhysicalHeight() == current.getPhysicalHeight()) {
                modes.add(mode);
            }
        }
        if (modes.isEmpty()) {
            modes.add(current);
        }
        return modes;
    }

    private static float[] rates(List<Display.Mode> modes) {
        float[] rates = new float[modes.size()];
        for (int i = 0; i < rates.length; ++i) {
            rates[i] = modes.get(i).getRefreshRate();
        }
        return rates;
    }

    // Which of these speeds to ask for: the slowest that shows all the chosen pictures, or else the fastest.
    static int fitting(float[] rates, float chosen) {
        int best = 0;
        for (int i = 1; i < rates.length; ++i) {
            boolean enough = rates[i] >= chosen - SAME;
            boolean bestEnough = rates[best] >= chosen - SAME;
            if (enough != bestEnough ? enough : enough ? rates[i] < rates[best] : rates[i] > rates[best]) {
                best = i;
            }
        }
        return best;
    }

    private void ask(Display.Mode mode, float chosen) {
        // Android can be told in two ways, and both are used because devices differ in the one they heed: how many
        // pictures a second this surface shows, and which mode the screen should be in while this window is in front.
        // Android 10 only has the second one.
        float rate = mode != null ? mode.getRefreshRate() : 0f;
        int id = mode != null ? mode.getModeId() : 0;
        Surface surface = game.getHolder().getSurface();
        WindowManager.LayoutParams window = activity.getWindow().getAttributes();
        if (surface == null || !surface.isValid() || (rate == asked && id == window.preferredDisplayModeId)) {
            return;
        }
        asked = rate;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            surface.setFrameRate(rate, Surface.FRAME_RATE_COMPATIBILITY_DEFAULT);
        }
        window.preferredDisplayModeId = id;
        activity.getWindow().setAttributes(window);
        WholeScreen.note(mode != null
                ? "Asked for the screen at " + hertz(rate) + " Hz, to show " + hertz(chosen) + " FPS"
                : "No longer asks for a faster screen");
    }

    private void tell(Display display, float now, float[] rates) {
        told = now;
        StringBuilder has = new StringBuilder();
        for (float rate : rates) {
            has.append(has.length() > 0 ? ", " : "").append(hertz(rate));
        }
        DisplayMetrics screen = new DisplayMetrics();
        display.getRealMetrics(screen);
        // The same two calls as SDLSurface.surfaceChanged, with nothing changed but the speed.
        SDLActivity.nativeSetScreenResolution(game.getWidth(), game.getHeight(), screen.widthPixels,
                screen.heightPixels, screen.densityDpi / 160f, now);
        SDLActivity.onNativeResize();
        WholeScreen.note("The screen is at " + hertz(now) + " Hz; at this resolution it has " + has);
    }

    private static String hertz(float rate) {
        return String.valueOf(Math.round(rate));
    }
}
