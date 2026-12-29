// The second screen (the mod "second_screen_menu", docs/MODS.md): when the game wants it and the
// device has another display (an AYN Thor's lower screen, a monitor on a phone), a Presentation
// there with one view the game draws its menu on, and whose touches go to the game.
//
// The game says whether it wants the screen (nativeWanted: the mod is on); this class looks every
// half second, so that turning the mod on or off in the F10 menu shows or hides it, and a display
// plugged in later is used. With no other display nothing changes: the device's own screens stay as
// they are, and neither the launcher nor the F10 menu lists the mod (hasOther, nativeOtherDisplay).
//
// If Android's bars are over that display (an AYN Thor's lower screen has back and home), an activity of the
// game's goes behind the picture to have them hidden (SecondScreenBackdrop.java). If they stay all the
// same, the picture goes in the room they leave. The game's log says so.
//
// La segunda pantalla: cuando el juego la quiere y hay otra pantalla, una Presentation en ella
// donde el juego dibuja su menú, y cuyos toques van al juego. Sin otra pantalla no cambia nada, y ni el
// launcher ni F10 muestran el mod. Si encima salen las barras de Android (atrás e inicio, en la AYN Thor),
// una actividad del juego va detrás para ocultarlas; y si aun así se quedan, la imagen se acomoda en el
// espacio que dejan.

package io.github.hmaprecomp.animalparade;

import android.app.Activity;
import android.app.Presentation;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Insets;
import android.hardware.display.DisplayManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Display;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.FrameLayout;

final class SecondScreen {
    private static final String TAG = "AnimalParade";
    private static final long CHECK_EVERY_MS = 500;
    // How many looks in a row Android's bars may still be there before the picture makes room for them.
    private static final int BARS_STAY = 6;
    // The game stopped this soon after something of its own opened on the other display: that is why.
    private static final long STOPPED_BY_IT_MS = 1500;

    // aurora/second_screen.h, through runtime/src/platform/android_second_screen.cpp.
    private static native void nativeOtherDisplay(boolean there);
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
    private int barsSeen;
    private long backdropOpened;
    private boolean backdropStopsGame;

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

    // Android says when a display comes or goes: the game's F10 menu lists the mod only with one.
    private final DisplayManager.DisplayListener displays = new DisplayManager.DisplayListener() {
        @Override
        public void onDisplayAdded(int id) {
            tellGame();
        }

        @Override
        public void onDisplayRemoved(int id) {
            tellGame();
        }

        @Override
        public void onDisplayChanged(int id) {
        }
    };

    SecondScreen(Activity activity) {
        this.activity = activity;
    }

    private void tellGame() {
        try {
            nativeOtherDisplay(hasOther(activity));
        } catch (UnsatisfiedLinkError ignored) {
            // The game's library is not loaded yet; the next resume tells it.
        }
    }

    void resume() {
        DisplayManager manager = (DisplayManager) activity.getSystemService(Context.DISPLAY_SERVICE);
        if (!running && manager != null) {
            manager.registerDisplayListener(displays, handler);
        }
        tellGame();
        running = true;
        handler.removeCallbacks(check);
        handler.postDelayed(check, CHECK_EVERY_MS);
    }

    void pause() {
        DisplayManager manager = (DisplayManager) activity.getSystemService(Context.DISPLAY_SERVICE);
        if (manager != null) {
            manager.unregisterDisplayListener(displays);
        }
        running = false;
        if (backdropOpened != 0 && SystemClock.uptimeMillis() - backdropOpened < STOPPED_BY_IT_MS) {
            // An Android that keeps one activity going at a time. The game comes first.
            backdropStopsGame = true;
            WholeScreen.note("Second screen: hiding Android's bars there stops the game, so they stay");
        }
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
        Display display = otherDisplay(activity);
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
        lookAtBars();
    }

    // Android's bars on that display: once they are seen, something of the game's goes behind the picture to
    // have them hidden, and if they are still there after a while, the picture leaves them their room.
    private void lookAtBars() {
        WindowInsets insets = presentation != null
                ? presentation.getWindow().getDecorView().getRootWindowInsets() : null;
        if (insets == null) {
            return;
        }
        boolean clock = Android10Bars.NEEDED ? Android10Bars.clock(insets)
                : insets.isVisible(WindowInsets.Type.statusBars());
        boolean buttons = Android10Bars.NEEDED ? Android10Bars.buttons(insets)
                : insets.isVisible(WindowInsets.Type.navigationBars());
        if (!clock && !buttons) {
            if (barsSeen > 0) {
                WholeScreen.note("Second screen: Android's bars are gone");
            }
            barsSeen = 0;
            presentation.makeRoom(Insets.NONE);
            return;
        }
        ++barsSeen;
        if (barsSeen == 1 && !backdropStopsGame) {
            WholeScreen.note("Second screen: Android's bars are over it:" + (clock ? " the clock's" : "")
                    + (buttons ? " the buttons'" : "") + ". Going behind the picture to hide them");
            backdropOpened = SystemClock.uptimeMillis();
            SecondScreenBackdrop.open(activity, presentation.getDisplay().getDisplayId());
        } else if (barsSeen == BARS_STAY) {
            WholeScreen.note("Second screen: they stay, so the picture goes in the room they leave");
            presentation.makeRoom(Android10Bars.NEEDED ? Android10Bars.room(insets)
                    : insets.getInsets(WindowInsets.Type.systemBars()));
        }
    }

    /** Whether there is a display other than this activity's (the launcher lists the mod only then). */
    static boolean hasOther(Activity activity) {
        return otherDisplay(activity) != null;
    }

    // A display other than the one the game is on: one meant for presentations first, then any.
    private static Display otherDisplay(Activity activity) {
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
        barsSeen = 0;
        SecondScreenBackdrop.close();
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
        private FrameLayout frame;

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
            frame = new FrameLayout(getContext());
            frame.setBackgroundColor(Color.BLACK);
            frame.addView(view);
            setContentView(frame);
        }

        void makeRoom(Insets bars) {
            frame.setPadding(bars.left, bars.top, bars.right, bars.bottom);
        }
    }
}
