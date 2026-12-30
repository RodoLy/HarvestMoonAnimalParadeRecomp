# The Android app / La app de Android

[English](#english) · [Español](#español)

## English

The Android version is made on the player's computer, like the others: the project ships no game
code, so the app is put together there from their disc. The pieces:

| Where | What |
| --- | --- |
| `android/AndroidManifest.xml`, `android/res/` | The app: its name, icon, its three screens, Android 10 (API 29) and up. |
| `android/java/.../LauncherActivity.java`, `launcher/host/launcher_android.cpp` | What opens first: the launcher, the same page as on a computer (`launcher/web`, in the app as `assets/launcher`) in a WebView, with the same settings, mods, cheats and texture packs, kept by the same code (`launcher_core.cpp`, as `liblauncher.so`). It is worked by touch or with a controller (its buttons reach the page through Java, not the WebView's Gamepad API). The WebView can be as old as the device: Android 10 came with Chrome 74, and one that was never updated still has it. The page keeps to what that one knows, and what it lacks (the gaps in a flex box, a letter's outline behind the letter) is done there in another way (`gapsAsMargins` in `launcher.js`, the end of `launcher.css`). Its texture pack install unpacks a pack's .zip chosen with Android's picker into `UserData/texture_replacements/<its name>`. "Play" goes on to `SetupActivity`, and the launcher closes first, so nothing of it keeps a controller while the game runs. |
| `android/java/.../SetupActivity.java` | Between the launcher and the game: unpacks the game's files (`assets/game`) to `Game/` in the app's folder, writes `portable.txt` and the first `UserData/Config.toml`, and checks for the disc in `Disc/DATA`. Without it, it asks for the player's disc image with Android's file picker and unpacks it there once (`runtime/src/platform/android_disc.cpp`, with nod built for Android in CI). |
| `android/java/.../GameActivity.java` | The game: SDL's activity with aurora's drawing surface. It tells the runtime where `Game/` is (`WIICOMPILED_GAME_DIR`). |
| `android/java/.../WholeScreen.java` | Keeps Android's bars off the game. When something brings them back (the device's own panel, its other screen) it asks for them to go, and if they stay, the game moves into the room they leave, so that no touch button ends up under them. It writes what it does in the game's log (`[android]`). |
| `android/java/.../Android10Bars.java` | Android 10 hides its bars, and says whether they are out, in another way than Android 11 and later: this is that way, for the launcher and the second screen. In the game SDL's own is enough there, so `WholeScreen` is not used. `ScreenRate` leaves out the one thing that came with Android 11. julptk111 had adapted the app to Android 10 before, in a fork of this repository. |
| `android/java/.../ScreenRate.java` | Asks for a screen as fast as the frame rate the player chose: Android keeps a 120 Hz one at 60 until something asks for more. With 60 FPS or less it asks for nothing. The device's own settings have the last word. It also tells SDL when the screen's speed changes with the game open, which SDL only finds out when it gets its surface. |
| `android/java/.../SecondScreen.java`, `SecondScreenBackdrop.java` | The game's menu on another display (the mod `second_screen_menu`): a `Presentation` the game draws on. When Android's own buttons are over that display, as on an AYN Thor's lower screen, a black activity of the game's goes behind the picture to have them hidden, because Android lets an activity decide that and not a `Presentation`. It gives the focus back to the game at once, and asks again each time they come out. A Thor also tells the apps that these buttons have no height, and then Android says that they are hidden but leaves them there, seen and touched: they only go because two windows that want them hidden take turns, as the file explains. A finger that slides up from the bottom edge shows them for three seconds. If they stay whatever is asked, the menu ends above them until they go. |
| `tools/ApkPack/` | Puts the compiled game (`libmain.so`) and its files into the shell and signs the app (APK Signature Scheme v2), with no Java or Android SDK on the player's computer. |
| `packaging/android/` | The add-on: `build-android.ps1`/`.cmd` (Windows), `build-android.sh` (Linux), the CMake flags, the NDK pruning, its README. |
| `.github/workflows/package-android.yml` | Builds the shell and the add-ons, and checks them (Android's `apksigner` and `zipalign` on an app ApkPack made; the runtime and aurora compiled with the add-on's own NDK, offline). |
| `.github/workflows/check-android-10.yml`, `tests/android10/` | Opens the app in an emulated Android 10, which nobody here has a phone with: the launcher's tabs, the list of files where the disc is chosen, and the game's screen with a stand-in for the game that asks Android for what is not the same there. The same app then goes through an Android 13, where that is done in the newer way. Its log has pictures of all that. |

