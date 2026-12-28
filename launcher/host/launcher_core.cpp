// What the launcher does on every system (see launcher_core.h).

#include "launcher_core.h"

#include <algorithm>
#include <array>
#include <cctype>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <optional>
#include <sstream>
#include <vector>

// The version the launcher's builds pass (from VERSION); "dev" when built some other way.
#ifndef LAUNCHER_VERSION
#define LAUNCHER_VERSION "dev"
#endif

namespace LauncherCore {

namespace {

fs::path g_root;
bool g_startedByRecompLauncher = false;

} // namespace

void SetStartedByRecompLauncher(bool started) { g_startedByRecompLauncher = started; }

bool IsVersion(const std::string& text) {
    // "0.2.3": numbers with dots between them, nothing else (it goes into a download address).
    if (text.empty() || text.size() > 20 || !std::isdigit(static_cast<unsigned char>(text.front())) ||
        !std::isdigit(static_cast<unsigned char>(text.back())))
        return false;
    bool dot = false;
    for (char c : text) {
        if (c == '.') { if (dot) return false; dot = true; }
        else if (std::isdigit(static_cast<unsigned char>(c))) dot = false;
        else return false;
    }
    return text.find('.') != std::string::npos;
}

std::string BareVersion() {
    std::string version = Trim(ReadText(Root() / "version.txt"));
    if (!version.empty() && version[0] == 'v') version.erase(0, 1);
    // The Android app's says its build too, "v0.2.8 (4)": the version is what comes before it.
    return version.substr(0, version.find(' '));
}

// ---------------------------------------------------------------------------------------------
// Where things are.

void SetRoot(const fs::path& root) { g_root = root; }
fs::path Root() { return g_root; }
fs::path UserData() { return Root() / "UserData"; }
fs::path ConfigPath() { return UserData() / "Config.toml"; }
fs::path DiscFile() { return UserData() / "disc.txt"; }

fs::path GameExecutable() {
#ifdef _WIN32
    return Root() / "Game" / "AnimalParade.exe";
#else
    return Root() / "Game" / "AnimalParade";
#endif
}

std::string ReadText(const fs::path& path) {
    std::ifstream file(path, std::ios::binary);
    std::stringstream text;
    text << file.rdbuf();
    std::string s = text.str();
    if (s.rfind("\xEF\xBB\xBF", 0) == 0) s.erase(0, 3);  // a UTF-8 mark, as PowerShell writes it
    return s;
}

void WriteText(const fs::path& path, const std::string& text) {
    std::error_code ignored;
    fs::create_directories(path.parent_path(), ignored);
    std::ofstream(path, std::ios::binary | std::ios::trunc) << text;
}

std::string Trim(std::string s) {
    while (!s.empty() && std::isspace(static_cast<unsigned char>(s.back()))) s.pop_back();
    while (!s.empty() && std::isspace(static_cast<unsigned char>(s.front()))) s.erase(s.begin());
    return s;
}

// ---------------------------------------------------------------------------------------------
// JSON.

std::string JsonString(const std::string& text) {
    std::string out = "\"";
    for (char c : text) {
        if (c == '"' || c == '\\') { out += '\\'; out += c; }
        else if (c == '\n') out += "\\n";
        else if (c == '\r') {}
        else if (static_cast<unsigned char>(c) < 0x20) out += ' ';
        else out += c;
    }
    return out + "\"";
}

std::map<std::string, std::string> ParseFlatJson(const std::string& json) {
    std::map<std::string, std::string> fields;
    size_t i = 0;
    auto skipSpace = [&] { while (i < json.size() && std::isspace(static_cast<unsigned char>(json[i]))) ++i; };
    auto readString = [&] {
        std::string s;
        ++i;  // the opening quote
        while (i < json.size() && json[i] != '"') {
            if (json[i] == '\\' && i + 1 < json.size()) {
                ++i;
                s += json[i] == 'n' ? '\n' : json[i];
            } else {
                s += json[i];
            }
            ++i;
        }
        ++i;  // the closing quote
        return s;
    };
    skipSpace();
    if (i < json.size() && json[i] == '{') ++i;
    while (i < json.size()) {
        skipSpace();
        if (i >= json.size() || json[i] != '"') break;
        const std::string key = readString();
        skipSpace();
        if (i < json.size() && json[i] == ':') ++i;
        skipSpace();
        std::string value;
        if (i < json.size() && json[i] == '"') {
            value = readString();
        } else {
            while (i < json.size() && json[i] != ',' && json[i] != '}') value += json[i++];
            value = Trim(value);
        }
        fields[key] = value;
        skipSpace();
        if (i < json.size() && json[i] == ',') ++i;
    }
    return fields;
}

namespace {

// ---------------------------------------------------------------------------------------------
// UserData/Config.toml, the game's settings. Only the few lines the launcher changes are touched:
// "key = value" under "[section]"; everything else in the file stays as it is.

struct ConfigFile {
    std::vector<std::string> lines;

    static ConfigFile Load() {
        ConfigFile config;
        std::istringstream text(ReadText(ConfigPath()));
        for (std::string line; std::getline(text, line);) {
            if (!line.empty() && line.back() == '\r') line.pop_back();
            config.lines.push_back(line);
        }
        return config;
    }

    void Save() const {
#ifdef _WIN32
        const char* const kNewLine = "\r\n";
#else
        const char* const kNewLine = "\n";
#endif
        std::string text;
        for (const auto& line : lines) text += line + kNewLine;
        WriteText(ConfigPath(), text);
    }

    static std::string Strip(const std::string& s) {
        const auto begin = s.find_first_not_of(" \t");
        const auto end = s.find_last_not_of(" \t");
        return begin == std::string::npos ? std::string() : s.substr(begin, end - begin + 1);
    }

