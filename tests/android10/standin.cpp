// The game's stand-in in an emulated Android 10 (.github/workflows/check-android-10.yml): the app's
// libmain.so with no game in it. It asks Android for the things the game asks for that are not the same
// there, answers the app's Java code as the game would, and says in the log how each one went, under the tag
// "android10": "ok: ..." or "WRONG: ...".
//
// La suplente del juego en un Android 10 emulado: el libmain.so de la app, sin nada del juego. Le pide a
// Android lo que el juego le pide y ahí es distinto, le contesta al código Java de la app como lo haría el
// juego, y deja en el registro cómo salió cada cosa.

#include "platform/shared_memory.h"

#include <SDL3/SDL.h>
#include <SDL3/SDL_main.h>

#include <android/api-level.h>
#include <android/log.h>
#include <android/native_window_jni.h>
#include <jni.h>

#include <algorithm>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstdarg>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <functional>
#include <mutex>
#include <thread>
#include <tuple>

#include <sys/mman.h>
#include <sys/system_properties.h>
#include <unistd.h>

namespace {
// How long it runs; another check asks for longer (debug.standin.seconds).
std::chrono::seconds Runs() {
    char text[PROP_VALUE_MAX] = {};
    const int length = __system_property_get("debug.standin.seconds", text);
    const int seconds = length > 0 ? std::atoi(text) : 0;
    return std::chrono::seconds(seconds > 0 ? seconds : 40);
}
// The second screen is asked for a little after the game's own window is up.
constexpr auto kSecondScreenAfter = std::chrono::seconds(4);

std::atomic<bool> g_secondWanted{false};
std::atomic<ANativeWindow*> g_second{nullptr};
std::atomic<int> g_bottomRoom{0};

void Say(const char* format, ...) {
    char text[512];
    va_list args;
    va_start(args, format);
    std::vsnprintf(text, sizeof(text), format, args);
    va_end(args);
    __android_log_write(ANDROID_LOG_INFO, "android10", text);
}

// The second screen's picture: orange with a white frame, grey where Android's buttons come out, so that they can be
// seen, and brown where the game leaves room for them.
bool PaintSecond(ANativeWindow* window) {
    ANativeWindow_Buffer buffer{};
    if (ANativeWindow_lock(window, &buffer, nullptr) != 0) return false;
    const int bottom = buffer.height - g_bottomRoom;
    auto* line = static_cast<uint32_t*>(buffer.bits);
    for (int y = 0; y < buffer.height; ++y, line += buffer.stride) {
        for (int x = 0; x < buffer.width; ++x) {
            const bool edge = x < 12 || y < 12 || x >= buffer.width - 12 || y >= bottom - 12;
            line[x] = y >= bottom ? 0xFF204060u : edge ? 0xFFFFFFFFu : y >= buffer.height - 96 ? 0xFFA0A0A0u : 0xFF2080F0u;
        }
    }
    return ANativeWindow_unlockAndPost(window) == 0;
}

void Check(bool good, const char* what) { Say("%s: %s", good ? "ok" : "WRONG", what); }

// The game's memory: one piece with nothing behind it, seen from two places at once, one of which is closed
// and opened to know what the game touches (runtime/src/guest_flat_memory.cpp).
void CheckMemory() {
    constexpr size_t kSize = 152u << 20;
    constexpr size_t kPiece = 0x10000;
    const int memory = SharedMemory::Create("standin-ram", kSize);
    Check(memory >= 0, "shared memory");
    if (memory < 0) return;
    auto* host = static_cast<uint8_t*>(mmap(nullptr, kSize, PROT_READ | PROT_WRITE, MAP_SHARED, memory, 0));
    auto* space = static_cast<uint8_t*>(
        mmap(nullptr, size_t{1} << 32, PROT_NONE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_NORESERVE, -1, 0));
    Check(host != MAP_FAILED && space != MAP_FAILED, "its first view, and 4 GB of addresses");
    if (host == MAP_FAILED || space == MAP_FAILED) return;
    // Two views of the same piece at the addresses the Wii has it at, and one that starts further on.
    uint8_t* cached = space + 0x80000000u;
    uint8_t* uncached = space + 0xC0000000u;
    uint8_t* later = space + 0x90000000u;
    constexpr size_t kLater = 64u << 20;
    bool mapped = true;
    for (auto [at, from, size] : {std::tuple{cached, size_t{0}, kSize / 2}, std::tuple{uncached, size_t{0}, kSize / 2},
                                  std::tuple{later, kLater, kSize - kLater}}) {
        mapped &= mmap(at, size, PROT_READ | PROT_WRITE, MAP_SHARED | MAP_FIXED, memory, static_cast<off_t>(from)) == at;
    }
    Check(mapped, "three more views of it, at fixed addresses");
    if (!mapped) return;
    bool same = true;
    for (size_t at = 0; at < kSize / 2; at += kPiece) {
        cached[at] = static_cast<uint8_t>(at >> 16);
        same &= host[at] == static_cast<uint8_t>(at >> 16) && uncached[at] == host[at];
    }
    for (size_t at = kLater; at < kSize; at += kPiece) {
        host[at] = static_cast<uint8_t>(~(at >> 16));
        same &= later[at - kLater] == static_cast<uint8_t>(~(at >> 16));
    }
    Check(same, "what one view writes, the others read");
    bool closed = mprotect(cached, kPiece, PROT_NONE) == 0;
    host[8] = 42;
    closed &= mprotect(cached, kPiece, PROT_READ | PROT_WRITE) == 0 && cached[8] == 42;
    Check(closed, "a view closed and opened again");
    munmap(space, size_t{1} << 32);
    munmap(host, kSize);
    close(memory);
}

// Waits of a tenth of a second, one after another, while run.sh sets the device's clock back an hour.
void WatchWaits(const std::atomic<bool>& done) {
    std::mutex mutex;
    std::condition_variable never;
    std::unique_lock lock(mutex);
    double shortest = 1e9;
    double longest = 0;
    time_t before = std::time(nullptr);
    bool moved = false;
    while (!done) {
        const auto start = std::chrono::steady_clock::now();
        never.wait_for(lock, std::chrono::milliseconds(100));
        const double took = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - start).count();
        shortest = std::min(shortest, took);
        longest = std::max(longest, took);
        const time_t now = std::time(nullptr);
        moved |= now < before - 1000;
        before = now;
    }
    Say("waits of 100 ms took from %.1f to %.1f ms; the clock was%s set back meanwhile", shortest, longest,
        moved ? "" : " not");
    Check(moved && longest < 1500, "waits that do not look at the device's clock");
}
} // namespace

