// HD textures on Android: the screen the app's shortcut "HD textures" opens (long press on its
// icon). The app's folder takes no files by hand on Android 11 and up, so this is how a texture
// pack made for Dolphin gets there:
//
// - HD textures on or off: [video] texture_replacements in UserData/Config.toml, as on the computer.
// - "Choose a pack's .zip" / "Choose a pack's folder": Android's picker; the pack is copied on a
//   thread of its own into UserData/texture_replacements/<its name>. One without tex1_ files is not
//   a texture pack and is not kept. A pack copied turns HD textures on.
// - Each pack installed is a button that turns it on or off: off, it waits in
//   UserData/texture_packs_off, where the game does not look.
// - "Play" goes on to the game as the app's icon does (SetupActivity).
//
// Texturas HD en Android: la pantalla del atajo "Texturas HD" (mantener presionado el ícono).
// Enciende o apaga las texturas, copia un pack (.zip o carpeta) que elige el jugador a
// UserData/texture_replacements, y activa o desactiva cada pack instalado.

package io.github.hmaprecomp.animalparade;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.TypedValue;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class HdTexturesActivity extends Activity implements View.OnClickListener {
    private static final int CHOOSE_ZIP = 1;
    private static final int CHOOSE_FOLDER = 2;

    private LinearLayout mPacks;
    private TextView mStatus;
    private Button mToggle;
    private Button mChooseZip;
    private Button mChooseFolder;
    private Button mPlay;
    private boolean mCopying;

    private static String say(String english, String spanish) {
        return "es".equals(Locale.getDefault().getLanguage()) ? spanish : english;
    }

    private File userData() {
        File root = SetupActivity.dataRoot(this);
        return root == null ? null : new File(root, "UserData");
    }

    private File packsOn() {
        return new File(userData(), "texture_replacements");
    }

    private File packsOff() {
        return new File(userData(), "texture_packs_off");
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        int padding = dp(20);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(padding, padding, padding, padding);
        layout.setBackgroundColor(Color.rgb(32, 40, 24));

        TextView title = text(say("HD textures", "Texturas HD"), 24);
        TextView help = text(say(
            "Texture packs made for Dolphin for this game (tex1_… files, .png or .dds) take the place of the "
                + "game's own textures. Choose the pack's .zip as you downloaded it, or its folder if it is "
                + "unpacked (a .7z must be unpacked first). It shows the next time the game starts.",
            "Los packs de texturas hechos para Dolphin para este juego (archivos tex1_…, .png o .dds) toman el "
                + "lugar de las texturas del juego. Elige el .zip del pack tal como lo bajaste, o su carpeta si "
                + "ya está descomprimido (un .7z hay que descomprimirlo antes). Se ve la próxima vez que abras "
                + "el juego."), 15);
        mToggle = button("");
        mChooseZip = button(say("Choose a pack's .zip", "Elegir el .zip de un pack"));
        mChooseFolder = button(say("Choose a pack's folder", "Elegir la carpeta de un pack"));
        mStatus = text("", 15);
        TextView packsTitle = text(say("Packs installed (tap to turn on or off)",
                                       "Packs instalados (toca para activar o desactivar)"), 17);
        mPacks = new LinearLayout(this);
        mPacks.setOrientation(LinearLayout.VERTICAL);
        mPlay = button(say("Play", "Jugar"));

        for (View view : new View[] {title, help, mToggle, mChooseZip, mChooseFolder, mStatus, packsTitle, mPacks, mPlay}) {
            layout.addView(view);
        }
        ScrollView scroll = new ScrollView(this);
        scroll.addView(layout);
        setContentView(scroll);
        refresh();
    }

    private int dp(int value) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics());
    }

    private TextView text(String value, int sp) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextColor(Color.WHITE);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        view.setPadding(0, dp(8), 0, dp(8));
        return view;
    }

    // Every button comes here (onClick). A pack's button has the pack's name as its tag.
    private Button button(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setAllCaps(false);
        button.setOnClickListener(this);
        return button;
    }

    @Override
    public void onClick(View view) {
        if (view == mToggle) {
            setHdTextures(!hdTexturesOn());
        } else if (view == mChooseZip) {
            chooseZip();
        } else if (view == mChooseFolder) {
            chooseFolder();
        } else if (view == mPlay) {
            startActivity(new Intent(this, SetupActivity.class));
            finish();
        } else if (view.getTag() instanceof String) {
            String name = (String) view.getTag();
            setPackOn(name, !new File(packsOn(), name).isDirectory());
        }
    }

    /** The switch, the packs, and the buttons as they are now. */
    private void refresh() {
        boolean on = hdTexturesOn();
        mToggle.setText(say("HD textures: ", "Texturas HD: ") + (on ? say("On", "Activadas") : say("Off", "Desactivadas")));
        mChooseZip.setEnabled(!mCopying && userData() != null);
        mChooseFolder.setEnabled(!mCopying && userData() != null);
        mPacks.removeAllViews();
        List<String[]> packs = packs();
        if (packs.isEmpty()) {
            mPacks.addView(text(say("None yet.", "Todavía ninguno."), 15));
        }
        for (String[] pack : packs) {
            boolean packOn = "on".equals(pack[1]);
            Button row = button(pack[0] + ": " + (packOn ? say("On", "Activado") : say("Off", "Desactivado")));
            row.setTag(pack[0]);
            row.setEnabled(!mCopying);
            mPacks.addView(row);
        }
    }

    // ------------------------------------------------------------------ the setting

    private File configFile() {
        File data = userData();
        return data == null ? null : new File(data, "Config.toml");
    }

    private boolean hdTexturesOn() {
        File config = configFile();
        if (config == null || !config.isFile()) {
            return false;
        }
        try {
            for (String line : readText(config).split("\n")) {
                String[] parts = line.split("=", 2);
                if (parts.length == 2 && parts[0].trim().equals("texture_replacements")) {
                    return parts[1].trim().startsWith("true");
                }
            }
        } catch (IOException e) {
            // As if it were not there: off.
        }
        return false;
    }

    /** [video] texture_replacements = true or false, keeping the rest of Config.toml as it is. */
    private void setHdTextures(boolean on) {
        File root = SetupActivity.dataRoot(this);
        File config = configFile();
        if (root == null || config == null) {
            return;
        }
        try {
            // The first settings (the disc's folder) as SetupActivity writes them, if the game never ran.
            SetupActivity.writeFirstSettings(root);
            String value = "texture_replacements = " + (on ? "true" : "false");
            List<String> lines = new ArrayList<>(Arrays.asList(readText(config).replace("\r", "").split("\n", -1)));
            boolean done = false;
            int video = -1;
            for (int i = 0; i < lines.size() && !done; ++i) {
                String trimmed = lines.get(i).trim();
                if (trimmed.equals("[video]")) {
                    video = i;
                } else if (trimmed.split("=", 2)[0].trim().equals("texture_replacements")) {
                    lines.set(i, value);
                    done = true;
                }
            }
            if (!done && video >= 0) {
                lines.add(video + 1, value);
            } else if (!done) {
                while (!lines.isEmpty() && lines.get(lines.size() - 1).trim().isEmpty()) {
                    lines.remove(lines.size() - 1);
                }
                lines.add("");
                lines.add("[video]");
                lines.add(value);
                lines.add("");
            }
            writeText(config, String.join("\n", lines));
        } catch (IOException e) {
            mStatus.setText(say("The setting could not be saved: ", "No se pudo guardar el ajuste: ") + e.getMessage());
        }
        refresh();
    }

    // ------------------------------------------------------------------ the packs

    /** Each pack installed: { name, "on" or "off" }, by name. */
    private List<String[]> packs() {
        List<String[]> packs = new ArrayList<>();
        if (userData() == null) {
            return packs;
        }
        for (String state : new String[] {"on", "off"}) {
            File[] folders = ("on".equals(state) ? packsOn() : packsOff()).listFiles();
            if (folders != null) {
                for (File folder : folders) {
                    if (folder.isDirectory()) {
                        packs.add(new String[] {folder.getName(), state});
                    }
                }
            }
        }
        Collections.sort(packs, new Comparator<String[]>() {
            @Override
            public int compare(String[] a, String[] b) {
                return a[0].compareToIgnoreCase(b[0]);
            }
        });
        return packs;
    }

    private void setPackOn(String name, boolean on) {
        File from = new File(on ? packsOff() : packsOn(), name);
        File to = new File(on ? packsOn() : packsOff(), name);
        to.getParentFile().mkdirs();
        if (!from.isDirectory() || to.exists() || !from.renameTo(to)) {
            mStatus.setText(say("That pack could not be moved.", "No se pudo mover ese pack."));
        } else if (on && !hdTexturesOn()) {
            setHdTextures(true);  // a pack turned on shows only with HD textures on
        }
        refresh();
    }

    private void chooseZip() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        // Some file managers give a .zip another type.
        intent.putExtra(Intent.EXTRA_MIME_TYPES,
                new String[] {"application/zip", "application/x-zip-compressed", "application/octet-stream"});
        startActivityForResult(intent, CHOOSE_ZIP);
    }

    private void chooseFolder() {
        startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), CHOOSE_FOLDER);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if ((request == CHOOSE_ZIP || request == CHOOSE_FOLDER) && result == RESULT_OK && data != null && data.getData() != null) {
            copyPack(data.getData(), request == CHOOSE_ZIP);
        }
    }

    /** Copies the chosen pack on a thread of its own: a pack can have thousands of files. */
    private void copyPack(final Uri chosen, final boolean zip) {
        mCopying = true;
        mStatus.setText(say("Copying the pack…", "Copiando el pack…"));
        refresh();
        new Thread(new Runnable() {
            @Override
            public void run() {
                String message;
                boolean installed = false;
                try {
                    int[] files = {0};
                    File pack = zip ? copyZip(chosen, files) : copyFolder(chosen, files);
                    if (!hasTextures(pack)) {
                        delete(pack);
                        message = say("That has no Dolphin textures (tex1_…) in it: it was not installed.",
                                      "Eso no trae texturas para Dolphin (tex1_…): no se instaló.");
                    } else {
                        installed = true;
                        message = say("Pack installed: ", "Pack instalado: ") + pack.getName() + " (" + files[0]
                                + say(" files). It shows when the game starts.", " archivos). Se verá al abrir el juego.");
                    }
                } catch (IOException | RuntimeException e) {
                    message = say("The pack could not be copied: ", "No se pudo copiar el pack: ") + e.getMessage();
                }
                final String done = message;
                final boolean turnOn = installed;
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        mCopying = false;
                        if (turnOn) {
                            setHdTextures(true);  // a pack installed shows only with HD textures on
                        }
                        mStatus.setText(done);
                        refresh();
                    }
                });
            }
        }, "copy-textures").start();
    }

    private long mLastSaid;

    /** How the copy goes, on the screen at most once a second (called from the copy's thread). */
    private void copied(final int files) {
        long now = System.currentTimeMillis();
        if (now - mLastSaid < 1000) {
            return;
        }
        mLastSaid = now;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                mStatus.setText(say("Copying the pack… ", "Copiando el pack… ") + files + say(" files", " archivos"));
            }
        });
    }

    private File copyZip(Uri zip, int[] files) throws IOException {
        ContentResolver resolver = getContentResolver();
        String name = displayName(resolver, zip, "pack.zip");
        if (name.toLowerCase(Locale.ROOT).endsWith(".zip")) {
            name = name.substring(0, name.length() - 4);
        }
        File pack = newPackFolder(name);
        String packPath = pack.getCanonicalPath() + File.separator;
        try (InputStream in = resolver.openInputStream(zip); ZipInputStream entries = new ZipInputStream(in)) {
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
                    copy(entries, out);
                }
                files[0]++;
                copied(files[0]);
            }
        } catch (IOException | RuntimeException e) {
            delete(pack);  // no half pack
            throw e;
        }
        return pack;
    }

    private File copyFolder(Uri tree, int[] files) throws IOException {
        ContentResolver resolver = getContentResolver();
        String root = DocumentsContract.getTreeDocumentId(tree);
        File pack = newPackFolder(displayName(resolver, DocumentsContract.buildDocumentUriUsingTree(tree, root), "pack"));
        try {
            copyChildren(resolver, tree, root, pack, files);
        } catch (IOException | RuntimeException e) {
            delete(pack);
            throw e;
        }
        return pack;
    }

    private void copyChildren(ContentResolver resolver, Uri tree, String parent, File into, int[] files)
            throws IOException {
        Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, parent);
        String[] columns = {
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE,
        };
        try (Cursor cursor = resolver.query(children, columns, null, null, null)) {
            if (cursor == null) {
                throw new IOException("the folder could not be read");
            }
            while (cursor.moveToNext()) {
                String id = cursor.getString(0);
                String name = cursor.getString(1).replaceAll("[\\\\/]", "_");
                File target = new File(into, name);
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(cursor.getString(2))) {
                    target.mkdirs();
                    copyChildren(resolver, tree, id, target, files);
                    continue;
                }
                try (InputStream in = resolver.openInputStream(DocumentsContract.buildDocumentUriUsingTree(tree, id));
                        OutputStream out = new FileOutputStream(target)) {
                    if (in == null) {
                        throw new IOException("could not read " + name);
                    }
                    copy(in, out);
                }
                files[0]++;
                copied(files[0]);
            }
        }
    }

    /** texture_replacements/<name>, with " (2)" and so on when that name is taken (on or off). */
    private File newPackFolder(String name) throws IOException {
        String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
        if (safe.isEmpty() || safe.equals(".") || safe.equals("..")) {
            safe = "pack";
        }
        for (int n = 1; ; ++n) {
            String candidate = n == 1 ? safe : safe + " (" + n + ")";
            File on = new File(packsOn(), candidate);
            if (!on.exists() && !new File(packsOff(), candidate).exists()) {
                if (!on.mkdirs()) {
                    throw new IOException("could not make " + on);
                }
                return on;
            }
        }
    }

    private static boolean hasTextures(File folder) {
        File[] inside = folder.listFiles();
        if (inside == null) {
            return false;
        }
        for (File each : inside) {
            if (each.isDirectory() ? hasTextures(each) : each.getName().startsWith("tex1_")) {
                return true;
            }
        }
        return false;
    }

    private static String displayName(ContentResolver resolver, Uri uri, String fallback) {
        try (Cursor cursor = resolver.query(uri, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && cursor.getString(0) != null) {
                return cursor.getString(0);
            }
        } catch (RuntimeException e) {
            // A provider that does not say: the fallback.
        }
        return fallback;
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[1 << 16];
        for (int count; (count = in.read(buffer)) > 0; ) {
            out.write(buffer, 0, count);
        }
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

    private static String readText(File file) throws IOException {
        try (InputStream in = new FileInputStream(file)) {
            byte[] bytes = new byte[(int) file.length()];
            int at = 0;
            while (at < bytes.length) {
                int read = in.read(bytes, at, bytes.length - at);
                if (read < 0) break;
                at += read;
            }
            return new String(bytes, 0, at, StandardCharsets.UTF_8);
        }
    }

    private static void writeText(File file, String text) throws IOException {
        try (OutputStream out = new FileOutputStream(file)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        }
    }
}
