# Harvest Moon: Animal Parade – native PC port

[Español](README.es.md)

<a href="https://recomplauncher.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://recomplauncher.com/assets/press/launcher/badge-light.svg"><img alt="Get it on RecompLauncher" src="https://recomplauncher.com/assets/press/launcher/badge-dark.svg" height="48"></picture></a>

A native PC port of *Harvest Moon: Animal Parade* (Wii) by static recompilation: the game's
PowerPC code is translated to C++ and compiled for your computer, and the Wii it expects is
provided by [WiiCompiled](https://github.com/patchzyy/wiicompiled)'s runtime. There is no emulator.
It follows the same path as the *Magical Melody* recompilation
([HMMMGC](https://github.com/RodoLy/hmmmgc)).

**This repository contains no game data.** You need your own disc of `Harvest Moon: Animal
Parade`, revision 1, either release:

| Release | ID | `sys/main.dol` SHA-1 |
|---|---|---|
| USA | `RBIEE9` | `6ca574d26858941bfd1404b0293ef84bd821ddd0` |
| Europe | `RBIP99` | `fe356493d328ce184db47883f33c4719af2dd023` |

The package builds the game for the disc you choose.

> [!WARNING]
> **Experimental.** This port is still in an early stage. Graphical glitches can happen, above
> all with the free camera and the wide picture, and some scenes have not been tried yet. If
> something looks wrong or the game stops, please
> [open an issue](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues) with a
> screenshot and the newest folder in `UserData/Logs`.

![The farm with the wide picture](docs/images/wide-picture.jpg)

## What this port adds

Out of the box the game looks and plays as it did on the Wii: 4:3 picture, 30 frames per
second, English. Everything below except fast loading is a choice in the launcher or in the
**F10** menu inside the game.

| | |
|---|---|
| **Native on Windows x64 and Windows on ARM** | Two packages: x86-64, and ARM64 for Snapdragon X laptops, so the game runs natively instead of through x86-64 emulation. |
| **Linux, macOS and Android** | Packages for Linux (x86-64 and ARM64, which includes a Nintendo Switch with switchroot Linux) and Macs with Apple Silicon, and an Android app (a phone, a tablet, or a Switch with switchroot Android) with an on-screen Classic Controller. Early work: see below. |
| **Wide picture** | *F10 > Graphics > Picture > Wide* fills a widescreen window: the 3D cameras see more at the sides, with all of the scenery there, and the menus and text keep their shape in the middle. The field's clock and money go to the sides of the window. |
| **Frame interpolation** | The game runs at 30 FPS; *F10 > Graphics > Frame interpolation* shows it at 60, 120 or 180 FPS (50, 100 or 150 with the European disc at 50 Hz) by inserting frames in between. The game's own speed does not change. For 120 and 180 the screen has to go at that many Hz: the setting says so when yours does not. |
| **Save states** | *F10 > Save states* keeps 3 snapshots of the whole running game; **F5** saves to the chosen slot, **F7** loads it and **F6** picks the next slot; with the *Save states on the controller* mod, holding Back (Select, Create, −) and pressing RB, LB or the D-pad's right does the same. Keys and buttons can be changed in the launcher's Controls tab or in F10. They are kept on disk (SaveStates in the user data folder), so they are still there after closing the game; F10 shows when each one was saved and can delete it. A state only loads in the same version of the game that saved it. Loading one marks RecompLauncher achievements as Casual. |
| **Up to 4K** | *Resolution* in the launcher (or *F10 > Graphics*) draws the game at 720p, 960p, 1080p, 1440p, 4K or the window's own size instead of the Wii's 480p. 4K asks a lot of the graphics card. |
| **Anti-aliasing** | *Anti-aliasing (MSAA)* in the launcher (or *F10 > Graphics*) smooths the jagged edges of the models with 4x MSAA, the only count WebGPU allows besides off. It applies when the game starts, and asks more of the graphics card at high resolutions. |
| **HD textures** | Texture packs made for Dolphin take the place of the game's own textures: in the launcher's Options, **Install a texture pack…** and choose the pack's `.zip` or `.7z`. On Android, long-press the app's icon > **HD textures**. It can also be done by hand, and you can save the game's textures to make a pack. [See below](#hd-textures). |
| **Fast loading** | Always on: the change of area (the fade to black, the loading and the place sign) runs up to eight times faster, as fast as the PC allows, and so do the other black screens. While the screen is black the 3D world behind it is not drawn, so even a slow PC gets through it quickly. Holding **Tab** (or any key or controller button you choose) fast-forwards everything (off by default; turn it on in the launcher or F10). |
| **Free camera** | A mod, off by default (launcher > Mods): outdoors the right stick turns the camera all the way around the player and tilts it, R3 puts it back. [See below](#free-camera). |
| **Dual screen (AYN Thor)** | Only on an Android device with two screens, such as the AYN Thor: a mod, off by default (launcher > Mods), that keeps the game's rucksack menu and its map open on the lower screen, by touch, while you keep playing. For now only with the US disc. [See below](#dual-screen-ayn-thor). |
| **Romance for everyone** | A mod: any of the twenty marriage candidates, the Harvest Goddess and the Harvest King included, can be courted and married whatever the player's sex. [See below](#romance-for-everyone). |
| **Quality of life** | Mods for almost instant area changes, with no fades to black or area sign ([see below](#shorter-loading-screens)), no button prompts on the field ([see below](#a-cleaner-screen)), no startup logos (straight to the title screen) and for faster walking (×1.25 to ×5, R or LB switches it while playing) and faster actions, fishing included (×1.25 to ×5). See [docs/MODS.md](docs/MODS.md). |
| **Cheats** | Infinite stamina, money, lumber, stone and feed, and stop time, in the launcher and in F10 (see the questions below). |
| **Achievements** | Recomp Achievements, when the game is started from [RecompLauncher](https://recomplauncher.com). [See below](#achievements). |
| **Six languages** | US and British English, Spanish, French, German and Italian, from either disc (see below). |
| **Direct3D 12 or Vulkan** | *F10 > Graphics > Graphics API*. *Automatic* picks Direct3D 12. |
| **No Wii Remote needed** | An emulated Wii Remote with Nunchuk driven by any connected controller (Xbox, PlayStation and others) or the keyboard; the mouse is the pointer. A real Wii Remote can be paired instead. |
| **Second player** | As on the Wii: somebody else rubs people and animals with a red heart, "2P", and they like your character a little more. On the Wii that took a second Wii Remote; here the mouse, a finger or a second controller moves it. Choose who in the launcher's Controls tab or in *F10 > Controller settings* (nobody at first). [How it works](docs/SECOND_PLAYER.md). |

| Original (4:3) | Wide |
|---|---|
| ![Original picture](docs/images/original-picture.jpg) | ![Wide picture](docs/images/wide-picture.jpg) |

![Town Hall](docs/images/town.jpg)

## Dual screen: AYN Thor

On an Android handheld with two screens, such as the AYN Thor, the game's rucksack menu and its map can
stay open on the lower screen while you keep walking and playing on the main one. The game does not
pause, and everything on the lower screen works with a finger.

| Hold an item | The map, always at hand |
|---|---|
| ![The character holding a cup of tea on the main screen; below, the rucksack with the tea "In hand"](docs/images/dual-screen-hold.jpg) | ![Walking on the farm; below, the map of the whole region with + and - buttons](docs/images/dual-screen-map.jpg) |
| **Throw away only part of a stack** | **Follow a friend** |
| ![The question "Throw away Herbal Tea?" on the lower screen, with a bar left at 5 of 11](docs/images/dual-screen-throw-away.jpg) | ![The list of friends on the lower screen; on the main one, the compass says where Candace is](docs/images/dual-screen-friends.jpg) |

To turn it on, open the launcher's **Mods** tab and choose **Second screen**, or do it in **F10 > Mods**
while you play. It is off by default, and only devices with a second screen have it. For now it works
only with the US disc. Everything it does:
[docs/MODS.md](docs/MODS.md#second-screen-second_screen_menu).

## Shorter loading screens

On the Wii every change of area takes a while: the screen fades to black, the next area loads,
and then a sign with a picture of the place and its name fades in, stays and fades out before you
can move again. In this port the fade and the loading run up to eight times faster, always. And
the **Faster area changes** mod (launcher > Mods, off by default) makes a change of area almost
instant: no fades, faster loading behind the black, and no sign, so the new area appears as soon as
it has loaded. Its **Ultra-fast** setting goes a little further, about 0.2 s less each time, by
cutting the old music instead of letting it fade out.

| The sign the mod takes away |
|---|
| ![The area sign: a picture of Memoria Farm and its name](docs/images/area-sign.jpg) |

## A cleaner screen

While you walk around, the top right corner of the screen says what two buttons do: **1**, Help,
always, and **A** with the action at hand (Check, Dismount...). The **No button prompts on the
field** mod (launcher > Mods, off by default) takes them away for a cleaner screen; the buttons do
the same as always. The menus keep their button guides, and so do the photo camera and placing
furniture.

| With the prompts (the original game) | With the mod |
|---|---|
| ![1 Help and A Check in the top right corner](docs/images/button-prompts-on.jpg) | ![The same room without them](docs/images/button-prompts-off.jpg) |

## Free camera

On the Wii the camera outdoors follows the player from one fixed angle. With the **Free camera**
mod (off by default: turn it on in the launcher's **Mods** tab) the right stick, or **J L I K** on
the keyboard, turns it all the way around the player and tilts it from near the ground to high
above, and **R3** (or **U**) puts it back where the game had it. It stops in front of walls, looks
over fences, and in talks the game's own camera shows. Its keys and buttons are chosen in the
launcher's Controls tab. How it works: [docs/FREE_CAMERA.md](docs/FREE_CAMERA.md).

| The game's camera | Free camera |
|---|---|
| ![The game's own camera on the farm](docs/images/free-camera-off.jpg) | ![The free camera low over the cliffs](docs/images/free-camera-cliffs.jpg) |
| ![The free camera turned to the sea](docs/images/free-camera-sea.jpg) | ![The free camera turned to the barn and the windmill](docs/images/free-camera-barn.jpg) |

It is the newest part of the port: expect a glitch now and then (the camera comes in close by
the sea, where the game has an invisible wall).

## Romance for everyone

With the **Romance for everyone** mod (launcher > Mods) any of the twenty marriage candidates,
the Harvest Goddess, the Witch Princess, the Harvest King and the Wizard among them, can be
courted and married whether the player is a man or a woman. Their heart events, the confession
and the proposal play as in the game; the lines that spoke of a husband or a wife fit the couple,
the wedding photo stands two brides or two grooms side by side, and the children come by
adoption: a baby from the Harvest Goddess. Details: [docs/MODS.md](docs/MODS.md).

| | |
|---|---|
| ![Two brides at the altar](docs/images/romance-altar.jpg) | ![The wedding photo with two brides and the whole town](docs/images/romance-wedding-photo.jpg) |
| ![Marrying the Harvest Goddess](docs/images/romance-harvest-goddess.jpg) | ![Married to the Harvest King: "I asked the Harvest Goddess for a baby for us two."](docs/images/romance-adoption.jpg) |
| ![The Harvest King with the baby: "Now we have two children. That which happens twice cannot be called a miracle."](docs/images/romance-adoption-king.jpg) | |

### Languages

Both discs carry the game's text in six languages: `files/msglang/`, `talk_la/`, `event_la/`,
`param_la/` and `cg_la/` each have `eng`, `bri` (British English), `spa`, `fre`, `ger` and `ita`
folders. The European disc has the newer European text. The US game never uses the other
languages, because its function that picks the language (0x8010FF04) always answers English.
The port answers that function (0x8010FF64 in the European game), and the Wii's own
`SCGetLanguage`, with the language you choose in the launcher (*Language*) or in
*F10 > Graphics > Language*. In F10, restart the game after changing it.

Known issue: with the US disc, in any language other than English the title screen shows the
Japanese logo. The European disc has the same logo files; whether its game shows another logo
has not been tried yet.

### The European release

The European game is made for 50 Hz TVs: it runs at 25 frames a second, as on a European Wii,
and the port gives it that video mode. Frame interpolation then shows 50, 100 or 150 frames a
second. Its saves are separate from the US game's (`UserData/NAND/title/00010000/52424950`).

## HD textures

Texture packs made for Dolphin for this game (files named `tex1_…`, `.png` or `.dds`) take the
place of the game's own textures. They show the next time the game starts.

One that changes every texture of the game: [Faithful 4K Texture Pack](https://gamebanana.com/mods/760608),
by Berny23.

**With the launcher (the easy way).** Options > HD textures > **Install a texture pack…**, and
choose the pack's `.zip` or `.7z` as you downloaded it. The launcher unpacks it into
`UserData/texture_replacements/<the pack's name>` and turns **HD textures** on. Each pack
installed shows up under it: Enter or ◀ ▶ turn it on and off (off, it waits in
`UserData/texture_packs_off`).

**By hand.**

1. Unpack the pack you downloaded (on Windows, right-click > Extract All; a `.7z` needs 7-Zip).
2. Open the folder `UserData/texture_replacements` in the game's folder (the launcher's **Open the
   HD textures folder** opens it; make it if it is not there).
3. Copy the pack's folder into it, as it comes: the folders inside it do not matter, the game
   looks through all of them for the `tex1_…` files.
4. Turn on **HD textures** (launcher > Options, or in RecompLauncher), or write
   `texture_replacements = true` under `[video]` in `UserData/Config.toml`.

To take a pack out, move or delete its folder.

**With RecompLauncher.** It has the **HD textures** setting and an **Open the HD textures folder**
button: copy the pack there by hand as above. (The game's launcher, `Launcher.exe` in the game's
folder, can install it from the `.zip` instead; both use the same `UserData`.)

**On Android.** Long-press the app's icon and choose **HD textures**. There, **Choose a pack's
.zip** (as you downloaded it) or **Choose a pack's folder** (if it is unpacked; a `.7z` has to be
unpacked first) copies the pack into the app and turns HD textures on. Each pack installed is a
button that turns it on or off, and **Play** starts the game. Opening the app as always still goes
straight to the game.

**Making a pack.** **Save the game's textures** (launcher > Options, or RecompLauncher) saves each
texture the game draws in `UserData/Cache/texture_dumps`, as `.dds`, already named the way its
replacement has to be named. Edit the ones you want, keep the name (`.png` or `.dds`), and put
them in a folder of `texture_replacements`. Saving takes a lot of space (about 1 GB in a minute of
play) and makes the game a little slower, so turn it off when you have what you need.

## Achievements

The game has [Recomp Achievements](https://recomplauncher.com/achievements), RecompLauncher's
achievements (not RetroAchievements). They work when the game is started from
[RecompLauncher](https://recomplauncher.com), on a computer or on Android: RecompLauncher shows
each unlock, keeps it with your profile and puts it on its leaderboards. Started any other way
(the game's own launcher, `play.cmd`, a shortcut), the game plays as always and nothing is
unlocked.

The list of achievements is written on recomplauncher.com, not in this repository: it is a set of
rules on the game's memory, checked once a frame, so it can grow or be fixed without a new
version of the port.

**Cheats make unlocks Casual.** An unlock counts on the leaderboards (Ranked) only when the
session had no real cheat. These make every unlock after them Casual: the cheats (infinite
stamina, money, lumber, stone or feed, and stop time, whether on from the start or turned on in
F10) and the testing buttons of Romance for everyone. Graphics (picture, resolution, frame
interpolation, anti-aliasing, HD textures), the controls, fast loading, fast-forward, the faster
walking and faster actions mods and the other mods never do.

## Play on Windows

1. From [Releases](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/releases), download
   `HarvestMoonAnimalParade-windows-x64.zip` or, on a Windows on ARM PC (Snapdragon X),
   `HarvestMoonAnimalParade-windows-arm64.zip`. They have no game data.
2. Unzip it to a short folder, such as `C:\HMAP`.
3. Double click `play.cmd`. The launcher opens: choose your disc image (.rvz, .iso or .wbfs),
   then **Prepare the game**. The first time it extracts the disc, translates the game and
   compiles it, which takes several minutes; after that, **Play** starts it right away.

The full steps are in [packaging/windows/README.txt](packaging/windows/README.txt). Settings,
saves and logs are in `UserData\`.

## Play on Linux or macOS

The packages are `HarvestMoonAnimalParade-linux-x86_64.tar.gz`, `-linux-aarch64.tar.gz` (a
Raspberry Pi 5, a Nintendo Switch with switchroot Linux) and `-macos-arm64.zip` (Apple Silicon).
Unpack one, start `AnimalParadeLauncher` (on a Mac, `Animal Parade.command`); it opens in the
browser and works as on Windows. Linux needs only a Vulkan driver and a system from 2023 on (glibc
2.38: current SteamOS, Ubuntu 24.04, Fedora 39, Debian 13): the package brings its compiler and the C
and C++ libraries to build with, so nothing has to be installed (a Steam Deck works as it is, in
desktop mode). macOS needs Apple's command line tools (`xcode-select --install`). The steps are in
[packaging/unix/README.txt](packaging/unix/README.txt).

## Play on Android

1. From [Releases](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/releases), download
   the APK (`HarvestMoonAnimalParade-v0.5.1-android.apk`) and install it. Android 10 or newer, 64-bit,
   with Vulkan; a Nintendo Switch with switchroot Android counts.
2. Open it: it starts with the same launcher as on a computer (settings, mods, cheats and texture
   packs), worked by touch or with a controller. **Choose the disc** asks for your disc image (.iso,
   .rvz, .wbfs, .wia or .ciso); the app unpacks it once, which takes a few minutes and about 5 GB,
   and starts the game. The APK carries the game's code translated to ARM64 and none of the disc's
   files: those come from your disc.

Without a controller the screen shows a Wii Classic Controller: the sticks at the sides, the
D-pad, A B X Y, L and R, and − HOME +. A finger anywhere else is the Wii Remote pointer. The F10 menu opens with ≡, Android's Back, a
controller's Guide button or both sticks pressed in, and is bigger on a phone and works with a
controller too. **Touch controls** in the launcher's Options: Automatic (hidden from the
start when a controller is connected; a touch brings them back until the controller is used), Always
or Never. The launcher's Controls tab changes the controller's buttons.

**Using the F10 menu (save states, cheats, mods):**

- **By touch:** once it is open, tap what you want, as you would click it on a computer. Tap
  **Save states** and each slot has its own **Save**, **Load** and **Delete** buttons; **Cheats**
  and **Mods** are on the same bar and turn on with a tap. To go back to the game, tap ≡ again,
  press Back or tap **Hide**.
- **With a controller:** the D-pad or the left stick moves, A opens and presses, B goes back; B on
  the bar itself returns to the game. The *Save states on the controller* mod (launcher > Mods >
  Quality of life, or *F10 > Save states*) also lets you hold Back/Select (−) and press RB to save,
  LB to load and the D-pad's right for the next slot. That shortcut needs a real controller: the
  on-screen buttons do not do it.

![The on-screen Classic Controller](docs/images/android-touch-controls.jpg)

With two screens, as on the AYN Thor, the rucksack and the map can stay open on the lower one: see
[Dual screen](#dual-screen-ayn-thor).

How the APK is made from a disc is in
[packaging/android/README-Android.txt](packaging/android/README-Android.txt) and
[android/README.md](android/README.md). The Android version has not been tried on many devices
yet, and on Android 10 only in an emulator and without the game.

### The launcher

The launcher prepares and starts the game and holds its main settings: the language, the
picture, frame interpolation, resolution, anti-aliasing, fullscreen and the graphics API. **Controls** shows on
top whether a controller is connected (and which), and gives every Wii Remote and Nunchuk button,
and fast-forward, any key or controller button, in two columns; the second player and real Wii
Remotes are set up there too. It speaks English or Spanish, and is driven with the mouse, the
keyboard or a controller (D-pad, A, B, LB and RB). When a new version is out, the Game tab starts
with **Update to vX**: one click downloads it, puts it over the folder (your saves and settings
stay) and shows what's new; without internet nothing changes, and *Look for new versions* in
Options turns it off.

| Game | Options | Controls |
|---|---|---|
| ![The launcher's Game tab](docs/images/launcher-game.png) | ![The launcher's Options tab](docs/images/launcher-options.png) | ![The launcher's Controls tab](docs/images/launcher-controls.png) |

In **Mods** each mod is a switch, all off until you turn them on, so out of the box the game is
the original; the speed mods have a bar from ×1.25 to ×5.

![The launcher's Mods tab](docs/images/launcher-mods.png)

## Frequently asked questions

**The first start takes several minutes.** The first time, `play.cmd` extracts the disc,
translates the game's code and compiles it. Later starts only build what changed.

**The game runs slowly on a Windows on ARM laptop (Snapdragon X).** Use the ARM64 package. The
x64 package also works there, but through x86-64 emulation, which is slower.

**The picture is split down the middle, or things blink (Snapdragon X / Adreno GPU).** That is
an old Adreno graphics driver with Direct3D 12. Update the driver with the *Snapdragon Control
Panel* app (Microsoft Store) or your laptop maker's support app.

**Vulkan stops with "Device lost", runs slowly or shows wrong colors.** Some GPUs, Adreno among
them, only give Vulkan a reduced mode. Switch to Direct3D 12 (*Automatic* in
*F10 > Graphics > Graphics API*) and restart.

**On Android the world is black, or the picture flashes and loses textures.** Some phone GPUs
draw the game wrong with Vulkan. *Automatic* already uses OpenGL ES on the ones known to (Adreno
7xx, PowerVR), but not on the AYN Thor, whose Adreno 740 draws it right with Vulkan and faster. On
another phone, choose OpenGL ES in the app's settings or in *F10 > Graphics > Graphics API* (≡ or
Android's Back opens F10) and restart the game.

**The game closed by itself while starting.** If the renderer that *Automatic* picked made the
game close (a graphics driver crash) or lost the GPU, the next start uses the next renderer by
itself (on Android OpenGL ES, on Windows Vulkan). *F10 > Graphics* says so, and *Try it again*
goes back to the first one. A new graphics driver also tries it again.

**The picture looks blurry or low-resolution.** The game starts at the Wii's 480p, as the
original. Raise *Resolution* in the launcher's Options (or *F10 > Graphics*): 1080p, 1440p or 4K,
whichever your screen is, or *The window's* to match the window.

**The game goes slowly on my phone.** Leave frame interpolation and anti-aliasing off, as they come. If it
is still slow, choose *360p* in the launcher's *Resolution* (*0.75x* in F10): it draws a little over half
of the original's points, so it is blurrier and lighter for the graphics chip. If the speed does not
change, it is the processor that cannot keep up, and no setting helps with that.

**The FPS counter says 30.** The game runs at 30 frames per second, as on the Wii. Turn on
*Frame interpolation* in F10 to see two, four or six times as many.

**I chose 120 or 180 FPS and I still see 60.** The screen is at 60 Hz, and nobody sees more
pictures than it shows. *Frame interpolation*, in *F10 > Graphics*, says how fast it goes and whether
it can go faster. That is chosen in the system's display settings or, on a phone or a handheld, in its
own. On Android the game asks for the faster speed by itself, but the device has the last word. Some
screens go a little slower than they say: an AYN Thor says 120 Hz and goes at 117.7, so 117.7 FPS is all
of it.

**With frame interpolation the counter stays under the chosen FPS in some areas.** In heavy
areas, when a frame of the game is late there is no frame to insert for it. The game's speed
does not change; lower the interpolation or the resolution if it bothers you. If you report it,
attach the log (the newest folder in `UserData\Logs`): it tells what holds the game back.

**Something looks wrong at the edges, or a menu looks stretched, with the wide picture.** The
game was made for 4:3. Choose *Original (4:3)* in *F10 > Graphics > Picture* and please report
where it happened.

**I changed the language and nothing changed.** Restart the game: it reads the language once,
while it starts.

**The title screen shows the Japanese logo.** In any language other than English the US disc
only has the Japanese logo to show (see *Known issue* above).

**How do I use the Wii Remote pointer?** With the mouse: it is the pointer, left click is A and
right click is B. Controller and keyboard buttons can be changed in the launcher's Controls tab or in F10.

**Where are my saves?** In `UserData\NAND\`, next to the settings (`UserData\Config.toml`).
Copy the whole `UserData` folder to keep them.

**The game closed with a message.** The message says why. Please open an issue with it and the
newest folder in `UserData\Logs`.

**Are there cheats?** Eight, in the launcher's Cheats tab and in the game's F10 menu (Cheats, where
they can be turned on and off while playing), all off until you turn them
on: infinite stamina, infinite money (it stays at 999,999 G), infinite lumber, infinite material
stone, infinite feed (fodder and bird feed), stop time (sleeping still goes on to the
next day), and faster affection for villagers and for animals (what raises the hearts raises them
×2 to ×64). How they work: [docs/MODS.md](docs/MODS.md). Codes that change the game's
instructions (Gecko, Action Replay) cannot work in a recompiled game.

**Does it work with RecompLauncher?** Yes. Every desktop package carries a `recomplauncher.json`:
RecompLauncher asks for your disc, checks it, builds the game with no window, and its Play starts
the game; the mods and cheats show on the game's page. See
[docs/RECOMPLAUNCHER.md](docs/RECOMPLAUNCHER.md).

## For developers

You need Python 3.11+.

```sh
python3 -m pip install -r requirements-dev.txt   # capstone, pytest, ruff

# 1. Extract your disc into orig/RBIEE9 (in Dolphin: right-click the game →
#    Properties → Filesystem → right-click the data partition →
#    Extract Entire Partition) and check that it is the target binary
python3 tools/check_disc.py

# The European release's address files are written from the US ones; with
# both discs extracted (orig/RBIEE9 and orig/RBIP99):
python3 tools/port_release.py

# 2. Regenerate the function map and run the tests
python3 tools/analyze.py
python3 -m pytest

# 3. Read any function
python3 tools/disasm.py OSInit
```

On Windows use `py` instead of `python3`. On a PC with an ARM processor, install the **x64**
Python: `capstone` publishes no prebuilt package for Windows ARM64.

How the port works: [docs/NATIVE_RUNTIME.md](docs/NATIVE_RUNTIME.md) (the runtime and every
change made for this game), [docs/FUNCTION_MAP.md](docs/FUNCTION_MAP.md) (the function map,
17,142 functions) and [docs/PLAN.md](docs/PLAN.md).

## Related repositories

- **[HMMMGC](https://github.com/RodoLy/hmmmgc)**: the tools in `tools/` and the tests come
  from there. They worked unchanged on this game.
- **The Animal Parade research repository** (decompilation): the disc layout, the original
  file and class names, and the hidden developers' menu.

## Special thanks

- **[WiiCompiled](https://github.com/patchzyy/wiicompiled)** by [patchzyy](https://github.com/patchzyy), for the runtime
  the whole port is built on.
- [Berny23](https://github.com/Berny23) for the European release (pull request [#24](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/pull/24)).
- [xArtXtrAx](https://github.com/xArtXtrAx) for the code, addresses and tests behind the faster actions ([#3](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues/3)), the
  faster fishing and talks and the affection multipliers ([#9](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues/9)), and the faster area changes
  and startup (pull request [#10](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/pull/10)): their
  [Seamless World proposal](docs/SEAMLESS_WORLD_PROTOTYPE.md) became *Faster area changes*' **Ultra-fast**
  setting; its preload of the disc into memory was left out, as it did not make the changes faster.
- TNTkryzt for the Gecko codes the cheats are based on, and [sandwich11132](https://github.com/sandwich11132) and
  [akuntm99-stack](https://github.com/akuntm99-stack) for bringing them ([#8](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues/8), [#22](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues/22)).
- Everyone who suggested an idea or reported a problem in the issues: much of this port came
  from there.

## License

GNU General Public License, version 3 or later (GPL-3.0-or-later), like HMMMGC, ModernGekko
and DolRecomp. The full text is in [LICENSE](LICENSE). The game is not included or
distributed; the screenshots are from the port running a legally owned disc.

The achievements library in `third_party/RecompAchievements` is under its own Recomp Achievements
License 1.0 ([its LICENSE](third_party/RecompAchievements/LICENSE)), which lets an open-source
game use it under the game's own license, and carries rcheevos and cJSON under the MIT license.
The packages include all three in `licenses/`.
