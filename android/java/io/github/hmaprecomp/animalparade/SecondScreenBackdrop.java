// What goes behind the picture of the second screen (SecondScreen.java), to keep Android's buttons off it.
//
// Android lets one window of each display say whether its bars (the clock's, and the one with back and home)
// are hidden: the one with the focus or, while the focus is on another display, the activity on it. The
// Presentation with the game's menu is neither: with the focus it would take the controller's buttons from
// the game, and Android does not count it as an activity. So it was the display's own home screen, under it,
// that said, and on an AYN Thor back and home stayed over the menu's buttons.
//
// This is an activity of the game's, all black, that goes there under the Presentation and has the bars
// hidden. Starting it takes the focus from the game, so it gives it back at once; and in case the focus stays,
// it passes on to the game the buttons and the sticks that come here. If the bars come out again each time the
// focus goes back, it keeps it.
//
// There is more to it. Android hides a bar by sliding it off the display, as far as the bar is tall for the
// apps. An AYN Thor tells them that the one of its lower screen has no height, so that they get all of it, and
// then back and home slide nowhere: every app hears that they are hidden, and there they stay, seen and
// touched (Android 13, InsetsAnimationControlImpl.java). But they do go when, with the bar said to be hidden,
// another window that wants it hidden takes over from the one that decided about it. So there are two windows
// here, one over the other, and they take turns.
//
// Lo que va detrás de la imagen de la segunda pantalla, para quitarle los botones de Android. En cada
// pantalla decide sobre las barras la ventana que tiene el foco o, si el foco está en otra pantalla, la
// actividad que haya en ella; la Presentation con el menú del juego no es ninguna de las dos, y por eso atrás
// e inicio se quedaban encima en una AYN Thor. Esta actividad negra del juego va ahí debajo y las oculta. Al
// abrirse le quita el foco al juego, así que se lo devuelve enseguida; y por si no lo soltara, le pasa al
// juego los botones y las palancas que lleguen aquí. Si las barras vuelven a salir cada vez que lo devuelve, se
// lo queda. Y aún falta algo: Android oculta una barra sacándola de la pantalla, tanto como mide para las apps.
// La AYN Thor les dice que la de su pantalla de abajo no mide nada, y entonces atrás e inicio no se mueven de
// ahí: todas las apps oyen que están ocultos, pero se siguen viendo y tocando. Sí se van cuando, ya dados por
// ocultos, otra ventana que también los quiere ocultos toma el lugar de la que decidía. Por eso aquí hay dos
// ventanas, una sobre otra, que se turnan.

package io.github.hmaprecomp.animalparade;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.ActivityOptions;
import android.app.Dialog;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.util.Log;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;

import org.libsdl.app.SDLActivity;
import org.libsdl.app.SDLControllerManager;

public final class SecondScreenBackdrop extends Activity {
    private static final String TAG = "AnimalParade";
    private static final String GAME_TASK = "game_task";

    // How many times the bars are asked to go before the focus is kept here.
    private static final int BEFORE_KEEPING_FOCUS = 3;

    // Whether the game wants one. Android can bring this activity back on its own, with no game to go behind.
    private static boolean wanted;
    private static SecondScreenBackdrop current;
    private static boolean keepsFocus;
    // They were brought out with a finger, and are not to be hidden until their time is over.
    private static boolean outForNow;
    // On top of what else that display has.
    private boolean inFront;
    // The second window, while it is its turn.
    private Dialog over;