    // The line index of key in section, or -1.
    int Find(const std::string& section, const std::string& key) const {
        std::string current;
        for (size_t i = 0; i < lines.size(); ++i) {
            const std::string line = Strip(lines[i]);
            if (line.size() > 1 && line.front() == '[') { current = line.substr(1, line.find(']') - 1); continue; }
            if (current != section || line.empty() || line[0] == '#') continue;
            const auto equals = line.find('=');
            if (equals != std::string::npos && Strip(line.substr(0, equals)) == key) return static_cast<int>(i);
        }
        return -1;
    }

    std::optional<std::string> Get(const std::string& section, const std::string& key) const {
        const int i = Find(section, key);
        if (i < 0) return std::nullopt;
        std::string value = Strip(lines[i].substr(lines[i].find('=') + 1));
        const auto comment = value.find(" #");
        if (comment != std::string::npos) value = Strip(value.substr(0, comment));
        if (value.size() >= 2 && value.front() == '"' && value.back() == '"') value = value.substr(1, value.size() - 2);
        return value;
    }

    void Set(const std::string& section, const std::string& key, const std::string& value) {
        const std::string line = key + " = " + value;
        const int i = Find(section, key);
        if (i >= 0) { lines[i] = line; return; }
        // A new key goes at the end of its section, or in a new section at the end of the file.
        for (size_t s = 0; s < lines.size(); ++s) {
            if (Strip(lines[s]) != "[" + section + "]") continue;
            size_t end = s + 1;
            while (end < lines.size() && Strip(lines[end]).rfind('[', 0) != 0) ++end;
            while (end > s + 1 && Strip(lines[end - 1]).empty()) --end;
            lines.insert(lines.begin() + end, line);
            return;
        }
        if (!lines.empty() && !Strip(lines.back()).empty()) lines.push_back("");
        lines.push_back("[" + section + "]");
        lines.push_back(line);
    }

