// The second screen (the mod "second_screen_menu", docs/MODS.md): when the game wants it and the
// device has another display (an AYN Thor's lower screen, a monitor on a phone), a Presentation
// there with one view the game draws its menu on, and whose touches go to the game.
//
// The game says whether it wants the screen (nativeWanted: the mod is on); this class looks every
// half second, so that turning the mod on or off in the F10 menu shows or hides it, and a display
// plugged in later is used. With no other display nothing changes: the device's own screens stay as
// they are.
//
// La segunda pantalla: cuando el juego la quiere y hay otra pantalla, una Presentation en ella
// donde el juego dibuja su menú, y cuyos toques van al juego. Sin otra pantalla no cambia nada.

package io.github.hmaprecomp.animalparade;

import android.app.Activity;
import android.app.Presentation;
import android.content.Context;
import android.hardware.display.DisplayManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Display;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.WindowManager;

final class SecondScreen {
    private static final String TAG = "AnimalParade";
    private static final long CHECK_EVERY_MS = 500;

    // aurora/second_screen.h, through runtime/src/platform/android_second_screen.cpp.
    private static native boolean nativeWanted();
    private static native boolean nativeAvailable();
    private static native void nativeSetSurface(Surface surface, int width, int height);
    private static native void nativeTouch(float x, float y, int phase);

    private static final int DOWN = 0;
    private static final int MOVE = 1;
    private static final int UP = 2;

    private final Activity activity;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private MenuPresentation presentation;
    private Surface surface;
    private int surfaceWidth;
    private int surfaceHeight;
    private boolean running;

    private final Runnable check = new Runnable() {
        @Override
        public void run() {
            if (!running) {
                return;
            }
            update();
            handler.postDelayed(this, CHECK_EVERY_MS);
        }
    };

    SecondScreen(Activity activity) {
        this.activity = activity;
    }

    void resume() {
        running = true;
        handler.removeCallbacks(check);
        handler.postDelayed(check, CHECK_EVERY_MS);
    }

    void pause() {
        running = false;
        handler.removeCallbacks(check);
        hide();
    }

    private void update() {
        boolean wanted;
        try {
            wanted = nativeWanted();
        } catch (UnsatisfiedLinkError e) {
            // The game's library is not loaded yet.
            return;
        }
        if (!wanted) {
            hide();
            return;
        }
        Display display = otherDisplay();
        if (display == null) {
            hide();
            return;
        }
        if (presentation != null && presentation.getDisplay().getDisplayId() != display.getDisplayId()) {
            hide();
        }
        if (presentation == null) {
            show(display);
        } else if (surface != null && surface.isValid() && !nativeAvailable()) {
            // The game was not ready for the surface when it came (aurora starts after the activity).
            nativeSetSurface(surface, surfaceWidth, surfaceHeight);
        }
    }

    // A display other than the one the game is on: one meant for presentations first, then any.
    private Display otherDisplay() {
        DisplayManager manager = (DisplayManager) activity.getSystemService(Context.DISPLAY_SERVICE);
        if (manager == null) {
            return null;
        }
        int own = activity.getWindowManager().getDefaultDisplay().getDisplayId();
        for (Display display : manager.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION)) {
            if (display.getDisplayId() != own && display.isValid()) {
                return display;
            }
        }
        for (Display display : manager.getDisplays()) {
            if (display.getDisplayId() != own && display.isValid()) {
                return display;
            }
        }
        return null;
    }

    private void show(Display display) {
        try {
            presentation = new MenuPresentation(activity, display);
            presentation.show();
            Log.i(TAG, "Second screen on display " + display.getDisplayId() + " (" + display.getName() + ")");
        } catch (WindowManager.InvalidDisplayException e) {
            Log.w(TAG, "Could not show the second screen", e);
            presentation = null;
        }
    }

    private void hide() {
        if (presentation != null) {
            presentation.dismiss();
            presentation = null;
        }
        dropSurface();
    }

    private void dropSurface() {
        if (surface != null) {
            surface = null;
            try {
                nativeSetSurface(null, 0, 0);
            } catch (UnsatisfiedLinkError ignored) {
            }
        }
    }

    private final class MenuPresentation extends Presentation {
        MenuPresentation(Context context, Display display) {
            super(context, display);
        }

        @Override
        protected void onCreate(Bundle savedInstanceState) {
            super.onCreate(savedInstanceState);
            // Not focusable: Android sends a controller's buttons to the window with the focus, and
            // touching this one would take them from the game. Touches still come here.
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE);
            SurfaceView view = new SurfaceView(getContext());
            view.getHolder().addCallback(new SurfaceHolder.Callback() {
                @Override
                public void surfaceCreated(SurfaceHolder holder) {
                }

                @Override
                public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {
                    surface = holder.getSurface();
                    surfaceWidth = width;
                    surfaceHeight = height;
                    nativeSetSurface(surface, width, height);
                }

                @Override
                public void surfaceDestroyed(SurfaceHolder holder) {
                    dropSurface();
                }
            });
            // An anonymous class, not a lambda: the app's shell is compiled without the lambda
            // runtime (.github/workflows/package-android.yml).
            view.setOnTouchListener(new View.OnTouchListener() {
                @Override
                public boolean onTouch(View touched, MotionEvent event) {
                    switch (event.getActionMasked()) {
                        case MotionEvent.ACTION_DOWN:
                            nativeTouch(event.getX(), event.getY(), DOWN);
                            return true;
                        case MotionEvent.ACTION_MOVE:
                            nativeTouch(event.getX(), event.getY(), MOVE);
                            return true;
                        case MotionEvent.ACTION_UP:
                        case MotionEvent.ACTION_CANCEL:
                            nativeTouch(event.getX(), event.getY(), UP);
                            return true;
                        default:
                            return true;
                    }
                }
            });
            setContentView(view);
        }
    }
}