int main(int, char**) {
    Say("the device has Android API %d", android_get_device_api_level());
    CheckMemory();

    SDL_SetHint(SDL_HINT_ORIENTATIONS, "LandscapeLeft LandscapeRight");
    if (!SDL_Init(SDL_INIT_VIDEO)) {
        Say("WRONG: SDL does not start: %s", SDL_GetError());
        return 1;
    }
    SDL_Window* window = SDL_CreateWindow("standin", 0, 0, SDL_WINDOW_FULLSCREEN);
    SDL_Renderer* renderer = window != nullptr ? SDL_CreateRenderer(window, nullptr) : nullptr;
    Check(renderer != nullptr, "the game's window");
    if (renderer == nullptr) return 1;

    std::atomic<bool> done{false};
    std::thread waits(WatchWaits, std::cref(done));
    const auto start = std::chrono::steady_clock::now();
    int width = 0;
    int height = 0;
    const auto runs = Runs();
    while (std::chrono::steady_clock::now() - start < runs) {
        SDL_Event event;
        while (SDL_PollEvent(&event)) {
            if (event.type == SDL_EVENT_FINGER_DOWN) Say("a finger at %.2f, %.2f", event.tfinger.x, event.tfinger.y);
            if (event.type == SDL_EVENT_WINDOW_FOCUS_LOST) Say("the game lost the focus");
            if (event.type == SDL_EVENT_WINDOW_FOCUS_GAINED) Say("the game has the focus");
            if (event.type == SDL_EVENT_KEY_DOWN) Say("a key: %s", SDL_GetKeyName(event.key.key));
            if (event.type == SDL_EVENT_GAMEPAD_BUTTON_DOWN || event.type == SDL_EVENT_JOYSTICK_BUTTON_DOWN) Say("a button");
        }
        g_secondWanted = std::chrono::steady_clock::now() - start > kSecondScreenAfter;
        int w = 0;
        int h = 0;
        SDL_GetWindowSizeInPixels(window, &w, &h);
        if (w != width || h != height) {
            const SDL_DisplayMode* screen = SDL_GetCurrentDisplayMode(SDL_GetDisplayForWindow(window));
            Say("the window is %dx%d; the screen %dx%d", width = w, height = h, screen ? screen->w : 0,
                screen ? screen->h : 0);
        }
        // Green to the very edges, with a white frame: whatever of it is missing in the picture is covered.
        SDL_SetRenderDrawColor(renderer, 40, 160, 70, 255);
        SDL_RenderClear(renderer);
        SDL_SetRenderDrawColor(renderer, 255, 255, 255, 255);
        for (float inset = 0; inset < 12; ++inset) {
            const SDL_FRect frame{inset, inset, static_cast<float>(w) - 2 * inset, static_cast<float>(h) - 2 * inset};
            SDL_RenderRect(renderer, &frame);
        }
        SDL_RenderPresent(renderer);
        SDL_Delay(30);
    }
    done = true;
    waits.join();
    Say("the end");
    SDL_Quit();
    return 0;
}