    void Remove(const std::string& section, const std::string& key) {
        const int i = Find(section, key);
        if (i >= 0) lines.erase(lines.begin() + i);
    }
};

// Each option on the page and where it lives in Config.toml. "fallback" is what the game does
// when the line is missing: the original game's behaviour.
struct Option {
    const char* page;
    const char* section;
    const char* key;
    enum Kind { Bool, Number, Text } kind;
    const char* fallback;
    const char* oldKey = nullptr;  // the name older versions wrote, still read
};

const Option kOptions[] = {
    {"picture", "video", "widescreen", Option::Bool, "false"},
    {"interpolation", "video", "frame_interpolation_fps", Option::Number, "0"},
    {"resolution", "video", "resolution_multiplier", Option::Number, "1"},
    {"antialiasing", "video", "msaa", Option::Number, "1"},
    {"fullscreen", "video", "display_mode", Option::Text, "windowed"},
    {"api", "video", "graphics_api", Option::Text, "auto"},
    {"language", "console", "language", Option::Text, "english"},
    {"fastForward", "speed", "hold_to_fast_forward", Option::Bool, "false", "hold_tab_to_fast_forward"},
    {"showFps", "video", "show_fps", Option::Bool, "false"},
    // HD textures: a Dolphin texture pack in UserData/texture_replacements takes the place of the
    // game's own textures; and the game's textures saved in UserData/Cache/texture_dumps, under the
    // names their replacements take (the game only saves while HD textures are on). Aurora reads
    // both when the game starts.
    {"hdTextures", "video", "texture_replacements", Option::Bool, "false"},
    {"saveTextures", "video", "texture_dumps", Option::Bool, "false"},
    // Real Wii Remotes, as the game's F10 menu keeps them (runtime_config.h).
    {"wiiRemotes", "controller", "wii_remotes", Option::Bool, "false"},
    {"wiiAutoPair", "controller", "wii_auto_pair", Option::Bool, "true"},
    {"wiiSensorBar", "controller", "wii_sensor_bar", Option::Text, "below"},
    // Who plays the second player: "none", "pointer" (the mouse, or a finger) or "controller"
    // (hle/input/second_player.cpp).
    {"secondPlayer", "controller", "second_player", Option::Text, "none"},
    // The on-screen controller (Android): "auto" shows it on a touch screen and hides it while a
    // controller is in use, "true" always, "false" never (hle/input/touch_controls.h).
    {"touchControls", "input", "touch_controls", Option::Text, "auto"},
    // The launcher's own: whether it asks GitHub for a newer version when it opens.
    {"checkUpdates", "launcher", "check_updates", Option::Bool, "true"},
};

// The page's value (JSON: true, 60, 1.5, "vulkan") as the line in Config.toml.
std::string ConfigValue(const Option& option, const std::string& value) {
    if (std::string(option.page) == "fullscreen") return value == "true" ? "\"borderless\"" : "\"windowed\"";
    if (option.kind == Option::Text) return "\"" + value + "\"";
    if (std::string(option.key) == "resolution_multiplier" && value.find('.') == std::string::npos) return value + ".0";
    return value;
}

// The Config.toml line as the page's value.
std::string PageValue(const Option& option, const ConfigFile& config) {
    std::optional<std::string> found = config.Get(option.section, option.key);
    if (!found && option.oldKey) found = config.Get(option.section, option.oldKey);
    const std::string value = found.value_or(option.fallback);
    if (std::string(option.page) == "fullscreen") return value == "windowed" ? "false" : "true";
    if (option.kind == Option::Text) return JsonString(value);
    if (option.kind == Option::Number) {
        // 1.0 and 1 are the same choice on the page.
        char* end = nullptr;
        const double number = std::strtod(value.c_str(), &end);
        if (end == value.c_str()) return option.fallback;
        std::ostringstream out;
        out << number;
        return out.str();
    }
    return value;
}

// ---------------------------------------------------------------------------------------------
// The controls. The game reads them from two places, and the launcher writes both:
//   - UserData/keyboard_bindings.dat: the keyboard, written by the game's input library (aurora,
//     lib/dolphin/pad/pad.cpp). After a 32-byte header ("KBND", version 3) come four players, each
//     with: one byte "the keyboard is on", 12 buttons {int32 key, uint16 button, 2 bytes padding}
//     and 10 stick and trigger directions {int32 key, uint16 direction, int16 influence}. Keys are
//     SDL scancodes (the USB key numbers); -1 is no key, -2 to -6 are mouse buttons.
//   - [controller] in Config.toml: the controller, one line per button, with names like "south"
//     (the bottom face button) or "left_trigger".
// Fast-forward has its own key and controller button in [speed].
//
// The buttons are the game's (GameCube) buttons, which the game turns into the Wii Remote and
// Nunchuk: A A, B B, X 1, Y 2, Start +, Z -, L Nunchuk Z, R Nunchuk C, the D-pad the D-pad.

// The page's names, in the order of the file and of [controller].
const char* const kButtonNames[12] = {"a", "b", "x", "y", "start", "z", "l", "r", "up", "down", "left", "right"};
const uint16_t kButtonIds[12] = {0x0100, 0x0200, 0x0400, 0x0800, 0x1000, 0x0010, 0x0040, 0x0020, 0x0008, 0x0004, 0x0001, 0x0002};
// The Nunchuk stick: the first four directions of the file.
const char* const kStickNames[4] = {"stickRight", "stickLeft", "stickUp", "stickDown"};
constexpr int kAxisTriggerL = 8, kAxisTriggerR = 9;

// The keys a new player starts with (the same as the game's "Reset to the default keys", in
// settings_overlay.cpp): A Space, B Left Shift, 1 and 2, + Enter, - Backspace, Z Q, C E, the arrows
// the D-pad, WASD the stick. The mouse is the pointer, so it is left alone.
const int32_t kDefaultKeys[12] = {44, 225, 30, 31, 40, 42, 20, 8, 82, 81, 80, 79};
const int32_t kDefaultAxisKeys[10] = {7, 4, 26, 22, 15, 13, 12, 14, 20, 8};
// The controller buttons a new player starts with (aurora's own, for any XInput-like controller).
const char* const kDefaultPad[12] = {"south", "east", "west", "north", "start", "right_shoulder", "unmapped", "unmapped",
                                     "dpad_up", "dpad_down", "dpad_left", "dpad_right"};
constexpr int32_t kDefaultFastForwardKey = 43;  // Tab

// The mods' own controls, each a key and a controller button or stick direction, kept in [mods] as
// <line>_key and <line>_button: the free camera's (mod free_camera) and the walking toggle (mod
// faster_walking, which switches between its speed and the original's). The page calls them by its
// own names (cameraLeft...).
struct ModControl {
    const char* page;
    const char* line;
    int32_t key;         // as it starts: J, L, I, K, U for the camera, R for the toggle
    const char* button;  // as it starts: the right stick and R3 for the camera, LB for the toggle
};
const ModControl kModControls[] = {
    {"cameraLeft", "free_camera_left", 13, "right_stick_left"},
    {"cameraRight", "free_camera_right", 15, "right_stick_right"},
    {"cameraUp", "free_camera_up", 12, "right_stick_up"},
    {"cameraDown", "free_camera_down", 14, "right_stick_down"},
    {"cameraReset", "free_camera_reset", 24, "right_stick"},
    {"walkToggle", "faster_walking_toggle", 21, "left_shoulder"},
    // The save states' (runtime save_states.cpp): F5, F7 and F6, and on the controller Back held with
    // RB, LB or the D-pad's right; the hold button has no key. The buttons only work with
    // save_state_buttons on.
    {"saveStateSave", "save_state_save", 62, "right_shoulder"},
    {"saveStateLoad", "save_state_load", 64, "left_shoulder"},
    {"saveStateSlot", "save_state_slot", 63, "dpad_right"},
    {"saveStateHold", "save_state_hold", -1, "back"},
};

const ModControl* FindModControl(const std::string& page) {
    for (const auto& control : kModControls) if (page == control.page) return &control;
    return nullptr;
}

std::string ModKeyLine(const ModControl& control) { return std::string(control.line) + "_key"; }
std::string ModButtonLine(const ModControl& control) { return std::string(control.line) + "_button"; }

fs::path KeyboardPath() { return UserData() / "keyboard_bindings.dat"; }

struct KeyboardFile {
    struct Player {
        bool on = false;
        int32_t buttons[12];
        int32_t axes[10];
        int16_t influence[10] = {};
    };
    std::array<Player, 4> players;

    KeyboardFile() {
        for (auto& player : players) {
            std::fill(std::begin(player.buttons), std::end(player.buttons), -1);
            std::fill(std::begin(player.axes), std::end(player.axes), -1);
        }
    }

    static constexpr size_t kHeader = 32, kPlayer = 1 + 12 * 8 + 10 * 8;

    static bool Exists() { return fs::exists(KeyboardPath()); }

    static KeyboardFile Load() {
        KeyboardFile file;
        const std::string data = ReadText(KeyboardPath());
        if (data.size() < kHeader + 4 * kPlayer || data.compare(0, 4, "KBND") != 0 || data[4] != 3) return file;
        auto read32 = [&](size_t at) { int32_t v; std::memcpy(&v, data.data() + at, 4); return v; };
        auto read16 = [&](size_t at) { int16_t v; std::memcpy(&v, data.data() + at, 2); return v; };
        for (size_t p = 0; p < 4; ++p) {
            const size_t at = kHeader + p * kPlayer;
            file.players[p].on = data[at] != 0;
            for (size_t i = 0; i < 12; ++i) file.players[p].buttons[i] = read32(at + 1 + i * 8);
            for (size_t i = 0; i < 10; ++i) {
                file.players[p].axes[i] = read32(at + 1 + 96 + i * 8);
                file.players[p].influence[i] = read16(at + 1 + 96 + i * 8 + 6);
            }
        }
        return file;
    }

