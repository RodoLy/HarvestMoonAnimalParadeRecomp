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
// game's goes behind the picture to have them hidden (SecondScreenBackdrop.java). That device brings them out
// on its own now and then, over the menu's buttons, which then could not be touched: so they are asked to go
// as soon as they show, again and again until they do. A finger that slides up from the picture's bottom
// border brings them out for a few seconds. Only if they stay whatever is asked does the picture end above
// their place until they go (nativeSetBottomRoom). The game's log says what was done.
//
// La segunda pantalla: cuando el juego la quiere y hay otra pantalla, una Presentation en ella
// donde el juego dibuja su menú, y cuyos toques van al juego. Sin otra pantalla no cambia nada, y ni el
// launcher ni F10 muestran el mod. Si encima salen las barras de Android (atrás e inicio, en la AYN Thor),
// una actividad del juego va detrás para ocultarlas. Esa consola las saca sola de vez en cuando, encima de los
// botones del menú, que entonces no se podían tocar: por eso se les pide que se vayan en cuanto salen, una y
// otra vez hasta que se van. Un dedo que se desliza hacia arriba desde el borde de abajo de la imagen las saca
// unos segundos. Solo si se quedan pase lo que pase, la imagen termina arriba de su lugar hasta que se vayan.

package io.github.hmaprecomp.animalparade;

import android.app.Activity;
import android.app.Presentation;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Insets;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.DisplayMetrics;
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

import java.util.Locale;

final class SecondScreen {
    private static final String TAG = "AnimalParade";
    private static final long CHECK_EVERY_MS = 500;
    // While Android's bars are out they are asked to go every second and, after so many times, less often.
    private static final long ASK_EVERY_MS = 1000;
    private static final long ASK_LATER_EVERY_MS = 10000;
    private static final int ASKED_OFTEN = 10;
    // How long they stay out all the same before the picture makes room for them, and how long they have to be
    // gone for that to be over: if they come out again sooner, it is still the same.
    private static final long BARS_STAY_MS = 5000;
    private static final long BARS_GONE_MS = 3000;
    // Brought out with a finger from the edge they stay this long. They come out while it is still sliding.
    private static final long SHOWN_FOR_MS = 3000;
    private static final long SLIDE_BRINGS_THEM_MS = 1000;
    // Lines about them in the game's log, at most.
    private static final int NOTES = 60;
    // The game stopped this soon after something of its own opened on the other display: that is why, if it is
    // so time after time. Once can be anything else, such as the device going to sleep.
    private static final long STOPPED_BY_IT_MS = 1500;
    private static final int STOPPED_ENOUGH = 3;
    // How tall Android makes the bar with back and home, in dp, for where it does not say.
    private static final int BUTTONS_HEIGHT_DP = 48;
    // That finger starts on the picture's bottom border, which is this much of its height, and goes up this far.
    // One that starts higher is on the menu's buttons.
    private static final float BORDER = 0.031f;
    private static final int SLIDE_DP = 12;
    // Its lower screen has them, whatever Android says there.
    private static final boolean AYN_THOR = calledLike("ayn") && calledLike("thor");

    // aurora/second_screen.h, through runtime/src/platform/android_second_screen.cpp.
    private static native void nativeOtherDisplay(boolean there);
    private static native boolean nativeWanted();
    private static native boolean nativeAvailable();
    private static native void nativeSetSurface(Surface surface, int width, int height);
    private static native void nativeSetBottomRoom(int pixels);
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
    // When the bars came out (0 while they are hidden) and when they went, since when they are asked to go, how
    // many times it was done, when it is next, and how long they had been out in that time before.
    private long barsOut;
    private long barsGone;
    private long asking;
    private int asked;
    private long nextAsk;
    private long outBefore;
    // What Android says of them is still to be made so (SecondScreenBackdrop.takeTurns).
    private boolean turnDue;
    private boolean turnShown;
    private long slidAt;
    private int bottomRoom;
    private int notes;
    private int notedDisplay = Display.INVALID_DISPLAY;
    private long backdropOpened;
    private int backdropStops;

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