The runtime side is in `patches/wiicompiled/foreign-game-addresses.patch`: CMake accepts the NDK
(`MKW_PLATFORM_ANDROID`, the game becomes `libmain.so` with 16 KB pages), `main.cpp` exports
`SDL_main`, `runtime_config.h` reads `WIICOMPILED_GAME_DIR`, and
`runtime/src/hle/input/touch_controls.cpp` is the on-screen controller.

The app's folder on the device is `Android/data/io.github.hmaprecomp.animalparade/files`:
`Game/` (unpacked by the app), `UserData/` (settings, saves, logs), `Disc/DATA/` (the disc, copied
by the player or by `build-android` with adb) and `portable.txt`.

The app's version is `VERSION` and `android/BUILD`: 0.2.8 with build 4 is versionName "0.2.8 (4)"
and versionCode 20804, and the launcher shows "v0.2.8 (4)". To fix only the Android app, raise
`android/BUILD` by one, run the Android add-on and replace the APK in that version's release:
`VERSION` and the computer packages stay as they are. With a new `VERSION`, `android/BUILD` goes
back to 1.

### The on-screen controller

`[input] touch_controls` in `Config.toml`: `"auto"` (the default: on in Android), `true` or `false`.
It is drawn as a Wii Classic Controller and read as one more GameCube pad, so the game gets it as
its Wii Remote and Nunchuk, the same as a controller: left stick = Nunchuk stick, right stick = the
C-stick (the free camera, or the D-pad), D-pad, a b x y = A B 1 2, L R = Nunchuk Z C, - HOME +.
A finger anywhere else is the pointer and presses A. The three-line button opens the settings, as do Android's back button, a controller's Guide button and both sticks pressed in at once. There the finger works everything: a tap opens a menu or presses a button, a long list goes with the finger that drags it, and a slider follows it. With `"auto"` it hides while a controller is in use (a touch brings it back); with `true` it always shows. The launcher's Options has it as *Touch controls: Automatic, Always, Never*.

To try it on a computer, set `touch_controls = true`: the mouse then plays the finger (a mouse
button bound to a control in the keyboard settings still presses that control as well).

### Not tried yet

