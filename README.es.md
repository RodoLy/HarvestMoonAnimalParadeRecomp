# Harvest Moon: Animal Parade – port nativo para PC

[English](README.md)

<a href="https://recomplauncher.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://recomplauncher.com/assets/press/launcher/badge-light.svg"><img alt="Get it on RecompLauncher" src="https://recomplauncher.com/assets/press/launcher/badge-dark.svg" height="48"></picture></a>

Port nativo para PC de *Harvest Moon: Animal Parade* (Wii) por recompilación estática: el
código PowerPC del juego se traduce a C++ y se compila para tu computadora, y la Wii que el
juego espera la pone el runtime de [WiiCompiled](https://github.com/patchzyy/wiicompiled). No
hay emulador. Sigue el mismo camino que la recompilación de *Magical Melody*
([HMMMGC](https://github.com/RodoLy/hmmmgc)).

**Este repositorio no contiene datos del juego.** Necesitas tu propio disco de `Harvest Moon:
Animal Parade`, revisión 1, de cualquiera de las dos versiones:

| Versión | ID | SHA-1 de `sys/main.dol` |
|---|---|---|
| EE. UU. | `RBIEE9` | `6ca574d26858941bfd1404b0293ef84bd821ddd0` |
| Europa | `RBIP99` | `fe356493d328ce184db47883f33c4719af2dd023` |

El paquete compila el juego para el disco que elijas.

> [!WARNING]
> **Experimental.** El port todavía está en una etapa temprana. Pueden aparecer fallos gráficos,
> sobre todo con la cámara libre y la imagen ancha, y hay escenas que aún no se han probado. Si
> algo se ve mal o el juego se detiene,
> [abre un issue](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues) con una captura
> y la carpeta más nueva de `UserData/Logs`.

![La granja con la imagen ancha](docs/images/wide-picture.jpg)

## Qué añade este port

Recién instalado, el juego se ve y se juega como en la Wii: imagen 4:3, 30 cuadros por
segundo, en inglés. Todo lo de abajo, menos la carga rápida, se elige en el launcher o en el
menú **F10** dentro del juego.

| | |
|---|---|
| **Nativo en Windows x64 y Windows en ARM** | Dos paquetes: x86-64, y ARM64 para laptops Snapdragon X, para que el juego corra nativo y no con la emulación de x86-64. |
| **Linux, macOS y Android** | Paquetes para Linux (x86-64 y ARM64, que incluye una Nintendo Switch con switchroot Linux) y Macs con Apple Silicon, y una app de Android (un teléfono, una tableta o una Switch con switchroot Android) con un control Classic en pantalla. Trabajo en progreso: ver abajo. |
| **Imagen ancha** | *F10 > Graphics > Picture > Wide* llena una ventana panorámica: las cámaras 3D ven más a los lados, con todo el escenario en su lugar, y los menús y textos conservan su forma en el centro. El reloj y el dinero del campo van a las orillas de la ventana. |
| **Interpolación de cuadros** | El juego corre a 30 FPS; *F10 > Graphics > Frame interpolation* lo muestra a 60, 120 o 180 FPS (50, 100 o 150 con el disco europeo a 50 Hz) metiendo cuadros intermedios. La velocidad del juego no cambia. Para 120 y 180 la pantalla tiene que ir a esos Hz: la opción lo dice cuando la tuya no va. |
| **Estados guardados** | *F10 > Save states* guarda 3 copias del juego entero tal como va; **F5** guarda en el espacio elegido, **F7** lo carga y **F6** pasa al siguiente espacio; con el mod *Estados guardados con el control*, mantener Back (Select, Create, −) y presionar RB, LB o la cruceta a la derecha hace lo mismo. Las teclas y los botones se cambian en la pestaña Controles del launcher o en F10. Se guardan en disco (SaveStates, en la carpeta de datos del usuario), así que siguen ahí al cerrar el juego; F10 muestra cuándo se guardó cada uno y permite borrarlo. Un estado solo carga en la misma versión del juego que lo guardó. Cargar uno marca los logros de RecompLauncher como Casual. |
| **Hasta 4K** | La *Resolución* en el launcher (o en *F10 > Graphics*) dibuja el juego a 720p, 960p, 1080p, 1440p, 4K o al tamaño de la ventana en lugar de los 480p de la Wii. 4K le pide mucho a la tarjeta gráfica. |
| **Antialiasing** | El *Antialiasing (MSAA)* en el launcher (o en *F10 > Graphics*) suaviza los bordes dentados de los modelos con MSAA 4x, el único valor que permite WebGPU además de apagado. Se aplica al abrir el juego, y pide más a la tarjeta gráfica con mucha resolución. |
| **Texturas HD** | Los packs de texturas hechos para Dolphin toman el lugar de las texturas del juego: en Opciones del launcher, **Instalar un pack de texturas…** y eliges el `.zip` o `.7z` del pack. En Android, mantén presionado el ícono de la app > **Texturas HD**. También se puede hacer a mano, y puedes guardar las texturas del juego para hacer un pack. [Ver abajo](#texturas-hd). |
| **Carga rápida** | Siempre activa: el cambio de zona (el fundido a negro, la carga y el letrero del lugar) va hasta ocho veces más rápido, lo que permita la PC, igual que las demás pantallas negras. Mientras la pantalla está en negro no se dibuja el mundo 3D de detrás, así que hasta una PC lenta pasa rápido. Mantener **Tab** (o la tecla o el botón del control que elijas) acelera todo (apagado de inicio; se activa en el launcher o en F10). |
| **Cámara libre** | Un mod, apagado de inicio (launcher > Mods): al aire libre el stick derecho gira la cámara alrededor del personaje por completo y la inclina, R3 la regresa. [Ver abajo](#cámara-libre). |
| **Doble pantalla (AYN Thor)** | Solo en un aparato Android con dos pantallas, como la AYN Thor: un mod, apagado de inicio (launcher > Mods), que deja abiertos en la pantalla de abajo el menú de la mochila y el mapa del juego, con el dedo, mientras sigues jugando. Por ahora solo con el disco americano. [Ver abajo](#doble-pantalla-ayn-thor). |
| **Amor para todos** | Un mod: cualquiera de los veinte candidatos, con la Diosa y el Rey de la Cosecha, se puede enamorar y casar sin importar el sexo del jugador. [Ver abajo](#amor-para-todos). |
| **Calidad de vida** | Mods para cambiar de zona casi al instante, sin fundidos a negro ni letrero ([ver abajo](#pantallas-de-carga-más-cortas)), quitar los avisos de botones en el campo ([ver abajo](#una-pantalla-más-limpia)), quitar los logos del inicio (directo a la pantalla de título) y para caminar más rápido (×1.25 a ×5, R o LB lo cambian mientras juegas) y actuar más rápido, también pescar (×1.25 a ×5). Ver [docs/MODS.md](docs/MODS.md). |
| **Trucos** | Estamina, dinero, madera, piedra y alimento infinitos, y detener el tiempo, en el launcher y en F10 (ver las preguntas abajo). |
| **Logros** | Recomp Achievements, cuando el juego se abre desde [RecompLauncher](https://recomplauncher.com). [Ver abajo](#logros). |
| **Seis idiomas** | Inglés de EE. UU. y británico, español, francés, alemán e italiano, con cualquiera de los dos discos (ver abajo). |
| **Direct3D 12 o Vulkan** | *F10 > Graphics > Graphics API*. *Automatic* elige Direct3D 12. |
| **Sin Wii Remote** | Un Wii Remote con Nunchuk emulado que se maneja con cualquier control conectado (Xbox, PlayStation y otros) o el teclado; el mouse es el puntero. También se puede emparejar un Wii Remote real. |
| **Segundo jugador** | Como en el Wii: alguien más acaricia a la gente y a los animales con un corazón rojo, «2P», y le toman un poco más de cariño a tu personaje. En el Wii hacía falta un segundo Wii Remote; aquí lo mueve el ratón, un dedo o un segundo control. Se elige quién en la pestaña Controles del launcher o en *F10 > Controller settings* (de inicio, nadie). [Cómo funciona](docs/SECOND_PLAYER.md). |

| Original (4:3) | Ancha |
|---|---|
| ![Imagen original](docs/images/original-picture.jpg) | ![Imagen ancha](docs/images/wide-picture.jpg) |

![El ayuntamiento](docs/images/town.jpg)

## Doble pantalla: AYN Thor

En una consola Android con dos pantallas, como la AYN Thor, el menú de la mochila y el mapa del juego
pueden quedarse abiertos en la pantalla de abajo mientras sigues caminando y jugando en la principal. El
juego no se pausa, y todo lo de la pantalla de abajo se usa con el dedo.

| Toma un objeto en la mano | El mapa, siempre a la vista |
|---|---|
| ![El personaje con una taza de té en la pantalla principal; abajo, la mochila con el té "En la mano"](docs/images/dual-screen-hold-es.jpg) | ![Caminando por la granja; abajo, el mapa de toda la región con los botones + y -](docs/images/dual-screen-map-es.jpg) |
| **Tira solo una parte de una pila** | **Sigue a un amigo** |
| ![La pregunta "¿Quieres tirar Té de Hierbas?" en la pantalla de abajo, con una barra en 5 de 11](docs/images/dual-screen-throw-away-es.jpg) | ![La lista de amigos en la pantalla de abajo; en la principal, la brújula dice dónde está Candace](docs/images/dual-screen-friends-es.jpg) |

Para encenderlo, abre la pestaña **Mods** del launcher y elige **Segunda pantalla**, o hazlo en **F10 >
Mods** mientras juegas. Viene apagado, y solo lo tienen los aparatos con segunda pantalla. Por ahora
funciona solo con el disco americano. Todo lo que hace:
[docs/MODS.md](docs/MODS.md#segunda-pantalla-second_screen_menu).

## Pantallas de carga más cortas

En la Wii cada cambio de zona tarda: la pantalla se va a negro, carga la zona siguiente, y luego
aparece un letrero con un dibujo del lugar y su nombre, que se queda un rato y se desvanece antes
de que puedas moverte. En este port el fundido y la carga van hasta ocho veces más rápido, siempre.
Y el mod **Transiciones más rápidas** (launcher > Mods, apagado de inicio) hace el cambio de zona
casi instantáneo: sin fundidos, con la carga en negro más rápida y sin el letrero, así que la zona
nueva aparece en cuanto termina de cargar. Con su ajuste **Ultrarrápidas** va un poco más allá, unos
0.2 s menos cada vez, cortando la música anterior en vez de dejar que se desvanezca.

| El letrero que quita el mod |
|---|
| ![El letrero de la zona: un dibujo de Memoria Farm y su nombre](docs/images/area-sign.jpg) |

## Una pantalla más limpia

Mientras caminas, la esquina de arriba a la derecha dice qué hacen dos botones: el **1**, Ayuda,
siempre, y el **A** con la acción del momento (Revisar, Bajarse...). El mod **Sin avisos de botones
en el campo** (launcher > Mods, apagado de inicio) los quita para una pantalla más limpia; los
botones hacen lo mismo de siempre. Los menús conservan sus guías de botones, igual que la cámara de
fotos y la colocación de muebles.

| Con los avisos (el juego original) | Con el mod |
|---|---|
| ![1 Ayuda y A Revisar en la esquina de arriba a la derecha](docs/images/button-prompts-on-es.jpg) | ![El mismo cuarto sin ellos](docs/images/button-prompts-off-es.jpg) |

## Cámara libre

En la Wii, al aire libre la cámara sigue al personaje desde un solo ángulo fijo. Con el mod
**Cámara libre** (apagado de inicio: se activa en la pestaña **Mods** del launcher) el stick
derecho, o **J L I K** en el teclado, la gira por completo alrededor del personaje y la inclina
desde casi el suelo hasta muy arriba, y **R3** (o **U**) la regresa a donde la tenía el juego. Se
detiene frente a las paredes, mira por encima de las cercas, y en las pláticas se ve la cámara del
propio juego. Sus teclas y botones se eligen en la pestaña Controles del launcher. Cómo funciona:
[docs/FREE_CAMERA.md](docs/FREE_CAMERA.md).

| La cámara del juego | Cámara libre |
|---|---|
| ![La cámara del juego en la granja](docs/images/free-camera-off.jpg) | ![La cámara libre baja, frente a los acantilados](docs/images/free-camera-cliffs.jpg) |
| ![La cámara libre girada hacia el mar](docs/images/free-camera-sea.jpg) | ![La cámara libre girada hacia el granero y el molino](docs/images/free-camera-barn.jpg) |

Es la parte más nueva del port: de vez en cuando puede haber algún fallo (junto al mar la cámara
se acerca, porque ahí el juego tiene una pared invisible).

## Amor para todos

Con el mod **Amor para todos** (launcher > Mods) cualquiera de los veinte candidatos para casarse,
entre ellos la Diosa de la Cosecha, la Princesa Bruja, el Rey de la Cosecha y el Mago, se puede
enamorar y casar con el jugador, sea hombre o mujer. Sus eventos de corazones, la confesión y la
propuesta se ven como en el juego; los diálogos que hablaban de esposo o esposa se ajustan a la
pareja, la foto de la boda pone a dos novias o dos novios lado a lado, y los hijos llegan por
adopción: un bebé de la Diosa de la Cosecha. Detalles: [docs/MODS.md](docs/MODS.md).

| | |
|---|---|
| ![Dos novias en el altar](docs/images/romance-altar.jpg) | ![La foto de la boda con dos novias y todo el pueblo](docs/images/romance-wedding-photo.jpg) |
| ![Casándose con la Diosa de la Cosecha](docs/images/romance-harvest-goddess.jpg) | ![Casado con el Rey de la Cosecha: le pidió un bebé a la Diosa de la Cosecha para los dos](docs/images/romance-adoption.jpg) |
| ![El Rey de la Cosecha con el bebé](docs/images/romance-adoption-king.jpg) | |

### Los idiomas

Los dos discos traen los textos del juego en seis idiomas: `files/msglang/`, `talk_la/`,
`event_la/`, `param_la/` y `cg_la/` tienen carpetas `eng`, `bri` (inglés británico), `spa`,
`fre`, `ger` e `ita`. El disco europeo trae los textos europeos más nuevos. El juego de EE. UU.
nunca usa los demás idiomas, porque su función que elige el idioma (0x8010FF04) siempre contesta
inglés. El port contesta esa función (0x8010FF64 en el juego europeo), y la `SCGetLanguage` de la
Wii, con el idioma que elijas en el launcher (*Idioma*) o en *F10 > Graphics > Language*. En F10,
reinicia el juego después de cambiarlo.

Problema conocido: con el disco de EE. UU., en cualquier idioma que no sea inglés, la pantalla de
título muestra el logo japonés. El disco europeo trae los mismos archivos de logo; todavía no se
probó si su juego muestra otro.

### La versión europea

El juego europeo está hecho para televisores de 50 Hz: corre a 25 cuadros por segundo, como en una
Wii europea, y el port le da ese modo de video. La interpolación de cuadros muestra entonces 50,
100 o 150 cuadros por segundo. Sus partidas son aparte de las del juego de EE. UU.
(`UserData/NAND/title/00010000/52424950`).

## Texturas HD

Los packs de texturas hechos para Dolphin para este juego (archivos `tex1_…`, `.png` o `.dds`)
toman el lugar de las texturas del juego. Se ven la próxima vez que abras el juego.

Uno que cambia todas las texturas del juego: [Faithful 4K Texture Pack](https://gamebanana.com/mods/760608),
de Berny23.

**Con el launcher (lo fácil).** Opciones > Texturas HD > **Instalar un pack de texturas…**, y eliges
el `.zip` o `.7z` del pack tal como lo bajaste. El launcher lo descomprime en
`UserData/texture_replacements/<nombre del pack>` y enciende las **Texturas HD**. Cada pack
instalado aparece debajo: Enter o ◀ ▶ lo activan o desactivan (desactivado, espera en
`UserData/texture_packs_off`).

**A mano.**

1. Descomprime el pack que bajaste (en Windows, clic derecho > Extraer todo; un `.7z` necesita
   7-Zip).
2. Abre la carpeta `UserData/texture_replacements` de la carpeta del juego (la abre **Abrir la
   carpeta de las texturas HD** del launcher; si no está, créala).
3. Copia ahí la carpeta del pack tal como viene: no importa qué carpetas traiga dentro, el juego
   busca en todas los archivos `tex1_…`.
4. Enciende las **Texturas HD** (launcher > Opciones, o en RecompLauncher), o escribe
   `texture_replacements = true` debajo de `[video]` en `UserData/Config.toml`.

Para quitar un pack, mueve o borra su carpeta.

**Con RecompLauncher.** Tiene el ajuste **HD textures** y un botón **Open the HD textures folder**:
copia ahí el pack a mano como arriba. (El launcher del juego, `Launcher.exe` en la carpeta del
juego, también lo puede instalar desde el `.zip`; los dos usan el mismo `UserData`.)

**En Android.** Mantén presionado el ícono de la app y elige **Texturas HD**. Ahí, **Elegir el .zip
de un pack** (tal como lo bajaste) o **Elegir la carpeta de un pack** (si ya está descomprimido; un
`.7z` hay que descomprimirlo antes) copia el pack a la app y enciende las Texturas HD. Cada pack
instalado es un botón que lo activa o desactiva, y **Jugar** abre el juego. Abrir la app como
siempre sigue entrando directo al juego.

**Hacer un pack.** **Guardar las texturas del juego** (launcher > Opciones, o RecompLauncher) guarda
cada textura que dibuja el juego en `UserData/Cache/texture_dumps`, en `.dds`, ya con el nombre que
tiene que llevar su reemplazo. Edita las que quieras, conserva el nombre (`.png` o `.dds`) y ponlas
en una carpeta de `texture_replacements`. Guardar ocupa mucho espacio (cerca de 1 GB por minuto de
juego) y hace el juego un poco más lento, así que apágalo cuando tengas lo que necesitas.

## Logros

El juego tiene [Recomp Achievements](https://recomplauncher.com/achievements), los logros de
RecompLauncher (no RetroAchievements). Funcionan cuando el juego se abre desde
[RecompLauncher](https://recomplauncher.com), en una computadora o en Android: RecompLauncher
muestra cada logro, lo guarda en tu perfil y lo pone en sus tablas de clasificación. Abierto de
cualquier otra forma (el launcher del juego, `play.cmd`, un acceso directo), el juego se juega
igual que siempre y no se desbloquea nada.

La lista de logros se escribe en recomplauncher.com, no en este repositorio: es un conjunto de
reglas sobre la memoria del juego, revisadas una vez por cuadro, así que puede crecer o
corregirse sin una versión nueva del port.

**Los trucos hacen que los logros cuenten como Casual.** Un logro cuenta en las tablas (Ranked)
solo si la sesión no tuvo ningún truco de verdad. Estos hacen Casual todo logro que venga
después: los trucos (estamina, dinero, madera, piedra o alimento infinitos, y detener el tiempo,
ya sea encendidos desde el inicio o en F10) y los botones de prueba de Amor para todos. Los
gráficos (imagen, resolución, interpolación de cuadros, antialiasing, texturas HD), los controles,
la carga rápida, el avance rápido, los mods de caminar y actuar más rápido y los demás mods nunca
lo hacen.

## Jugar en Windows

1. En [Releases](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/releases), descarga
   `HarvestMoonAnimalParade-windows-x64.zip` o, en una PC con Windows en ARM (Snapdragon X),
   `HarvestMoonAnimalParade-windows-arm64.zip`. No traen datos del juego.
2. Descomprímelo en una carpeta corta, como `C:\HMAP`.
3. Haz doble clic en `play.cmd`. Se abre el launcher: elige la imagen de tu disco (.rvz, .iso o
   .wbfs) y luego **Preparar el juego**. La primera vez extrae el disco, traduce el juego y lo
   compila, lo que tarda varios minutos; después, **Jugar** lo abre al instante.

Los pasos completos están en [packaging/windows/README.txt](packaging/windows/README.txt). La
configuración, las partidas y los registros quedan en `UserData\`.

## Jugar en Linux o macOS

Los paquetes son `HarvestMoonAnimalParade-linux-x86_64.tar.gz`, `-linux-aarch64.tar.gz` (una
Raspberry Pi 5, una Nintendo Switch con switchroot Linux) y `-macos-arm64.zip` (Apple Silicon).
Descomprime uno y abre `AnimalParadeLauncher` (en una Mac, `Animal Parade.command`); se abre en el
navegador y funciona como en Windows. Linux solo necesita un controlador Vulkan y un sistema de 2023
en adelante (glibc 2.38: SteamOS actual, Ubuntu 24.04, Fedora 39, Debian 13): el paquete trae su
compilador y las bibliotecas de C y C++ para compilar, así que no hay que instalar nada (una Steam
Deck funciona tal cual, en modo escritorio). macOS necesita las herramientas de línea de comandos de
Apple (`xcode-select --install`). Los pasos están en [packaging/unix/README.txt](packaging/unix/README.txt).

## Jugar en Android

1. En [Releases](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/releases), descarga el
   APK (`HarvestMoonAnimalParade-v0.5.0-android.apk`) e instálalo. Android 10 o más nuevo, de 64 bits, con
   Vulkan; una Nintendo Switch con switchroot Android cuenta.
2. Ábrelo: empieza con el mismo launcher que en la computadora (ajustes, mods, trucos y packs de
   texturas), que se usa tocando la pantalla o con un control. **Elegir el disco** pide la imagen de
   tu disco (.iso, .rvz, .wbfs, .wia o .ciso); la app la desempaca una sola vez, lo que tarda unos
   minutos y ocupa unos 5 GB, y arranca el juego. El APK trae el código del juego traducido a ARM64 y
   ninguno de los archivos del disco: esos salen de tu disco.

Sin control, la pantalla muestra un control Classic de Wii: los sticks a los lados, la cruceta,
A B X Y, L y R, y − HOME +. Un dedo en cualquier otro lugar es el puntero del Wii Remote. El menú F10 se
abre con ≡, con Atrás de Android, con el botón Guía de un control o con los dos sticks presionados,
y en el teléfono se ve más grande y también se maneja con el control. **Controles táctiles** en
Opciones del launcher: Automático (escondidos desde el inicio si hay un control conectado; al tocar
vuelven hasta que uses el control), Siempre o Nunca. Los botones del control se cambian en la pestaña
Controles del launcher.

**Usar el menú F10 (estados guardados, trucos, mods):**

- **Tocando:** ya abierto, toca lo que quieras, como si le dieras clic en la computadora. Toca
  **Save states** y cada ranura tiene sus botones **Save**, **Load** y **Delete**; **Cheats** y
  **Mods** están en la misma barra y se prenden con un toque. Para volver al juego, toca ≡ otra vez,
  presiona Atrás o toca **Hide**.
- **Con un control:** la cruceta o el stick izquierdo mueven, A abre y presiona, B regresa; B en la
  barra misma vuelve al juego. El mod *Save states on the controller* (launcher > Mods > Calidad de
  vida, o *F10 > Save states*) además deja mantener Back/Select (−) y presionar RB para guardar, LB
  para cargar y la derecha de la cruceta para la siguiente ranura. Ese atajo necesita un control de
  verdad: los botones de la pantalla no lo hacen.

![El control Classic en pantalla](docs/images/android-touch-controls.jpg)

Con dos pantallas, como en la AYN Thor, la mochila y el mapa pueden quedarse abiertos en la de abajo: mira
[Doble pantalla](#doble-pantalla-ayn-thor).

Cómo se hace el APK a partir de un disco está en
[packaging/android/README-Android.txt](packaging/android/README-Android.txt) y
[android/README.md](android/README.md). La versión de Android todavía no se ha probado en muchos
dispositivos, y en Android 10 solo en un emulador y sin el juego.

### El launcher

El launcher prepara y abre el juego y tiene sus ajustes principales: el idioma, la imagen, la
interpolación de cuadros, la resolución, el antialiasing, la pantalla completa y la API gráfica. **Controles**
dice arriba si hay un control conectado (y cuál), y a cada botón del Wii Remote y del Nunchuk, y al
avance rápido, le da cualquier tecla o botón del control, en dos columnas; ahí mismo se configuran
el segundo jugador y los Wii Remotes reales. Está en inglés o en español, y se usa con el mouse, el
teclado o un control (cruceta, A, B, LB y RB). Cuando sale una versión nueva, la pestaña Juego
empieza con **Actualizar a la vX**: con un clic la baja, la pone encima de la carpeta (tus partidas y
ajustes se quedan) y muestra las novedades; sin internet no cambia nada, y *Buscar versiones nuevas*
en Opciones lo apaga.

| Juego | Opciones | Controles |
|---|---|---|
| ![La pestaña Juego del launcher](docs/images/launcher-game.png) | ![La pestaña Opciones del launcher](docs/images/launcher-options.png) | ![La pestaña Controles del launcher](docs/images/launcher-controls.png) |

En **Mods** cada mod es un interruptor, todos apagados hasta que los actives, así que recién
instalado el juego es el original; los mods de velocidad tienen una barra de ×1.25 a ×5.

![La pestaña Mods del launcher](docs/images/launcher-mods.png)

## Preguntas frecuentes

**La primera vez tarda varios minutos en abrir.** La primera vez, `play.cmd` extrae el disco,
traduce el código del juego y lo compila. Las siguientes solo compila lo que cambió.

**El juego va lento en una laptop con Windows en ARM (Snapdragon X).** Usa el paquete ARM64.
El de x64 también funciona ahí, pero con la emulación de x86-64, que es más lenta.

**La imagen sale partida a la mitad, o hay cosas que parpadean (Snapdragon X / GPU Adreno).**
Es un driver de gráficos Adreno viejo con Direct3D 12. Actualiza el driver con la app
*Snapdragon Control Panel* (Microsoft Store) o la app de soporte del fabricante de tu laptop.

**Vulkan se detiene con "Device lost", va lento o muestra colores raros.** Algunas GPU, entre
ellas Adreno, solo le dan a Vulkan un modo reducido. Cambia a Direct3D 12 (*Automatic* en
*F10 > Graphics > Graphics API*) y reinicia.

**En Android el mundo sale negro, o la imagen parpadea y pierde texturas.** Algunas GPU de
celular dibujan mal el juego con Vulkan. *Automatic* ya usa OpenGL ES en las conocidas (Adreno
7xx, PowerVR), menos en la AYN Thor, cuya Adreno 740 lo dibuja bien con Vulkan y más rápido. En otro
celular, elige OpenGL ES en los ajustes de la app o en *F10 > Graphics > Graphics API* (≡ o el botón
Atrás de Android abren F10) y reinicia el juego.

**El juego se cerró solo al arrancar.** Si el renderer que eligió *Automatic* cerró el juego (un
fallo del driver de gráficos) o perdió la GPU, el siguiente arranque usa solo el siguiente
renderer (en Android OpenGL ES, en Windows Vulkan). *F10 > Graphics* lo dice, y *Try it again*
vuelve al primero. Un driver de gráficos nuevo también lo vuelve a probar.

**La imagen se ve borrosa o de baja resolución.** El juego empieza a los 480p de la Wii, como el
original. Sube la *Resolución* en Opciones del launcher (o en *F10 > Graphics*): 1080p, 1440p o
4K, según tu pantalla, o *La de la ventana* para que coincida con la ventana.

**El juego va lento en mi celular.** Deja apagados la interpolación de cuadros y el antialiasing, como
vienen. Si sigue lento, elige *360p* en *Resolución* del launcher (*0.75x* en F10): dibuja poco más de la
mitad de los puntos del original, así que se ve más borroso y le pesa menos al chip gráfico. Si la
velocidad no cambia, es el procesador el que no alcanza, y ningún ajuste ayuda con eso.

**El contador de FPS dice 30.** El juego corre a 30 cuadros por segundo, como en la Wii. Activa
*Frame interpolation* en F10 para ver el doble, el cuádruple o el séxtuple.

**Elegí 120 o 180 FPS y sigo viendo 60.** La pantalla está a 60 Hz, y nadie ve más imágenes de las
que ella muestra. *Frame interpolation*, en *F10 > Graphics*, dice a cuántos Hz va y si puede ir más
rápido. Eso se elige en los ajustes de pantalla del sistema o, en un teléfono o una consola portátil,
en los suyos. En Android el juego pide esa velocidad por su cuenta, pero el aparato decide. Hay
pantallas que van un poco más lento de lo que dicen: una AYN Thor dice 120 Hz y va a 117.7, así que
117.7 FPS es todo lo que da.

**Con la interpolación, en algunas zonas el contador no llega a los FPS elegidos.** En zonas
pesadas, cuando un cuadro del juego llega tarde no hay cuadro que meter para él. La velocidad
del juego no cambia; baja la interpolación o la resolución si te molesta. Si lo reportas, adjunta
el registro (la carpeta más nueva de `UserData\Logs`): ahí dice qué frena el juego.

**Con la imagen ancha algo se ve mal en las orillas, o un menú se ve estirado.** El juego se
hizo para 4:3. Elige *Original (4:3)* en *F10 > Graphics > Picture* y, por favor, avisa dónde
pasó.

**Cambié el idioma y no cambió nada.** Reinicia el juego: lee el idioma una sola vez, al
arrancar.

**La pantalla de título muestra el logo japonés.** En cualquier idioma que no sea inglés, el
disco de EE. UU. solo tiene el logo japonés para mostrar (ver *Problema conocido* arriba).

**¿Cómo uso el puntero del Wii Remote?** Con el mouse: es el puntero, clic izquierdo es A y clic
derecho es B. Los botones del mando y del teclado se cambian en la pestaña Controles del launcher o en F10.

**¿Dónde están mis partidas?** En `UserData\NAND\`, junto a la configuración
(`UserData\Config.toml`). Copia toda la carpeta `UserData` para guardarlas.

**El juego se cerró con un mensaje.** El mensaje dice por qué. Abre un issue con él y la
carpeta más reciente de `UserData\Logs`.

**¿Hay trucos?** Ocho, en la pestaña Trucos del launcher y en el menú F10 del juego (Cheats, donde
se activan y desactivan mientras juegas), todos apagados hasta que los
enciendas: estamina infinita, dinero infinito (se queda en 999,999 G), madera infinita, piedra
infinita, alimento infinito (heno y pienso), detener el tiempo (dormir sí lleva al día
siguiente), y cariño más rápido de los aldeanos y de los animales (lo que sube los corazones los
sube de ×2 a ×64). Cómo funcionan: [docs/MODS.md](docs/MODS.md). Los códigos que cambian
las instrucciones del juego (Gecko, Action Replay) no pueden funcionar en un juego recompilado.

**¿Funciona con RecompLauncher?** Sí. Cada paquete de computadora trae un `recomplauncher.json`:
RecompLauncher pide tu disco, lo revisa, compila el juego sin ventana, y su botón Jugar abre el
juego; los mods y los trucos salen en la página del juego. Ver
[docs/RECOMPLAUNCHER.md](docs/RECOMPLAUNCHER.md).

## Para desarrolladores

Necesitas Python 3.11+.

```sh
python3 -m pip install -r requirements-dev.txt   # capstone, pytest, ruff

# 1. Extrae tu disco a orig/RBIEE9 (en Dolphin: clic derecho en el juego →
#    Propiedades → Sistema de archivos → clic derecho en la partición de datos →
#    Extraer partición completa) y comprueba que sea el binario correcto
python3 tools/check_disc.py

# Los archivos de direcciones de la versión europea se escriben a partir de
# los de EE. UU.; con los dos discos extraídos (orig/RBIEE9 y orig/RBIP99):
python3 tools/port_release.py

# 2. Regenera el mapa de funciones y corre las pruebas
python3 tools/analyze.py
python3 -m pytest

# 3. Lee cualquier función
python3 tools/disasm.py OSInit
```

En Windows usa `py` en lugar de `python3`. En una PC con procesador ARM, instala el Python
**x64**: `capstone` no publica paquete precompilado para Windows ARM64.

Cómo funciona el port: [docs/NATIVE_RUNTIME.md](docs/NATIVE_RUNTIME.md) (el runtime y cada
cambio hecho para este juego), [docs/FUNCTION_MAP.md](docs/FUNCTION_MAP.md) (el mapa de
funciones, 17 142 funciones) y [docs/PLAN.md](docs/PLAN.md).

## Repositorios relacionados

- **[HMMMGC](https://github.com/RodoLy/hmmmgc)**: de ahí vienen las herramientas de `tools/` y
  las pruebas. Funcionaron sin cambios en este juego.
- **Repositorio de investigación de Animal Parade** (descompilación): la organización del
  disco, los nombres originales de archivos y clases, y el menú de desarrolladores oculto.

## Agradecimientos

- **[WiiCompiled](https://github.com/patchzyy/wiicompiled)**, de [patchzyy](https://github.com/patchzyy), por el runtime
  sobre el que está hecho todo el port.
- [Berny23](https://github.com/Berny23) por la versión europea (pull request [#24](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/pull/24)).
- [xArtXtrAx](https://github.com/xArtXtrAx) por el código, las direcciones y las pruebas de las acciones más rápidas
  ([#3](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues/3)), la pesca y las pláticas más rápidas y los multiplicadores de cariño ([#9](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues/9)), y los
  cambios de zona y el inicio más rápidos (pull request [#10](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/pull/10)): su
  [propuesta Seamless World](docs/SEAMLESS_WORLD_PROTOTYPE.md) se volvió la opción **Ultrarrápidas** de los
  cambios de zona más rápidos; su precarga del disco en memoria se quedó fuera, porque no los hacía más rápidos.
- TNTkryzt por los códigos Gecko en los que se basan los trucos, y [sandwich11132](https://github.com/sandwich11132) y
  [akuntm99-stack](https://github.com/akuntm99-stack) por traerlos ([#8](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues/8), [#22](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues/22)).
- Todos los que propusieron una idea o reportaron un problema en los issues: mucho de este port
  salió de ahí.

## Licencia

GNU General Public License, versión 3 o posterior (GPL-3.0-or-later), igual que HMMMGC,
ModernGekko y DolRecomp. El texto completo está en [LICENSE](LICENSE). El juego no se incluye
ni se distribuye; las capturas son del port corriendo un disco original.

La biblioteca de logros de `third_party/RecompAchievements` tiene su propia licencia, la Recomp
Achievements License 1.0 ([su LICENSE](third_party/RecompAchievements/LICENSE)), que deja a un
juego de código abierto usarla con la licencia del propio juego, y trae rcheevos y cJSON con la
licencia MIT. Los paquetes traen las tres en `licenses/`.