    /** Has the bars of that display hidden; asked is how many times that was asked for since they came out. */
    static void open(Activity game, int displayId, int asked) {
        wanted = true;
        outForNow = false;
        if (asked == 0 && current != null && current.inFront) {
            // Already there: asking is enough, and the focus stays where it is.
            current.hideBars(true);
            return;
        }
        if (asked >= BEFORE_KEEPING_FOCUS && !keepsFocus) {
            keepsFocus = true;
            WholeScreen.note("Second screen: they come out again without the focus there, so it stays there");
        }
        Intent intent = new Intent(game, SecondScreenBackdrop.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        intent.putExtra(GAME_TASK, game.getTaskId());
        ActivityOptions options = ActivityOptions.makeBasic();
        options.setLaunchDisplayId(displayId);
        try {
            game.startActivity(intent, options.toBundle());
        } catch (RuntimeException e) {
            // A display that takes no activities.
            Log.w(TAG, "Nothing can go behind the second screen's picture", e);
        }
    }

    /** Has them out, or hidden, for real, once Android says that they are. False if that cannot be done yet. */
    static boolean takeTurns(boolean shown) {
        if (Android10Bars.NEEDED) {
            return true;
        }
        if (current == null || !current.inFront) {
            return false;
        }
        outForNow = shown;
        current.wantBars(shown, false);
        current.changeWindow(shown);
        return true;
    }

    /** Asks for them to come out. */
    static void bringOut() {
        if (!Android10Bars.NEEDED && current != null && current.inFront) {
            outForNow = true;
            current.wantBars(true, false);
        }
    }

    static void close() {
        wanted = false;
        if (current != null) {
            current.finishAndRemoveTask();
            current = null;
        }
    }

    /** Whether the focus is here: the buttons and the sticks are passed on to the game, which goes on with it. */
    static boolean hasFocus() {
        return current != null && (current.hasWindowFocus()
                || current.over != null && current.over.getWindow().getDecorView().hasWindowFocus());
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (!wanted) {
            finishAndRemoveTask();
            return;
        }
        current = this;
        paintBlack(getWindow());
        hideBars(false);
    }

    private void paintBlack(Window window) {
        window.getAttributes().layoutInDisplayCutoutMode = Android10Bars.NEEDED
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        View black = new View(this);
        black.setBackgroundColor(Color.BLACK);
        window.setContentView(black);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        hideBars(true);
        if (hasWindowFocus()) {
            onWindowFocusChanged(true);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        inFront = true;
        hideBars(false);
    }

    @Override
    protected void onPause() {
        inFront = false;
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (over != null) {
            over.dismiss();
            over = null;
        }
        if (current == this) {
            current = null;
        }
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus || current != this) {
            return;
        }
        hideBars(false);
        // The game goes on as if it still had the focus, and gets it back.
        SDLActivity.nativeFocusChanged(true);
        if (keepsFocus) {
            return;
        }
        int game = getIntent().getIntExtra(GAME_TASK, -1);
        ActivityManager manager = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
        if (game != -1 && manager != null) {
            manager.moveTaskToFront(game, ActivityManager.MOVE_TASK_NO_USER_ACTION,
                    ActivityOptions.makeCustomAnimation(this, 0, 0).toBundle());
        }
    }

    private void hideBars(boolean anew) {
        if (Android10Bars.NEEDED) {
            Android10Bars.hide(getWindow());
        } else if (!outForNow) {
            wantBars(false, anew);
        }
    }

    // Both windows want the same, whichever has the turn.
    private void wantBars(boolean shown, boolean anew) {
        wantBars(getWindow(), shown, anew);
        if (over != null) {
            wantBars(over.getWindow(), shown, anew);
        }
    }

    // Android passes over a wish it already has: anew, it is taken back first, so that this one counts.
    private static void wantBars(Window window, boolean shown, boolean anew) {
        WindowInsetsController bars = window.getInsetsController();
        if (bars == null) {
            return;
        }
        // With a finger from the edge they come out as usual, and not "for a moment": Android tells no app of the
        // bars that are out for a moment, and if they stayed nothing would ask for them to go. How long they do
        // stay is up to SecondScreen.java.
        bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_DEFAULT);
        if (shown) {
            bars.show(WindowInsets.Type.navigationBars());
            return;
        }
        if (anew) {
            bars.show(WindowInsets.Type.systemBars());
        }
        bars.hide(WindowInsets.Type.systemBars());
    }

    private void changeWindow(boolean shown) {
        if (over != null) {
            over.dismiss();
            over = null;
            return;
        }
        over = new Over(this);
        wantBars(over.getWindow(), shown, false);
        over.show();
    }

    // The same as this activity's own window, over it.
    private static final class Over extends Dialog {
        private final SecondScreenBackdrop backdrop;

        Over(SecondScreenBackdrop backdrop) {
            super(backdrop, android.R.style.Theme_Black_NoTitleBar_Fullscreen);
            this.backdrop = backdrop;
            setCancelable(false);
            getWindow().setWindowAnimations(0);
            backdrop.paintBlack(getWindow());
        }

        @Override
        public void onWindowFocusChanged(boolean hasFocus) {
            super.onWindowFocusChanged(hasFocus);
            backdrop.onWindowFocusChanged(hasFocus);
        }

        @Override
        public boolean dispatchKeyEvent(KeyEvent event) {
            return backdrop.dispatchKeyEvent(event);
        }

        @Override
        public boolean dispatchGenericMotionEvent(MotionEvent event) {
            return backdrop.dispatchGenericMotionEvent(event);
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        switch (event.getKeyCode()) {
            case KeyEvent.KEYCODE_VOLUME_DOWN:
            case KeyEvent.KEYCODE_VOLUME_UP:
            case KeyEvent.KEYCODE_VOLUME_MUTE:
                return super.dispatchKeyEvent(event);
            default:
                return SDLActivity.handleKeyEvent(null, event.getKeyCode(), event, null);
        }
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent event) {
        if ((event.getSource() & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK) {
            return SDLControllerManager.handleJoystickMotionEvent(event);
        }
        return super.dispatchGenericMotionEvent(event);
    }
}
