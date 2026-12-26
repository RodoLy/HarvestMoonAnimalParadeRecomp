// The game has the whole screen: Android's bars (the clock's at the top, and at the bottom the one with
// back, home and recents) are hidden when it starts. But something else can bring them back, such as the
// device's own panel or its other screen (an AYN Thor's), and then they stay over the game and cover the
// buttons at its edges: SDL asks for them to be hidden with the same flags as the first time, and to
// Android nothing changed.
//
// So this looks every half second, and while they are there it asks anew. If they stay all the same,
// because at that moment it is not this window that decides about them, the game moves into the room they
// leave, where all of its picture and of its touch controls shows, and takes the whole screen again when
// they go. The game's log says so each time.
//
// El juego ocupa toda la pantalla. Si algo vuelve a sacar las barras de Android (el panel del aparato, su
// otra pantalla), esto pide que se oculten; y si aun así se quedan, el juego se acomoda en el espacio que
// dejan, para que se vean completos la imagen y los controles táctiles, hasta que se vayan.

package io.github.hmaprecomp.animalparade;

import android.app.Activity;
import android.graphics.Insets;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;

final class WholeScreen {
    private static final long CHECK_EVERY_MS = 500;
    // How many times in a row the bars are asked to go before the game makes room for them.
    private static final int ASKED_ENOUGH = 3;

    // A line in the game's log (runtime/src/platform/android_whole_screen.cpp).
    private static native void nativeNote(String note);

    private final Activity activity;
    // What holds the game's surface.
    private final ViewGroup game;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private int asked;
    private Insets room = Insets.NONE;

    private final Runnable check = new Runnable() {
        @Override
        public void run() {
            look();
            handler.postDelayed(this, CHECK_EVERY_MS);
        }
    };

    WholeScreen(Activity activity, ViewGroup game) {
        this.activity = activity;
        this.game = game;
    }

    void resume() {
        handler.removeCallbacks(check);
        handler.postDelayed(check, CHECK_EVERY_MS);
    }

    void pause() {
        handler.removeCallbacks(check);
    }

    void look() {
        View window = activity.getWindow().getDecorView();
        WindowInsets insets = window.getRootWindowInsets();
        if (insets == null) {
            return;
        }
        boolean clock = insets.isVisible(WindowInsets.Type.statusBars());
        boolean buttons = insets.isVisible(WindowInsets.Type.navigationBars());
        Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
        if (!clock && !buttons) {
            if (asked > 0) {
                note("Android's bars are gone");
            }
            asked = 0;
            makeRoom(Insets.NONE);
            return;
        }
        if (asked == 0) {
            note("Android's bars came out:" + (clock ? " the clock's" : "") + (buttons ? " the buttons'" : "") + ", "
                    + bars.top + " at the top and " + bars.bottom + " at the bottom; this window has "
                    + (activity.hasWindowFocus() ? "" : "not ") + "the focus. Asking for them to go");
        }
        WindowInsetsController controller = window.getWindowInsetsController();
        if (controller != null) {
            controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            // This window asked for them to be hidden long ago, and Android passes over a wish it already
            // has: it is taken back first, so that this one counts as new.
            controller.show(WindowInsets.Type.systemBars());
            controller.hide(WindowInsets.Type.systemBars());
        }
        if (++asked > ASKED_ENOUGH) {
            makeRoom(bars);
        }
    }

    private void makeRoom(Insets bars) {
        if (bars.equals(room)) {
            return;
        }
        room = bars;
        game.setPadding(bars.left, bars.top, bars.right, bars.bottom);
        note(bars.equals(Insets.NONE) ? "The game has the whole screen again"
                : "They stay: the game goes in the room they leave");
    }

    // A line of the app's in the game's log.
    static void note(String text) {
        try {
            nativeNote(text);
        } catch (UnsatisfiedLinkError ignored) {
            // The game's library is not loaded yet.
        }
    }
}