The shell and ApkPack pass Android's own checks in CI (`apksigner verify`, `zipalign -c`), and the
runtime and aurora compile for Android there with each add-on's own NDK, offline. The on-screen
controller was tried in the computer version (the mouse as the finger): getting from the title to
a saved game with its buttons and stick, walking, and its settings button. The game itself has not
been run on an Android device by the project yet (it needs the player's disc). Reports of what
happens on real devices are welcome.

## Español

La versión de Android se hace en la computadora del jugador, como las demás: el proyecto no trae
código del juego, así que la app se arma ahí desde su disco.

- `android/`: la app (manifiesto, ícono, `SetupActivity` que desempaca los archivos del juego,
  revisa el disco y, si falta, pide la imagen del disco con el selector de archivos de Android y la
  desempaca una vez con nod; `GameActivity` que es la actividad de SDL con la superficie de aurora; `WholeScreen`, que
  vuelve a ocultar las barras de Android si algo las saca, y si no se van acomoda el juego en el
  espacio que dejan; `ScreenRate`, que pide una pantalla tan rápida como los FPS elegidos, porque
  Android deja a 60 una de 120 Hz hasta que algo pide más, y que le avisa a SDL si su velocidad cambia
  con el juego abierto; `SecondScreen`, el menú del juego en otra pantalla, y `SecondScreenBackdrop`, una
  actividad negra que va detrás de él para ocultar ahí los botones de Android, porque Android deja que
  eso lo decida una actividad y no una `Presentation` (la Thor además les dice a las apps que esos botones no
  miden nada, y entonces Android dice que están ocultos pero los deja ahí, a la vista y al tacto: solo se van
  porque dos ventanas que los quieren ocultos se turnan, como explica el archivo; un dedo que se desliza hacia
  arriba desde el borde de abajo los muestra tres segundos, y si se quedan pase lo que pase, el menú termina
  arriba de ellos); y `Android10Bars`, la forma de esconder las
  barras en Android 10, que es distinta a la de Android 11 en adelante). La app es para Android 10
  (API 29) o más nuevo; julptk111 ya la había adaptado a Android 10 en una copia (fork) de este
  repositorio.
  `LauncherActivity` es lo primero que se abre: el launcher, la misma página que en la computadora,
  con los mismos ajustes, mods, trucos y packs de texturas (`launcher_core.cpp` como
  `liblauncher.so`). Se maneja tocando la pantalla o con un control, y se cierra antes de abrir el
  juego para no quedarse con el control. El WebView puede ser tan viejo como el aparato: Android 10
  salió con Chrome 74, y uno que nunca se actualizó lo sigue teniendo. La página usa lo que ese
  conoce, y lo que le falta (los espacios de una caja flex, el contorno detrás de la letra) se hace
  ahí de otra forma (`gapsAsMargins` en `launcher.js`, el final de `launcher.css`).
- `tools/ApkPack/`: mete el juego compilado (`libmain.so`) y sus archivos en el cascarón y firma la
  app (esquema v2), sin Java ni el SDK de Android en la computadora del jugador.
- `packaging/android/`: el complemento: `build-android.ps1`/`.cmd` (Windows), `build-android.sh`
  (Linux), las opciones de CMake, la poda del NDK y su README.
- `.github/workflows/package-android.yml`: arma el cascarón y los complementos y los revisa.
- `.github/workflows/check-android-10.yml` y `tests/android10/`: abren la app en un Android 10
  emulado, porque aquí nadie tiene un teléfono con él: las pestañas del launcher, la lista de archivos
  donde se elige el disco, y la pantalla del juego con una suplente que le pide a Android lo que ahí
  es distinto. La misma app pasa también por un Android 13, donde eso se hace de la forma nueva. En su
  registro quedan imágenes de todo eso.

La parte del runtime está en `patches/wiicompiled/foreign-game-addresses.patch`: CMake acepta el
NDK, el juego es `libmain.so`, `main.cpp` exporta `SDL_main`, `runtime_config.h` lee
`WIICOMPILED_GAME_DIR` y `runtime/src/hle/input/touch_controls.cpp` es el control en pantalla.

La carpeta de la app en el dispositivo es `Android/data/io.github.hmaprecomp.animalparade/files`:
`Game/`, `UserData/`, `Disc/DATA/` y `portable.txt`.

La versión de la app es `VERSION` más `android/BUILD`: 0.2.8 con la compilación 4 es "0.2.8 (4)"
(versionCode 20804), y el launcher muestra "v0.2.8 (4)". Para arreglar solo la app de Android,
sube `android/BUILD` en uno, corre el complemento de Android y reemplaza el APK en el release de esa
versión: `VERSION` y los paquetes de computadora se quedan igual. Con un `VERSION` nuevo,
`android/BUILD` vuelve a 1.

### El control en pantalla

`[input] touch_controls` en `Config.toml`: `"auto"` (lo normal: encendido en Android), `true` o
`false`. Se dibuja como un control Classic de Wii y se lee como un control de GameCube más: stick
izquierdo = stick del Nunchuk, stick derecho = el C-stick (la cámara libre o la cruceta), cruceta,
a b x y = A B 1 2, L R = Z C del Nunchuk, - HOME +. Un dedo en cualquier otro lugar es el puntero y
presiona A. El botón de tres rayas abre la configuración, igual que el botón Atrás de Android, el
botón Guía de un control y los dos sticks presionados a la vez. Ahí todo se maneja con el dedo: un
toque abre un menú o presiona un botón, una lista larga va con el dedo que la arrastra y un control
deslizante lo sigue. Con `"auto"` se esconde mientras se
usa un control (al tocar la pantalla vuelve); con `true` siempre se ve. En Opciones del launcher es
*Controles táctiles: Automático, Siempre, Nunca*.

Para probarlo en una computadora, pon `touch_controls = true`: el mouse hace de dedo (un botón del
mouse asignado a un control en la configuración del teclado también lo sigue presionando).

### Sin probar todavía

El cascarón y ApkPack pasan las revisiones de Android en CI (`apksigner verify`, `zipalign -c`), y
el runtime y aurora compilan para Android ahí con el NDK de cada complemento, sin internet. El
control en pantalla se probó en la versión de computadora (el mouse como dedo): llegar del título
a una partida guardada con sus botones y su stick, caminar y su botón de configuración. El juego en
sí todavía no se ha corrido en un dispositivo Android (necesita el disco del jugador). Se agradecen
reportes de dispositivos reales.
