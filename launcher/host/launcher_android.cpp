// The launcher on Android: the same page as on a computer, in the app's first screen
// (android/java/.../LauncherActivity.java, a WebView), with the same settings, mods, cheats and
// texture packs, all kept by launcher_core.cpp. This file is what the Java side calls of it, as
// liblauncher.so (built with the app's shell, .github/workflows/package-android.yml). The window,
// starting the game, choosing the disc and copying a pack are the Java side's own.
//
// El launcher en Android: la misma página que en la computadora, en la primera pantalla de la app,
// con los mismos ajustes, mods, trucos y packs de texturas, que guarda launcher_core.cpp. Este
// archivo es lo que el lado de Java llama de él (liblauncher.so).

#include "launcher_core.h"

#include <jni.h>

#include <cstdint>
#include <string>

using namespace LauncherCore;

namespace {

// Java's strings are UTF-16; the launcher's are UTF-8. (JNI's own "UTF" is a variant that writes
// characters beyond the first 65536, like emoji in a pack's name, differently.)
std::string ToUtf8(JNIEnv* env, jstring text) {
    std::string out;
    if (text == nullptr) return out;
    const jsize length = env->GetStringLength(text);
    const jchar* units = env->GetStringChars(text, nullptr);
    if (units == nullptr) return out;
    for (jsize i = 0; i < length; ++i) {
        uint32_t c = units[i];
        if (c >= 0xD800 && c <= 0xDBFF && i + 1 < length && units[i + 1] >= 0xDC00 && units[i + 1] <= 0xDFFF) {
            c = 0x10000 + ((c - 0xD800) << 10) + (units[i + 1] - 0xDC00);
            ++i;
        }
        if (c < 0x80) {
            out += static_cast<char>(c);
        } else if (c < 0x800) {
            out += static_cast<char>(0xC0 | (c >> 6));
            out += static_cast<char>(0x80 | (c & 0x3F));
        } else if (c < 0x10000) {
            out += static_cast<char>(0xE0 | (c >> 12));
            out += static_cast<char>(0x80 | ((c >> 6) & 0x3F));
            out += static_cast<char>(0x80 | (c & 0x3F));
        } else {
            out += static_cast<char>(0xF0 | (c >> 18));
            out += static_cast<char>(0x80 | ((c >> 12) & 0x3F));
            out += static_cast<char>(0x80 | ((c >> 6) & 0x3F));
            out += static_cast<char>(0x80 | (c & 0x3F));
        }
    }
    env->ReleaseStringChars(text, units);
    return out;
}

jstring FromUtf8(JNIEnv* env, const std::string& text) {
    std::u16string units;
    for (size_t i = 0; i < text.size();) {
        const unsigned char lead = static_cast<unsigned char>(text[i]);
        size_t extra = lead >= 0xF0 ? 3 : lead >= 0xE0 ? 2 : lead >= 0xC0 ? 1 : 0;
        if (i + extra >= text.size()) extra = 0;  // cut short: the byte alone
        uint32_t c = extra ? lead & (0x3F >> extra) : lead;
        for (size_t k = 1; k <= extra; ++k) {
            c = (c << 6) | (static_cast<unsigned char>(text[i + k]) & 0x3F);
        }
        i += 1 + extra;
        if (c >= 0x10000) {
            c -= 0x10000;
            units += static_cast<char16_t>(0xD800 + (c >> 10));
            units += static_cast<char16_t>(0xDC00 + (c & 0x3FF));
        } else {
            units += static_cast<char16_t>(c);
        }
    }
    return env->NewString(reinterpret_cast<const jchar*>(units.data()), static_cast<jsize>(units.size()));
}

} // namespace

extern "C" {

// The app's folder (Android/data/<app>/files): the game's settings and saves are in its UserData,
// as in a computer's package. The first time, the settings as the original game and the keyboard
// with its default keys, as the computer's launcher writes them.
JNIEXPORT void JNICALL Java_io_github_hmaprecomp_animalparade_LauncherActivity_nativeStart(JNIEnv* env, jclass,
                                                                                            jstring root) {
    SetRoot(fs::path(ToUtf8(env, root)));
    WriteFirstConfig();
    WriteFirstKeyboard();
}

// The page's {"type":"state",...}. There is nothing to prepare on a phone: with the disc there the
// game is ready to play. secondScreen: the device has another display (SecondScreen.java).
JNIEXPORT jstring JNICALL Java_io_github_hmaprecomp_animalparade_LauncherActivity_nativeState(JNIEnv* env, jclass,
                                                                                               jint controllers,
                                                                                               jboolean secondScreen) {
    return FromUtf8(env, StateJson(HasDisc() ? "ready" : "notPrepared", controllers, secondScreen == JNI_TRUE));
}

// One of the page's settings messages (setOption, setPack, setMod, setUiLanguage, ...): 0 when it
// was not one, 1 when it was, 2 when the page should also get the state again.
JNIEXPORT jint JNICALL Java_io_github_hmaprecomp_animalparade_LauncherActivity_nativeSettings(JNIEnv* env, jclass,
                                                                                               jstring json) {
    bool sendState = false;
    if (!HandleSettingsMessage(ParseFlatJson(ToUtf8(env, json)), sendState)) return 0;
    return sendState ? 2 : 1;
}

// Where a texture pack chosen as `fileName` (its .zip's name) is unpacked: a folder in
// UserData/texture_replacements not taken yet (not made yet).
JNIEXPORT jstring JNICALL Java_io_github_hmaprecomp_animalparade_LauncherActivity_nativeNewPackFolder(
    JNIEnv* env, jclass, jstring fileName) {
    return FromUtf8(env, NewTexturePackFolder(fs::path(ToUtf8(env, fileName))).string());
}

// After unpacking: false (and the folder gone) when it had no Dolphin textures; true, and HD
// textures on, when it is a pack.
JNIEXPORT jboolean JNICALL Java_io_github_hmaprecomp_animalparade_LauncherActivity_nativeFinishPack(JNIEnv* env, jclass,
                                                                                                    jstring folder) {
    return FinishTexturePack(fs::path(ToUtf8(env, folder))) ? JNI_TRUE : JNI_FALSE;
}

} // extern "C"
