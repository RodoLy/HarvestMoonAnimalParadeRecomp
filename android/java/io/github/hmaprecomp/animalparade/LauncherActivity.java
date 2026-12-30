// What the app shows first: the launcher, the same page as on a computer (launcher/web, in the app
// as assets/launcher) in a WebView, with its settings, mods, cheats and texture packs kept by the
// same code as there (launcher/host/launcher_core.cpp, as liblauncher.so: launcher_android.cpp).
//
// - The page's messages come in through window.AndroidHost.postMessage (JSON, as on a computer) and
//   the page gets the launcher's with receive(...).
// - Touch works the page as the mouse does on a computer. A controller works it too: its buttons
//   come here as keys and go to the page as its own moves (hostPress), so the page does not read
//   the controller itself.
// - "Play" goes on to SetupActivity, which gets the game ready and starts it, and this screen
//   closes first: nothing of the launcher stays open next to the game, so it cannot keep a
//   controller to itself (as happened on Retroid handhelds with another port).
// - "Install a texture pack" asks for the pack's .zip with Android's picker and unpacks it here,
//   with the page's progress bar.
//
// Lo primero que muestra la app: el launcher, la misma página que en la computadora, dentro de un
// WebView. Se maneja tocando la pantalla o con un control. "Jugar" pasa a SetupActivity y esta
// pantalla se cierra antes, para que no se quede con el control mientras se juega.