// ------------------------------------------------------------ what the app's Java code asks the game

#define APP(name) Java_io_github_hmaprecomp_animalparade_##name

extern "C" {

JNIEXPORT void JNICALL Java_dev_encounter_aurora_AuroraSurface_nativeSetSurfaceReady(JNIEnv*, jclass, jboolean) {}

JNIEXPORT void JNICALL APP(WholeScreen_nativeNote)(JNIEnv* env, jclass, jstring note) {
    const char* text = env->GetStringUTFChars(note, nullptr);
    Say("the app says: %s", text);
    env->ReleaseStringUTFChars(note, text);
}

JNIEXPORT jfloat JNICALL APP(ScreenRate_nativeChosen)(JNIEnv*, jclass) { return 120.0f; }

JNIEXPORT void JNICALL APP(ScreenRate_nativeSetFastest)(JNIEnv*, jclass, jfloat hertz) {
    Say("the screen's fastest speed is %.1f Hz", hertz);
}

JNIEXPORT void JNICALL APP(SecondScreen_nativeOtherDisplay)(JNIEnv*, jclass, jboolean there) {
    Say("another display: %s", there ? "yes" : "no");
}

JNIEXPORT jboolean JNICALL APP(SecondScreen_nativeWanted)(JNIEnv*, jclass) { return g_secondWanted; }

JNIEXPORT jboolean JNICALL APP(SecondScreen_nativeAvailable)(JNIEnv*, jclass) { return g_second != nullptr; }

JNIEXPORT void JNICALL APP(SecondScreen_nativeSetSurface)(JNIEnv* env, jclass, jobject surface, jint width,
                                                         jint height) {
    if (ANativeWindow* old = g_second.exchange(nullptr)) ANativeWindow_release(old);
    if (surface == nullptr) {
        Say("the second screen went away");
        return;
    }
    ANativeWindow* window = ANativeWindow_fromSurface(env, surface);
    ANativeWindow_setBuffersGeometry(window, width, height, WINDOW_FORMAT_RGBA_8888);
    const bool painted = PaintSecond(window);
    g_second = window;
    Say("%s: the second screen's picture, %dx%d", painted ? "ok" : "WRONG", width, height);
}

JNIEXPORT void JNICALL APP(SecondScreen_nativeSetBottomRoom)(JNIEnv*, jclass, jint pixels) {
    g_bottomRoom = pixels;
    Say("room for Android's buttons at the bottom: %d", pixels);
    if (ANativeWindow* window = g_second) PaintSecond(window);
}

JNIEXPORT void JNICALL APP(SecondScreen_nativeTouch)(JNIEnv*, jclass, jfloat x, jfloat y, jint phase) {
    if (phase == 0) Say("a finger on the second screen at %.0f, %.0f", x, y);
}

} // extern "C"