    // Android has just said that something of its bars changed there.
    private final Runnable barsChanged = new Runnable() {
        @Override
        public void run() {
            if (running) {
                lookAtBars();
            }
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

    private static boolean calledLike(String word) {
        return (Build.MANUFACTURER + ' ' + Build.MODEL).toLowerCase(Locale.ROOT).contains(word);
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
        PowerManager power = (PowerManager) activity.getSystemService(Context.POWER_SERVICE);
        if (backdropOpened != 0 && SystemClock.uptimeMillis() - backdropOpened < STOPPED_BY_IT_MS
                && power != null && power.isInteractive() && ++backdropStops == STOPPED_ENOUGH) {
            // An Android that keeps one activity going at a time. The game comes first.
            note("hiding Android's bars there stops the game, so they stay");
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
        if (presentation != null && (!presentation.isShowing()
                || presentation.getDisplay().getDisplayId() != display.getDisplayId())) {
            // Another display, or Android closed it, as it can do when the display changes its size.
            hide();
        }
        if (backdropOpened != 0 && SystemClock.uptimeMillis() - backdropOpened >= STOPPED_BY_IT_MS) {
            // The game goes on with it there: if it ever stopped, that was something else.
            backdropStops = 0;
        }
        if (presentation == null) {
            show(display);
        } else if (surface != null && surface.isValid() && !nativeAvailable()) {
            // The game was not ready for the surface when it came (aurora starts after the activity).
            nativeSetSurface(surface, surfaceWidth, surfaceHeight);
        }
        lookAtBars();
    }

    // Android's bars on that display: once they are out, something of the game's behind the picture asks for
    // them to go, until they do.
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
        boolean firstLook = AYN_THOR && presentation.getDisplay().getDisplayId() != Display.DEFAULT_DISPLAY
                && backdropOpened == 0 && backdropStops < STOPPED_ENOUGH;
        long now = SystemClock.uptimeMillis();
        if (!clock && !buttons && !firstLook) {
            if (barsOut != 0) {
                note("Android's bars are gone, after " + (now - barsOut) + " ms; asked " + asked + " time(s)");
                outBefore += Math.max(now - Math.max(barsOut, asking), 0);
                barsOut = 0;
                barsGone = now;
                turnDue = true;
                turnShown = false;
            }
            takeTurn();
            if (now - barsGone >= BARS_GONE_MS) {
                makeRoom(Insets.NONE, 0);
            }
            return;
        }
        if (barsOut == 0) {
            boolean slid = now - slidAt < SLIDE_BRINGS_THEM_MS;
            barsOut = now;
            if (slid || now - barsGone >= BARS_GONE_MS) {
                asking = slid ? now + SHOWN_FOR_MS : now;
                asked = 0;
                outBefore = 0;
            }
            nextAsk = Math.max(asking, now);
            note("Android's bars are over it:" + (clock ? " the clock's" : "") + (buttons ? " the buttons'" : "")
                    + (clock || buttons ? "" : " none that Android says")
                    + (slid ? ". A finger from the edge brought them out: they stay for a moment" : ""));
            turnDue = slid;
            turnShown = true;
        }
        if (now < asking) {
            takeTurn();
            return;
        }
        turnDue = false;
        if (now >= nextAsk && backdropStops < STOPPED_ENOUGH) {
            backdropOpened = now;
            SecondScreenBackdrop.open(activity, presentation.getDisplay().getDisplayId(), asked++);
            nextAsk = now + (asked < ASKED_OFTEN ? ASK_EVERY_MS : ASK_LATER_EVERY_MS);
        }
        // Out for so long, and most of the time: for an instant now and then they are in nobody's way.
        long out = outBefore + now - Math.max(barsOut, asking);
        if (out >= BARS_STAY_MS && 2 * out >= now - asking) {
            Insets bars = Android10Bars.NEEDED ? Android10Bars.room(insets)
                    : insets.getInsets(WindowInsets.Type.systemBars());
            makeRoom(Insets.of(bars.left, bars.top, bars.right, 0), buttons ? buttonsHeight(insets) : 0);
        }
    }

    private void takeTurn() {
        if (turnDue && SecondScreenBackdrop.takeTurns(turnShown)) {
            turnDue = false;
        }
    }

    // The place of back and home at the bottom edge, as tall as Android says or, where it says nothing, as it
    // usually is. With them at a side there is nothing at the bottom.
    private int buttonsHeight(WindowInsets insets) {
        Insets place = Android10Bars.NEEDED ? Android10Bars.room(insets)
                : insets.getInsetsIgnoringVisibility(WindowInsets.Type.navigationBars());
        if (place.bottom == 0 && (place.left > 0 || place.right > 0)) {
            return 0;
        }
        return Math.max(place.bottom, Math.round(BUTTONS_HEIGHT_DP * presentation.density()));
    }

    private void makeRoom(Insets sides, int bottom) {
        presentation.makeRoom(sides);
        if (bottom != bottomRoom) {
            bottomRoom = bottom;
            nativeSetBottomRoom(bottom);
            note(bottom != 0 ? "they stay, so the picture ends " + bottom + " pixels above the bottom edge"
                    : "the picture has all of it again");
        }
    }

    private void note(String text) {
        if (++notes <= NOTES) {
            WholeScreen.note("Second screen: " + text);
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
        if (display.getDisplayId() != notedDisplay) {
            notedDisplay = display.getDisplayId();
            DisplayMetrics size = new DisplayMetrics();
            display.getRealMetrics(size);
            note("display " + display.getDisplayId() + " (" + display.getName() + "), "
                    + size.widthPixels + "x" + size.heightPixels + ", density " + size.density + ", on "
                    + Build.MANUFACTURER + " " + Build.MODEL);
        }
        try {
            presentation = new MenuPresentation(activity, display);
            presentation.show();
        } catch (WindowManager.InvalidDisplayException e) {
            Log.w(TAG, "Could not show the second screen", e);
            presentation = null;
        }
    }

    private void hide() {
        if (presentation != null) {
            if (bottomRoom != 0) {
                makeRoom(Insets.NONE, 0);
            }
            presentation.dismiss();
            presentation = null;
        }
        barsOut = 0;
        barsGone = 0;
        turnDue = false;
        backdropOpened = 0;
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
        // The finger on it: whether it started on the bottom border, where, and whether it goes up from there.
        private boolean fromEdge;
        private boolean slides;
        private float startX;
        private float startY;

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
            // The whole display, with the bars or without them: the picture does not change its size with them.
            Android10Bars.fillBehind(getWindow());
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
                    onFinger(event.getActionMasked(), event.getX(), event.getY(), touched.getHeight());
                    return true;
                }
            });
            frame = new FrameLayout(getContext());
            frame.setBackgroundColor(Color.BLACK);
            frame.addView(view);
            frame.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override
                public WindowInsets onApplyWindowInsets(View told, WindowInsets insets) {
                    handler.removeCallbacks(barsChanged);
                    handler.post(barsChanged);
                    return insets;
                }
            });
            setContentView(frame);
        }

        // A finger that starts on the picture's bottom border may be on its way up to bring out Android's
        // buttons: the game is not told of it until it is known that it is not.
        private void onFinger(int action, float x, float y, int height) {
            if (action == MotionEvent.ACTION_DOWN) {
                fromEdge = y >= height * (1.0f - BORDER);
                slides = false;
                startX = x;
                startY = y;
                if (!fromEdge) {
                    nativeTouch(x, y, DOWN);
                }
                return;
            }
            boolean moves = action == MotionEvent.ACTION_MOVE;
            boolean leaves = action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL;
            if (!moves && !leaves) {
                return;
            }
            float far = SLIDE_DP * density();
            if (fromEdge && !slides && startY - y >= far) {
                slides = true;
                SecondScreenBackdrop.bringOut();
            }
            if (slides) {
                slidAt = SystemClock.uptimeMillis();
                return;
            }
            if (fromEdge) {
                if (moves && Math.abs(x - startX) < far) {
                    return;
                }
                // It was not: a touch like any other.
                fromEdge = false;
                nativeTouch(startX, startY, DOWN);
            }
            nativeTouch(x, y, moves ? MOVE : UP);
        }

        float density() {
            return getContext().getResources().getDisplayMetrics().density;
        }

        void makeRoom(Insets bars) {
            frame.setPadding(bars.left, bars.top, bars.right, bars.bottom);
        }
    }
}
