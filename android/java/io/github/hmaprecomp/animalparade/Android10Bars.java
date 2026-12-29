// Android's bars (the clock's, and the one with back, home and recents) on Android 10. Android 11 brought
// another way to hide them and to know whether they are out, which is the one the rest of the app uses; this
// is the one that came before, for the devices that stayed on Android 10.
//
// The first to have the app run on Android 10 was julptk111, in a fork of this repository.
//
// Las barras de Android (la del reloj y la de atrás, inicio y recientes) en Android 10. Android 11 trajo otra
// forma de esconderlas y de saber si están a la vista, que es la que usa el resto de la app; esta es la de
// antes, para los aparatos que se quedaron en Android 10. El primero en hacer correr la app en Android 10 fue
// julptk111, en una copia (fork) de este repositorio.

package io.github.hmaprecomp.animalparade;

import android.graphics.Insets;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;

final class Android10Bars {
    /** Whether this device needs the older way. */
    static final boolean NEEDED = Build.VERSION.SDK_INT < Build.VERSION_CODES.R;

    // Hidden, back for a moment with a swipe from the edge, and with the window under where they were.
    private static final int HIDDEN = View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;

    private Android10Bars() {
    }

    static void hide(Window window) {
        window.getDecorView().setSystemUiVisibility(HIDDEN);
    }

    // A window that has not asked for them to be hidden is told how much of each edge they take.

    static boolean clock(WindowInsets insets) {
        return insets.getSystemWindowInsetTop() > 0;
    }

    static boolean buttons(WindowInsets insets) {
        return insets.getSystemWindowInsetBottom() > 0 || insets.getSystemWindowInsetLeft() > 0
                || insets.getSystemWindowInsetRight() > 0;
    }

    static Insets room(WindowInsets insets) {
        return insets.getSystemWindowInsets();
    }
}
