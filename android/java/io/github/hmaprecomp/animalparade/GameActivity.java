// The game: SDL's activity, with five changes.
//
// - SDL is compiled into the game (libmain.so), so that is the one library to load.
// - The drawing surface is aurora's, which tells the renderer when the surface can be drawn on
//   (the game waits while the app is in the background).
// - The mod second_screen_menu can show the game's menu on another display (SecondScreen.java, with
//   SecondScreenBackdrop.java behind it).
// - Android's bars, when something brings them back over the game, are hidden again (WholeScreen.java).
// - The screen is asked to go as fast as the frame rate the player chose, and the game is told when its
//   speed changes (ScreenRate.java).
//
// Before SDL starts the game it is told where the game's files are (SetupActivity unpacked them):
// WIICOMPILED_GAME_DIR, which the runtime uses as the folder its program is in. portable.txt
// beside that folder keeps the settings, saves and logs in UserData there.
//
// El juego: la actividad de SDL. SDL va dentro de libmain.so, la superficie de dibujo es la de
// aurora, el mod second_screen_menu puede mostrar el menú en otra pantalla, las barras de Android se
// vuelven a ocultar si algo las saca, a la pantalla se le pide que vaya tan rápido como los FPS elegidos,
// y antes de empezar se le dice al runtime dónde están los archivos del juego.

package io.github.hmaprecomp.animalparade;

import android.content.Context;
import android.os.Bundle;
import android.system.ErrnoException;
import android.system.Os;
import android.util.Log;

import dev.encounter.aurora.AuroraSurface;

import org.libsdl.app.SDLActivity;
import org.libsdl.app.SDLSurface;

import java.io.File;

public class GameActivity extends SDLActivity {
    private static final String TAG = "AnimalParade";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        File root = SetupActivity.dataRoot(this);
        if (root != null) {
            try {
                Os.setenv("WIICOMPILED_GAME_DIR", new File(root, SetupActivity.GAME_FOLDER).getAbsolutePath(), true);
                Os.setenv("HOME", root.getAbsolutePath(), true);
            } catch (ErrnoException e) {
                Log.e(TAG, "Could not name the game's folder", e);
            }
        }
        super.onCreate(savedInstanceState);
    }

    // The game's menu on another display, when the mod asks for it (SecondScreen.java).
    private SecondScreen secondScreen;
    // The game's picture and touch controls clear of Android's bars (WholeScreen.java).
    private WholeScreen wholeScreen;
    // The screen as fast as the chosen frame rate (ScreenRate.java).
    private ScreenRate screenRate;

    @Override
    protected void onResume() {
        super.onResume();
        if (secondScreen == null) {
            secondScreen = new SecondScreen(this);
        }
        secondScreen.resume();
        // On Android 10 SDL's own way is enough: when the bars come out, it asks again by itself.
        if (wholeScreen == null && mLayout != null && !Android10Bars.NEEDED) {
            wholeScreen = new WholeScreen(this, mLayout);
        }
        if (wholeScreen != null) {
            wholeScreen.resume();
        }
        if (screenRate == null && mSurface != null) {
            screenRate = new ScreenRate(this, mSurface);
        }
        if (screenRate != null) {
            screenRate.resume();
        }
    }

    @Override
    protected void onPause() {
        if (secondScreen != null) {
            secondScreen.pause();
        }
        if (wholeScreen != null) {
            wholeScreen.pause();
        }
        if (screenRate != null) {
            screenRate.pause();
        }
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && wholeScreen != null) {
            wholeScreen.look();
        }
        if (!hasFocus && SecondScreenBackdrop.hasFocus()) {
            // It is still the game's: what is behind the second screen's picture has it.
            nativeFocusChanged(true);
        }
    }

    @Override
    protected String[] getLibraries() {
        return new String[] { "main" };
    }

    @Override
    protected SDLSurface createSDLSurface(Context context) {
        return new AuroraSurface(context);
    }
}