    void Save() const {
        std::string data(kHeader + 4 * kPlayer, '\0');
        std::memcpy(data.data(), "KBND", 4);
        data[4] = 3;
        auto write = [&](size_t at, const void* value, size_t size) { std::memcpy(data.data() + at, value, size); };
        for (size_t p = 0; p < 4; ++p) {
            const size_t at = kHeader + p * kPlayer;
            data[at] = players[p].on ? 1 : 0;
            for (size_t i = 0; i < 12; ++i) {
                write(at + 1 + i * 8, &players[p].buttons[i], 4);
                write(at + 1 + i * 8 + 4, &kButtonIds[i], 2);
            }
            for (size_t i = 0; i < 10; ++i) {
                const uint16_t direction = static_cast<uint16_t>(i);
                write(at + 1 + 96 + i * 8, &players[p].axes[i], 4);
                write(at + 1 + 96 + i * 8 + 4, &direction, 2);
                write(at + 1 + 96 + i * 8 + 6, &players[p].influence[i], 2);
            }
        }
        WriteText(KeyboardPath(), data);
    }

    void SetDefaults(Player& player) {
        player.on = true;
        std::copy(std::begin(kDefaultKeys), std::end(kDefaultKeys), player.buttons);
        std::copy(std::begin(kDefaultAxisKeys), std::end(kDefaultAxisKeys), player.axes);
    }
};

int ButtonIndex(const std::string& name) {
    for (int i = 0; i < 12; ++i) if (name == kButtonNames[i]) return i;
    return -1;
}

int StickIndex(const std::string& name) {
    for (int i = 0; i < 4; ++i) if (name == kStickNames[i]) return i;
    return -1;
}

int ToInt(const std::string& text, int fallback) {
    char* end = nullptr;
    const long value = std::strtol(text.c_str(), &end, 10);
    return end == text.c_str() ? fallback : static_cast<int>(value);
}

// The controller buttons are written in Config.toml by the names RecompLauncher shows ("A", "LB",
// "D-Pad Up"), which the game reads as well as its own ("south", "left_shoulder"): then RecompLauncher's
// Controls list shows them as they are on the controller. The page goes by the game's own names.
struct PadAlias {
    const char* name;  // the game's own
    const char* shown; // the one written
};
const PadAlias kPadAliases[] = {
    {"south", "A"},           {"east", "B"},           {"west", "X"},          {"north", "Y"},
    {"left_shoulder", "LB"},  {"right_shoulder", "RB"}, {"left_trigger", "LT"}, {"right_trigger", "RT"},
    {"left_stick", "LS"},     {"right_stick", "RS"},   {"back", "Back"},       {"start", "Start"},
    {"dpad_up", "D-Pad Up"},  {"dpad_down", "D-Pad Down"}, {"dpad_left", "D-Pad Left"}, {"dpad_right", "D-Pad Right"},
};

// "D-Pad Up" and "dpad_up" alike: lower case, letters and digits only.
std::string PadKey(const std::string& name) {
    std::string key;
    for (const char c : name) {
        if (std::isalnum(static_cast<unsigned char>(c))) key += static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    }
    return key;
}

// The name a controller button is written under.
std::string PadFileName(const std::string& name) {
    for (const auto& alias : kPadAliases) if (name == alias.name) return alias.shown;
    return name;
}

// The game's own name for one written in Config.toml: RecompLauncher's, a PlayStation one ("Cross"),
// or already the game's.
std::string PadOwnName(const std::string& written) {
    static const std::pair<const char*, const char*> kPlayStation[] = {
        {"cross", "south"}, {"circle", "east"}, {"square", "west"}, {"triangle", "north"}, {"l1", "left_shoulder"},
        {"r1", "right_shoulder"}, {"l2", "left_trigger"}, {"r2", "right_trigger"}, {"l3", "left_stick"},
        {"r3", "right_stick"}, {"select", "back"}, {"share", "back"}, {"view", "back"}, {"create", "back"},
        {"options", "start"}, {"menu", "start"}};
    const std::string key = PadKey(written);
    for (const auto& alias : kPadAliases) if (key == PadKey(alias.shown) || key == PadKey(alias.name)) return alias.name;
    for (const auto& [ps, name] : kPlayStation) if (key == ps) return name;
    return written;
}

// A [controller] line is "name" or "name,second name"; a name may end in "@threshold".
std::string PadPrimary(const std::string& value) {
    std::string name = ConfigFile::Strip(value.substr(0, value.find(',')));
    return PadOwnName(Trim(name.substr(0, name.find('@'))));
}

// What the page shows for the controller button of game button i.
std::string PadShown(const ConfigFile& config, int i) {
    std::string name = PadPrimary(config.Get("controller", kButtonNames[i]).value_or(kDefaultPad[i]));
    // L and R left alone follow the triggers.
    if (name == "unmapped" && i == 6) return "left_trigger";
    if (name == "unmapped" && i == 7) return "right_trigger";
    return name;
}

std::string ControlsJson(const ConfigFile& config) {
    const KeyboardFile keyboard = KeyboardFile::Load();
    const auto& player = keyboard.players[0];
    std::ostringstream json;
    json << "{\"keyboard\":" << (player.on ? "true" : "false") << ",\"keys\":{";
    for (int i = 0; i < 12; ++i) json << (i ? "," : "") << "\"" << kButtonNames[i] << "\":" << player.buttons[i];
    for (int i = 0; i < 4; ++i) json << ",\"" << kStickNames[i] << "\":" << player.axes[i];
    json << "},\"pad\":{";
    for (int i = 0; i < 12; ++i) json << (i ? "," : "") << "\"" << kButtonNames[i] << "\":" << JsonString(PadShown(config, i));
    const int fastKey = ToInt(config.Get("speed", "fast_forward_key").value_or("43"), kDefaultFastForwardKey);
    json << "},\"fastForwardKey\":" << fastKey
         << ",\"fastForwardButton\":" << JsonString(PadPrimary(config.Get("speed", "fast_forward_button").value_or("disabled")));
    json << ",\"modControls\":{\"keys\":{";
    for (size_t i = 0; i < std::size(kModControls); ++i) {
        const auto& control = kModControls[i];
        const int key = ToInt(config.Get("mods", ModKeyLine(control)).value_or(std::to_string(control.key)), control.key);
        json << (i ? "," : "") << "\"" << control.page << "\":" << key;
    }
    json << "},\"pad\":{";
    for (size_t i = 0; i < std::size(kModControls); ++i) {
        const auto& control = kModControls[i];
        json << (i ? "," : "") << "\"" << control.page << "\":"
             << JsonString(PadPrimary(config.Get("mods", ModButtonLine(control)).value_or(control.button)));
    }
    json << "}}}";
    return json.str();
}

// A key for a button, a stick direction, fast-forward or a mod's own control. The keyboard turns on with
// a button's or a stick direction's.
void SetKey(const std::string& action, int32_t key) {
    if (const ModControl* control = FindModControl(action)) {
        ConfigFile config = ConfigFile::Load();
        config.Set("mods", ModKeyLine(*control), std::to_string(key));
        config.Save();
        return;
    }
    if (action == "fastForward") {
        ConfigFile config = ConfigFile::Load();
        config.Set("speed", "fast_forward_key", std::to_string(key));
        config.Save();
        return;
    }
    KeyboardFile keyboard = KeyboardFile::Load();
    auto& player = keyboard.players[0];
    if (const int i = ButtonIndex(action); i >= 0) {
        player.buttons[i] = key;
        // Nunchuk Z and C also follow the analog triggers, so those move with them.
        if (i == 6) player.axes[kAxisTriggerL] = key;
        if (i == 7) player.axes[kAxisTriggerR] = key;
    } else if (const int i = StickIndex(action); i >= 0) {
        player.axes[i] = key;
    } else {
        return;
    }
    player.on = true;
    keyboard.Save();
}

// A controller button ("south", "left_trigger"...) for a button, fast-forward or a mod's own control. A
// second button someone wrote by hand in Config.toml stays.
void SetPad(const std::string& action, const std::string& value) {
    ConfigFile config = ConfigFile::Load();
    if (const ModControl* control = FindModControl(action)) {
        config.Set("mods", ModButtonLine(*control), "\"" + PadFileName(value) + "\"");
    } else if (action == "fastForward") {
        config.Set("speed", "fast_forward_button", "\"" + PadFileName(value) + "\"");
    } else if (const int i = ButtonIndex(action); i >= 0) {
        const std::string old = config.Get("controller", kButtonNames[i]).value_or("");
        const auto comma = old.find(',');
        config.Set("controller", kButtonNames[i], "\"" + PadFileName(value) + (comma == std::string::npos ? "" : old.substr(comma)) + "\"");
    } else {
        return;
    }
    config.Save();
}

void SetKeyboardOn(bool on) {
    KeyboardFile keyboard = KeyboardFile::Load();
    auto& player = keyboard.players[0];
    const bool noKeys = std::all_of(std::begin(player.buttons), std::end(player.buttons), [](int32_t k) { return k == -1; });
    if (on && noKeys) keyboard.SetDefaults(player);
    player.on = on;
    keyboard.Save();
}

void ResetControls() {
    KeyboardFile keyboard = KeyboardFile::Load();
    keyboard.SetDefaults(keyboard.players[0]);
    keyboard.Save();
    ConfigFile config = ConfigFile::Load();
    for (int i = 0; i < 12; ++i) config.Set("controller", kButtonNames[i], "\"" + PadFileName(kDefaultPad[i]) + "\"");
    config.Set("speed", "fast_forward_key", std::to_string(kDefaultFastForwardKey));
    config.Set("speed", "fast_forward_button", "\"disabled\"");
    for (const auto& control : kModControls) {
        config.Set("mods", ModKeyLine(control), std::to_string(control.key));
        config.Set("mods", ModButtonLine(control), std::string("\"") + control.button + "\"");
    }
    config.Save();
}

// The game's mods (runtime/src/hle/game_mods in WiiCompiled's patch): each is a line in [mods] of
// Config.toml, off unless it says true. Some have a setting, a number in a line of its own in [mods]:
// the speed mods' percentage (from 100, the original game, to 500) and how many times the affection
// and tool skill cheats raise it (2, 3, 4, 8, 16 or 64). The page has their names, descriptions and limits.
const char* const kMods[] = {"romance_any_gender",   "no_button_prompts",
                              "fast_area_change",     "skip_startup_logos",
                              "faster_actions",       "faster_walking",         "free_camera",
                              "second_screen_menu",   "save_state_buttons",
                              "cheat_infinite_stamina", "cheat_infinite_money", "cheat_infinite_lumber",
                              "cheat_infinite_stone", "cheat_infinite_feed", "cheat_stop_time",
                              "cheat_villager_affection", "cheat_animal_affection", "cheat_breed_any",
                              "cheat_no_aging",       "cheat_grow_overnight",   "cheat_short_pregnancy",
                              "cheat_never_sleepy",   "cheat_never_fatigued",   "cheat_quick_tool_skill",
                              "cheat_never_mad_livestock", "cheat_no_weeds",    "cheat_shining_crops",
                              "cheat_items_stay_99"};
const char* const kModSettings[] = {"faster_actions_percent", "faster_walking_percent",
                                    "cheat_villager_affection_times", "cheat_animal_affection_times",
                                    "cheat_quick_tool_skill_times"};

// Whether a number may go in a setting's line (see kModSettings).
bool ModSettingAllowed(const std::string& name, int value) {
    if (name == "faster_actions_percent" || name == "faster_walking_percent") {
        return value >= 100 && value <= 500;
    }
    return value == 2 || value == 3 || value == 4 || value == 8 || value == 16 || value == 64;
}
// Settings that are a yes or no, in a line of their own in [mods] (true or false); the page knows
// what each is while its line is missing.
// ultra_fast_area_change is the setting of fast_area_change: with it on Yes, the old music stops at once.
const char* const kModYesNo[] = {"free_camera_talk", "ultra_fast_area_change"};
// "no_place_sign" was a mod of its own until 0.2.8 and is now part of "fast_area_change": its line,
// when it says true, still turns that one on, and goes away when the player switches it.
constexpr const char* kOldNoPlaceSign = "no_place_sign";

bool ModOn(const ConfigFile& config, const std::string& name) {
    const auto on = [&](const char* key) { return config.Get("mods", key).value_or("false") != "false"; };
    return on(name.c_str()) || (name == "fast_area_change" && on(kOldNoPlaceSign));
}

template <size_t N>
bool OneOf(const char* const (&list)[N], const std::string& name) {
    return std::find_if(std::begin(list), std::end(list), [&](const char* item) { return name == item; }) != std::end(list);
}

// A whole number of at most three digits: what a setting's line may hold.
bool IsPercent(const std::string& text) {
    return !text.empty() && text.size() <= 3 &&
           std::all_of(text.begin(), text.end(), [](char c) { return std::isdigit(static_cast<unsigned char>(c)); });
}

std::string Field(const std::map<std::string, std::string>& message, const char* key) {
    const auto found = message.find(key);
    return found == message.end() ? std::string() : found->second;
}

} // namespace

// ---------------------------------------------------------------------------------------------
// The first time.

void WriteFirstConfig() {
    if (fs::exists(ConfigPath())) return;
    ConfigFile config;
    for (const auto& option : kOptions) {
        const std::string value = option.kind == Option::Text ? std::string("\"") + option.fallback + "\"" : option.fallback;
        config.Set(option.section, option.key, value);
    }
    config.Set("launcher", "language", "\"en\"");
    // A new install has nothing new to show: the notes of a version show after updating to it.
    const std::string version = BareVersion();
    if (IsVersion(version)) config.Set("launcher", "notes_seen", "\"" + version + "\"");
    config.Save();
}

void WriteFirstKeyboard() {
    if (KeyboardFile::Exists()) return;
    KeyboardFile file;
    file.SetDefaults(file.players[0]);
    file.Save();
}

// ---------------------------------------------------------------------------------------------
// What the page shows.

bool HasDisc() {
    if (fs::exists(DiscFile()) && !Trim(ReadText(DiscFile())).empty()) return true;
    return fs::exists(Root() / "Disc" / "sys" / "main.dol") || fs::exists(Root() / "Disc" / "DATA" / "sys" / "main.dol");
}

// The game ID of the disc (sys/boot.bin: RBIEE9 for the USA release, RBIP99 for the European one),
// once it is extracted or is a folder; empty before.
std::string DiscId() {
    std::vector<fs::path> roots;
    const std::string chosen = Trim(ReadText(DiscFile()));
    if (!chosen.empty()) {
        roots.push_back(fs::u8path(chosen));
        roots.push_back(fs::u8path(chosen) / "DATA");
    }
    roots.push_back(Root() / "Disc" / "DATA");
    roots.push_back(Root() / "Disc");
    for (const fs::path& root : roots) {
        std::error_code error;
        if (!fs::is_regular_file(root / "sys" / "boot.bin", error)) continue;
        std::ifstream boot(root / "sys" / "boot.bin", std::ios::binary);
        std::array<char, 6> id{};
        if (boot.read(id.data(), id.size())) return std::string(id.data(), id.size());
    }
    return {};
}

std::string StateJson(const char* status, int controllers, bool secondScreen) {
    const ConfigFile config = ConfigFile::Load();
    std::ostringstream json;
    const std::string discId = HasDisc() ? DiscId() : "";
    json << "{\"type\":\"state\",\"status\":\"" << status << "\",\"hasDisc\":" << (HasDisc() ? "true" : "false")
         << ",\"discId\":" << JsonString(discId.empty() ? "—" : discId) << ",\"controllers\":" << controllers;
    const std::string version = Trim(ReadText(Root() / "version.txt"));
    json << ",\"version\":" << JsonString(version.empty() ? "dev" : version);
    // The version this program was built as (launcher/build.ps1, build.sh and the Android build pass
    // it from VERSION). When it is not version.txt's, an update put the new page in place but not
    // this program, and the page offers to finish it.
    json << ",\"launcherVersion\":" << JsonString(LAUNCHER_VERSION);
    json << ",\"recompLauncher\":" << (g_startedByRecompLauncher ? "true" : "false");
    // After an update (the version whose notes were last shown is another one), the page shows this
    // version's notes once.
    const std::string bare = BareVersion();
    const std::string seen = config.Get("launcher", "notes_seen").value_or("");
    if (IsVersion(bare) && seen != bare) json << ",\"whatsNewFor\":" << JsonString(bare);
    json << ",\"uiLanguage\":" << JsonString(config.Get("launcher", "language").value_or("en"));
    // Save states, and so their controls and mod, are in the game on every platform.
    json << ",\"saveStates\":true";
    json << ",\"secondScreen\":" << (secondScreen ? "true" : "false");
    // The system the game runs on: the graphics APIs the page offers are its own (runtime_config.h,
    // IsSupportedGraphicsApi): Direct3D 12 and Vulkan on Windows, Vulkan on Linux, Metal on macOS,
    // Vulkan and OpenGL ES on Android.
#if defined(__ANDROID__)
    json << ",\"system\":\"android\"";
#elif defined(_WIN32)
    json << ",\"system\":\"windows\"";
#elif defined(__APPLE__)
    json << ",\"system\":\"macos\"";
#else
    json << ",\"system\":\"linux\"";
#endif
    json << ",\"options\":{";
    bool first = true;
    for (const auto& option : kOptions) {
        json << (first ? "" : ",") << "\"" << option.page << "\":" << PageValue(option, config);
        first = false;
    }
    json << "},\"controls\":" << ControlsJson(config) << ",\"mods\":{";
    for (size_t i = 0; i < std::size(kMods); ++i) {
        json << (i ? "," : "") << "\"" << kMods[i] << "\":" << (ModOn(config, kMods[i]) ? "true" : "false");
    }
    json << "},\"modSettings\":{";
    for (size_t i = 0; i < std::size(kModSettings); ++i) {
        const std::string value = config.Get("mods", kModSettings[i]).value_or("");
        json << (i ? "," : "") << "\"" << kModSettings[i] << "\":" << (IsPercent(value) ? value : "null");
    }
    for (const char* key : kModYesNo) {
        const std::string value = config.Get("mods", key).value_or("");
        json << ",\"" << key << "\":" << (value == "true" ? "true" : value == "false" ? "false" : "null");
    }
    json << "},\"packs\":[";
    first = true;
    for (const auto& [name, on] : TexturePacks()) {
        json << (first ? "" : ",") << "{\"name\":" << JsonString(name) << ",\"on\":" << (on ? "true" : "false") << "}";
        first = false;
    }
    json << "]}";
    return json.str();
}

std::string ProgressJson(int stage, double fraction) {
    std::ostringstream json;
    json << "{\"type\":\"progress\",\"stage\":" << stage << ",\"fraction\":" << fraction << "}";
    return json.str();
}

std::string FinishedJson(bool ok, bool cancelled, const std::string& error) {
    return std::string("{\"type\":\"finished\",\"ok\":") + (ok ? "true" : "false") + ",\"cancelled\":" +
           (cancelled ? "true" : "false") + ",\"error\":" + JsonString(ok ? "" : error) + "}";
}

std::string UpdateJson(double fraction, const std::string& error) {
    std::ostringstream json;
    json << "{\"type\":\"update\",\"fraction\":" << fraction << ",\"error\":" << JsonString(error) << "}";
    return json.str();
}

std::string ToastJson(const char* key) { return std::string("{\"type\":\"toast\",\"key\":\"") + key + "\"}"; }

std::string PackProgressJson(double fraction) {
    std::ostringstream json;
    json << "{\"type\":\"packProgress\",\"fraction\":" << fraction << "}";
    return json.str();
}

fs::path TextureFolder(const std::string& which) {
    fs::path folder;
    if (which == "hd") folder = UserData() / "texture_replacements";
    else if (which == "saved") folder = UserData() / "Cache" / "texture_dumps";
    else return {};
    std::error_code error;
    fs::create_directories(folder, error);
    return error ? fs::path() : folder;
}

std::string KnownPage(const std::string& name) {
    // A full texture pack for the game, made by its author for Dolphin and this port.
    if (name == "pack4k") return "https://gamebanana.com/mods/760608";
    return {};
}

// ---------------------------------------------------------------------------------------------
// HD texture packs: each one a folder in texture_replacements (on) or in texture_packs_off (off,
// where the game does not look).

namespace {

// Names go to the page as UTF-8 (C++17: u8string is a std::string).
std::string PathToUtf8(const fs::path& path) { return path.u8string(); }
fs::path Utf8ToPath(const std::string& text) { return fs::u8path(text); }

fs::path PacksOn() { return UserData() / "texture_replacements"; }
fs::path PacksOff() { return UserData() / "texture_packs_off"; }

// A pack's name as the page sends it: one folder name, nothing that leads out of it.
bool IsPackName(const std::string& name) {
    return !name.empty() && name != "." && name != ".." && name.find_first_of("/\\:") == std::string::npos;
}

}  // namespace

std::vector<std::pair<std::string, bool>> TexturePacks() {
    std::vector<std::pair<std::string, bool>> packs;
    for (const bool on : {true, false}) {
        std::error_code error;
        for (const auto& entry : fs::directory_iterator(on ? PacksOn() : PacksOff(), error)) {
            if (entry.is_directory(error)) packs.emplace_back(PathToUtf8(entry.path().filename()), on);
        }
    }
    std::sort(packs.begin(), packs.end());
    return packs;
}

bool SetTexturePackOn(const std::string& name, bool on) {
    if (!IsPackName(name)) return false;
    const fs::path from = (on ? PacksOff() : PacksOn()) / Utf8ToPath(name);
    const fs::path to = (on ? PacksOn() : PacksOff()) / Utf8ToPath(name);
    std::error_code error;
    if (!fs::is_directory(from, error) || fs::exists(to, error)) return false;
    fs::create_directories(to.parent_path(), error);
    fs::rename(from, to, error);
    return !error;
}

fs::path NewTexturePackFolder(const fs::path& archive) {
    const std::string stem = PathToUtf8(archive.stem());
    const std::string name = IsPackName(stem) ? stem : "pack";
    std::error_code error;
    fs::create_directories(PacksOn(), error);
    for (int n = 1;; ++n) {
        const std::string candidate = n == 1 ? name : name + " (" + std::to_string(n) + ")";
        const fs::path on = PacksOn() / Utf8ToPath(candidate), off = PacksOff() / Utf8ToPath(candidate);
        if (!fs::exists(on, error) && !fs::exists(off, error)) return on;
    }
}

bool FinishTexturePack(const fs::path& folder) {
    std::error_code error;
    bool found = false;
    for (fs::recursive_directory_iterator it(folder, error), end; !error && it != end; it.increment(error)) {
        const std::string file = PathToUtf8(it->path().filename());
        if (file.rfind("tex1_", 0) == 0) { found = true; break; }
    }
    if (!found) {
        fs::remove_all(folder, error);
        return false;
    }
    // Installed: HD textures on, so it shows the next time the game starts.
    ConfigFile config = ConfigFile::Load();
    config.Set("video", "texture_replacements", "true");
    config.Save();
    return true;
}

fs::path NewestLog() {
    fs::path newest;
    fs::file_time_type newestTime{};
    std::error_code error;
    for (const auto& entry : fs::directory_iterator(UserData() / "Logs", error)) {
        const fs::path log = entry.path() / "console.log";
        if (!fs::exists(log, error)) continue;
        const auto time = fs::last_write_time(log, error);
        if (newest.empty() || time > newestTime) { newest = log; newestTime = time; }
    }
    return newest;
}

// ---------------------------------------------------------------------------------------------
// The page's settings messages.

bool HandleSettingsMessage(const std::map<std::string, std::string>& message, bool& sendState) {
    const std::string cmd = Field(message, "cmd");
    sendState = true;
    if (cmd == "setOption") {
        sendState = false;
        for (const auto& option : kOptions) {
            if (Field(message, "key") != option.page) continue;
            ConfigFile config = ConfigFile::Load();
            config.Set(option.section, option.key, ConfigValue(option, Field(message, "value")));
            config.Save();
        }
    } else if (cmd == "setPack") {
        // An HD texture pack on or off; the page then gets the packs as they are now.
        SetTexturePackOn(Field(message, "name"), Field(message, "value") == "true");
    } else if (cmd == "setKey") {
        const std::string scancode = Field(message, "scancode");
        if (!scancode.empty()) SetKey(Field(message, "action"), ToInt(scancode, -1));
    } else if (cmd == "setPad") {
        // Only the names the game knows: letters, digits and "_".
        const std::string value = Field(message, "value");
        if (!value.empty() && std::all_of(value.begin(), value.end(), [](char c) { return std::isalnum(static_cast<unsigned char>(c)) || c == '_'; }))
            SetPad(Field(message, "action"), value);
    } else if (cmd == "setKeyboard") {
        SetKeyboardOn(Field(message, "value") == "true");
    } else if (cmd == "setMod") {
        const std::string name = Field(message, "name");
        if (OneOf(kMods, name)) {
            ConfigFile config = ConfigFile::Load();
            const bool on = Field(message, "value") == "true";
            config.Set("mods", name, on ? "true" : "false");
            if (name == "fast_area_change") config.Remove("mods", kOldNoPlaceSign);
            config.Save();
        }
    } else if (cmd == "setModSetting") {
        // A mod's number (ModSettingAllowed), or a yes or no.
        const std::string name = Field(message, "name");
        const std::string value = Field(message, "value");
        if (OneOf(kModSettings, name) && IsPercent(value) && ModSettingAllowed(name, std::stoi(value))) {
            ConfigFile config = ConfigFile::Load();
            config.Set("mods", name, value);
            config.Save();
        } else if (OneOf(kModYesNo, name) && (value == "true" || value == "false")) {
            ConfigFile config = ConfigFile::Load();
            config.Set("mods", name, value);
            config.Save();
        }
    } else if (cmd == "resetControls") {
        ResetControls();
    } else if (cmd == "seenWhatsNew") {
        // The page closed the new version's notes: they do not show again.
        sendState = false;
        const std::string version = Field(message, "version");
        if (IsVersion(version)) {
            ConfigFile config = ConfigFile::Load();
            config.Set("launcher", "notes_seen", "\"" + version + "\"");
            config.Save();
        }
    } else if (cmd == "setUiLanguage") {
        sendState = false;
        ConfigFile config = ConfigFile::Load();
        config.Set("launcher", "language", Field(message, "value") == "es" ? "\"es\"" : "\"en\"");
        config.Save();
    } else {
        sendState = false;
        return false;
    }
    return true;
}

// ---------------------------------------------------------------------------------------------
// The preparation, line by line.

void ReadProgressLine(const std::string& line, int& stage, double& fraction) {
    auto has = [&](const char* text) { return line.find(text) != std::string::npos; };
    if (has("== Extracting")) { stage = 0; fraction = 0; }
    else if (has("== Translating") || has("== The translation is current")) { stage = 1; fraction = has("current") ? 1 : 0; }
    else if (has("== Configuring")) { stage = 2; fraction = 0; }
    else if (has("== Compiling")) { stage = 2; fraction = 0.02; }
    else if (has("== Copying")) { stage = 2; fraction = 0.98; }
    else if (stage == 2 && line.size() > 3 && line[0] == '[') {
        // Ninja: "[123/4567] Building CXX object ...".
        unsigned done = 0, total = 0;
        if (std::sscanf(line.c_str(), "[%u/%u]", &done, &total) == 2 && total) fraction = std::min(0.97, 0.02 + 0.95 * done / total);
    } else if (stage == 0) {
        // nodtool shows how far the extraction is as a percentage.
        const auto percent = line.rfind('%');
        if (percent != std::string::npos && percent > 0) {
            size_t begin = percent;
            while (begin > 0 && (std::isdigit(static_cast<unsigned char>(line[begin - 1])) || line[begin - 1] == '.')) --begin;
            if (begin < percent) fraction = std::min(1.0, std::atof(line.substr(begin, percent - begin).c_str()) / 100.0);
        }
    }
}

bool ShowsRealWork(const std::string& line) {
    return line.find("== Extracting") != std::string::npos || line.find("== Translating") != std::string::npos ||
           line.find("== Configuring") != std::string::npos ||
           (line.size() > 1 && line[0] == '[' && line.find('/') != std::string::npos);
}

} // namespace LauncherCore
