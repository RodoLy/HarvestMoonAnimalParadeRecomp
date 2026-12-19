Harvest Moon: Animal Parade - native PC build (Windows x86-64)
===============================================================

Español abajo.

This package has no game in it. It builds the game on your computer from your own disc
(RBIEE9, the USA release, or RBIP99, the European one), with WiiCompiled's runtime and no
emulator.

What you need
-------------
- Your disc image (.rvz, .iso, .wbfs, .wia or .ciso), the same one Dolphin plays. The
  script extracts it once to Disc\. A folder you already extracted with Dolphin (the one
  with sys\main.dol, sys\fst.bin and files\) works too.
- About 9 GB free: 5 for the extracted disc and 4 for the build.
- A short folder for this package, like C:\HMAP: the build makes long file names.

How to play
-----------
1. Unzip the package to C:\HMAP (or another short folder).
2. Double click play.cmd (or Launcher.exe). The launcher opens.
3. Choose "Prepare the game" and your disc image. It extracts the disc (once, a few
   minutes), translates the game (under a minute) and compiles it (a while the first
   time; much less after that). The launcher shows each step.
4. Choose "Play".

The Options tab has the game's settings (also in F10 inside the game). play.ps1 still
works on its own, in a console window: play.cmd -Rebuild, for example, runs it.

Settings, saves and logs are in UserData\. The disc image is remembered in
UserData\disc.txt.

When a new version is out, the launcher's Game tab shows "Update to vX" at the top: it
downloads it, puts it over this folder (UserData stays) and opens again. The files the
new version no longer has are removed, also when you unzip a new package over this folder
yourself. Options > Look for new versions turns that off.

This is early work. If the game stops, the window says why (often an address the native
code does not know yet in this game). Please report that message and the newest file in
UserData\Logs. If preparing the game fails, send UserData\Logs\prepare.log instead.

Controls: with no real Wii Remote, the game gets an emulated Wii Remote with a
Nunchuk. Your gamepad or keyboard works as the GameCube controller mapped in F10:
stick = Nunchuk stick, A/B = A/B, X/Y = 1/2, L/R = Z/C, Start/Z = +/-, both
together = Home, D-pad and C-stick = D-pad. The mouse is the pointer, left click
A, right click B. A real Wii Remote can be paired in F10 instead.

Snapdragon X laptops (Qualcomm Adreno GPU): update the graphics driver first, with the
Snapdragon Control Panel app (Microsoft Store) or your laptop maker's support app. With the
Adreno driver of 2023, Direct3D 12 shows the picture split down the middle and things
blinking at higher resolutions; the drivers Qualcomm has published since draw it right.
The game uses Direct3D 12 by default ("Automatic" in F10 > Graphics > Graphics API).
Vulkan only runs in a reduced mode on this GPU and can stop with "Device lost"; choose it
there only if Direct3D 12 still looks wrong after the update.

Language: the disc has the game in US and British English, Spanish, French, German and
Italian. Choose one in F10 > Graphics > Language and restart the game.

For PowerShell: .\play.ps1 -Disc D:\Games\AnimalParade.rvz, -Rebuild to start the build over,
-NoStart to only build.


Harvest Moon: Animal Parade - versión nativa para PC (Windows x86-64)
=====================================================================

Este paquete no trae el juego. Lo compila en tu computadora desde tu propio disco
(RBIEE9, la versión de Estados Unidos, o RBIP99, la europea), con el runtime de WiiCompiled y
sin emulador.

Qué necesitas
-------------
- Tu imagen del disco (.rvz, .iso, .wbfs, .wia o .ciso), la misma con la que juegas en
  Dolphin. El script la extrae una vez a Disc\. También sirve una carpeta que ya hayas
  extraído con Dolphin (la que tiene sys\main.dol, sys\fst.bin y files\).
- Unos 9 GB libres: 5 para el disco extraído y 4 para la compilación.
- Una carpeta corta para este paquete, como C:\HMAP: la compilación crea nombres de
  archivo largos.

Cómo jugar
----------
1. Descomprime el paquete en C:\HMAP (u otra carpeta corta).
2. Doble clic en play.cmd (o Launcher.exe). Se abre el launcher.
3. Elige "Preparar el juego" y la imagen de tu disco. Extrae el disco (una sola vez,
   unos minutos), traduce el juego (menos de un minuto) y lo compila (un rato la
   primera vez; mucho menos después). El launcher muestra cada paso.
4. Elige "Jugar".

La pestaña Opciones tiene los ajustes del juego (también en F10 dentro del juego).
play.ps1 sigue funcionando solo, en una ventana de consola: play.cmd -Rebuild, por
ejemplo, lo corre.


La configuración, las partidas y los registros están en UserData\. La imagen del disco
se recuerda en UserData\disc.txt.

Cuando sale una versión nueva, la pestaña Juego del launcher muestra arriba "Actualizar
a la vX": la baja, la pone encima de esta carpeta (UserData se queda) y se abre otra vez.
Se borran los archivos que la versión nueva ya no trae, también si tú descomprimes un
paquete nuevo encima de esta carpeta. Opciones > Buscar versiones nuevas lo apaga.

Esto va empezando. Si el juego se detiene, la ventana dice por qué (muchas veces una
dirección que el código nativo todavía no conoce en este juego). Reporta ese mensaje y el
archivo más nuevo de UserData\Logs. Si falla la preparación del juego, manda mejor
UserData\Logs\prepare.log.

Controles: sin un Wii Remote real, el juego recibe un Wii Remote con Nunchuk
emulado. Tu gamepad o teclado funciona como el control de GameCube que mapeas en
F10: stick = stick del Nunchuk, A/B = A/B, X/Y = 1/2, L/R = Z/C, Start/Z = +/-,
los dos juntos = Home, cruceta y C-stick = cruceta. El mouse es el puntero, clic
izquierdo A, clic derecho B. En F10 también puedes emparejar un Wii Remote real.

Laptops Snapdragon X (GPU Qualcomm Adreno): primero actualiza el controlador gráfico,
con la app Snapdragon Control Panel (Microsoft Store) o la app de soporte del fabricante de
tu laptop. Con el controlador de Adreno de 2023, Direct3D 12 muestra la imagen partida por
la mitad y cosas que parpadean en resoluciones altas; los controladores que Qualcomm ha
publicado desde entonces la dibujan bien. El juego usa Direct3D 12 por defecto
("Automatic" en F10 > Graphics > Graphics API). Vulkan solo funciona en un modo reducido en
esta GPU y puede detenerse con "Device lost"; elígelo ahí solo si Direct3D 12 se sigue
viendo mal después de actualizar.

Idioma: el disco trae el juego en inglés de EE. UU. y británico, español, francés, alemán e
italiano. Elige uno en F10 > Graphics > Language y reinicia el juego.

Desde PowerShell: .\play.ps1 -Disc D:\Juegos\AnimalParade.rvz, -Rebuild para compilar desde cero,
-NoStart para solo compilar.