package io.github.hmaprecomp.animalparade;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class LauncherActivity extends Activity {
    private static final int CHOOSE_PACK = 1;

    // launcher_android.cpp.
    private static native void nativeStart(String root);
    private static native String nativeState(int controllers, boolean secondScreen);
    private static native int nativeSettings(String json);
    private static native String nativeNewPackFolder(String fileName);
    private static native boolean nativeFinishPack(String folder);

    private final Handler mHandler = new Handler(Looper.getMainLooper());
    private WebView mPage;
    private boolean mPageReady;
    private boolean mInstallingPack;
    private boolean mLeaving;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        File root = SetupActivity.dataRoot(this);
        if (root == null) {
            // Without the shared storage there is nothing to set: SetupActivity says so and offers
            // to try again.
            play(false);
            return;
        }
        try {
            // The page shows the app's version, as version.txt does in a computer's package.
            String version = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            writeText(new File(root, "version.txt"), "v" + version + "\n");
        } catch (Exception e) {
            // The page then shows "dev".
        }
        System.loadLibrary("launcher");
        nativeStart(root.getAbsolutePath());
        try {
            // The disc's folder in Config.toml, which the game needs on Android.
            SetupActivity.writeFirstSettings(root);
        } catch (IOException e) {
            // SetupActivity tries again before the game starts.
        }

        mPage = new WebView(this);
        mPage.setBackgroundColor(Color.rgb(94, 55, 18));
        WebSettings settings = mPage.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setTextZoom(100);
        mPage.setVerticalScrollBarEnabled(false);
        mPage.setHorizontalScrollBarEnabled(false);
        mPage.addJavascriptInterface(new Host(), "AndroidHost");
        mPage.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest request) {
                return true;  // the page never goes anywhere else
            }
        });
        setContentView(mPage);
        hideSystemBars();
        mPage.loadUrl("file:///android_asset/launcher/index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemBars();
        // Back from Android's picker, or from the disc's screen: the page shows things as they are now.
        if (mPageReady) {
            sendState();
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
        }
    }

    @Override
    protected void onDestroy() {
        if (mPage != null) {
            mPage.destroy();
            mPage = null;
        }
        super.onDestroy();
    }

    private void hideSystemBars() {
        if (Android10Bars.NEEDED) {
            Android10Bars.hide(getWindow());
            return;
        }
        WindowInsetsController controller = getWindow().getInsetsController();
        if (controller != null) {
            controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        }
    }

    // ------------------------------------------------------------------ the page

    /** window.AndroidHost: the page's messages, on a thread of the WebView's own. */
    private final class Host {
        @JavascriptInterface
        public void postMessage(final String json) {
            mHandler.post(new Runnable() {
                @Override
                public void run() {
                    onPageMessage(json);
                }
            });
        }
    }

    private void onPageMessage(String json) {
        if (mPage == null || mLeaving) {
            return;
        }
        String cmd;
        String name;
        try {
            JSONObject message = new JSONObject(json);
            cmd = message.optString("cmd");
            name = message.optString("name");
        } catch (JSONException e) {
            return;
        }
        switch (cmd) {
        case "hello":
            mPageReady = true;
            sendState();
            break;
        case "play":
        case "prepare":
            play(false);
            break;
        case "chooseDisc":
            play(true);
            break;
        case "installPack":
            choosePack();
            break;
        case "openPage":
            openPage(name);
            break;
        case "exit":
            finish();
            break;
        default:
            // The settings: as on a computer (launcher_core.cpp).
            if (nativeSettings(json) == 2) {
                sendState();
            }
            break;
        }
    }

    // A web page in the phone's browser, by name: the same ones as KnownPage in
    // launcher/host/launcher_core.cpp, and no other address.
    private void openPage(String name) {
        String page = name.equals("pack4k") ? "https://gamebanana.com/mods/760608" : null;
        if (page == null) {
            return;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(page)));
        } catch (android.content.ActivityNotFoundException e) {
            // No browser on the device: nothing to open it with.
        }
    }

    private void toPage(String json) {
        if (mPage != null) {
            mPage.evaluateJavascript("receive(" + json + ")", null);
        }
    }

    private void sendState() {
        toPage(nativeState(controllerCount(), SecondScreen.hasOther(this)));
    }

    private static int controllerCount() {
        int count = 0;
        for (int id : InputDevice.getDeviceIds()) {
            InputDevice device = InputDevice.getDevice(id);
            if (device != null && !device.isVirtual()
                    && ((device.getSources() & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
                        || (device.getSources() & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK)) {
                ++count;
            }
        }
        return count;
    }

    /**
     * On to the game: SetupActivity unpacks its files, checks the disc (asking for it when it is
     * not there, or at once with chooseDisc) and starts it. This screen closes first.
     */
    private void play(boolean chooseDisc) {
        mLeaving = true;
        // RecompLauncher's RL_SESSION goes on to the game (SetupActivity.passSession).
        Intent intent = SetupActivity.passSession(getIntent(), new Intent(this, SetupActivity.class));
        if (chooseDisc) {
            intent.putExtra(SetupActivity.EXTRA_CHOOSE_DISC, true);
        }
        startActivity(intent);
        finish();
    }

    // ------------------------------------------------------------------ a controller

    // The controller's buttons held now, by the game's names ([controller] in Config.toml), as keys
    // and as axes: a trigger or a D-pad can come as both, and counts once.
    private final Set<String> mHeldKeys = new HashSet<String>();
    private Set<String> mHeldAxes = new HashSet<String>();

    // A move the page knows ('up', 'down', 'left', 'right', 'ok', 'back', 'prev', 'next', or null
    // for a button that moves nothing), and the button it was when it is newly pressed (null while
    // it repeats): the Controls tab takes it when it waits for one.
    private void press(String what, String button) {
        if (mPage != null && mPageReady) {
            mPage.evaluateJavascript("hostPress(" + quoted(what) + "," + quoted(button) + ")", null);
        }
    }

    private static String quoted(String word) {
        return word == null ? "null" : "'" + word + "'";
    }

    private static String buttonName(int keyCode) {
        switch (keyCode) {
        case KeyEvent.KEYCODE_DPAD_UP: return "dpad_up";
        case KeyEvent.KEYCODE_DPAD_DOWN: return "dpad_down";
        case KeyEvent.KEYCODE_DPAD_LEFT: return "dpad_left";
        case KeyEvent.KEYCODE_DPAD_RIGHT: return "dpad_right";
        case KeyEvent.KEYCODE_BUTTON_A: return "south";
        case KeyEvent.KEYCODE_BUTTON_B: return "east";
        case KeyEvent.KEYCODE_BUTTON_X: return "west";
        case KeyEvent.KEYCODE_BUTTON_Y: return "north";
        case KeyEvent.KEYCODE_BUTTON_L1: return "left_shoulder";
        case KeyEvent.KEYCODE_BUTTON_R1: return "right_shoulder";
        case KeyEvent.KEYCODE_BUTTON_L2: return "left_trigger";
        case KeyEvent.KEYCODE_BUTTON_R2: return "right_trigger";
        case KeyEvent.KEYCODE_BUTTON_THUMBL: return "left_stick";
        case KeyEvent.KEYCODE_BUTTON_THUMBR: return "right_stick";
        case KeyEvent.KEYCODE_BUTTON_START: return "start";
        case KeyEvent.KEYCODE_BUTTON_SELECT: return "back";
        case KeyEvent.KEYCODE_BUTTON_MODE: return "guide";
        default: return null;
        }
    }

    private static boolean fromController(KeyEvent event) {
        int source = event.getSource();
        return (source & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
            || (source & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
            || (source & InputDevice.SOURCE_DPAD) == InputDevice.SOURCE_DPAD;
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        String what = null;
        switch (event.getKeyCode()) {
        case KeyEvent.KEYCODE_DPAD_UP: what = "up"; break;
        case KeyEvent.KEYCODE_DPAD_DOWN: what = "down"; break;
        case KeyEvent.KEYCODE_DPAD_LEFT: what = "left"; break;
        case KeyEvent.KEYCODE_DPAD_RIGHT: what = "right"; break;
        case KeyEvent.KEYCODE_BUTTON_A:
        case KeyEvent.KEYCODE_DPAD_CENTER:
        case KeyEvent.KEYCODE_ENTER:
        case KeyEvent.KEYCODE_NUMPAD_ENTER:
        case KeyEvent.KEYCODE_BUTTON_START:
            what = "ok";
            break;
        case KeyEvent.KEYCODE_BUTTON_B: what = "back"; break;
        case KeyEvent.KEYCODE_BUTTON_L1: what = "prev"; break;
        case KeyEvent.KEYCODE_BUTTON_R1: what = "next"; break;
        case KeyEvent.KEYCODE_BACK:
            // A controller's back button (its Select on some) goes back like B; the phone's own
            // back button leaves the launcher once there is nowhere to go back to.
            if (event.getAction() == KeyEvent.ACTION_UP && !event.isCanceled()) {
                if (fromController(event)) {
                    press("back", "back");
                } else {
                    goBackOrLeave();
                }
            }
            return true;
        default:
            if (buttonName(event.getKeyCode()) == null) {
                return super.dispatchKeyEvent(event);
            }
            break;  // a button that moves nothing on the page, but can be chosen for a control
        }
        String button = fromController(event) ? buttonName(event.getKeyCode()) : null;
        if (event.getAction() == KeyEvent.ACTION_UP) {
            mHeldKeys.remove(button);
        } else if (event.getAction() == KeyEvent.ACTION_DOWN) {
            boolean fresh = button != null && event.getRepeatCount() == 0 && mHeldKeys.add(button)
                    && !mHeldAxes.contains(button);
            // Held, a direction repeats as Android repeats the key.
            if (fresh || (what != null && (event.getRepeatCount() == 0 || isDirection(what)))) {
                press(what, fresh ? button : null);
            }
        }
        return true;
    }

    private static boolean isDirection(String what) {
        return what.equals("up") || what.equals("down") || what.equals("left") || what.equals("right");
    }

    private void goBackOrLeave() {
        if (mPage == null || !mPageReady) {
            finish();
            return;
        }
        mPage.evaluateJavascript("androidBack()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) {
                    finish();
                }
            }
        });
    }

    // The left stick and a D-pad that comes as a hat (most controllers' on Android): a direction
    // when pushed past half way, repeating while held, as the keys do.
    private String mHeld;
    private final Runnable mRepeat = new Runnable() {
        @Override
        public void run() {
            if (mHeld != null) {
                press(mHeld, null);
                mHandler.postDelayed(this, 110);
            }
        }
    };

    @Override
    public boolean onGenericMotionEvent(MotionEvent event) {
        if ((event.getSource() & InputDevice.SOURCE_JOYSTICK) != InputDevice.SOURCE_JOYSTICK
                || event.getAction() != MotionEvent.ACTION_MOVE) {
            return super.onGenericMotionEvent(event);
        }
        // Newly past half way: which ones, for the Controls tab.
        Set<String> held = new HashSet<String>();
        addAxis(held, event, MotionEvent.AXIS_HAT_X, "dpad_left", "dpad_right");
        addAxis(held, event, MotionEvent.AXIS_HAT_Y, "dpad_up", "dpad_down");
        addAxis(held, event, MotionEvent.AXIS_X, "left_stick_left", "left_stick_right");
        addAxis(held, event, MotionEvent.AXIS_Y, "left_stick_up", "left_stick_down");
        addAxis(held, event, MotionEvent.AXIS_Z, "right_stick_left", "right_stick_right");
        addAxis(held, event, MotionEvent.AXIS_RZ, "right_stick_up", "right_stick_down");
        addAxis(held, event, MotionEvent.AXIS_LTRIGGER, null, "left_trigger");
        addAxis(held, event, MotionEvent.AXIS_BRAKE, null, "left_trigger");
        addAxis(held, event, MotionEvent.AXIS_RTRIGGER, null, "right_trigger");
        addAxis(held, event, MotionEvent.AXIS_GAS, null, "right_trigger");
        String button = null;
        for (String name : held) {
            if (!mHeldAxes.contains(name) && !mHeldKeys.contains(name)) {
                button = name;
            }
        }
        mHeldAxes = held;

        float x = event.getAxisValue(MotionEvent.AXIS_HAT_X);
        float y = event.getAxisValue(MotionEvent.AXIS_HAT_Y);
        if (Math.abs(x) < 0.5f && Math.abs(y) < 0.5f) {
            x = event.getAxisValue(MotionEvent.AXIS_X);
            y = event.getAxisValue(MotionEvent.AXIS_Y);
        }
        String now = null;
        if (Math.abs(y) >= Math.abs(x)) {
            if (y <= -0.5f) now = "up";
            else if (y >= 0.5f) now = "down";
        } else {
            if (x <= -0.5f) now = "left";
            else if (x >= 0.5f) now = "right";
        }
        if (now == null ? mHeld != null : !now.equals(mHeld)) {
            mHandler.removeCallbacks(mRepeat);
            mHeld = now;
            if (now != null) {
                press(now, button);
                button = null;
                mHandler.postDelayed(mRepeat, 380);
            }
        }
        if (button != null) {
            press(null, button);
        }
        return true;
    }

    private static void addAxis(Set<String> held, MotionEvent event, int axis, String low, String high) {
        float value = event.getAxisValue(axis);
        if (value <= -0.5f && low != null) held.add(low);
        else if (value >= 0.5f) held.add(high);
    }

    // ------------------------------------------------------------------ texture packs

    private void choosePack() {
        if (mInstallingPack) {
            return;
        }
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        // Some file managers give a .zip another type.
        intent.putExtra(Intent.EXTRA_MIME_TYPES,
                new String[] {"application/zip", "application/x-zip-compressed", "application/octet-stream"});
        startActivityForResult(intent, CHOOSE_PACK);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == CHOOSE_PACK && result == RESULT_OK && data != null && data.getData() != null) {
            installPack(data.getData());
        }
    }

    /** Unpacks the chosen .zip on a thread of its own (a pack can have thousands of files). */
    private void installPack(final Uri zip) {
        mInstallingPack = true;
        toPage("{\"type\":\"packProgress\",\"fraction\":0}");
        new Thread(new Runnable() {
            @Override
            public void run() {
                String result;
                try {
                    String name = displayName(zip, "pack.zip");
                    long size = fileSize(zip);
                    File pack = new File(nativeNewPackFolder(name));
                    if (unzip(zip, pack, size)) {
                        result = nativeFinishPack(pack.getAbsolutePath()) ? "packInstalled" : "packNotPack";
                    } else {
                        result = "packFailed";
                    }
                } catch (RuntimeException e) {
                    result = "packFailed";
                }
                final String toast = result;
                mHandler.post(new Runnable() {
                    @Override
                    public void run() {
                        mInstallingPack = false;
                        toPage("{\"type\":\"packProgress\",\"fraction\":-1}");
                        sendState();
                        toPage("{\"type\":\"toast\",\"key\":\"" + toast + "\"}");
                    }
                });
            }
        }, "install-pack").start();
    }

    /** The .zip into `pack`; false, and nothing left of it, when it could not be read. */
    private boolean unzip(Uri zip, File pack, long size) {
        final long[] read = {0};
        long lastSaid = 0;
        try {
            String packPath = pack.getCanonicalPath() + File.separator;
            if (!pack.isDirectory() && !pack.mkdirs()) {
                return false;
            }
            InputStream raw = getContentResolver().openInputStream(zip);
            if (raw == null) {
                throw new IOException("no file");
            }
            InputStream counted = new FilterInputStream(raw) {
                @Override
                public int read() throws IOException {
                    int b = super.read();
                    if (b >= 0) read[0]++;
                    return b;
                }

                @Override
                public int read(byte[] buffer, int offset, int length) throws IOException {
                    int n = super.read(buffer, offset, length);
                    if (n > 0) read[0] += n;
                    return n;
                }
            };
            try (ZipInputStream entries = new ZipInputStream(counted)) {
                byte[] buffer = new byte[1 << 16];
                for (ZipEntry entry; (entry = entries.getNextEntry()) != null; ) {
                    File target = new File(pack, entry.getName());
                    // No entry may write outside the pack's folder ("../" in its name).
                    if (!target.getCanonicalPath().startsWith(packPath)) {
                        throw new IOException("an entry outside the pack: " + entry.getName());
                    }
                    if (entry.isDirectory()) {
                        target.mkdirs();
                        continue;
                    }
                    target.getParentFile().mkdirs();
                    try (OutputStream out = new FileOutputStream(target)) {
                        for (int n; (n = entries.read(buffer)) > 0; ) {
                            out.write(buffer, 0, n);
                        }
                    }
                    long now = System.currentTimeMillis();
                    if (size > 0 && now - lastSaid >= 250) {
                        lastSaid = now;
                        final double fraction = Math.min(0.99, (double) read[0] / size);
                        mHandler.post(new Runnable() {
                            @Override
                            public void run() {
                                toPage(String.format(Locale.ROOT, "{\"type\":\"packProgress\",\"fraction\":%.3f}", fraction));
                            }
                        });
                    }
                }
            }
            return true;
        } catch (IOException | RuntimeException e) {
            delete(pack);  // no half pack
            return false;
        }
    }

    private String displayName(Uri uri, String fallback) {
        try (Cursor cursor = getContentResolver().query(uri, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && cursor.getString(0) != null) {
                return cursor.getString(0);
            }
        } catch (RuntimeException e) {
            // A provider that does not say: the fallback.
        }
        return fallback;
    }

    private long fileSize(Uri uri) {
        try (Cursor cursor = getContentResolver().query(uri, new String[] {OpenableColumns.SIZE}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && !cursor.isNull(0)) {
                return cursor.getLong(0);
            }
        } catch (RuntimeException e) {
            // Unknown: the bar then waits at the start until the pack is in.
        }
        return -1;
    }

    private static void delete(File file) {
        File[] inside = file.listFiles();
        if (inside != null) {
            for (File each : inside) {
                delete(each);
            }
        }
        file.delete();
    }

    private static void writeText(File file, String text) throws IOException {
        File parent = file.getParentFile();
        if (parent != null && !parent.isDirectory() && !parent.mkdirs()) {
            throw new IOException("cannot make " + parent);
        }
        try (OutputStream out = new FileOutputStream(file)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        }
    }
}
