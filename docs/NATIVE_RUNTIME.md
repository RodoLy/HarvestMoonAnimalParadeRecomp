# Native runtime / Runtime nativo

[Español](#español) · [English](#english)

---

## Español

Este documento es la lista de trabajo para que el juego corra **sin el núcleo
de Dolphin**, con [WiiCompiled](https://github.com/patchzyy/wiicompiled) como
base: su traductor convierte el código del juego en C++ y su runtime reemplaza
las funciones del SDK de Nintendo (gráficos, sistema, disco, controles, audio)
por código nativo, con [aurora](https://github.com/encounter/aurora) para los
gráficos. Es la misma ruta que tomó el recomp de *Magical Melody*
([HMMMGC](https://github.com/RodoLy/hmmmgc), `docs/NATIVE_RUNTIME.md`), y con
las mismas herramientas.

### Por qué Animal Parade encaja mejor que Magical Melody

WiiCompiled se hizo para Mario Kart Wii, un juego de Wii como este. Tres cosas
que para *Magical Melody* (GameCube) son trabajo nuevo, aquí ya están:

- **Wii Remote, Bluetooth y memoria interna.** WiiCompiled no reemplaza WPAD,
  la pila Bluetooth ni NAND: emula los dispositivos de IOS que hay debajo
  (`/dev/usb/oh1/57e/305` para el Bluetooth, con soporte para Wii Remotes de
  verdad; `/dev/fs` para la memoria interna; `/dev/es`), y deja que el código
  de esas bibliotecas corra traducido. En este juego son 841 funciones
  (BTE 703, WUD 44, WPAD 43, NAND 51) que no hay que escribir.
- **El audio.** WiiCompiled reemplaza lo que está debajo de AX (el DMA de AI y
  el DSP) con un microcódigo propio que lee los bloques de parámetros de cada
  voz **con la forma de Wii**. Para *Magical Melody* había que adaptarlo a la
  forma de GameCube; aquí no.
- **Sin tarjeta de memoria ni ARAM.** El juego guarda en NAND, así que CARD,
  EXI y AR/ARQ (lo más grande que le falta a *Magical Melody*) no hacen falta.

### Cómo se midió

1. `tools/sdk_signatures.py` nombró 789 funciones del SDK con la base de firmas
   de Dolphin ([FUNCTION_MAP.md](FUNCTION_MAP.md)).
2. `tools/find_library_entry_points.py <biblioteca>` lista, para cada
   biblioteca, las funciones que el resto del juego llama: las que un runtime
   nativo tiene que dar.
3. Las que reemplaza WiiCompiled se leyeron de sus macros
   `PPC_NATIVE_OVERRIDE` y `PPC_NATIVE_OVERRIDE_VOID` (552 direcciones, commit
   `27ff3b0`) y se nombraron con su mapa de Mario Kart Wii
   (`projects/mkwii/MAP.txt`) y con el nombre de su función de C++. Todo esto
   lo hace `tools/wiicompiled_coverage.py OS DVD VI --wiicompiled <copia>`.
4. Se cruzaron las dos listas por nombre. Una función sin nombre no se puede
   cruzar todavía. GX, OS, DVD y VI se nombraron con el mapa de *Mario Kart
   Wii* (`tools/name_from_reference_map.py`) y leyendo el código de lo que el
   mapa no ubicó (ver [FUNCTION_MAP.md](FUNCTION_MAP.md)).

### Resultado (2026-11-08)

| Biblioteca | Lo que el juego llama | Con nombre | Ya lo da WiiCompiled | Cómo se cubre |
|---|---:|---:|---:|---|
| GX (gráficos) | 129 | 117 | **98 de 117** | Nativa, con aurora. Las otras 19 corren traducidas. |
| OS (sistema) | 108 | 101 | 36 | Nativa en parte: hilos, alarmas, interrupciones, caché. |
| PPC (registros del procesador) | 23 | 23 | 15 | Nativa en parte; el resto toca registros que no existen fuera de la consola. |
| DVD (disco) | 25 | 22 | 5 | Nativa: lectura de la carpeta extraída. |
| VI (video) | 34 | 31 | 12 | Nativa. |
| PAD (control de GameCube) | 6 | 5 | 4 | Nativa. |
| AI / DSP / AX / AXFX (audio) | 60 | 47 | 11 | Debajo de AX, nativo; AX corre traducido. |
| IPC / IOS | 41 | 33 | 7 | Los dispositivos de IOS son nativos; la biblioteca corre traducida. |
| NAND, SC, WPAD, KPAD, WUD, BTE | 248 | 121 | 11 | Corren traducidas sobre los dispositivos de IOS. |
| MTX, MEM, ARC, WENC, EXI, SI, DB | 87 | 63 | 5 | Código normal: corre traducido. |
| **Total** | **761** | **563** | **204** | |

Lo importante es la primera fila: **de las 117 funciones de GX que el juego
llama y ya tienen nombre, WiiCompiled da 98.** Las otras 19 no son un bloqueo,
porque corren traducidas:

- 14 solo leen o escriben memoria: los ocho getters de `GXTexObj`,
  `GXInitLightPos`, `GXInitLightColor`, `GXAdjustForOverscan`,
  `GXGetYScaleFactor`, `GXGetScissor` y `GXSetMisc`. Las dos últimas leen y
  escriben la estructura `gx` del juego, así que al armar la capa hay que
  revisar que las versiones nativas de WiiCompiled la mantengan.
- 3 escriben en la tubería de GX (`GXInvalidateVtxCache`, `GXSetCopyClear`,
  `GXSetDispCopyYScale`), y eso ya pasa por el decodificador de la FIFO de
  WiiCompiled (ver abajo).
- `GXSetDrawSyncCallback` guarda una función que el runtime tiene que llamar
  cuando la GPU llegue a un *token* de sincronización.
- `GXReadGPMetric` lee contadores de rendimiento del procesador de comandos;
  basta con que devuelva ceros.

Quedan 12 sin nombre, funciones pequeñas que el juego solo usa por puntero
para mandar vértices.

### OS, DVD, VI y PPC: qué se hace nativo (decidido 2026-11-08)

Aquí WiiCompiled no da la biblioteca entera sino una parte: **36 de 101 en OS,
5 de 22 en DVD, 12 de 31 en VI, 15 de 23 en PPC.** Las demás corren
traducidas. La duda era si eso obliga a hacer nativas enteras las partes de OS
donde una función nativa y una traducida comparten estado (hilos, alarmas,
mutex). **No hace falta**, por tres razones:

1. **WiiCompiled guarda el estado donde lo guarda el SDK.** Sus hilos nativos
   leen y escriben las mismas estructuras `OSThread` en la memoria del juego,
   con los mismos campos (`state` en `0x2C8`, `suspend` en `0x2CC`…), y las
   mismas colas. Una función traducida que toca esas estructuras ve lo mismo
   que la nativa.
2. **Esa mezcla ya funciona en *Mario Kart Wii*.** De las funciones que aquí
   corren traducidas, casi todas también existen allí y WiiCompiled también
   las deja traducidas: `OSCancelAlarm` junto a un `OSSetAlarm` nativo,
   `OSInitMutex` junto a `OSLockMutex`, `OSDisableScheduler` junto al
   planificador nativo. `tools/wiicompiled_coverage.py` separa las dos clases:

   | Biblioteca | Nativas | Traducidas, también en *Mario Kart Wii* | Traducidas, solo en este juego |
   |---|---:|---:|---:|
   | GX | 98 | 17 | 2 |
   | OS | 36 | 62 | 3 |
   | PPC | 15 | 8 | 0 |
   | DVD | 5 | 17 | 0 |
   | VI | 12 | 18 | 1 |

3. **Lo que sí hay que hacer es darle a WiiCompiled las direcciones de este
   juego.** Su OS nativo busca 25 cosas en direcciones fijas de *Mario Kart
   Wii* (`MKW_GADDR`): las colas de hilos, `IdleContext`, la cola de alarmas,
   los contadores del planificador, las variables de `OSStateTM.c` y cinco
   funciones. Están todas en
   [`wiicompiled/RBIEE9-os-addresses.txt`](../wiicompiled/RBIEE9-os-addresses.txt),
   cada una con la función de este juego que la toca, y
   `tests/test_wiicompiled_addresses.py` las comprueba contra `main.dol` y
   contra el código de WiiCompiled. Tres son solo de *Mario Kart Wii* (el
   gestor de RFL y los hilos de su reproductor THP) y aquí no se usan.

**Las seis mezclas nuevas**, las funciones que nadie ha corrido todavía junto
al OS nativo:

- `GXAdjustForOverscan` y `VISetGamma`: solo cuentas, o llaman a funciones que
  en *Mario Kart Wii* ya corren traducidas (`__VISetGamma`). Sin riesgo.
- `__OSGetIOSRev`: lee la versión de IOS en `0xC0003140`, la misma palabra que
  WiiCompiled escribe en `0x80003140` (es el espejo sin caché). Solo la llama
  `OSShutdownSystem`.
- `GXReadGPMetric`: lee contadores del procesador de comandos en
  `0xCC00xxxx`, y WiiCompiled deja esa zona sin acceso a propósito, para avisar
  del hardware que falta. Necesita un reemplazo nativo que devuelva ceros. La
  llama una sola función del juego, que no parece llamarse desde ningún lado
  (quizá es de depuración).
- `OSSetIdleFunction` y `OSGetIdleFunction`: el juego instala una función
  propia como hilo ocioso (`0x8021D008` o `0x8021DA54`, con 4 KB de pila en
  `0x805E94B8`). Corre con prioridad 31, solo cuando no hay nada más listo.
  Hay que comprobar que el planificador nativo de WiiCompiled le dé turno: en
  *Mario Kart Wii* nunca hay un hilo así.

**Una nota sobre WiiCompiled.** Reemplaza `OSSuspendThread` en `0x801AA6A8`,
pero su mapa de *Mario Kart Wii* pone `OS::SuspendThread` en `0x801AA824` y
no nombra `0x801AA6A8`. Mi primera cuenta usaba solo los nombres del mapa y
por eso daba `OSSuspendThread` como traducida; la herramienta ahora lee
también el nombre de la función de C++ y avisa de estos casos.

### Las direcciones de este juego para el código nativo (2026-11-08)

El código nativo de WiiCompiled no solo reemplaza funciones: también lee y
escribe variables del SDK y llama a funciones del juego, siempre en
direcciones de *Mario Kart Wii* (`MKW_GADDR`). Para usarlo aquí, cada una
necesita la dirección de este juego. Están en `wiicompiled/RBIEE9-*-addresses.txt`,
una tabla por parte, y `tests/test_wiicompiled_addresses.py` comprueba cada
fila contra `main.dol` (la función del juego que toca la dirección) y que cada
tabla tenga justo las direcciones del código de WiiCompiled que cubre.

| Tabla | Direcciones | Ubicadas | Solo de *Mario Kart Wii* | Por encontrar |
|---|---:|---:|---:|---:|
| OS | 25 | 22 | 3 | 0 |
| GX | 36 | 23 | 13 | 0 |
| VI | 14 | 13 | 1 | 0 |
| Audio (AI, DSP, la tarea de AX) | 25 | 25 | 0 | 0 |
| DVD y NAND | 27 | 23 | 0 | 4 |
| SC | 3 | 2 | 0 | 1 |
| **Total** | **130** | **108** | **17** | **5** |

**Cómo se encontraron.** Las variables de un mismo archivo del SDK quedan en
el mismo orden en los dos juegos, así que casi siempre basta con una variable
segura para ubicar las vecinas, que quedan a la misma distancia: por ejemplo,
las del `.sbss` de GX están 0x332E058 bytes más adelante que en *Mario Kart
Wii*, y la siguiente después de `DrawDone` es justo el callback de
`GXSetDrawDoneCallback`. Cada candidata se confirma con una función de este
juego que la toca (`tools/code_facts.py` ahora lee también las direcciones de
datos que carga y guarda una función). Donde la distancia no sirve, la
variable se identifica por lo que hace el código: el `dvd.c` de este juego es
más nuevo y tiene más variables, así que `DVDInitialized` y `PausingFlag` se
encontraron leyendo `DVDInit` y `DVDResume`.

**Lo que es solo de *Mario Kart Wii*:** su motor EGG (los vértices de
`EGG::DrawGX`, las constantes de niebla, `EGG::AsyncDisplay`), su gestor de
RFL y los hilos de su reproductor THP. Tampoco se cubren `task_thread.cpp` ni
`boot_race.cpp`, que son de ese juego.

**Lo que falta:** cuatro variables de `dvd.c` (`Canceling`, `ResumeFromHere`,
lo que espera `DVDCancelAll` y `executing`) y el búfer de
`SCGetProductCode`, que este juego no parece usar.

**Para hacerlo posible** se nombraron con el mapa de *Mario Kart Wii* AX (59
funciones), AXFX (13), IPC (20), SC (16), MTX (10), PAD (6), SI (5), AI (4),
DSP (4) y DVD (1); los detalles están en [FUNCTION_MAP.md](FUNCTION_MAP.md).
`tools/name_from_reference_map.py` ganó `--range` para una biblioteca con muy
pocos nombres propios. También dejó de usar dos tipos de nombres: los que el
mapa repite y los que el mapa inventa para funciones `static`
(`AXFXReverbStdExp__AllocDelayLine`). Y conserva el guion bajo de `IOS_` e
`ISFS_`. Seis funciones más se nombraron leyendo su código
(`tests/test_names_for_wiicompiled.py`).

### El juego escribe en la tubería de GX por su cuenta

En *Magical Melody* solo la biblioteca GX y ocho funciones pequeñas escriben
directo en la tubería de GX (`0xCC008000`). En *Animal Parade* son **121
funciones con 1 944 escrituras, y 41 de ellas están fuera de GX**: código del
juego y del motor que dibuja vértices sin pasar por las funciones del SDK
(`tools/find_gx_pipe_writers.py`). Con un runtime que solo reemplazara
funciones de GX, eso se perdería. WiiCompiled ya lo resuelve: toda escritura a
`0xCC008000` desde código traducido pasa por su decodificador de la FIFO de GX
(`GX_HLE_FIFO_Write32`), así que no es un bloqueo.

### El bucle ocioso

El hilo ocioso del sistema da vueltas en `0x8025ACE0`
(`while (RunQueueBits == 0)`, justo después de `OSSetCurrentContext` y
`OSEnableInterrupts`). Con ModernGekko se le dice al runner que lo salte
(`config/RBIEE9/game_settings.ini`); un runtime nativo tiene que dormir ahí en
vez de girar.

### El traductor de WiiCompiled (2026-11-08)

**Tradujo el juego entero.** Con el manifiesto `wiicompiled/RBIEE9.yml` y el
mapa de `tools/export_wiicompiled_map.py`, `translate-recursive 0x80004050`
tradujo **17 217 funciones en unos 35 segundos** (2 hilos), sin una sola
instrucción que no conozca (`allow_unsupported_instructions` está apagado, así
que una sola lo habría detenido). Escribió 17 217 archivos de C++ (146 MB) y
`RuntimeConfig.h` con las bases de small data.

| | |
|---|---:|
| Funciones alcanzadas desde `__start` por el grafo de llamadas | 4 114 |
| Agregadas desde el mapa (punteros, vtables, tablas) | 13 103 |
| Traducidas en total | 17 217 |
| Llamadas en línea (*leaf inlining*) | 24 041, en 6 256 funciones |

Sin el mapa, el traductor solo habría visto la cuarta parte del juego.

**Dos cosas que hubo que corregir:**

1. **Las llamadas fuera de la RAM.** `__OSDBJump` (`0x80251B90`) termina con
   `bla 0x60`, un salto al depurador de la consola, y el traductor se detenía
   ahí. Es lo mismo que le pasó a *Magical Melody*.
   `patches/wiicompiled/skip-calls-outside-ram.patch` hace que no siga
   direcciones fuera de la imagen del programa.
2. **Las funciones nativas de Mario Kart Wii.** Si el manifiesto no dice dónde
   están las funciones nativas, el traductor lee las de `runtime/src`, que
   están en las direcciones de Mario Kart Wii. Con eso trató 583 direcciones de
   este juego como funciones nativas: no las metía en línea y, en 582, suponía
   los efectos de registros de otra función al llamarlas. Se notó en el código
   generado (24 041 llamadas en línea con la corrección, 23 953 sin ella). El
   manifiesto ahora apunta a su propia carpeta (`native_registration_root`),
   que solo tiene las nativas de la capa (abajo).

### La capa: las nativas de WiiCompiled en las direcciones de este juego (2026-11-08)

WiiCompiled ya traduce direcciones entre regiones: todo registro de una
nativa y todo `MKW_GADDR` pasan por `GuestRegion::Map`, que convierte una
dirección PAL en la de la región compilada con un desplazamiento por tramo.
**La capa agrega este juego como un destino más de ese mapa**, con una tabla
explícita en lugar de tramos:

- `patches/wiicompiled/foreign-game-addresses.patch` agrega el destino
  `ForeignGame` a `guest_region.h`. Lee la tabla
  `guest_abi/foreign_game_addresses.inc` y los datos del juego en
  `guest_abi/foreign_game_facts.inc`. Una nativa registrada en una dirección
  que este juego no tiene no se registra (el registro salta la dirección 0), y
  un `MKW_GADDR` de una dirección así detiene el runtime cuando se llega a él.
  Sin la tabla, las tres regiones de *Mario Kart Wii* compilan como antes.
- `patches/wiicompiled/aurora-storage-buffer.patch` (dentro de `aurora-main`,
  que es un submódulo) sube de 8 a 32 MiB el búfer donde aurora pone los
  arreglos de vértices de cada cuadro: justo después del paseo en carreta del
  inicio, este juego pide un poco más de 8 MiB y aurora se detenía.
- `patches/wiicompiled/aurora-overrun-layout.patch` hace que el aviso de aurora
  sobre un dibujo con menos datos de los que espera diga también qué formato
  de vértices usó para calcular su tamaño.
- `patches/wiicompiled/aurora-interpolation-30fps.patch` deja que la
  interpolación de cuadros inserte cuadros en un juego que va a 30 FPS, como
  este, y no solo en uno de 60.
- `patches/wiicompiled/aurora-interpolation-shared-camera.patch` (va después de
  los demás parches de aurora) arregla dos cosas del cuadro insertado que la
  interpolación dejaba en el lugar del cuadro siguiente mientras el resto iba a
  mitad de camino, y que por eso parpadeaban:
  - las matrices de textura que proyectan la posición o la normal del vértice
    (una sombra o una luz puesta sobre el suelo) ahora también se mezclan,
    aunque se muevan más de una textura entera en un cuadro: la sombra de un
    personaje cubre un trozo chico del mundo, y al correr su matriz avanza más
    que eso (la sombra bajo los pies parpadeaba al correr en la mina de Garmon).
    Las que mueven coordenadas de textura (una textura que se desplaza o cambia
    de cuadro) se dejan como están;
  - un dibujo que no encuentra pareja en el cuadro anterior sigue el movimiento
    de otro que sí la encontró y usa la misma matriz.
  El registro lo cuenta cada 300 cuadros (`texgen matrices projecting ...` y
  `unpaired one-matrix draws, ...`).
- `patches/wiicompiled/aurora-wide-picture.patch` es la pantalla ancha: ensancha
  la imagen que el juego dibuja en 4:3 y deja en su lugar lo que el juego copia
  de una parte de la imagen (sombras, el brillo). Un dibujo plano que podría
  ser de esos se deja al ancho del juego; si al final del cuadro ninguna copia
  lo leyó, era parte de la imagen (un cuadro de diálogo, su texto) y se lleva
  al centro antes de que el cuadro llegue a la tarjeta gráfica. Así un cuadro
  de diálogo no sale con huecos aunque el juego haga sus copias en otro orden.
- `patches/wiicompiled/aurora-thread-load.patch` lleva la cuenta de cuánto
  trabajan el hilo que le pasa los cuadros a la tarjeta gráfica y el
  procesador de la FIFO de GX, y de cuánto espera el hilo de GX al primero. El
  runtime la junta con la del hilo del juego y la anota en el registro cada
  300 cuadros (`[perf] last 300 frames, ... ms each; busy per frame: game
  thread ... (and ... waiting for the GX work), GX thread ..., FIFO thread ...,
  render thread ...`). Si el juego va lento, el hilo que está ocupado casi todo
  lo que dura un cuadro es el que lo frena.
- `patches/wiicompiled/aurora-readback-wait.patch` añade `AuroraReadbackWait`:
  espera a que vuelva de la tarjeta gráfica una lectura de copias pedida en un
  cuadro que ya terminó. El runtime la usa para las copias que el juego lee con
  la CPU, como sus fotos (ver «Las fotos de la cámara»).
- `patches/wiicompiled/aurora-fifo-batches.patch` le pasa la FIFO de GX a su
  procesador en tandas de 32 dibujos, en lugar de despertarlo después de cada
  uno (ver «Los tirones afuera»).
- `patches/wiicompiled/aurora-adreno-spirv13.patch` apaga SPIR-V 1.4 en Dawn
  cuando la tarjeta es de Qualcomm y el renderer es Vulkan (issues #15 y #16).
  Los drivers de Adreno 7xx (Snapdragon 8 Gen 1, 7+ Gen 2...) copian mal un
  struct cuyos dos lados tienen distinto acomodo, que SPIR-V 1.4 copia con
  `OpCopyLogical`; el shader de luces copia así cada luz del uniform
  (`var light = ubuf.lights[i]`), y todo lo iluminado salía negro mientras el
  HUD, las partículas y el mapa, sin luces, sí se veían. Dawn lo apagó en
  Adreno 7xx después de la versión que usa aurora (crbug.com/566593641); sin
  1.4, Tint copia el struct miembro por miembro. Con eso solo no bastó: el
  log de una Adreno 730 (driver 512.615.0, de julio de 2023) con el parche
  puesto sigue con el mundo negro, sin ningún error de Dawn ni de los shaders.
- `patches/wiicompiled/aurora-adreno-gles.patch` hace que la elección
  automática de renderer, en Android, se salte Vulkan cuando la tarjeta es una
  Adreno 7xx (por el nombre que da el driver, «Adreno (TM) 730») y siga con
  OpenGL ES, con el que los jugadores de Dusklight con esas mismas tarjetas sí
  ven el mundo. Si OpenGL ES no arranca, vuelve a Vulkan: el mundo negro es
  mejor que ninguna imagen. Elegir Vulkan por nombre sigue dando Vulkan.
  Hace lo mismo con las PowerVR (por el id de Imagination, 0x1010, o
  «PowerVR» en el nombre): en un Moto G54 (Dimensity 7020, PowerVR
  BXM-8-256) Vulkan perdía casi todas las texturas, la imagen parpadeaba y
  luego quedaba negra, y el mismo teléfono corre bien el juego en Dolphin.
- `patches/wiicompiled/aurora-gl-calls.patch`: con OpenGL ES, al controlador de la tarjeta solo le
  llega lo que cambia (`lib/webgpu/gl_calls.cpp`). Dawn se lo vuelve a decir todo en cada pipeline y
  en cada textura: en la granja eran unas 7900 llamadas por imagen para 560 dibujos, y un tercio de
  ellas, los mismos seis ajustes de cada textura. El controlador de un teléfono las repasa todas en
  el procesador, que es lo que le falta a OpenGL ES. Dawn deja que se le den las funciones de OpenGL
  (`RequestAdapterOptionsGetGLProc`); las de aurora recuerdan lo último que se dijo en cada contexto
  y pasan solo lo que es distinto, unas 2000. Lo que no se sabe siempre pasa: un contexto nuevo, o uno
  después de que otro tocó lo que comparten. Y las pipelines sin atributos de vértices, que son todas
  las del juego, usan un mismo *vertex array* en lugar de uno cada una.
- `patches/wiicompiled/aurora-thor-vulkan.patch`: en la AYN Thor la elección automática sí usa Vulkan.
  Tiene una Adreno 740, pero su Vulkan dibuja bien el mundo y le cuesta al procesador mucho menos que
  OpenGL ES. Se la reconoce por el nombre del modelo (`ro.product.model`). De otros aparatos con esa
  tarjeta no se sabe, así que siguen con OpenGL ES.
- `patches/wiicompiled/aurora-gl-kept.patch`: con OpenGL ES, lo que Dawn toma para un momento y suelta
  se guarda. Dawn toma el contexto de OpenGL para cada cosa y lo suelta enseguida, unas veinte veces
  por imagen, y cada vez el controlador de un teléfono le entrega a la tarjeta lo que lleva hasta ahí.
  También hace un framebuffer nuevo para cada pasada. Ahora el hilo que dibuja se queda con el
  contexto (`lib/webgpu/gl_context.cpp`); si otro lo necesita mientras, recibe uno que comparte todo con
  él, y una valla pone en orden lo que hacen los dos. Y el framebuffer de cada pasada es siempre el
  mismo (`gl_framebuffers.cpp`). En una AYN Thor, a 2x y con 120 FPS elegidos, pasó de 83 a 90. Donde el
  sistema no deja tener un contexto sin pantalla (`EGL_KHR_surfaceless_context`), todo sigue como antes.
- `patches/wiicompiled/aurora-renderer-check.patch` y
  `patches/wiicompiled/runtime-renderer-check.patch` son la red de seguridad
  de la elección automática, en todas las plataformas. Cuando la elección
  automática arranca un renderer, lo anota en `renderer_check.txt` (en la
  carpeta de datos del usuario) junto con la GPU y su driver, como «arrancando».
  Tras 300 cuadros (unos 10 segundos), al cerrar el juego normalmente, al
  cerrar la ventana o salir desde F10 (`aurora_note_quit`, que el runtime llama
  antes de terminar el proceso sin `aurora_shutdown`) o al mandar la app al
  fondo, la nota se borra. Si el juego se cerró antes (un
  cierre del driver) o Dawn avisa que perdió el dispositivo, el renderer queda
  como «falló», y la siguiente elección automática lo salta y sigue con el
  siguiente (en Android, de Vulkan a OpenGL ES; en Windows, de Direct3D 12 a
  Vulkan, menos en una PC con Snapdragon). Un driver nuevo lo vuelve a probar. Si ningún otro arranca, vuelve
  al que saltó. F10 > Graphics dice por qué Automática no usa su primer
  renderer, y «Try it again» borra lo anotado. No detecta un renderer que
  dibuja mal sin fallar (el mundo negro de Adreno, el parpadeo de PowerVR): para
  esos sigue la lista de GPUs de arriba.
- `patches/wiicompiled/aurora-snapdragon-renderer.patch`: en una PC con Snapdragon, si
  Direct3D 12 falla una vez, la elección automática ya no pasa a Vulkan, que en una Adreno
  X1-45 con el driver de septiembre de 2026 no dibuja ni un cuadro («vkQueueSubmit failed»):
  se queda en Direct3D 12. Elegir Vulkan a mano sigue dando Vulkan. Y en todas las
  plataformas, un renderer anotado como «falló» al que se regresó deja de estarlo cuando ya
  dibujó sus 300 cuadros, así que una falla de una sola vez no se recuerda para siempre.
- `patches/wiicompiled/aurora-d3d12-threads.patch`: con Direct3D 12 el juego se cerraba, muy
  rara vez, con un acceso inválido dentro de `webgpu_dawn.dll` (una vez en unos 180 arranques
  de la laptop de pruebas). Los «bind groups», que dicen con qué texturas y filtros se dibuja,
  los hacen dos hilos: el que graba el cuadro y el que lo manda a la tarjeta. Dawn guarda los
  filtros de Direct3D 12 en una tabla sin candado (`SamplerHeapCache`), y si los dos llegaban a
  la vez, uno leía memoria que el otro acababa de soltar. Ahora se le pide a Dawn que ponga su
  candado en cada llamada menos en las de grabar (`ImplicitDeviceSynchronization`), y solo con
  Direct3D 12: Vulkan no tiene esa tabla. Esa laptop siguió a 60 FPS con tiempo de sobra.
- `patches/wiicompiled/aurora-slow-frame-causes.patch` y
  `patches/wiicompiled/runtime-slow-frame-causes.patch` dicen en qué se fue el
  tiempo de cada cuadro lento. El aviso `[frame-watch] ... slow frame` (un
  cuadro de más de 90 ms) ahora trae una segunda línea con lo ocupado que
  estuvo cada hilo en ese cuadro (el del juego, el de GX, el de la FIFO y el de
  dibujo), los shaders que se construyeron y cuánto esperaron por ellos los
  dibujos (o cuántos dibujos se dejaron fuera con «Skip draws while shaders
  compile»), las texturas que se convirtieron y subieron a la tarjeta (cuántas,
  cuántos MB y cuánto tardaron), las lecturas del disco (cuántas, MB, tiempo y
  el último archivo) y qué de eso se llevó la mayor parte. Así el log de un
  jugador con tirones dice si son shaders, texturas, el disco o el propio juego.
- `patches/wiicompiled/aurora-replacement-memory.patch`: las texturas HD caben en
  la memoria de la tarjeta de video. Podían tomar hasta 4 GB en cualquiera, y en
  una de 4 GB el juego se cerraba al llenarse. Ahora toman como mucho la mitad de
  la tarjeta (menos 256 MB para la imagen y las texturas del juego), o la cuarta
  parte si la comparte con la computadora o el teléfono, y nunca más de esos
  4 GB; dejan su lugar las que llevan más tiempo sin dibujarse; y si la tarjeta
  se llena de todos modos, se queda la textura original en vez de cerrarse el
  juego.
- `patches/wiicompiled/runtime-save-state-guest-hold.patch` no deja correr
  código del juego a mitad de guardar o cargar un estado. Cuando el runtime
  espera al dibujo (aurora o el hilo de GX), aprovecha la espera para mover
  VI, alarmas y audio (`ServiceGuestTimingDuringAuroraFrameWait`, `main.cpp`).
  Cargar también espera al dibujo (al poner de vuelta el estado de GX y vaciar
  las cachés de la memoria que cambió), y entonces corría código del juego con
  la memoria ya del estado pero el Bluetooth todavía de esta ejecución: el
  juego recibía la respuesta de una lectura del Wii Remote que el estado no
  tenía, su librería USB liberaba dos veces el mismo bloque (`USB ERR:
  iosFree(1, ...) failed: -4` en el log) y el control dejaba de responder,
  aunque F10 seguía funcionando (issue #20). Ahora esas esperas no atienden
  nada mientras trabaja un estado (`SaveStates::Busy()`). Pasaba de vez en
  cuando, sobre todo al cargar varias veces seguidas; en una prueba de 32
  cargas ya no salió.
- `patches/wiicompiled/runtime-hud-compass-face.patch` deja la cara de la
  persona que sigues (desde la página Amigos) dentro de la brújula con la
  imagen ancha. La brújula se va a la esquina con las demás piezas del campo
  (`runtime-hud-at-edges.patch`), pero la cara no es un panel de esos layouts:
  es un modelo que la pasada 2D dibuja desde su lista `+0x30` de la tabla en
  0x8060C790, y se quedaba donde estaba la brújula en 4:3. Ahora, mientras
  0x80064520 dibuja esa lista, el modelo que cae en la esquina de la brújula
  (abajo a la izquierda) se mueve igual, solo mientras se ven las esquinas del
  campo (en ese cuadro o el anterior) (`HudAtEdges::BeginModelList`,
  `hud_at_edges.cpp`). La misma lista tiene las herramientas de la rueda
  (arriba al centro, con las esquinas del campo a la vista) y el objeto que
  agarras en la mochila (sin ellas): en la v0.3.3 se movían también y quedaban
  fuera de su aro o de su casilla (issue #23).
- `patches/wiicompiled/runtime-wide-map.patch` hace que el mapa llene una
  ventana ancha (issue #13). El mapa es un dibujo de 720 de ancho; mientras el
  menú abierto (0x805D2358) es el 12, el mapa, los layouts que 0x80068954
  prepara se colocan más grandes (`HudAtEdges::MapScale`), todos menos su guía
  de botones, el nombre del lugar, la ventana de un lugar, el marco que
  recorta el mapa y los layouts comunes del juego (`CMN_000_...`, como la
  ventana de mensajes), salvo el cursor del mapa (`CMN_000_cursor`). Va después de `runtime-europe.patch`; la dirección europea
  de 0x805D2358 (0x805CD0D8) se sacó con el mismo desplazamiento de sus
  vecinas en `wiicompiled/RBIP99-patch-address-map.txt`, sin el disco europeo.
- `patches/wiicompiled/runtime-more-cheats.patch` añade los trucos de los issues
  #19 y #22 (nunca con sueño, nunca agotado, habilidad con herramientas más
  rápida, animales nunca enfadados, sin malas hierbas, las mejores cosechas, los
  montones en 99) y el panel *Set amounts and give items* del issue #25 a
  `animal_parade_cheats.cpp` (ver `docs/MODS.md`). No usa ninguna dirección
  nueva: escribe variables y datos del juego desde la actualización del
  personaje, y las dos tablas que cambia (malas hierbas y cosechas) se buscan
  por lo que tienen, así que en el disco europeo, si no aparecen, esos dos
  trucos no hacen nada. Va después de `runtime-wide-map.patch`.
- `patches/wiicompiled/runtime-cheats-after-saving.patch`: los trucos de estamina,
  dinero, madera, piedra y alimento infinitos, y *Set amounts*, siguen funcionando
  después de abrir la pantalla de guardar (issue #28). Buscaban la partida donde
  se leyó el último archivo de guardado, que solo es el mismo lugar recién
  cargada; después de eso ya escribían en otra cosa. Ahora la buscan donde la
  tiene el juego, como los demás trucos.
- `patches/wiicompiled/aurora-shown-aspect.patch`: `AuroraGetShownAspect` dice qué
  tan ancha se ve una imagen para su altura. El juego dibuja para 4:3, pero su
  modo de video no llena justo la imagen de la tele, así que aurora la muestra un
  2 % más angosta. Hay que saberlo para decir qué hay debajo del ratón.
- `patches/wiicompiled/runtime-mods-menu-lines.patch`: en *F10 > Mods*, la
  descripción de un mod usa los renglones que necesita. Las largas se salían de la
  ventana.
- `patches/wiicompiled/runtime-second-player.patch`: el segundo jugador
  ([SECOND_PLAYER.md](SECOND_PLAYER.md)): lo que hacía un segundo Wii Remote en el
  original, con el ratón, un dedo o un segundo control (`[controller] second_player`,
  en *F10 > Controller settings*). Contesta las dos preguntas que hace el código de
  los corazones sobre el segundo control, y solo a él, así que nada más en el juego
  cree que hay otro conectado. Con la imagen ancha, los corazones se quedan en su
  lugar al pasar por la esquina de la brújula.
- `patches/wiicompiled/runtime-android-10.patch`: el juego también es para Android 10, al que
  le faltan dos de las funciones que usaba. La memoria de la Wii sale ahí de la memoria
  compartida propia de Android (`ASharedMemory_create`, en
  `runtime/src/platform/shared_memory.cpp`); de Android 11 en adelante es la misma llamada
  de antes. Y, compilada para Android 10, la biblioteca de C++ cuenta las esperas con límite
  por la hora del teléfono, así que atrasar su reloj dejaba el juego detenido todo ese rato:
  el enlazador manda esas esperas a `android_wait_clock.cpp`, que cuenta el tiempo que pasa.
  La parte de la app está en [android/README.md](../android/README.md), y
  `.github/workflows/check-android-10.yml` la abre en un Android 10 emulado. julptk111 ya lo
  había hecho en una copia (fork) de este repositorio.
- `patches/wiicompiled/runtime-resolution-360p.patch` añade 0.75x a las resoluciones de F10
  (360p en el launcher): poco más de la mitad de los puntos que dibujaba la Wii, para un
  aparato que no alcanza a dibujarlos todos. La idea viene de la misma copia.
- `patches/wiicompiled/runtime-second-screen-android.patch`: el menú en una segunda
  pantalla es solo de Android, y F10 lo muestra solo si el aparato tiene otra pantalla
  (`SecondScreen.java` avisa cuando hay una). En una computadora no existe, salvo para
  trabajar en él: con `WIICOMPILED_SECOND_SCREEN_WINDOW=1` en el entorno se abre en una
  segunda ventana.
- `patches/wiicompiled/runtime-menu-notices.patch`: con F10 abierto en una ventana
  chica, el aviso de los FPS y la pantalla va debajo del que dice que el menú está
  abierto, y ya no encima.
- `patches/wiicompiled/runtime-fps-number.patch`: los FPS de la esquina no se ven hasta
  que se activan, como ya dice el launcher. WiiCompiled los trae activados, y así salían
  al abrir el juego con RecompLauncher o con `play.sh`, que no escriben ese ajuste.
- `patches/wiicompiled/runtime-whole-scenery.patch`: qué piezas del escenario se
  dibujan. El juego pregunta si el centro de cada una cae en un cono fijo, hecho para su
  cámara y para la imagen 4:3. Con la imagen ancha o la cámara libre faltaban piezas a
  los lados y a lo lejos, y aun así dibujaba unas cuatro veces más de las que se ven.
  Ahora `game_mods/scenery.cpp` pregunta si la caja completa de cada pieza puede estar en
  la imagen. Con la imagen y la cámara del original el cono sigue contando, para que se
  vea lo mismo. Que era ese cono lo encontró appectedies (issue #13).
- `patches/wiicompiled/runtime-save-state-picture-shape.patch`: con la imagen ancha, un
  estado guardado con la ventana de una forma y cargado con la de otra se quedaba con la
  de antes, estirado. Ahora el estado guarda qué proporción pidió cada cámara.
- `patches/wiicompiled/runtime-next-area.patch`: con la cámara libre, lo que está lejos se
  queda hasta que la pantalla se pone negra. A medio camino entre dos zonas el juego tira la
  que el personaje deja, para ir leyendo la siguiente, y con ella se iba el pueblo del fondo
  (issue #13). Con la cámara libre, la siguiente se lee ya con la pantalla negra
  ([FREE_CAMERA.md](FREE_CAMERA.md)).
- `patches/wiicompiled/runtime-save-state-other-run.patch`: en Linux, un estado guardado la
  vez pasada que se abrió el juego a veces no cargaba («it needs a thread's stack as it was
  then»), según el hueco al azar que Linux deja en la pila del programa. Al estado le quedaba
  apuntado dónde empieza esa pila, y ahora eso se pasa a donde empieza la de ahora.
- `patches/wiicompiled/runtime-crash-addresses.patch`: en Windows, cuando el juego se cierra por
  una falla, el registro dice de dónde venía (cada llamada, como módulo y distancia dentro de él)
  antes de abrir la ventana del error. Solo se escribía después, con nombres, y si el juego
  terminaba con la ventana abierta no quedaba nada para buscar la causa.
- `patches/wiicompiled/translator-yamldotnet.patch`: el traductor lee sus ajustes
  (`recomp.yml`) con YamlDotNet 18.1.2 en lugar de la 15.1.2. A la vieja se le encontró
  una falla (CVE-2026-142212: un YAML hecho a propósito la hace caer), y desde que NuGet
  la tiene en su lista los paquetes ya no se podían armar. Aquí solo lee el archivo del
  propio proyecto, y lo lee igual.
- `patches/wiicompiled/runtime-macos-jthread.patch`: en una Mac también compila con
  las herramientas de Apple anteriores a Xcode 26. aurora usa `std::jthread`, y la
  biblioteca de C++ de esas lo deja entre sus partes experimentales, así que la
  compilación se detenía ahí. CMake prueba si está, y si no, las pide. El paquete de
  macOS ahora compila aurora y el runtime antes de armarse (`package-macos.yml`): el
  juego se compila en la Mac del jugador, y hasta entonces nadie se enteraba.
- `patches/wiicompiled/aurora-unplaced-controllers.patch` no deja a un control
  sin jugador. Cuando el jugador 1 (u otro) tiene guardado un control en F10 >
  Controller settings, aurora le quita ese puerto a cualquier otro control que SDL haya
  puesto ahí, y nada le daba otro: con el jugador 1 guardado como el control
  de la consola portátil, un DS4 conectado no hacía nada, aunque el de la
  consola estuviera apagado (un jugador de una ROG Ally en Linux). Ahora un
  control que ninguna preferencia reclama toma el primer puerto que ningún
  control conectado tiene: primero uno sin preferencia, luego uno cuyo control
  no está conectado, que este recupera cuando se conecta. Los puertos puestos
  en «None» siguen vacíos.
- `patches/wiicompiled/runtime-android-opengles.patch` acepta
  `graphics_api = "opengles"` en Android y lo pone en F10 > Gráficos junto a
  Automática y Vulkan; el launcher lo ofrece también.
- `patches/wiicompiled/runtime-touch-controls-hide.patch` esconde el control en
  pantalla desde el inicio si hay un control conectado, hasta que se toca.
- `patches/wiicompiled/runtime-touch-menu.patch` deja manejar el menú F10 con el
  dedo: aurora separa el toque del mouse, y a ImGui solo le llegaba el mouse.
- `patches/wiicompiled/runtime-touch-menu-lists.patch`: en el menú F10 las listas
  largas (Cheats, Mods) van con el dedo que las arrastra; antes había que atinarle
  a la barra de la orilla. Un toque es un clic al levantar el dedo, y un control
  deslizante se mueve con el que va de lado. El aviso de arriba ya no queda debajo
  del botón ≡.
- `patches/wiicompiled/aurora-keyboard-with-controller.patch` y
  `patches/wiicompiled/runtime-controller-names.patch`: un jugador con el teclado
  prendido conserva también su control, y F10 lo muestra primero; una consola de
  AYN que no es una Odin sale con su propio nombre.
- `patches/wiicompiled/runtime-interpolation-fps.patch` nombra las opciones de
  interpolación por sus FPS (50, 100 y 150 a 50 Hz).
- `patches/wiicompiled/runtime-menu-stick.patch` mueve el menú F10 con la palanca
  izquierda, como la cruceta; ImGui solo desplazaba la lista con ella.
- `patches/wiicompiled/aurora-second-screen-fill.patch` estira la imagen de la
  segunda pantalla a todo el alto, hasta un 30 % más.
- `patches/wiicompiled/runtime-second-screen-picked-item.patch` dibuja en la
  segunda pantalla el objeto levantado en la mochila: comparte lista de modelos
  con la cara de la brújula, y salía en la principal.
- `patches/wiicompiled/aurora-second-screen-mouse.patch` y
  `patches/wiicompiled/runtime-second-screen-mouse.patch`: el ratón sobre la
  segunda ventana es solo un dedo, y ya no también el botón A.
- `patches/wiicompiled/runtime-second-screen-throw-away.patch`: "Tirar" funciona
  con el objeto que levantó el toque, y solo la pregunta recibe el control
  mientras está abierta.
- `patches/wiicompiled/runtime-second-screen-map-buttons.patch` dibuja en la
  segunda pantalla los botones - y + del mapa, que salían en la principal.
- `patches/wiicompiled/runtime-remote-sleep.patch`: el Wii Remote emulado no se
  duerme. El juego lo suelta a los cinco minutos sin botones, y a quien solo
  usaba la segunda pantalla se le detenía con el aviso de que se cortó la
  comunicación con el control.
- `patches/wiicompiled/aurora-second-screen-shapes.patch` deja dibujar formas
  propias en la segunda pantalla (`AuroraSecondScreenDrawShape`): cajas de
  esquinas redondas, botones con relieve y los dibujos que llevan.
- `patches/wiicompiled/aurora-second-screen-steady-shapes.patch`: una forma que no ha cambiado no se le
  vuelve a mandar a la tarjeta. Se mandaban todas en cada cuadro, una por una, y con OpenGL ES cada
  envío es tomar y soltar el contexto.
- `patches/wiicompiled/runtime-second-screen-touch.patch`: la segunda pantalla
  tiene botones que se ven como botones (Sostener, Tirar, Atrás, Información,
  Perseguir, el más y el menos) en lugar de la guía del control. Lo que pregunta
  el menú sale ahí, con Sí y No para tocar; los objetos van con el dedo y las
  pilas se parten; el mapa también va con el dedo; y usar una herramienta ya no
  la pone en gris.
- `patches/wiicompiled/runtime-second-screen-field-buttons.patch` devuelve a la
  pantalla principal los botones que el juego pinta junto a lo que hacen (1,
  A...): iban en la misma lista de modelos que los objetos de la mochila.
- `patches/wiicompiled/runtime-second-screen-no-blinks.patch` quita los
  parpadeos de la segunda pantalla: la página vuelve de gris a color ya
  completa, y al cambiar entre el mapa y el menú el anillo, el nombre y el
  fondo se quedan firmes. Espera además a que esté dibujada la última imagen de
  la página antes de soltar su memoria: si no, a veces quedaba en gris con
  texturas de otra cosa mientras hablabas.
- `patches/wiicompiled/runtime-second-screen-throw-some.patch` deja tirar solo
  una parte de una pila: la pregunta de "Tirar" trae una barra, − y +.
- `patches/wiicompiled/aurora-second-screen-one-pass.patch` dibuja todo lo de la
  segunda pantalla en una sola pasada por cuadro del juego, y no lo repite en
  los cuadros que inserta la interpolación, donde no se muestra. El gris pasa a
  ser un comando del cuadro (`GXSetSecondScreenPaused`).
- `patches/wiicompiled/aurora-android-fast-cores.patch`: en Android los hilos del
  juego se quedan en los núcleos rápidos del procesador (los que llegan al menos
  a la mitad del más rápido, si son tres o más). Android los pasaba a los
  chicos en cuanto descansaban entre cuadros, y el siguiente llegaba tarde.
- `patches/wiicompiled/aurora-pass-area.patch`: cada pasada de dibujo trae y
  devuelve solo la parte de la imagen que toca (`RenderPassRenderArea` de Dawn,
  en Vulkan), y la que no dibuja nada no se hace. La tarjeta de un teléfono
  dibuja en una memoria propia y pequeña, y cada pasada copia ahí la imagen y la
  regresa. Este juego hace unas 24 por cuadro, y 13 (el brillo de las luces)
  dibujan solo una esquina: a 3x movían la imagen entera para usar una vigésima
  parte. Lo que alcanza cada dibujo sale de su viewport y su scissor, y en los
  planos de pocos vértices, de dónde caen sus esquinas
  (`measure_ortho_draw`).
- `patches/wiicompiled/aurora-pass-clears.patch`: lo que el juego acaba de borrar ya
  no se guarda ni se vuelve a cargar. Cada copia de la pantalla suele borrar lo que
  copió, así que la grabadora del cuadro lleva la cuenta de qué parte sigue como
  recién borrada (`PictureState`, en `lib/gfx/recording.cpp`): la pasada que
  empieza así se borra al empezar, que no cuesta nada, y la profundidad que nadie
  vuelve a leer no se guarda, menos en las pasadas chicas: cuando una pasada tira
  su profundidad, Dawn hace que la siguiente mueva la imagen completa. La última
  pasada, después de la copia que va a la pantalla, tampoco se hace. En la granja,
  contando lo que recibe el driver de Vulkan, las pasadas cargan y guardan 39 MB por
  imagen en vez de 64 (a 1x; a 3x es nueve veces eso).
- `patches/wiicompiled/aurora-present-one-pass.patch`: la imagen, los menús de F10,
  el contador y los controles táctiles van a la pantalla en una sola pasada, y la
  imagen se ajusta al tamaño de la pantalla en esa misma pasada.
- `patches/wiicompiled/aurora-upload-once.patch`: los datos de un cuadro (vértices,
  matrices) se mandan a la tarjeta una sola vez, antes de todas las pasadas. Antes
  iban por partes, y completos otra vez para el cuadro insertado.
- `patches/wiicompiled/aurora-copy-formats.patch`: las copias de la pantalla que
  tienen un solo valor por pixel (las sombras, la profundidad) ocupan un byte y no
  cuatro. El juego hace cinco de la pantalla completa en cada cuadro: en la granja
  son otros 4 MB menos por imagen a 1x.
- `patches/wiicompiled/aurora-left-out-pictures.patch` anota por qué se quedó fuera
  una imagen insertada: porque se empezó tarde, porque la pantalla no tenía lugar o
  porque el cuadro llegó sin ninguna. También cuánto esperó el hilo de dibujo a cada
  pantalla.
- `patches/wiicompiled/aurora-straight-copies.patch`: una pasada dibuja directo en la
  textura de su copia cuando la copia se lleva todo lo que dibujó (`goes_straight`,
  en `lib/gfx/recording.cpp`), en vez de guardarlo en la imagen del juego para
  copiarlo después. Así se hacen el brillo de las luces, la mezcla final y la copia
  que va a la pantalla. Cuando lo que habría que volver a traer son unos pocos
  dibujos, la pasada siguiente los dibuja otra vez, que cuesta menos
  (`worth_drawing_again`); y lo que un dibujo sólido tapa por completo no se trae. Si
  una pasada lee la copia que va a hacer, como el rastro del brillo, la copia alterna
  entre dos texturas. En la granja quedan 30 pasadas de 47, y cargan y guardan 20 MB
  por imagen en vez de 34 (a 1x).
- `patches/wiicompiled/aurora-unread-copies.patch`: el juego copia la profundidad de la
  pantalla dos veces en cada cuadro, y casi siempre ningún dibujo la lee. Cuando una
  copia grande lleva tres segundos sin que nadie la lea, solo se hace una de cada
  ocho (`copy_goes_unread`, en `lib/gx/texture.cpp`). El día que algo la lea encuentra
  una de hace un cuarto de segundo cuando mucho, y nada más en ese primer cuadro.
- `patches/wiicompiled/aurora-display-waits.patch`: cuando una imagen tiene que esperar a
  que la pantalla le haga lugar, aurora deja fuera la siguiente, porque lo normal es que
  lleguen un poco más rápido de lo que la pantalla las muestra. En un teléfono puede ser
  otra cosa: a la tarjeta gráfica se le va casi todo el tiempo que hay entre dos imágenes,
  todos los lugares de la pantalla están ocupados siempre y cada imagen espera el suyo.
  Ahí dejar una fuera no quita las esperas; quita la imagen que había de reserva, y la
  siguiente espera igual. En una AYN Thor, con 60 FPS elegidos y la cámara libre, se
  veían 42 a 3x y 55 a 2x. Ahora se aprende de lo que pasó al dejar una fuera
  (`DisplayWaits`, en `lib/gfx/display_waits.hpp`): si las esperas siguieron, dejan de
  contar un rato. Y la imagen propia del juego se muestra siempre cuando hay insertadas:
  la tarjeta ya la dibujó.
- `patches/wiicompiled/aurora-second-screen-size.patch`: la imagen de la segunda pantalla
  no se dibuja con más líneas de las que esa pantalla tiene. Iba al tamaño de la del
  juego: a 3x eran 2211 x 1584 para la pantalla de abajo de una AYN Thor, de 1240 x 1080.
  Ahora son 1508 x 1080, menos de la mitad de los píxeles, y se ve igual.
- `patches/wiicompiled/aurora-second-screen-room.patch` y
  `patches/wiicompiled/runtime-second-screen-room.patch`: para cuando los botones de Android se
  quedan encima de los del menú en la segunda pantalla. En la de abajo de una AYN Thor, atrás e
  inicio estaban encima de Sostener y Tirar, a veces sin verse, y se llevaban los toques. La app los
  quita (`SecondScreen.java`, `SecondScreenBackdrop.java`), y el menú ocupa toda la pantalla. Pero si
  en otro aparato llevan cinco segundos ahí y no se van, la imagen termina arriba de ellos
  (`AuroraSecondScreenSetBottomRoom`), y el borde dorado del menú sigue hasta abajo. Lo que cede es
  casi puro borde, el que le sobra arriba y abajo: el menú se hace un 4 % menos alto y no un 10 %.
- `patches/wiicompiled/aurora-out-of-view.patch`: lo que queda fuera de la imagen ya no se
  manda a la tarjeta. El juego le deja eso a ella: en la granja, entre dos y siete de cada
  diez dibujos quedan detrás de la cámara o más allá de los lados, y hay que preparar cada
  uno para cada imagen. Ahora aurora mira dónde cae cada dibujo en 3D (`out_of_view`, con
  `ViewEdges` de `lib/gx/view_edges.hpp`) y, si todos sus vértices están del otro lado de un
  mismo borde, lo deja fuera. A la tarjeta apenas le quita trabajo; se lo quita al hilo que
  dibuja. Una imagen insertada va entre dos del juego, así que con ellas tiene que quedar
  más lejos de los lados, un cuarto de media imagen; y se sigue anotando dónde está, para
  que cada cosa encuentre la suya del cuadro anterior.
- `patches/wiicompiled/aurora-no-idle-blending.patch`: lo que se dibuja tapando lo que hay
  debajo va sin mezcla. Iba mezclado como «uno por lo nuevo más cero por lo de antes», que
  da la misma imagen, pero hace que la tarjeta lea lo que había. Es poco, cerca del uno por
  ciento de la escena en una AYN Thor.
- `patches/wiicompiled/aurora-short-alpha-test.patch`: la prueba de transparencia de cada
  píxel en la tercera parte de los pasos. Se compara el alfa con la mitad entre dos números
  en vez de redondearlo primero, que es lo mismo.
- `patches/wiicompiled/aurora-hidden-sky.patch`: el cielo se pinta una sola vez. Son varias
  cúpulas alrededor de la cámara, cada una dentro de la anterior y dibujadas de la más
  lejana a la más cercana: un degradado, las estrellas y dos de nubes, y cada una ocupa la
  imagen entera. De día nada se ve a través de las primeras nubes, así que las tres de
  atrás se pintaban para nada: tres de cada ocho píxeles que se pintaban en la granja.
  Ninguna tarjeta puede saberlo, porque cada cúpula queda delante de lo que ya hay. Ahora,
  cuando un dibujo se cierra alrededor de la cámara (`Shell`, en `lib/gx/shell.hpp`), no
  deja ver nada a través (`nothing_shows_through`, con el alfa más bajo que puede salir de
  sus etapas TEV, `lib/gx/alpha_range.hpp`) y los que van justo antes quedan todos detrás de
  él, esos no se mandan a la tarjeta (`hide_what_is_behind`). De noche se ven las estrellas
  y se dibuja todo como siempre. En una AYN Thor a 3x son 0.8 ms menos por imagen.
- `patches/wiicompiled/aurora-short-vertex-reads.patch`: los vértices se leen en una cuarta
  parte de los pasos. El programa de los vértices buscaba cada número en dos palabras de la
  memoria, con un salto antes de cada lectura, y pasaba por las ocho luces aunque solo
  hubiera una encendida. Casi todo lo de un modelo empieza justo donde empieza una palabra,
  así que ahora se lee directo (`whole_word_load`), y las luces llegan como la lista de las
  encendidas (`light_list`). La tarjeta de un teléfono divide la imagen en cuadros y pasa
  otra vez por cada vértice en cada cuadro que toca, así que ahí pesa mucho: en una AYN Thor
  a 3x, la escena de la granja bajó de 12.5 a 8.0 ms.
- `patches/wiicompiled/aurora-lights-once.patch`: el color y el alfa de un canal se iluminan
  de una vez. El programa de los vértices pasaba dos veces por las luces encendidas, una para
  el color y otra para el alfa, aunque casi siempre se iluminan igual. Cuando es así
  (`lit_together`, en `lib/gx/shader_info.hpp`) pasa una sola vez por las de los dos, y cada
  luz lleva anotado para cuál es.
  En una AYN Thor a 3x son 0.1 ms menos por imagen.
- `patches/wiicompiled/aurora-joined-vertex-reads.patch`: los números de un vértice que van
  seguidos, como las tres coordenadas de su posición, se leen juntos. Cada uno se mantenía
  dentro del búfer por su cuenta, y así la tarjeta tenía que leerlos de uno en uno; si se
  mantienen dentro todos a la vez, los lee como uno solo (`aligned_vector_reads`).
  En una AYN Thor a 3x son 0.14 ms menos por imagen.
  Los controladores de algunas tarjetas Adreno sacaban los vértices de su lugar cuando se les
  dejaba juntar lecturas, así que en ellas solo se hace en la 740 con Vulkan, donde se
  compararon las imágenes.
- `patches/wiicompiled/aurora-turned-pictures.patch`: la imagen se entrega ya girada a las
  pantallas que están hechas de pie. Así son las de los teléfonos y las de casi todas las
  consolas portátiles, también las dos de una AYN Thor, y para jugar acostado hay que girar
  cada imagen. Con OpenGL lo hace el controlador. Con Vulkan le toca al juego, y si no lo hace
  lo hace Android, muchas veces con la tarjeta gráfica, que tiene que dejar a medias lo que
  estaba dibujando. Ahora se le pregunta a Android cómo va a girarla (`asked_for`, en
  `lib/webgpu/screen_turn.hpp`), la última pasada la dibuja así, con los menús y los controles
  de la pantalla, y se le avisa que ya va girada (`tell`).
  En una AYN Thor, la tarjeta tardó lo mismo de las dos maneras.
- `patches/wiicompiled/aurora-own-pipeline-list.patch` y
  `patches/wiicompiled/runtime-android-pipeline-list.patch`: el juego trae su propia lista de
  pipelines. Cada manera de dibujar algo necesita uno, el controlador tarda un momento en
  armarlo, y mientras tanto falta lo que dibuja: un árbol o una pared que salen tarde la
  primera vez que se llega a un lugar. Los que ya se vieron quedan en
  `UserData/Cache/pipeline_cache.db` y se arman todos al abrir el juego, y para la primera vez
  viene una lista con él; pero era la de Mario Kart Wii, el juego de WiiCompiled: de sus 1,101
  este usa 3. La de `packaging/pipelines` tiene los que se encontraron jugando este, y
  `tools/pipeline_list.py` le agrega los de otra partida. La primera vez que se abre con esta
  versión, los de Mario Kart Wii se quitan también de la lista guardada
  (`PipelineCacheSchema`). En Android además no se encontraba, porque la carpeta del programa
  es otra.
- `patches/wiicompiled/aurora-shared-corners.patch`: cada esquina de un modelo se calcula una
  sola vez. Los modelos del juego son triángulos sueltos: cada uno trae escritas sus tres
  esquinas, aunque casi todas son también esquinas de los triángulos de al lado, así que la
  tarjeta calculaba más del doble de las que hay. Ahora cada dibujo lleva una lista que dice
  cuál es cuál (`SharedCorners`, en `lib/gx/shared_corners.hpp`). Se hace la segunda vez que
  llegan las mismas esquinas y se guarda mientras se sigan usando.
- `patches/wiicompiled/aurora-covered-start.patch`: lo que un dibujo tapa por completo ya no se
  dibuja. El juego arma la imagen por partes, y antes de los contadores vuelve a poner encima
  la imagen que ya estaba, a pantalla completa, sobre otras tres capas igual de grandes. Cuando
  un rectángulo que no deja ver nada a través cubre todo lo que la pasada llevaba dibujado
  (`note_draw_solid`), eso se quita (`forget_hidden_start`), siempre que el dibujo que tapa ya
  esté listo para salir (`pipeline_ready`).
- `patches/wiicompiled/aurora-small-uniform-blocks.patch`: cada dibujo lleva solo las matrices
  y los datos de las luces que usa. Llevaba siempre las treinta matrices que puede haber,
  aunque un modelo se mueve con una y usa otra más por cada textura que se le pone encima
  (`UniformMatrices`, en `lib/gx/gx.hpp`), y de cada luz lo que solo hace falta cuando se
  debilita con la distancia. Un dibujo de la granja pasó de 2,390 a 670 bytes, y son unos
  ochocientos en cada imagen: hay menos que escribir, menos que mandar a la tarjeta y menos que
  ella tiene que leer. Las imágenes intermedias mueven las mismas matrices que antes, cada una
  en su nuevo lugar.
- `patches/wiicompiled/aurora-hidden-draws.patch`: lo que otro dibujo tapa después tampoco se
  dibuja cuando es solo una parte de la imagen. Para el brillo de las luces el juego va
  haciendo la imagen cada vez más chica en una esquina de la suya, cada una encima de la
  anterior, y copia todas. Las pasadas que vuelven a dibujar lo que la imagen ya tenía
  (`worth_drawing_again`) las dibujaban una sobre otra para que se viera la última. Ahora, en
  las pasadas de pocos dibujos, se anota por dónde va cada uno (`DrawPlace`) y se quitan los
  que no dejan nada a la vista en la parte que se va a usar (`forget_hidden_draws`).
- `patches/wiicompiled/aurora-copy-values.patch`: las copias que guardan un solo valor de cada
  punto se dibujan de una vez. El juego hace tres así en cada imagen del campo: dibuja en la
  suya, la copia como un rojo o un gris y la borra. Para sacar ese valor, aurora leía la imagen
  entera en una pasada aparte. Cuando nadie más mira esa imagen, ahora cada dibujo deja ya el
  valor en la copia (`CopyValue`, en `lib/gfx/copy_value.hpp`), con un pipeline hecho para eso
  (`find_copy_pipeline`). Mientras no estén listos todos los de la pasada, se hace como antes.
- `patches/wiicompiled/aurora-one-sided-sky-layers.patch`: una capa del cielo que se dibuja por
  un solo lado también tapa las de atrás, si ese lado es el que mira a la cámara
  (`Shell::clockwise`). Así es la de las 14:30 a las 17:30.
- `patches/wiicompiled/aurora-exact-width.patch` y
  `patches/wiicompiled/runtime-exact-width.patch`: con la imagen ancha, la resolución elegida
  vale también a lo ancho. A 3x, los 640 puntos de ancho del juego son 1920 en 4:3 y 2560 en
  una pantalla de 16:9, los de una de 1440p. Se dibujaban 2816, una décima parte de más en
  todo, porque el ancho salía de las 528 líneas que tiene la imagen de la Wii y no de las 448
  que se ven (`scale_framebuffer_to_wide_picture`, en `render_size_limits.hpp`). Como los
  puntos ya no son cuadrados, la forma de la imagen va aparte de su tamaño
  (`AuroraWindowSize::fb_aspect`, `AuroraGetFrameAspect`). La imagen original de 4:3 y la
  resolución de la ventana quedan igual.
- `patches/wiicompiled/aurora-faded-sky-layers.patch`: una capa del cielo que ya se desvaneció
  no se dibuja. De noche el juego sigue dibujando dos con un alfa de cero, cada una tan grande
  como la imagen, y la tarjeta las pintaba para tirarlas enteras: en la granja, entre una sexta
  y una cuarta parte de todo lo que pintaba. Se sabe por lo más que puede valer su alfa
  (`never_passes`, en `lib/gx/alpha_range.hpp`).
- `patches/wiicompiled/aurora-shared-blocks.patch`: las piezas de un modelo van con los mismos
  datos. El juego dibuja cada modelo en varias, y para cada una vuelve a dar la matriz, las
  luces y los colores, casi siempre los mismos. Cada pieza llevaba su propia copia, y a la
  tarjeta había que decirle dónde estaba. Ahora, si los datos de un dibujo son iguales a los
  del anterior, usa esos: en la granja, seis de cada diez. En las imágenes intermedias se
  mueven juntas, y cualquiera de ellas sirve para encontrar dónde estaban en el cuadro
  anterior (`share_interpolation_draw`).
- `patches/wiicompiled/aurora-vertex-heads.patch`: a la tarjeta ya no se le dice con cada dibujo
  dónde empiezan sus vértices ni los arreglos del juego a los que apuntan. Eso va con los
  vértices, justo antes (`vertex_head_size`, en `lib/gx/gx.hpp`), y el lugar viene en la mitad
  de arriba del número de cada vértice. Así, más de la mitad de los dibujos de una escena no
  cambian nada respecto al anterior: solo dicen cuántas esquinas tienen. En un teléfono cuenta
  más, porque su tarjeta repasa todos los dibujos para cada pedazo de la imagen. Con OpenGL ES
  ese lugar se sigue diciendo aparte.
  Con esto, las esquinas que se calculan una vez, los bloques más chicos y los datos que
  comparten las piezas, la escena de la granja bajó de 7.55 a 5.89 ms en una AYN Thor a 3x.
- `patches/wiicompiled/aurora-out-of-view-apart.patch`: lo que queda fuera de la imagen ya no
  ocupa la memoria de la tarjeta. Con imágenes intermedias hay que saber dónde está todo,
  también lo que no se ve, para encontrarlo en el cuadro siguiente; y para eso se le mandaban
  sus vértices, sus arreglos y sus datos como a lo demás. En la granja eran unos 500 dibujos y
  2.5 de los 5.8 MB de cada cuadro. Ahora solo se anota dónde está
  (`record_interpolation_draw`), y sus copias para las imágenes intermedias se hacen con el
  primer dibujo que se ve (`stage_interpolation_draw`). Sus texturas y sus pipelines se siguen
  preparando, para que no falten cuando entra en la imagen.
- `patches/wiicompiled/aurora-joined-pieces.patch`: las piezas de un modelo van en un solo dibujo. El
  juego dibuja cada modelo en muchas piezas, casi siempre con la misma textura, los mismos colores y en
  el mismo lugar. Las que lo tienen todo igual que la anterior ahora se juntan con ella: cada esquina
  lleva en su número dónde empiezan los datos de su pieza (`push_corners` y `join_last_draw`, en
  `lib/gx/command_processor.cpp`). En la granja se juntan 225 de 750, y mirando hacia el otro lado, 431
  de unas 900. Con OpenGL ES, una AYN Thor pasó de 90 a 96 FPS. Las tarjetas Mali y PowerVR apartan
  lugar para todos los números entre el más bajo y el más alto, así que con ellas cada pieza sigue por
  su cuenta. Comparadas píxel por píxel, las imágenes son las mismas.
- `patches/wiicompiled/aurora-even-pictures.patch`: en una pantalla más lenta que los FPS
  elegidos, lo que se mueve avanza parejo. Con 180 elegidos a 120 Hz aurora hacía seis imágenes
  por cuadro del juego, la pantalla dejaba fuera dos y lo que se mueve avanzaba a veces un sexto
  de cuadro y a veces dos; a 60 Hz, desde uno hasta cinco. Ahora, si en cada cuadro cabe un número
  entero de imágenes, se hacen esas y no más (`pictures_for_screen`, en
  `lib/gfx/screen_pictures.hpp`): 120 a 120 Hz, 90 a 90 Hz y 60 a 60 Hz. En una pantalla que no es
  múltiplo del juego (144 Hz) y sin VSync se hacen las elegidas, como antes.
- `patches/wiicompiled/aurora-late-pictures.patch`: un cuadro que empieza tarde ya no pierde una imagen
  si el aparato va sobrado (`LatePictures`, en `lib/gfx/late_pictures.hpp`). Una imagen insertada a la
  que ya se le pasó el momento se dejaba fuera, y eso se ve como un saltito. Ahora se muestra igual y
  las que siguen esperan su turno en la cola de la pantalla, que desde ahí tiene una de reserva: el
  siguiente cuadro lento ni se nota. Cuesta a lo más 8 ms de retraso. A un aparato que no alcanza a
  dibujar las elegidas se le hace tarde en todos los cuadros; ahí la reserva solo lo retrasaría más, y no
  la hay.
- `patches/wiicompiled/aurora-picture-pace.patch`: cada imagen es del momento en que la pantalla la va a
  mostrar (`PicturePace`, en `lib/gfx/picture_pace.hpp`, que reemplaza a `screen_pictures.hpp`). En un
  cuadro del juego puede no caber un número entero de imágenes: caben 4.8 a 144 Hz, 2.5 a 75 Hz y 3.93
  en una AYN Thor, que dice 120 Hz y va a 117.7. Ahí se hacían las elegidas y se tiraban las que no
  cabían, dos por segundo en la Thor y 36 a 144 Hz, y cada una era un salto. Ahora unos cuadros llevan
  una imagen más que otros y todo avanza lo mismo de una a la siguiente. La última la dibujan los
  comandos del propio cuadro, a veces un poco antes de su momento: sus posiciones se cambian al
  cerrarlo, así que no cuesta otro dibujo. Comparada píxel por píxel con una insertada del mismo
  momento, es la misma. En una pantalla de 60, 90, 120 o 240 Hz todo sigue como estaba.
- `patches/wiicompiled/runtime-screen-rate.patch`: F10 dice por qué no se ven los FPS elegidos
  cuando es por la pantalla (`ScreenRate`, en `runtime/include/screen_rate.h`). Bajo *Frame
  interpolation* aparece a cuántos Hz está y, si puede ir más rápido, que eso se elige en los
  ajustes del sistema o del aparato. En Android la app le pide a la pantalla que vaya así de rápido
  (`ScreenRate.java`, `runtime/src/platform/android_screen_rate.cpp`). En una AYN Thor, con 120
  elegidos a 2x, se ven 118, con la tarjeta ocupada el 85 % a 615 de sus 680 MHz.
- `patches/wiicompiled/aurora-screen-refresh.patch` y `patches/wiicompiled/runtime-screen-refresh.patch`:
  en Android se mide a qué velocidad va de verdad la pantalla. Lo que dice es un número redondo, y una
  AYN Thor dice 120 Hz y va a 117.7. Android avisa de cada refresco (`AChoreographer`), y con cuatro
  segundos de avisos cada tres minutos se sabe la real (`lib/screen_refresh.cpp` y `RefreshMeasure`, en
  `lib/refresh_measure.hpp`). Con esa se hacen las imágenes, y F10 la dice bajo *Frame interpolation*: con
  120 FPS elegidos, 117.7 son todos los que se ven.
- `patches/wiicompiled/runtime-perf-pictures.patch` escribe en el registro lo que anota
  `aurora-left-out-pictures.patch`. La línea `[perf]` de cada 300 cuadros dice aparte cuánto
  de lo que tardó el hilo de dibujo fue esperar a la pantalla, a la segunda pantalla o a que
  fuera el momento de una imagen. Con la interpolación encendida hay otra línea con las
  imágenes insertadas que se quedaron fuera y por qué.
- `patches/wiicompiled/runtime-resolution-1080p.patch` añade 2.5x a las resoluciones de
  F10 (1080p en el launcher): son 1120 líneas, las primeras que llenan una pantalla de
  1080, con un tercio menos de trabajo para la tarjeta que a 3x.
- `patches/wiicompiled/runtime-perf-processor.patch` añade en Linux y Android una
  segunda línea `[perf]`: cuánto procesador usó de verdad cada hilo por cuadro y
  en qué núcleo, a qué velocidad van los núcleos y, si el aparato lo deja leer,
  la tarjeta gráfica. Un hilo muy ocupado que casi no usó procesador estaba
  esperando a la tarjeta.
- `patches/wiicompiled/runtime-android-whole-screen.patch` anota en el registro lo
  que hace `WholeScreen.java` (`[android] ...`): las barras de Android que salen
  sobre el juego.
- `patches/wiicompiled/aurora-second-screen.patch` y
  `patches/wiicompiled/runtime-second-screen.patch` son el mod
  `second_screen_menu` (docs/MODS.md): el menú del juego en una segunda
  pantalla. aurora gana una segunda superficie de dibujo (una segunda ventana
  de SDL en Windows, Linux y macOS; en Android, la superficie que le da
  `SecondScreen.java` desde una `Presentation` en otra pantalla), sus toques, y
  `GXBeginSecondScreen`/`GXEndSecondScreen`, que mandan allí lo que se dibuja
  entre las dos llamadas, con la imagen de 640 x 448 del juego entera y sin
  apretar. El runtime crea y mueve el menú de la mochila él mismo cada cuadro
  mientras el jugador está libre (el juego no se pausa) y manda allí sus capas,
  sus palabras y sus modelos; F10 > Mods lo enciende y lo apaga en vivo.
- `patches/wiicompiled/foreign-game-translator.patch` hace que el traductor
  compile para `ForeignGame` (`MKW_TRANSLATED_GUEST_REGION 3`) todo juego que
  no sea *Mario Kart Wii*. Sin él, un ID desconocido como `RBIEE9` caía en PAL
  y el runtime se habría compilado para las direcciones de *Mario Kart Wii*.
  Tampoco traduce las direcciones de las nativas de ese juego, que en su
  carpeta ya son las suyas. Para `emit-build-shards` hay que pasar
  `--native-source-dir projects/animal-parade/native`.
- `patches/wiicompiled/runtime-discord-presence-off.patch` apaga Rich Presence
  de Discord, como en la consola, y deja de usar la aplicación de Discord de
  WiiCompiled, que salía como "Wiicompiled" con el icono de *Mario Kart Wii* y
  el texto "Mario Kart Wii". Solo se enciende con `[discord] enabled = true` y
  el `client_id` de una aplicación de Discord con el nombre del juego; entonces
  dice "Harvest Moon: Animal Parade". `runtime/tests/discord_presence_tests.cpp`
  lo prueba con un Discord falso (en el paquete de Linux de GitHub).
  / Turns Discord Rich Presence off, as on the console, and no longer uses
  WiiCompiled's Discord application, which showed as "Wiicompiled" with the
  *Mario Kart Wii* icon and the text "Mario Kart Wii". It only turns on with
  `[discord] enabled = true` and the `client_id` of a Discord application named
  after the game; then it says "Harvest Moon: Animal Parade". The test plays a
  fake Discord (in GitHub's Linux package).
- `patches/wiicompiled/runtime-recomp-achievements.patch` añade los logros de
  RecompLauncher ([Recomp Achievements](https://github.com/elripalda/RecompAchievements),
  no RetroAchievements) con su biblioteca, copiada en
  `third_party/RecompAchievements` (`sdk/` sin sus pruebas, y su LICENSE; el
  commit está en `VERSION.txt`). Los workflows la copian a
  `runtime/third_party/RecompAchievements` y el parche la compila desde su
  código en cada computadora, fuera del archivo precompilado del runtime, sin
  la parte de RetroAchievements. `runtime/src/recomp_achievements.cpp` llama a
  `rl_ach_init("wii", …)` al arrancar (`main.cpp`), a `rl_ach_frame()` en cada
  retrazo de VI (`vi.cpp`), a `rl_ach_save_loaded()` cuando se lee una partida
  (`save/s000N.sv`, en `nand_isfs.cpp` y `nand_api.cpp`) y a `rl_ach_casual()`
  con los trucos. La memoria se lee como la ordena rcheevos para Wii: MEM1 en
  `0x00000000`–`0x017FFFFF` (`0x80000000` en la consola) y los primeros 64 MB
  de MEM2 en `0x10000000`–`0x13FFFFFF` (`0x90000000`), en big-endian. Solo
  funciona si RecompLauncher abrió el juego (`RL_SESSION`); para probarlo sin
  él, `RL_ACH_TEST=1` (o la ruta de una lista) escribe cada mensaje en
  `rl_achievements_test.log`.
  / Adds RecompLauncher's achievements (Recomp Achievements, not
  RetroAchievements) with its library, vendored in `third_party/RecompAchievements`
  (`sdk/` without its tests, and its LICENSE; the commit is in `VERSION.txt`).
  The workflows copy it to `runtime/third_party/RecompAchievements`, and the
  patch compiles it from source on every computer, outside the precompiled
  runtime archive, without the RetroAchievements part. Memory is read the way
  rcheevos lays out a Wii: MEM1 at `0x00000000`–`0x017FFFFF` and MEM2's first
  64 MB at `0x10000000`–`0x13FFFFFF`, big-endian. It only works when
  RecompLauncher started the game; `RL_ACH_TEST=1` tests it without.
- `patches/wiicompiled/runtime-save-states.patch` y `aurora-save-states.patch`
  añaden los estados guardados (*F10 > Save states*, F5 y F7): 3 copias del
  juego entero que se guardan en disco, en `SaveStates/state<N>.bin` dentro de
  la carpeta de datos del usuario (`RuntimeConfigFile::ApplicationDataDirectory()`,
  también en Android), así que siguen ahí al cerrar el juego. Se hacen en el
  bucle ocioso del planificador (`os_scheduler.cpp`), donde ningún hilo del
  juego corre, desde un contexto propio (`save_states.cpp`): copian la memoria
  del juego en trozos de 64 KiB (sin los que son puros ceros), cada hilo con su
  pila de host (`host_context.cpp`, que lee la estructura de fibra de cada
  sistema y se niega si no la reconoce), y lo que cada parte guarda fuera de la
  memoria (`save_state_hooks.h`: base de tiempo, timers, interrupciones, VI, AI,
  AX, el Bluetooth del Wii Remote emulado y el estado de GX del runtime y de
  aurora, `lib/gx/save_state.cpp`, con los objetos de textura y TLUT que el
  juego preparó, que el runtime arma de nuevo al cargar). El archivo lleva una
  cabecera (versión del juego, compilación del ejecutable, disco, plataforma) y
  el cuerpo comprimido con zstd y comprobado con XXH3; lo escribe un hilo aparte
  (a un archivo temporal que luego se renombra), así que guardar no frena el
  juego. Las pilas tienen direcciones del host: el estado anota dónde estaban
  el ejecutable, sus bibliotecas, las pilas, los bloques del montón y las
  variables de hilo, y al cargar en otra ejecución cada palabra de las pilas se
  mueve a donde está eso ahora (la pila del planificador, desde el marco de
  entrada al juego, porque Windows la empieza en otro sitio cada vez). Un estado
  de otra versión, otra compilación, otro disco u otra plataforma se rechaza con
  un mensaje que dice por qué, y F10 lo marca y no deja cargarlo. aurora vuelve
  a calcular viewport y scissor para la ventana y la resolución de esta
  ejecución y vacía sus cachés de texturas y de dibujo. F10 permite borrar un
  estado. Espera a que no haya una lista de dibujo grabándose ni un archivo
  NAND abierto. Todas las plataformas (fibras de Windows, libco en Linux y
  Android, el cambio de contexto ARM64 de Darwin en macOS); cargar marca los
  logros como Casual. Las teclas (F5, F7, F6) y, con `save_state_buttons`, las
  combinaciones del control (mantener Back y presionar RB, LB o la cruceta a la
  derecha) están en `[mods]` como `save_state_<acción>_key` y `_button`, igual
  que los controles de los mods (`launcher_core.cpp` kModControls); mientras se
  mantiene el botón, el juego no recibe el control (`ApplyInputBlockState`).
  / Adds save states (*F10 > Save states*, F5 and F7): 3 snapshots of the whole
  game, kept on disk in `SaveStates/state<N>.bin` in the user data folder
  (`RuntimeConfigFile::ApplicationDataDirectory()`, Android too), so they are
  still there after the game closes. They are taken at the scheduler's idle
  loop, where no guest thread runs, from a host context of their own: guest
  memory in 64 KiB chunks (all-zero ones left out), every guest thread with its
  host stack (each system's fiber layout, refused when unknown), and each part's
  state outside guest memory (time base, timers, interrupts, VI, AI, AX, the
  emulated Wii Remote's Bluetooth, and the runtime's and aurora's GX state, with
  the texture and TLUT objects the game set up, which the runtime builds again
  on a load). The file is a header (game version, executable build, disc,
  platform) and the body, zstd-compressed and checked with XXH3, written by a
  thread of its own (to a temporary file, then renamed) so a save does not hold
  the game up. Host stacks hold host addresses: the state records where the
  executable, its libraries, the stacks, the heap blocks and the thread-local
  blocks were, and a load in another run moves every stack word to where those
  are now (the scheduler's stack from the game's entry frame, since Windows
  starts it somewhere else each run). A state from another version, build, disc
  or platform is refused with a message that says why, and F10 marks it and does
  not let it load. aurora works the viewport and scissor out again for this
  run's window and resolution and drops its texture and draw caches. F10 can
  delete a state. Every platform (Windows Fibers, libco on Linux and Android,
  the Darwin ARM64 switch on macOS); loading one marks achievements Casual. Keys
  (F5, F7, F6) and, with `save_state_buttons`, controller combinations (Back
  held with RB, LB or the D-pad's right) are kept in `[mods]` like the mods' own
  controls; while the hold button is down the game gets no controller input.
- `patches/wiicompiled/runtime-hud-at-edges.patch` añade a la imagen ancha
  `game_mods/hud_at_edges.cpp` (ya no es un mod que se encienda): con ella, las esquinas del campo
  van a las orillas de la ventana. Envuelve `0x80068954` (prepara el dibujo de
  cada layout NW4R) para saber si el layout es del campo (un panel
  `FLD_000...`); mientras lo es, `GXLoadPosMtxImm` llamado desde
  `Pane::LoadMtx` (regresa a `0x803721F0`) corre cada panel hacia su lado.
  Envuelve también `0x8022304C` (la lista de textos del cuadro): los textos que
  escribe `0x80174C5C` (hora, fecha y dinero) se corren igual, menos el de
  arriba al centro. Los avisos de botones del campo se van a la derecha. El
  rastreo F9 anota además cada pieza plana con quien la pidió, cada texto y el
  plano cercano y lejano de cada cámara.
  / Adds `game_mods/hud_at_edges.cpp` to the wide picture (no longer a mod to
  turn on): with it, the field's corners go
  to the sides of the window. It wraps `0x80068954` (sets up each NW4R layout's
  draw) to tell the field's layouts (a pane named `FLD_000...`), and while one
  is drawn, each pane `Pane::LoadMtx` places is moved toward its side. It also
  wraps `0x8022304C` (the frame's list of texts): the texts `0x80174C5C` writes
  (time, date, money) move the same way, all but the one at the top middle.
  The field's button prompts move to the right. The F9 trace also notes each
  flat piece with who asked for it, each text and each camera's near and far
  planes.
- El primer parche también apaga lo que es solo de *Mario Kart Wii* y correría con
  cualquier juego: su pantalla ancha dinámica (pantallas de EGG), la atenuación
  de música (su gestor de sonido) y la espera por `EGG::sSystem` antes del
  callback de después del retrazo (aquí corre como en el SDK). Esas 14
  constantes estaban a nivel de archivo y se calculaban al arrancar, así que
  con este juego el runtime se habría detenido antes de empezar; ahora usan
  `MKW_GADDR_LAZY`, que busca la dirección al leerla. `boot_race.cpp` solo
  actúa con sus opciones de línea de comandos.
- `tools/export_wiicompiled_layer.py` escribe esos dos archivos y
  `native/natives.cpp`, que el traductor lee para saber qué funciones son
  nativas aquí. Coloca **271 de las 582 nativas** de WiiCompiled: cada una en
  la función del mismo nombre de este juego, primero por el nombre del mapa
  (así `__VIInit` no se toma por `VIInit`). De las demás, 209 son código del
  propio *Mario Kart Wii* y 101 son funciones del SDK que este juego no tiene
  o que aún no tienen nombre aquí. La tabla junta esas 271 con las direcciones
  de `wiicompiled/RBIEE9-*-addresses.txt`: 374 filas.
- `tests/test_foreign_game_patch.py` genera la capa, la compila con
  `wiicompiled/checks/foreign_game_addresses.cpp` contra un WiiCompiled
  parchado y la corre: `OSSleepThread` cae en `0x8025B8A0`, una nativa de EGG
  no se registra, y una constante de EGG declarada a nivel de archivo no
  detiene el arranque, solo su lectura. Los tres archivos del runtime que el
  parche toca dan, al compilarlos aquí, los mismos errores con y sin el
  parche (vienen de compilar aurora sin su configuración).

Con la capa, el traductor reconoce las 271 nativas y no las mete en línea
(22 197 llamadas en línea en vez de 24 041). Las llamadas a ellas pasan por el
registro (`InvokeDirectCpu<0x8025B8A0u>` en `GXDrawDone`), donde el runtime
parchado pone la nativa.

**Lo que no se probó aquí:** compilar el runtime entero y correrlo. Necesita
aurora (gráficos sobre Dawn/WebGPU), una GPU y una pantalla; eso toca en la PC.

**Para repetirlo.** Necesitas el SDK de .NET (8.0.200 o más nuevo: el
generador de código de Tomlyn, una dependencia del traductor, pide el
compilador de C# 4.9) y una copia de WiiCompiled en el commit `46a53da`:

```sh
git clone https://github.com/patchzyy/wiicompiled
cd wiicompiled
git checkout 46a53da
git apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/skip-calls-outside-ram.patch
git apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/foreign-game-addresses.patch
git apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/foreign-game-translator.patch
git -C aurora-main apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/aurora-storage-buffer.patch
git -C aurora-main apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/aurora-overrun-layout.patch
git -C aurora-main apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/aurora-interpolation-30fps.patch
git -C aurora-main apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/aurora-wide-picture.patch
git -C aurora-main apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/aurora-thread-load.patch
git -C aurora-main apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/aurora-readback-wait.patch
git -C aurora-main apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/aurora-fifo-batches.patch
git -C aurora-main apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/aurora-interpolation-shared-camera.patch
git -C aurora-main apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/aurora-unplaced-controllers.patch
git -C aurora-main apply /ruta/a/harvest-moon-ap-recomp/patches/wiicompiled/aurora-second-screen.patch

# Desde harvest-moon-ap-recomp: el mapa de funciones y la capa.
python3 tools/export_wiicompiled_map.py          # pone al día wiicompiled/RBIEE9-MAP.txt
python3 tools/export_wiicompiled_layer.py --wiicompiled /ruta/a/wiicompiled --out build/wiicompiled

# De vuelta en wiicompiled:
mkdir -p projects/animal-parade/native
cp /ruta/a/harvest-moon-ap-recomp/wiicompiled/RBIEE9.yml projects/animal-parade/recomp.yml
cp /ruta/a/harvest-moon-ap-recomp/wiicompiled/RBIEE9-MAP.txt projects/animal-parade/MAP.txt
cp /ruta/a/harvest-moon-ap-recomp/build/wiicompiled/native/natives.cpp projects/animal-parade/native/
cp /ruta/a/harvest-moon-ap-recomp/build/wiicompiled/guest_abi/*.inc runtime/include/guest_abi/

dotnet build translator/src/Translator.Cli/Translator.Cli.csproj -c Release
export RECOMP_RBIEE9_DOL=/ruta/a/harvest-moon-ap-recomp/orig/RBIEE9/sys/main.dol
translator="dotnet translator/src/Translator.Cli/bin/Release/net8.0/Translator.Cli.dll"
project=projects/animal-parade/recomp.yml
$translator translate-recursive 0x80004050 --project $project \
    --outdir generated/functions --output-metadata generated/base_translation_metadata.json \
    --production-source-bundle generated/base_translation_sources.bin --no-function-files
$translator generate-data-init --project $project
$translator emit-build-shards --project $project \
    --base-metadata generated/base_translation_metadata.json --base-functions-dir generated/functions \
    --native-source-dir projects/animal-parade/native --out generated/build_shards

cmake -S runtime -B native-build -G Ninja -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_C_COMPILER=clang -DCMAKE_CXX_COMPILER=clang++ \
    -DAURORA_DAWN_PROVIDER=package -DAURORA_SDL3_PROVIDER=vendor
cmake --build native-build --target WiiCompiled
```

`generated/build_shards/shards.cmake` debe decir
`set(MKW_TRANSLATED_GUEST_REGION 3)`: es el parche del traductor el que lo
pone. Las tres órdenes del traductor tardan menos de un minuto; `generated/`
ocupa unos 240 MB y lleva datos del juego, así que no se sube a ningún lado.
`emit-base-manifest`, que usa el script de WiiCompiled, solo sirve para los mods
de *Mario Kart Wii* (pide su `StaticR.rel`), y aquí no hace falta.

El script `Launcher/LocalBuild.ps1` de WiiCompiled no sirve tal cual: pide los
archivos de *Mario Kart Wii*. Pero sus pasos son estos mismos, y en Windows su
compilador es llvm-mingw (`x86_64-w64-mingw32-clang`); para `cmake` en Windows
pon ese compilador en `CMAKE_C_COMPILER`/`CMAKE_CXX_COMPILER` y `windres` en
`CMAKE_RC_COMPILER`. La configuración baja Dawn, abseil y lo demás de internet
la primera vez.

Para correrlo, en el `Config.toml` del runtime pon `[paths] dvd_root` en la
carpeta del disco extraído (la que tiene `files/` y `sys/fst.bin`).

En Windows, `set RECOMP_RBIEE9_DOL=...` en lugar de `export`. Con el SDK de
.NET que trae Ubuntu, agrega `-p:UseAppHost=false` a `dotnet build`: no trae el
lanzador nativo para `linux-x64`, y no hace falta porque el traductor se corre
con `dotnet`.

### Encontrar de una vez lo que detendría el juego (2026-11-09)

El runtime no tiene hardware detrás de los registros de la consola: una función
traducida que toca uno detiene el juego. `tools/find_hardware_access.py` busca
todas las funciones que construyen la dirección de un registro (`0xCC00xxxx`,
`0xCD00xxxx`, `0xCD80xxxx`) o llaman a `IPCReadReg`/`IPCWriteReg`, sigue las
llamadas desde `__start` y desde cada puntero a función sin entrar en las
nativas, y lista las que el juego todavía puede alcanzar con el camino que
llega a cada una:

```sh
python3 tools/find_hardware_access.py --natives build/wiicompiled/native/natives.cpp
```

Con ella se nombraron de una vez las 14 funciones que quedaban en el arranque
(`IPCCltInit`, `PADRead`, `__DVDCheckDevice`, seis `DVDLow`...). Las 11 que
lista ahora solo se alcanzan al salir del juego (`OSReturnToMenu`,
`OSShutdownSystem`, `OSRestart`), desde manejadores de interrupción que el
runtime no llama, o desde las funciones de la fuente del sistema
(`OSGetFontTexel`...), que solo leen el registro de video si nadie fijó la
codificación de la fuente.

### Un Wii Remote emulado (2026-11-09)

*Animal Parade* solo se juega con Wii Remote y Nunchuk, y WiiCompiled solo
convierte el teclado y los gamepads en un control de GameCube; los Wii Remotes
que pasa al juego son los reales, por el Bluetooth de la PC. El parche agrega un
Wii Remote con Nunchuk emulado (`runtime/src/hle/bluetooth/emulated_remote*.cpp`)
que habla el protocolo HID del control con la pila Bluetooth del juego, igual
que uno real: modos de reporte 0x30–0x37 y 0x3D, estado, lectura y escritura de
memoria (calibración, ID del Nunchuk, cifrado), la cámara IR y los LEDs. Ocupa
el primer lugar solo en un juego ajeno y solo mientras no haya un Wii Remote real
ahí.

| GameCube (mapeo de F10) | Wii Remote + Nunchuk |
|---|---|
| stick | stick del Nunchuk |
| A, B | A, B |
| X, Y | 1, 2 |
| L, R | Z, C |
| Start, Z | +, − (los dos juntos: Home) |
| cruceta y C-stick | cruceta |
| mouse | puntero; clic izquierdo A, derecho B |

El acelerómetro queda quieto, apuntando a la pantalla, así que todavía no hay
forma de agitar el control. `runtime/tests/emulated_remote_tests.cpp` prueba el
protocolo sin juego.

### Qué se arregló al jugar y qué queda (2026-11-09)

- **Personaje deformado en "Choose Your Character!".** Eran dos fallos de ABI
  entre el traductor y el runtime: los ayudantes `0x802F55E4`–`0x802F56C0`
  usan f22–f27 como acumuladores de entrada y salida. El traductor ahora los
  trata como pares de singles al entrar a la función
  (`ComputeEntryPairedSeed`) y el runtime ya no los restaura después de la
  llamada (`accumulatorFprMask`).
- **Parpadeo gris en las cinemáticas y error "unsupported primitive type 192".**
  Al publicar un dibujo a Aurora también se publicaba el formato NBT, que
  comparte campo con las normales, y las normales de 3 floats pasaban a ser de
  9. El dibujo se quedaba sin datos, Aurora descartaba el resto del fotograma
  y luego leía el búfer desincronizado. Ahora el formato NBT no se publica si
  las normales son XYZ (`PublishAuroraVtxState`).
- **Personaje partido por el centro y destellos del personaje y el buzón.**
  Pasaba con Direct3D 12 en una GPU Adreno (Snapdragon X) con
  `resolution_multiplier = 3`, y con `graphics_api = "vulkan"` desaparece. El
  juego dibuja lo mismo en los fotogramas buenos y en los malos, así que la
  diferencia está en cómo Direct3D 12 ordena las copias de la imagen. **La
  causa era el controlador gráfico:** con el controlador de Adreno de 2023
  fallaba, y con el de septiembre de 2026 (Snapdragon Control Panel) Direct3D 12
  dibuja bien a 3x. Con ese controlador, en cambio, Vulkan no arranca
  (`vkQueueSubmit failed`) y en esta GPU solo obtiene el modo de compatibilidad
  de Dawn. Por eso `graphics_api = "auto"` usa Direct3D 12 y, si hay una GPU
  Qualcomm (`HasQualcommGpu` en `main.cpp`), el registro recomienda actualizar
  el controlador o poner `graphics_api = "vulkan"`. También
  se puede elegir en el menú F10, pestaña Graphics, con «Graphics API (next
  launch)»: Automatic, Vulkan o Direct3D 12 (se guarda y se aplica al reiniciar).
  Se descartaron, probando en esa GPU con Direct3D 12 a 3x: dibujar las copias de
  imagen con un shader, esperar a que cada pipeline esté compilado, activar el
  VSync y apagar `use_d3d12_render_pass` y `use_dxc` de Dawn. Ninguna cambió
  nada. A resolución nativa casi no ocurre y crece con la resolución, lo que
  apunta a un fallo del controlador Direct3D 12 de Qualcomm con imágenes
  grandes (la GPU dibuja por baldosas), o a un fallo del respaldo Direct3D 12 de
  Dawn.
- **Herramientas de diagnóstico.** F9 traza tres fotogramas; una sola pulsación
  arma además diez trazas más, una cada dos segundos, para problemas que
  ocurren mientras se camina. El runtime avisa en el log con `[frame-watch]`
  de tramos con muchos menos dibujos de lo normal y de fotogramas lentos.

### El idioma (2026-11-11)

El disco de EE. UU. (RBIEE9) trae los textos en cinco idiomas: `files/msglang/` tiene `eng`, `spa`,
`fre`, `ger` e `ita` (más `bri`), y lo mismo `talk_la`, `event_la`, `cg_la` y `param_la`. El juego
elige el suyo con `SCGetLanguage` (0x802A4F40), que lee el idioma de la consola de su SYSCONF. El
runtime nunca carga un SYSCONF, así que el SDK caía siempre en inglés. Ahora `SCGetLanguage` es
nativa (`runtime/src/hle/sc.cpp`) y devuelve el de `[console] language` en `Config.toml`, que se
elige en F10 > Graphics > Language. No hace falta el disco europeo para jugar en español.

Con eso solo cambió el aviso de la correa del Wii Remote. El juego elige el idioma de sus propios
textos con otra función, 0x8010FF04, que en la versión de EE. UU. siempre contesta 1 (inglés); lo
guarda al arrancar y con él escoge cada archivo de `msglang`, `talk_la`, `event_la`, `param_la` y
`cg_la`. Usa los mismos números que la consola, así que ahora es una nativa de este juego
(`runtime/src/hle/foreign_game_natives.cpp`, macro `FOREIGN_GAME_NATIVE`) que contesta el mismo
idioma. `tools/export_wiicompiled_layer.py` la copia a `natives.cpp` para que el traductor no la
traduzca ni la meta dentro de quien la llama.

### Las fotos de la cámara (2026-11-28)

Las fotos de la cámara (la que Simon le regala al jugador al conocerlo) salían negras, igual que en
Dolphin con «Store EFB Copies to Texture Only». El juego toma una foto en dos pasos. Mientras dibuja
un cuadro (0x8024C71C) llama a 0x801DC000; si la lógica pidió una foto (la palabra en r13 - 0x6670,
0x806B3FB0, vale 0, o 1 para hacer antes una pequeña), dibuja la pantalla en la esquina del EFB al
tamaño de la foto, la copia con GXCopyTex en la imagen de la foto (0x805D78D4: 320x224, en RGBA8) y
pone esa palabra en 2. En un cuadro siguiente la lógica ve el 2 y hace con la memoria de esa imagen
el JPEG que guarda (0x801DC11C).

El port deja en la tarjeta gráfica lo que copia GXCopyTex, porque casi siempre el juego solo vuelve
a dibujar con ello, así que el JPEG salía de una memoria que nadie había escrito. Ahora
`runtime/src/hle/animal_parade_photos.cpp` envuelve 0x801DC000: lo que se copia ahí se le pide de
vuelta a la tarjeta gráfica (`AuroraReadbackCaptureCopies`) y, al terminar el cuadro, cuando ya está
en la tarjeta, `GXCopyDisp` espera a que vuelva y lo escribe en la memoria principal
(`gx_copies_to_ram.h`, con `AuroraReadbackWait`), antes de que la lógica del cuadro siguiente lo lea.
Solo cuesta algo en el cuadro de una foto. Hace falta que Aurora pueda leer de la tarjeta gráfica
(Direct3D 12, Vulkan o Metal con sus funciones completas, sin MSAA); si no puede, el registro lo dice
y la foto sale negra como antes.

En la nube, con Vulkan, se pidió una foto poniendo 0 en 0x806B3FB0: sin el arreglo la imagen de la
foto seguía en ceros en la memoria, y con él guarda la pantalla.

### Los tirones afuera (2026-11-29)

En una laptop con Snapdragon X el juego iba a 30 cuadros por segundo dentro de las casas y bajaba a
unos 20 en la granja y en el pueblo, donde dibuja unas 2,200 cosas por cuadro en lugar de 250 a 500.
Las líneas `[perf]` de su registro daban al hilo del juego unos 31 ms por cuadro y al de GX unos 25,
en cuadros de 50 ms: que un cuadro durara casi lo que los dos juntos quería decir que no trabajaban a
la vez. En la nube, en la granja, se contó qué detenía al hilo del juego:

- Afuera el juego hace 23 copias de la imagen por cuadro con GXCopyTex (la escena y los pasos de su
  brillo y su desenfoque). Cada copia esperaba en el hilo del juego a que el hilo de GX y el
  procesador de la FIFO de Aurora terminaran todo lo dibujado antes, así que los hilos trabajaban por
  turnos 23 veces por cuadro. Ahora la copia se le pasa al hilo de GX como un dibujo más
  (`GX__CopyTex` en `runtime/src/hle/gx/gx_copy.cpp`). Aurora respeta el orden de la FIFO de GX, así
  que la copia sigue viendo todo lo dibujado antes y nada de lo de después, como en la Wii. Las
  esperas del hilo del juego por el de GX bajaron de 25 a 2 por cuadro. Las copias que la CPU lee (las
  fotos) se capturan ahora en el hilo de GX, después de las copias; en la nube, con Vulkan, la imagen
  de una foto sigue llegando a la memoria.
- Aurora despertaba a su procesador de la FIFO después de cada dibujo y de cada lista de dibujo, más de
  2,000 veces por cuadro. Un hilo despertado tan seguido se pasa buena parte del tiempo (y se lo hace
  pasar al que le escribe) durmiéndose y despertando, sobre todo en Windows. Ahora se lo pasa en tandas
  de 32 (`patches/wiicompiled/aurora-fifo-batches.patch`): en la granja pasó de 46 despertares por
  cuadro a 10.
- Las nativas que envuelven una función del juego (los mods, la pantalla de carga, las fotos) buscaban
  esa función recorriendo la lista entera de funciones traducidas cada vez que corrían: unas 190 veces
  por cuadro en la granja, una décima parte del hilo del juego. Ahora `GuestFunctions::BaseTranslation`
  y `NextTranslation` la buscan en un índice que se arma al cerrar la lista
  (`runtime/src/abi_bridge.cpp`).

En la nube el cuadro lo frena el dibujo por software (llvmpipe), así que ahí no se ve cuánto sube la
velocidad, pero en la misma escena el hilo del juego pasó de trabajar 33 a 51 ms por cuadro a 22 a 29.
La línea `[perf]` dice ahora también cuánto trabaja el procesador de la FIFO y cuánto esperó el hilo
del juego al trabajo de GX (`game thread ... (and ... waiting for the GX work), GX thread ..., FIFO
thread ..., render thread ...`), para ver en el próximo registro cuál de los cuatro queda frenando.

### La versión europea (2026-12-19)

El disco europeo (RBIP99) es la misma compilación del juego con las direcciones corridas: 17.098 de
sus 17.142 funciones tienen la misma forma que las de EE. UU. `tools/region_map.py` empareja las
funciones por su forma (las instrucciones sin desplazamientos de salto ni inmediatos) y los datos
por el código que los usa. `tools/port_release.py` escribe con eso los archivos europeos:
`config/RBIP99/symbols.txt`, `wiicompiled/RBIP99*`, y los logros. Una dirección que no se puede
traducir lo detiene.

- **El código propio del runtime para este juego** nombra las direcciones de EE. UU. con
  `FOREIGN_GAME_ADDR(...)`, `FOREIGN_GAME_WRAPPER` y `FOREIGN_GAME_NATIVE`
  (`patches/wiicompiled/runtime-europe.patch`). La capa europea trae la tabla
  `guest_abi/foreign_game_own_addresses.inc` (de `wiicompiled/RBIP99-patch-address-map.txt`); una
  dirección que falta en ella no compila.
- **50 Hz.** El juego europeo cuenta 25 cuadros por segundo y elige su modo de video con su propio
  `VIGetTvFormat`, que lee el formato que `VIInit` dejó en las variables del VI: con PAL usa el de 528
  líneas a 50 Hz; con NTSC, uno de 60 Hz en el que corre un 20 % más rápido. El `VIInit` del HLE toma
  ese formato de la fila de `kFacts` de la versión (PAL), así que el VI late cada 20 ms. Los mods que
  contaban 30 cuadros por segundo usan `AnimalParadeFramesPerSecond()`, que sigue el modo elegido.
- **El idioma.** La función 0x8010FF64 convierte el idioma de la consola en el del juego (inglés da
  6, `bri`). La nativa contesta directamente el idioma del juego, así que los dos juegos ofrecen
  inglés de EE. UU. (`english`) y británico (`british_english`).
- **Los paquetes** traen un proyecto por versión (`projects/animal-parade` y
  `projects/animal-parade-europe`). El script de juego elige por el ID del disco y copia los
  `guest_abi/*.inc` del proyecto al runtime solo si cambiaron. Con el disco europeo el runtime se
  compila en la computadora: el archivo precompilado es el de EE. UU.

### Qué sigue

1. Compilar el runtime de WiiCompiled con la capa (los pasos de arriba) en
   una PC con GPU. Aquí se probó hasta `emit-build-shards`; la configuración de
   CMake no puede bajar sus dependencias desde aquí.
2. Ver qué más se detiene al correr: cada `MKW_GADDR` sin dirección aquí
   dice cuál es al detener el runtime, y esa es la lista de lo que falta.
3. Llegar a la pantalla de título y compararla con la versión sobre ModernGekko.

---

## English

This document is the work list for running the game **without the Dolphin
core**, with [WiiCompiled](https://github.com/patchzyy/wiicompiled) as the
base: its translator turns the game's code into C++ and its runtime replaces
the functions of Nintendo's SDK (graphics, system, disc, input, audio) with
native code, with [aurora](https://github.com/encounter/aurora) for the
graphics. It is the same road the *Magical Melody* recompilation took
([HMMMGC](https://github.com/RodoLy/hmmmgc), `docs/NATIVE_RUNTIME.md`), with
the same tools.

### Why Animal Parade fits better than Magical Melody

WiiCompiled was made for Mario Kart Wii, a Wii game like this one. Three things
that are new work for *Magical Melody* (GameCube) are already there:

- **Wii Remote, Bluetooth and internal memory.** WiiCompiled does not replace
  WPAD, the Bluetooth stack or NAND: it emulates the IOS devices underneath
  (`/dev/usb/oh1/57e/305` for Bluetooth, with support for real Wii Remotes;
  `/dev/fs` for the internal memory; `/dev/es`), and lets the code of those
  libraries run translated. In this game that is 841 functions (BTE 703,
  WUD 44, WPAD 43, NAND 51) that do not have to be written.
- **Audio.** WiiCompiled replaces what lies below AX (the AI DMA and the DSP)
  with a microcode of its own that reads each voice's parameter block **in the
  Wii's layout**. *Magical Melody* had to adapt it to the GameCube layout; this
  game does not.
- **No memory card and no ARAM.** The game saves to NAND, so CARD, EXI and
  AR/ARQ (the largest piece *Magical Melody* is missing) are not needed.

### How it was measured

1. `tools/sdk_signatures.py` named 789 SDK functions with Dolphin's signature
   database ([FUNCTION_MAP.md](FUNCTION_MAP.md)).
2. `tools/find_library_entry_points.py <library>` lists, for each library, the
   functions the rest of the game calls: the ones a native runtime has to
   provide.
3. The ones WiiCompiled replaces were read from its `PPC_NATIVE_OVERRIDE` and
   `PPC_NATIVE_OVERRIDE_VOID` macros (552 addresses, commit `27ff3b0`) and
   named with its Mario Kart Wii map (`projects/mkwii/MAP.txt`) and with the
   name of their C++ function. `tools/wiicompiled_coverage.py OS DVD VI
   --wiicompiled <clone>` does all of this.
4. The two lists were matched by name. An unnamed function cannot be matched
   yet. GX, OS, DVD and VI were named from *Mario Kart Wii*'s map
   (`tools/name_from_reference_map.py`) and by reading the code of what the
   map could not place (see [FUNCTION_MAP.md](FUNCTION_MAP.md)).

### Result (2026-11-08)

| Library | What the game calls | Named | Already in WiiCompiled | How it is covered |
|---|---:|---:|---:|---|
| GX (graphics) | 129 | 117 | **98 of 117** | Native, with aurora. The other 19 run translated. |
| OS (system) | 108 | 101 | 36 | Partly native: threads, alarms, interrupts, cache. |
| PPC (processor registers) | 23 | 23 | 15 | Partly native; the rest touch registers that only exist on the console. |
| DVD (disc) | 25 | 22 | 5 | Native: reading the extracted folder. |
| VI (video) | 34 | 31 | 12 | Native. |
| PAD (GameCube controller) | 6 | 5 | 4 | Native. |
| AI / DSP / AX / AXFX (audio) | 60 | 47 | 11 | Native below AX; AX runs translated. |
| IPC / IOS | 41 | 33 | 7 | The IOS devices are native; the library runs translated. |
| NAND, SC, WPAD, KPAD, WUD, BTE | 248 | 121 | 11 | Run translated on top of the IOS devices. |
| MTX, MEM, ARC, WENC, EXI, SI, DB | 87 | 63 | 5 | Ordinary code: runs translated. |
| **Total** | **761** | **563** | **204** | |

The first row is what matters: **of the 117 GX functions the game calls that
have a name, WiiCompiled provides 98.** The other 19 are not a blocker,
because they run translated:

- 14 only read or write memory: the eight `GXTexObj` getters,
  `GXInitLightPos`, `GXInitLightColor`, `GXAdjustForOverscan`,
  `GXGetYScaleFactor`, `GXGetScissor` and `GXSetMisc`. The last two read and
  write the game's `gx` structure, so when the layer is built we must check
  that WiiCompiled's native versions keep it up to date.
- 3 write into the GX pipe (`GXInvalidateVtxCache`, `GXSetCopyClear`,
  `GXSetDispCopyYScale`), and that already goes through WiiCompiled's FIFO
  decoder (see below).
- `GXSetDrawSyncCallback` stores a function the runtime has to call when the
  GPU reaches a sync token.
- `GXReadGPMetric` reads performance counters of the command processor;
  returning zeros is enough.

12 are still unnamed: small functions the game only uses through a pointer, to
send vertices.

### OS, DVD, VI and PPC: what goes native (decided 2026-11-08)

Here WiiCompiled does not provide the whole library but a part: **36 of 101
in OS, 5 of 22 in DVD, 12 of 31 in VI, 15 of 23 in PPC.** The rest run
translated. The question was whether that forces making fully native the parts
of OS where a native function and a translated one share state (threads,
alarms, mutexes). **It does not**, for three reasons:

1. **WiiCompiled keeps the state where the SDK keeps it.** Its native threads
   read and write the same `OSThread` structures in the game's memory, with the
   same fields (`state` at `0x2C8`, `suspend` at `0x2CC`…), and the same
   queues. A translated function that touches those structures sees what the
   native one sees.
2. **That mix already works in *Mario Kart Wii*.** Of the functions that run
   translated here, almost all exist there too and WiiCompiled leaves them
   translated there as well: `OSCancelAlarm` next to a native `OSSetAlarm`,
   `OSInitMutex` next to `OSLockMutex`, `OSDisableScheduler` next to the native
   scheduler. `tools/wiicompiled_coverage.py` tells the two kinds apart:

   | Library | Native | Translated, also in *Mario Kart Wii* | Translated, only in this game |
   |---|---:|---:|---:|
   | GX | 98 | 17 | 2 |
   | OS | 36 | 62 | 3 |
   | PPC | 15 | 8 | 0 |
   | DVD | 5 | 17 | 0 |
   | VI | 12 | 18 | 1 |

3. **What must be done is to give WiiCompiled this game's addresses.** Its
   native OS looks for 25 things at fixed *Mario Kart Wii* addresses
   (`MKW_GADDR`): the thread queues, `IdleContext`, the alarm queue, the
   scheduler's counters, the variables of `OSStateTM.c` and five functions.
   They are all in
   [`wiicompiled/RBIEE9-os-addresses.txt`](../wiicompiled/RBIEE9-os-addresses.txt),
   each with the function of this game that touches it, and
   `tests/test_wiicompiled_addresses.py` checks them against `main.dol` and
   against WiiCompiled's code. Three belong to *Mario Kart Wii* alone (its RFL
   manager and the threads of its THP player) and are not used here.

**The six new mixes**, the functions nobody has run next to the native OS yet:

- `GXAdjustForOverscan` and `VISetGamma`: only arithmetic, or calls to
  functions that already run translated in *Mario Kart Wii* (`__VISetGamma`).
  No risk.
- `__OSGetIOSRev`: reads the IOS version at `0xC0003140`, the same word
  WiiCompiled writes at `0x80003140` (it is the uncached mirror). Only
  `OSShutdownSystem` calls it.
- `GXReadGPMetric`: reads counters of the command processor at `0xCC00xxxx`,
  and WiiCompiled leaves that area without access on purpose, to report the
  hardware that is missing. It needs a native replacement that returns zeros.
  A single function of the game calls it, and nothing seems to call that one
  (it may be for debugging).
- `OSSetIdleFunction` and `OSGetIdleFunction`: the game installs a function of
  its own as the idle thread (`0x8021D008` or `0x8021DA54`, with a 4 KB stack
  at `0x805E94B8`). It runs at priority 31, only when nothing else is ready. We
  must check that WiiCompiled's native scheduler gives it a turn: *Mario Kart
  Wii* never has such a thread.

**A note on WiiCompiled.** It replaces `OSSuspendThread` at `0x801AA6A8`, but
its *Mario Kart Wii* map puts `OS::SuspendThread` at `0x801AA824` and does not
name `0x801AA6A8`. My first count used the map's names alone and so listed
`OSSuspendThread` as translated; the tool now also reads the name of the C++
function and reports such cases.

### This game's addresses for the native code (2026-11-08)

WiiCompiled's native code does not only replace functions: it also reads and
writes the SDK's variables and calls functions of the game, always at *Mario
Kart Wii*'s addresses (`MKW_GADDR`). To use it here, each needs this game's
address. They are in `wiicompiled/RBIEE9-*-addresses.txt`, one table per
part, and `tests/test_wiicompiled_addresses.py` checks every row against
`main.dol` (the function of the game that touches the address) and that every
table holds exactly the addresses of the WiiCompiled code it covers.

| Table | Addresses | Found | *Mario Kart Wii* only | Still to find |
|---|---:|---:|---:|---:|
| OS | 25 | 22 | 3 | 0 |
| GX | 36 | 23 | 13 | 0 |
| VI | 14 | 13 | 1 | 0 |
| Audio (AI, DSP, AX's task) | 25 | 25 | 0 | 0 |
| DVD and NAND | 27 | 23 | 0 | 4 |
| SC | 3 | 2 | 0 | 1 |
| **Total** | **130** | **108** | **17** | **5** |

**How they were found.** The variables of one source file of the SDK sit in
the same order in both games, so one sure variable is almost always enough to
place its neighbours, which sit at the same distance: the `.sbss` of GX, for
one, is 0x332E058 bytes further on than in *Mario Kart Wii*, and the variable
after `DrawDone` is just the callback of `GXSetDrawDoneCallback`. Each
candidate is confirmed by a function of this game that touches it
(`tools/code_facts.py` now also reads the data addresses a function loads and
stores). Where the distance does not hold, the variable is identified by what
the code does: this game's `dvd.c` is newer and has more variables, so
`DVDInitialized` and `PausingFlag` were found by reading `DVDInit` and
`DVDResume`.

**What belongs to *Mario Kart Wii* alone:** its EGG engine (the vertices of
`EGG::DrawGX`, the fog constants, `EGG::AsyncDisplay`), its RFL manager and the
threads of its THP player. `task_thread.cpp` and `boot_race.cpp`, which are
that game's, are not covered either.

**What is missing:** four variables of `dvd.c` (`Canceling`,
`ResumeFromHere`, what `DVDCancelAll` waits on, and `executing`) and the buffer
of `SCGetProductCode`, which this game does not seem to use.

**To make it possible**, AX (59 functions), AXFX (13), IPC (20), SC (16), MTX
(10), PAD (6), SI (5), AI (4), DSP (4) and DVD (1) were named from *Mario Kart
Wii*'s map; the details are in [FUNCTION_MAP.md](FUNCTION_MAP.md).
`tools/name_from_reference_map.py` gained `--range`, for a library with too
few names of its own. It also stopped using two kinds of names: the ones the
map gives twice and the ones the map makes up for `static` functions
(`AXFXReverbStdExp__AllocDelayLine`). And it keeps the underscore of `IOS_`
and `ISFS_`. Six more functions were named by reading their code
(`tests/test_names_for_wiicompiled.py`).

### The game writes into the GX pipe on its own

In *Magical Melody* only the GX library and eight small functions write
straight into the GX pipe (`0xCC008000`). In *Animal Parade* it is **121
functions with 1,944 stores, and 41 of them are outside GX**: game and engine
code that draws vertices without going through the SDK's functions
(`tools/find_gx_pipe_writers.py`). A runtime that only replaced GX functions
would miss them. WiiCompiled already handles it: every store to `0xCC008000`
from translated code goes through its GX FIFO decoder (`GX_HLE_FIFO_Write32`),
so it is not a blocker.

### The idle loop

The system's idle thread spins at `0x8025ACE0` (`while (RunQueueBits == 0)`,
right after `OSSetCurrentContext` and `OSEnableInterrupts`). With ModernGekko
the runner is told to skip it (`config/RBIEE9/game_settings.ini`); a native
runtime has to sleep there instead of spinning.

### WiiCompiled's translator (2026-11-08)

**It translated the whole game.** With the manifest `wiicompiled/RBIEE9.yml`
and the map from `tools/export_wiicompiled_map.py`,
`translate-recursive 0x80004050` translated **17,217 functions in about 35
seconds** (2 threads), with not a single instruction it does not know
(`allow_unsupported_instructions` is off, so one would have stopped it). It
wrote 17,217 C++ files (146 MB) and `RuntimeConfig.h` with the small data
bases.

| | |
|---|---:|
| Functions reached from `__start` by the call graph | 4,114 |
| Added from the map (pointers, vtables, tables) | 13,103 |
| Translated in all | 17,217 |
| Calls inlined (leaf inlining) | 24,041, in 6,256 functions |

Without the map, the translator would have seen a quarter of the game.

**Two things had to be fixed:**

1. **Calls outside RAM.** `__OSDBJump` (`0x80251B90`) ends with `bla 0x60`, a
   jump into the console's debugger, and the translator stopped there. The same
   happened to *Magical Melody*. `patches/wiicompiled/skip-calls-outside-ram.patch`
   makes it not follow addresses outside the program image.
2. **Mario Kart Wii's native functions.** When the manifest does not say where
   the native functions are, the translator reads those in `runtime/src`, which
   sit at Mario Kart Wii's addresses. With that it treated 583 addresses of
   this game as native functions: it did not inline them and, for 582, assumed
   another function's register effects when calling them. It showed in the
   generated code (24,041 inlined calls with the fix, 23,953 without it). The
   manifest now points at its own folder (`native_registration_root`), which
   holds only the layer's natives (below).

### The layer: WiiCompiled's natives at this game's addresses (2026-11-08)

WiiCompiled already translates addresses between regions: every registration
of a native and every `MKW_GADDR` goes through `GuestRegion::Map`, which turns
a PAL address into the compiled region's with a shift per stretch. **The layer
adds this game as one more destination of that map**, with an explicit table
instead of stretches:

- `patches/wiicompiled/foreign-game-addresses.patch` adds the `ForeignGame`
  destination to `guest_region.h`. It reads the table
  `guest_abi/foreign_game_addresses.inc` and the game's facts in
  `guest_abi/foreign_game_facts.inc`. A native registered at an address this
  game does not have is left unregistered (the registry skips address 0), and
  an `MKW_GADDR` of such an address stops the runtime when reached. Without the
  table, *Mario Kart Wii*'s three regions build as before.
- `patches/wiicompiled/aurora-storage-buffer.patch` (inside `aurora-main`, a
  submodule) raises the buffer aurora puts each frame's vertex arrays in from
  8 to 32 MiB: right after the opening cart ride this game asks for a little
  over 8 MiB, and aurora stopped.
- `patches/wiicompiled/aurora-overrun-layout.patch` makes aurora's warning
  about a draw with less data than it expects also say which vertex layout it
  computed the size from.
- `patches/wiicompiled/aurora-interpolation-30fps.patch` lets frame
  interpolation insert frames into a game that runs at 30 FPS, like this one,
  and not only into one at 60.
- `patches/wiicompiled/aurora-interpolation-shared-camera.patch` (applied after
  the other aurora patches) fixes two things the inserted frame left where the
  next frame has them while everything else was halfway there, which made them
  flicker:
  - texture matrices that project the vertex position or normal (a shadow or a
    light laid over the ground) are now blended too, even when they move by more
    than a whole texture in one frame: a character's shadow covers a small piece
    of the world, and running moves its matrix further than that (the shadow
    under the player's feet flickered while running in Garmon Mine). Those that
    move texture coordinates (a scrolling or flipbook texture) are left as they
    are;
  - a draw with no partner in the previous frame follows the motion of one that
    has a partner and uses the same matrix.
  Every 300 frames the log counts both (`texgen matrices projecting ...` and
  `unpaired one-matrix draws, ...`).
- `patches/wiicompiled/aurora-wide-picture.patch` is the wide screen: it widens
  the picture the game draws in 4:3 and leaves where they are the parts of the
  picture the game copies (shadows, the glow). A flat draw that could be one of
  those is left at the game's width; if by the end of the frame no copy read
  it, it was part of the picture (a dialogue box, its text) and is moved to the
  middle before the frame reaches the graphics card. That way a dialogue box
  does not come out with holes even when the game makes its copies in another
  order.
- `patches/wiicompiled/aurora-thread-load.patch` keeps count of how much the
  thread that hands frames to the graphics card and the GX FIFO's processor
  work, and of how long the GX thread waits for the first. The runtime adds the
  game thread's count and writes them to the log every 300 frames (`[perf] last
  300 frames, ... ms each; busy per frame: game thread ... (and ... waiting for
  the GX work), GX thread ..., FIFO thread ..., render thread ...`). When the
  game runs slow, the thread that is busy for almost all of a frame is the one
  holding it back.
- `patches/wiicompiled/aurora-readback-wait.patch` adds `AuroraReadbackWait`:
  it waits for a readback of copies asked for in a frame that has ended to come
  back from the graphics card. The runtime uses it for the copies the game reads
  with the CPU, its photos among them (see "The camera's photos").
- `patches/wiicompiled/aurora-fifo-batches.patch` hands the GX FIFO to its
  processor 32 draws at a time, instead of waking it after every one (see "The
  slowdowns outdoors").
- `patches/wiicompiled/aurora-adreno-spirv13.patch` turns SPIR-V 1.4 off in
  Dawn on a Qualcomm GPU under Vulkan (issues #15 and #16). Adreno 7xx drivers
  (Snapdragon 8 Gen 1, 7+ Gen 2...) copy a struct wrong when its two sides are
  laid out differently, which SPIR-V 1.4 does with `OpCopyLogical`; the
  lighting shader copies each light out of the uniform buffer that way
  (`var light = ubuf.lights[i]`), so everything lit came out black while the
  HUD, particles and map, which have no lights, still drew. Dawn turned it off
  on Adreno 7xx after the version aurora uses (crbug.com/566593641); without
  1.4, Tint copies the struct member by member. That alone was not enough: the
  log of an Adreno 730 (driver 512.615.0, from July 2023) with the patch in
  still has a black world, with no Dawn or shader error at all.
- `patches/wiicompiled/aurora-adreno-gles.patch` makes the automatic renderer
  choice on Android skip Vulkan when the GPU is an Adreno 7xx (from the name
  its driver gives, "Adreno (TM) 730") and go on to OpenGL ES, with which
  Dusklight's players on the same GPUs do see the world. If OpenGL ES does not
  start, it goes back to Vulkan: a black world is better than no picture.
  Choosing Vulkan by name still gets Vulkan. It does the same on PowerVR
  GPUs (from Imagination's vendor id, 0x1010, or "PowerVR" in the name): on
  a Moto G54 (Dimensity 7020, PowerVR BXM-8-256) Vulkan lost most textures,
  the picture flashed and then went black, and the same phone runs the game
  fine in Dolphin.
- `patches/wiicompiled/aurora-gl-calls.patch`: with OpenGL ES, the graphics driver is only told what
  changes (`lib/webgpu/gl_calls.cpp`). Dawn tells it everything again for each pipeline and each
  texture: on the farm that was some 7900 calls a picture for 560 draws, a third of them the same six
  settings of each texture. A phone's driver goes over all of them on the processor, which is what
  OpenGL ES is short of. Dawn lets whoever uses it hand it OpenGL's functions
  (`RequestAdapterOptionsGetGLProc`); aurora's remember what each context was last
  told and pass on only what is different, some 2000. What is not known always goes on: a new context,
  or one after another touched what they share. And the pipelines without vertex attributes, which are
  all of the game's, use one vertex array between them instead of one each.
- `patches/wiicompiled/aurora-thor-vulkan.patch`: on the AYN Thor the automatic choice does use Vulkan.
  It has an Adreno 740, but its Vulkan draws the world right and takes the processor much less than
  OpenGL ES. It is known by the name of the model (`ro.product.model`). Nothing is known of other
  devices with that card, so they stay on OpenGL ES.
- `patches/wiicompiled/aurora-gl-kept.patch`: with OpenGL ES, what Dawn takes for a moment and lets go of
  is kept. Dawn takes OpenGL's context for each thing and lets go of it at once, some twenty times a
  picture, and each time a phone's driver hands the card what it has so far. It also makes a new
  framebuffer for each pass. Now the thread that draws keeps the context (`lib/webgpu/gl_context.cpp`); if
  another one needs it meanwhile, it gets one that shares everything with it, and a fence keeps what the
  two do in order. And each pass always has the same framebuffer (`gl_framebuffers.cpp`). An AYN Thor at
  2x with 120 FPS chosen went from 83 to 90. Where the system allows no context without a screen
  (`EGL_KHR_surfaceless_context`), all goes on as before.
- `patches/wiicompiled/aurora-renderer-check.patch` and
  `patches/wiicompiled/runtime-renderer-check.patch` are the automatic
  renderer choice's safety net, on every platform. When the automatic choice
  starts a renderer, it writes it down in `renderer_check.txt` (in the user
  data folder) with the GPU and its driver, as "starting". After 300 frames
  (about 10 seconds), on a clean exit, when the window is closed or F10 > Exit
  is used (`aurora_note_quit`, which the runtime calls before it ends the
  process without `aurora_shutdown`) or when the app goes to the background,
  the note is cleared. If the game ended before that (a driver crash) or Dawn
  reports a lost device, the renderer is marked "failed", and the next
  automatic choice passes it over for the next one (on Android, Vulkan to
  OpenGL ES; on Windows, Direct3D 12 to Vulkan, but not on a Snapdragon PC). A
  new driver tries it again.
  If no other renderer starts, it goes back to the one it passed over.
  F10 > Graphics says why Automatic is not on its first renderer, and "Try it
  again" clears what was written down. It cannot see a renderer that draws
  wrong without failing (Adreno's black world, PowerVR's flashing): those still
  need the GPU list above.
- `patches/wiicompiled/aurora-snapdragon-renderer.patch`: on a Snapdragon PC, when Direct3D 12
  fails once, the automatic choice no longer goes on to Vulkan, which on an Adreno X1-45 with
  the driver of September 2026 does not draw a single frame ("vkQueueSubmit failed"): it stays
  on Direct3D 12. Choosing Vulkan by hand still gets Vulkan. And on every platform, a renderer
  marked "failed" that was gone back to stops being so once it has drawn its 300 frames, so a
  failure that happened only once is not remembered forever.
- `patches/wiicompiled/aurora-d3d12-threads.patch`: with Direct3D 12 the game stopped, very
  rarely, with an access violation in `webgpu_dawn.dll` (once in about 180 starts of the laptop
  used for testing). The bind groups, which say with which textures and filters something is
  drawn, are made by two threads: the one that records the frame and the one that hands it to
  the graphics card. Dawn keeps Direct3D 12's filters in a table without a lock
  (`SamplerHeapCache`), and when both got there at once, one read memory that the other had just
  let go. Now Dawn is asked to take its lock in every call but the recording ones
  (`ImplicitDeviceSynchronization`), and only with Direct3D 12: Vulkan has no such table. That
  laptop stayed at 60 FPS with time to spare.
- `patches/wiicompiled/aurora-slow-frame-causes.patch` and
  `patches/wiicompiled/runtime-slow-frame-causes.patch` tell what each slow
  frame spent its time on. The `[frame-watch] ... slow frame` note (a frame
  over 90 ms) now has a second line with how busy each thread was in that frame
  (game, GX, FIFO and render), the shaders built and how long draws waited for
  them (or how many draws were left out with "Skip draws while shaders
  compile"), the textures converted and handed to the graphics card (count, MB
  and time), the reads of the disc (count, MB, time and the last file) and
  which of these took most of it. A log from a player with stutters then says
  whether they come from shaders, textures, the disc or the game itself.
- `patches/wiicompiled/aurora-replacement-memory.patch`: HD textures fit in the
  graphics card's memory. They could take up to 4 GB on any card, and on one of
  4 GB the game closed as it filled up. Now they take at most half of the card
  (less 256 MB for the picture and the game's own textures), or a quarter when it
  shares the computer's or the phone's memory, and never more than those 4 GB;
  the ones not drawn for the longest make room; and if the card fills up all the
  same, the original texture stays instead of the game closing.
- `patches/wiicompiled/runtime-save-state-guest-hold.patch` lets no game code
  run in the middle of saving or loading a state. When the runtime waits on
  drawing (aurora or the GX thread), it uses the wait to keep VI, alarms and
  audio moving (`ServiceGuestTimingDuringAuroraFrameWait`, `main.cpp`). A load
  waits on drawing too (putting the GX state back, dropping the caches of the
  memory it changed), and game code then ran with the memory already the
  state's but the Bluetooth still this run's: the game got the answer to a Wii
  Remote read the state did not have, its USB library freed the same block
  twice (`USB ERR: iosFree(1, ...) failed: -4` in the log) and the controller
  stopped responding, while F10 still worked (issue #20). Now those waits
  service nothing while a state is at work (`SaveStates::Busy()`). It happened
  now and then, mostly when loading several times in a row; a test of 32 loads
  no longer showed it.
- `patches/wiicompiled/runtime-hud-compass-face.patch` keeps the face of the
  person being tracked (from the Friends page) inside the compass with the
  wide picture. The compass goes to the corner with the field's other pieces
  (`runtime-hud-at-edges.patch`), but the face is no pane of those layouts:
  it is a model the 2D pass draws from its list `+0x30` of the table at
  0x8060C790, and it stayed where the compass is in 4:3. Now, while 0x80064520
  draws that list, the model in the compass's corner (the bottom left) moves
  the same way, only while the field's corners are on screen (in that frame or
  the last one) (`HudAtEdges::BeginModelList`, `hud_at_edges.cpp`). The same
  list holds the tool wheel's tools (at the top middle, with the field's
  corners on screen) and an item picked up in the rucksack (without them): in
  v0.3.3 they moved too and ended up outside their ring or their slot (issue
  #23).
- `patches/wiicompiled/runtime-wide-map.patch` makes the map fill a wide
  window (issue #13). The map is a picture 720 wide; while the menu on screen
  (0x805D2358) is 12, the map, the layouts 0x80068954 sets up are placed bigger
  (`HudAtEdges::MapScale`), all but its button guide, the place's name, the
  window about a place, the frame that cuts the map and the game's common
  layouts (`CMN_000_...`, such as the message window), the map's cursor
  (`CMN_000_cursor`) aside. It goes after
  `runtime-europe.patch`; the European address of 0x805D2358 (0x805CD0D8) was
  taken from the same shift as its neighbours in
  `wiicompiled/RBIP99-patch-address-map.txt`, without the European disc.
- `patches/wiicompiled/runtime-more-cheats.patch` adds the cheats of issues #19
  and #22 (never sleepy, never fatigued, quick tool skill, farm animals never
  upset, no weeds, best crops, stacks stay at 99) and the *Set amounts and give
  items* panel of issue #25 to `animal_parade_cheats.cpp` (see `docs/MODS.md`).
  It uses no new address: it writes the game's variables and data from the
  player's update, and the two tables it changes (weeds and crops) are found by
  what they hold, so on the European disc, if they are not there, those two
  cheats do nothing. It goes after `runtime-wide-map.patch`.
- `patches/wiicompiled/runtime-cheats-after-saving.patch`: infinite stamina,
  money, lumber, stone and feed, and *Set amounts*, go on working after the save
  screen opens (issue #28). They looked for the game being played where the last
  save file was read to, which is the same place only right after loading it; from
  then on they wrote on something else. Now they look where the game has it, as
  the other cheats do.
- `patches/wiicompiled/aurora-shown-aspect.patch`: `AuroraGetShownAspect` tells how
  wide a picture is shown for its height. The game draws for 4:3, but its video mode
  does not fill the TV's picture exactly, so aurora shows it 2% narrower. Whoever
  wants to know what is under the mouse needs it.
- `patches/wiicompiled/runtime-mods-menu-lines.patch`: in *F10 > Mods*, a mod's
  description takes the lines it needs. The long ones went out of the window.
- `patches/wiicompiled/runtime-second-player.patch`: the second player
  ([SECOND_PLAYER.md](SECOND_PLAYER.md)): what a second Wii Remote did in the original,
  with the mouse, a finger or a second controller (`[controller] second_player`, in
  *F10 > Controller settings*). It answers the two questions that the hearts' code asks
  about the second controller, and only that code, so nothing else in the game takes
  another one for connected. With the wide picture, the hearts stay in their place when
  they pass by the compass's corner.
- `patches/wiicompiled/runtime-android-10.patch`: the game is for Android 10 too, which does
  not have two of the functions it used. The Wii's memory comes there from Android's own
  shared memory (`ASharedMemory_create`, in `runtime/src/platform/shared_memory.cpp`); from
  Android 11 on it is the same call as before. And, compiled for Android 10, the C++ library
  counts the waits with a time limit by the phone's time of day, so setting its clock back
  stopped the game for all that while: the linker sends those waits to
  `android_wait_clock.cpp`, which counts the time that goes by. The app's side is in
  [android/README.md](../android/README.md), and `.github/workflows/check-android-10.yml`
  opens it in an emulated Android 10. julptk111 had already done it in a fork of this
  repository.
- `patches/wiicompiled/runtime-resolution-360p.patch` adds 0.75x to the resolutions in F10
  (360p in the launcher): a little over half of the points the Wii drew, for a device that
  cannot draw all of them in time. The idea comes from the same fork.
- `patches/wiicompiled/runtime-second-screen-android.patch`: the menu on a second screen
  is Android's only, and F10 lists it only on a device with another display
  (`SecondScreen.java` says when there is one). A computer does not have it, except to
  work on it: with `WIICOMPILED_SECOND_SCREEN_WINDOW=1` in the environment it opens in a
  second window.
- `patches/wiicompiled/runtime-menu-notices.patch`: with F10 open in a small window, the
  notice about the FPS and the screen goes under the one that says the menu is open, and
  no longer over it.
- `patches/wiicompiled/runtime-fps-number.patch`: the FPS in the corner are not shown
  until they are turned on, as the launcher already says. WiiCompiled has them on, and so
  they came up when RecompLauncher or `play.sh`, which do not write that setting, opened
  the game.
- `patches/wiicompiled/runtime-whole-scenery.patch`: which pieces of the scenery are
  drawn. The game asks whether the middle of each one is inside a fixed cone, made for its
  own camera and the 4:3 picture. With the wide picture or the free camera, pieces were
  missing at the sides and far away, and even so it drew some four times as many as can be
  seen. Now `game_mods/scenery.cpp` asks whether the whole box of each piece can be in the
  picture. With the picture and the camera of the original the cone still counts, so that
  it shows the same. That it was that cone was found by appectedies (issue #13).
- `patches/wiicompiled/runtime-save-state-picture-shape.patch`: with the wide picture, a
  state saved with the window in one shape and loaded with it in another stayed in the old
  one, stretched. Now the state keeps which aspect each camera asked for.
- `patches/wiicompiled/runtime-next-area.patch`: with the free camera, what is far away
  stays until the screen goes black. Halfway between two areas the game throws away the one
  the player leaves, to start reading the next one, and the town in the background went with
  it (issue #13). With the free camera, the next one is read once the screen is black
  ([FREE_CAMERA.md](FREE_CAMERA.md)).
- `patches/wiicompiled/runtime-save-state-other-run.patch`: on Linux, a state saved the last
  time the game was open sometimes did not load ("it needs a thread's stack as it was then"),
  depending on the random gap that Linux leaves in the program's stack. The state had kept
  where that stack begins, and now that goes to where the present one does.
- `patches/wiicompiled/runtime-crash-addresses.patch`: on Windows, when a failure stops the game,
  the log says where it came from (each call, as a module and an offset in it) before the error's
  window opens. It was only written afterwards, with names, and when the game ended with that
  window open there was nothing left to look for the cause with.
- `patches/wiicompiled/translator-yamldotnet.patch`: the translator reads its settings
  (`recomp.yml`) with YamlDotNet 18.1.2 instead of 15.1.2. A flaw was found in the old one
  (CVE-2026-142212: a YAML made for it crashes it), and since NuGet has it on its list the
  packages could no longer be made. Here it only reads the project's own file, and reads
  it the same.
- `patches/wiicompiled/runtime-macos-jthread.patch`: a Mac with Apple's tools from
  before Xcode 26 compiles it too. aurora uses `std::jthread`, and their C++ library
  keeps it with its experimental parts, so the build stopped there. CMake tries whether
  it is there and asks for them when it is not. The macOS package now compiles aurora and
  the runtime before it is made (`package-macos.yml`): the game is compiled on the
  player's Mac, and until then nobody knew.
- `patches/wiicompiled/aurora-unplaced-controllers.patch` leaves no controller
  without a player. When player 1 (or another) has a controller saved in F10 >
  Controller settings, aurora takes that port away from any other controller
  SDL put there, and nothing gave it another: with player 1 saved as the
  handheld's own controller, a DS4 plugged in did nothing, even with the
  handheld's switched off (a ROG Ally player on Linux). Now a controller no
  preference claims takes the first port no connected controller holds: one
  with no preference first, then one whose controller is not connected, which
  that controller takes back when it connects. Ports set to None stay empty.
- `patches/wiicompiled/runtime-android-opengles.patch` takes
  `graphics_api = "opengles"` on Android and puts it in F10 > Graphics next
  to Automatic and Vulkan; the launcher offers it too.
- `patches/wiicompiled/runtime-touch-controls-hide.patch` hides the on-screen
  controller from the start while a controller is connected, until a touch.
- `patches/wiicompiled/runtime-touch-menu.patch` lets a finger work the F10
  menu: aurora keeps touch and mouse apart, and ImGui was only given the mouse.
- `patches/wiicompiled/runtime-touch-menu-lists.patch`: in the F10 menu the long
  lists (Cheats, Mods) go with the finger that drags them; before, it had to land
  on the bar at their edge. A tap is a click as the finger lifts, and a slider
  goes with a finger that moves sideways. The notice at the top is no longer under
  the ≡ button.
- `patches/wiicompiled/aurora-keyboard-with-controller.patch` and
  `patches/wiicompiled/runtime-controller-names.patch`: a player with the
  keyboard on keeps the controller too, and F10 names it first; an AYN handheld
  that is not an Odin shows its own name.
- `patches/wiicompiled/runtime-interpolation-fps.patch` names the frame
  interpolation choices by their FPS (50, 100 and 150 at 50 Hz).
- `patches/wiicompiled/runtime-menu-stick.patch` moves around the F10 menu with
  the left stick, as the D-pad does; ImGui only scrolled with it.
- `patches/wiicompiled/aurora-second-screen-fill.patch` stretches the second
  screen's picture to the full height, up to 30% more.
- `patches/wiicompiled/runtime-second-screen-picked-item.patch` draws the item
  taken up in the rucksack on the second screen: it shares a model list with the
  compass's face, so it showed on the main one.
- `patches/wiicompiled/aurora-second-screen-mouse.patch` and
  `patches/wiicompiled/runtime-second-screen-mouse.patch`: the mouse over the
  second window is a finger only, and no longer the A button too.
- `patches/wiicompiled/runtime-second-screen-throw-away.patch`: "Throw Away"
  works with the item a tap took up, and only the question hears the controller
  while it asks.
- `patches/wiicompiled/runtime-second-screen-map-buttons.patch` draws the map's
  - and + buttons on the second screen; they showed on the main one.
- `patches/wiicompiled/runtime-remote-sleep.patch`: the emulated Wii Remote does
  not go to sleep. The game lets the remote go after five minutes without a
  button, and stopped under whoever was only using the second screen, saying
  that communications with it had been interrupted.
- `patches/wiicompiled/aurora-second-screen-shapes.patch` lets shapes of our own
  be drawn on the second screen (`AuroraSecondScreenDrawShape`): boxes with round
  corners, buttons that stand out and the pictures on them.
- `patches/wiicompiled/aurora-second-screen-steady-shapes.patch`: a shape that has not changed is not
  sent to the card again. All of them were sent every frame, one by one, and with OpenGL ES each time is
  a context taken and let go.
- `patches/wiicompiled/runtime-second-screen-touch.patch`: the second screen has
  buttons that look like buttons (Hold, Throw Away, Back, Information, Track, more
  and less) in place of the guide to the controller's. What the menu asks shows
  there, with Yes and No to touch; the items go with the finger and stacks are
  split; the map goes with the finger too; and using a tool no longer turns it
  grey.
- `patches/wiicompiled/runtime-second-screen-field-buttons.patch` gives the main
  screen back the buttons the game shows beside what they do (1, A...): they went
  in the same model list as the rucksack's items.
- `patches/wiicompiled/runtime-second-screen-no-blinks.patch` takes the blinks
  off the second screen: a page comes back from grey to colour with all it
  has, and between the map and the menu the ring, the name and the background
  stay solid. It also waits for the page's last picture to be drawn before
  letting go of its memory: without that, it sometimes stayed in grey with
  something else's textures while you talked.
- `patches/wiicompiled/runtime-second-screen-throw-some.patch` lets only part of
  a stack be thrown away: the question of "Throw Away" has a bar, − and +.
- `patches/wiicompiled/aurora-second-screen-one-pass.patch` draws all of the
  second screen in a single pass per frame of the game, and leaves it out of the
  frames interpolation inserts, where it is not shown. The grey becomes a command
  of the frame (`GXSetSecondScreenPaused`).
- `patches/wiicompiled/aurora-android-fast-cores.patch`: on Android the game's
  threads keep to the processor's fast cores (the ones with at least half the
  speed of the fastest, when there are three or more). Android moved them to the
  small ones as soon as they rested between frames, and the next one came late.
- `patches/wiicompiled/aurora-pass-area.patch`: each render pass brings and takes
  back only the part of the picture it touches (Dawn's `RenderPassRenderArea`,
  on Vulkan), and one that draws nothing is not made. A phone's graphics card
  draws in a small memory of its own, and every pass copies the picture there
  and back. This game makes some 24 a frame, and 13 of them (the glow of the
  lights) draw a corner only: at 3x they moved the whole picture to use a
  twentieth of it. How far a draw reaches comes from its viewport and scissor,
  and for flat ones of a few vertices, from where their corners land
  (`measure_ortho_draw`).
- `patches/wiicompiled/aurora-pass-clears.patch`: what the game has just cleared is no
  longer stored and loaded again. Each copy of the screen usually clears what it
  copied, so the frame's recorder keeps track of the part that is still as it was
  cleared (`PictureState`, in `lib/gfx/recording.cpp`): a pass that starts that way
  is cleared as it starts, which costs nothing, and depth that nobody reads again
  is not stored, except in the small passes: when a pass throws its depth away, Dawn
  has the next one move the whole picture. The last pass, after the copy that goes to
  the screen, is not made either. On the farm, going by what reaches the Vulkan
  driver, the passes load and store 39 MB a picture instead of 64 (at 1x; at 3x it is
  nine times that).
- `patches/wiicompiled/aurora-present-one-pass.patch`: the picture, the F10 menus, the
  counter and the touch controls go to the screen in a single pass, and the picture
  is resized to the screen in that same pass.
- `patches/wiicompiled/aurora-upload-once.patch`: a frame's data (vertices, matrices) is
  sent to the graphics card once, ahead of all the passes. It used to go in pieces,
  and whole once more for the inserted frame.
- `patches/wiicompiled/aurora-copy-formats.patch`: copies of the screen with a single
  value for each pixel (the shadows, the depth) take one byte instead of four. The
  game makes five of the whole screen in each frame: on the farm that is another 4 MB
  less a picture at 1x.
- `patches/wiicompiled/aurora-left-out-pictures.patch` notes why an inserted picture was
  left out: it started late, the screen had no room for it, or its frame came with none.
  Also how long the drawing thread waited for each screen.
- `patches/wiicompiled/aurora-straight-copies.patch`: a pass draws straight into the
  texture of its copy when the copy takes all that it drew (`goes_straight`, in
  `lib/gfx/recording.cpp`), instead of storing it in the game's picture to be copied
  afterwards. The glow of the lights, the final blend and the copy that goes to the
  screen are made that way. When what would have to be brought back is a few draws,
  the next pass draws them again, which costs less (`worth_drawing_again`); and what a
  solid draw hides altogether is not brought back. If a pass reads the copy it is
  about to make, as the trail of the glow does, the copy takes turns between two
  textures. On the farm that leaves 30 passes out of 47, which load and store 20 MB a
  picture instead of 34 (at 1x).
- `patches/wiicompiled/aurora-unread-copies.patch`: the game copies the screen's depth
  twice in every frame, and most of the time no draw reads it. Once a large copy has
  gone three seconds without anybody reading it, only one in eight is made
  (`copy_goes_unread`, in `lib/gx/texture.cpp`). The day something reads it, what it
  finds is a quarter of a second old at most, and just for that first frame.
- `patches/wiicompiled/aurora-display-waits.patch`: when a picture has to wait for the
  screen to make room for it, aurora leaves the next one out, because as a rule they come
  a little faster than the screen shows them. On a phone it can be another matter: the
  graphics card needs nearly all the time there is between two pictures, every place on
  the screen is taken all the time, and each picture waits for its own. Leaving one out
  does not end the waits there; it takes away the picture that was in reserve, and the
  next one waits just the same. On an AYN Thor, with 60 FPS chosen and the free
  camera, that left 42 at 3x and 55 at 2x. Now it learns from what leaving one out did
  (`DisplayWaits`, in `lib/gfx/display_waits.hpp`): if the waits went on, they do not
  count for a while. And the game's own picture is always shown between inserted ones:
  the card has already drawn it.
- `patches/wiicompiled/aurora-second-screen-size.patch`: the second screen's picture is
  drawn with no more lines than that screen has. It went at the size of the game's own: at
  3x that was 2211 x 1584 for the lower screen of an AYN Thor, which is 1240 x 1080. Now
  it is 1508 x 1080, less than half the pixels, and looks the same.
- `patches/wiicompiled/aurora-second-screen-room.patch` and
  `patches/wiicompiled/runtime-second-screen-room.patch`: for when Android's buttons stay over the
  menu's on the second screen. On an AYN Thor's lower one, back and home were over Hold and Throw
  Away, at times without being seen, and took the touches. The app takes them away
  (`SecondScreen.java`, `SecondScreenBackdrop.java`), and the menu has the whole screen. But if on
  another device they have been there for five seconds and do not go, the picture ends above them
  (`AuroraSecondScreenSetBottomRoom`), and the menu's golden border goes on down to the edge. What
  gives way is almost only border, the spare one it has at the top and at the bottom: the menu gets
  4% less tall and not 10%.
- `patches/wiicompiled/aurora-out-of-view.patch`: what is out of the picture is no longer
  handed to the graphics card. The game leaves that to it: on the farm, two to seven of
  every ten draws are behind the camera or past the sides, and each has to be prepared for
  every picture. Now aurora looks at where each 3D draw lands (`out_of_view`, with
  `ViewEdges` from `lib/gx/view_edges.hpp`) and, when all its vertices are past the same
  edge, leaves it out. That takes hardly any work off the card; it takes it off the drawing
  thread. An inserted picture is somewhere between two of the game's, so with them it has to
  be further past the sides, by a quarter of half the picture; and where it is still gets
  noted, so that everything finds itself in the frame before.
- `patches/wiicompiled/aurora-no-idle-blending.patch`: what is drawn over what was there
  before goes without blending. It went blended as "one times the new plus nothing of the
  old", which gives the same picture but has the card read what was there. It is not much,
  about one percent of the scene on an AYN Thor.
- `patches/wiicompiled/aurora-short-alpha-test.patch`: the transparency test of each pixel
  in a third of the steps. The alpha is compared with the half between two numbers instead
  of being rounded first, which is the same.
- `patches/wiicompiled/aurora-hidden-sky.patch`: the sky is painted once. It is several
  domes around the camera, each inside the one before and drawn from the farthest to the
  nearest: a gradient, the stars and two of clouds, each as large as the picture. By day
  nothing shows through the first clouds, so the three behind them were painted for
  nothing: three of every eight pixels painted on the farm. No card can tell, because each
  dome is in front of what is there already. Now, when a draw closes up around the camera
  (`Shell`, in `lib/gx/shell.hpp`), nothing shows through it (`nothing_shows_through`, with
  the least alpha that can come out of its TEV stages, `lib/gx/alpha_range.hpp`) and the
  ones right before it are all behind it, those are not handed to the card
  (`hide_what_is_behind`). At night the stars show and everything is drawn as always. On an
  AYN Thor at 3x it takes 0.8 ms off each picture.
- `patches/wiicompiled/aurora-short-vertex-reads.patch`: the vertices are read in a quarter
  of the steps. The vertex program looked for each number in two words of memory, with a
  jump before every read, and went through the eight lights even when only one was on.
  Nearly everything in a model starts right where a word does, so now it is read as it is
  (`whole_word_load`), and the lights come as the list of those that are on (`light_list`).
  A phone's card splits the picture into tiles and goes through a vertex again for each tile
  it touches, so there it weighs a lot: on an AYN Thor at 3x, the scene of the farm went
  from 12.5 to 8.0 ms.
- `patches/wiicompiled/aurora-lights-once.patch`: the color and the alpha of a channel are lit
  at once. The vertex program went through the lights that are on twice, once for the color
  and once for the alpha, although they are nearly always lit the same way. When they are
  (`lit_together`, in `lib/gx/shader_info.hpp`) it goes once through those of both, and each
  light says which it is for.
  On an AYN Thor at 3x it takes 0.1 ms off each picture.
- `patches/wiicompiled/aurora-joined-vertex-reads.patch`: the numbers of a vertex that come in
  a row, such as the three coordinates of its position, are read together. Each was held
  inside the buffer on its own, so the card had to read them one by one; held inside all at
  once, it reads them as one (`aligned_vector_reads`).
  On an AYN Thor at 3x it takes 0.14 ms off each picture.
  The drivers of some Adreno cards put vertices out of place when they were left to join reads, so among those it
  is only done on the 740 with Vulkan, where the pictures were compared.
- `patches/wiicompiled/aurora-turned-pictures.patch`: screens that are made standing up get the
  picture already turned. Those of phones and of nearly every handheld console are, both of an
  AYN Thor's among them, and to play with it on its side each picture has to be turned. With
  OpenGL the driver does it. With Vulkan it is up to the game, and when the game does not,
  Android does, often with the graphics card, which has to leave what it was drawing halfway.
  Now Android is asked how it is going to turn it (`asked_for`, in
  `lib/webgpu/screen_turn.hpp`), the last pass draws it that way, along with the menus and the
  on-screen controls, and Android is told that it comes turned (`tell`).
  On an AYN Thor the card took the same both ways.
- `patches/wiicompiled/aurora-own-pipeline-list.patch` and
  `patches/wiicompiled/runtime-android-pipeline-list.patch`: the game has its own list of
  pipelines. Every way of drawing something needs one, the driver takes a moment to build it,
  and until then what it draws is missing: a tree or a wall that comes out late the first time
  a place is visited. The ones already seen are kept in `UserData/Cache/pipeline_cache.db` and
  all get built when the game is opened, and for the first time there is a list that comes with
  it; but it was the one of Mario Kart Wii, WiiCompiled's game: this one uses 3 of its 1,101.
  The one in `packaging/pipelines` has those that were met playing this game, and
  `tools/pipeline_list.py` adds the ones of another session. The first time this version is
  opened, Mario Kart Wii's also leave the saved list (`PipelineCacheSchema`). On Android it was
  never found either, because the program's folder is another one.
- `patches/wiicompiled/aurora-shared-corners.patch`: each corner of a model is worked out
  once. The game's models are loose triangles: each one has its three corners written out,
  although nearly all of them are corners of the triangles next to it too, so the card worked
  out more than twice as many as there are. Now each draw has a list of which is which
  (`SharedCorners`, in `lib/gx/shared_corners.hpp`). It is made the second time the same
  corners come, and kept for as long as they are used.
- `patches/wiicompiled/aurora-covered-start.patch`: what a draw covers altogether is no longer
  drawn. The game puts the picture together in parts, and before the counters it lays the
  picture that was already there on top again, as large as the screen, over three other layers
  just as large. When a rectangle that nothing shows through covers all that the pass had drawn
  (`note_draw_solid`), that is taken out (`forget_hidden_start`), as long as the draw that
  covers it is ready to come out (`pipeline_ready`).
- `patches/wiicompiled/aurora-small-uniform-blocks.patch`: each draw has only the matrices and
  the data of the lights that it uses. It always had all thirty matrices there can be, although
  a model moves by one and uses one more for each texture that is laid over it
  (`UniformMatrices`, in `lib/gx/gx.hpp`), and of each light what is only needed when it gets
  weaker with the distance. A draw of the farm went from 2,390 to 670 bytes, and there are some
  eight hundred of them in each picture: there is less to write, less to send to the card and
  less for it to read. The inserted pictures move the same matrices as before, each in its new
  place.
- `patches/wiicompiled/aurora-hidden-draws.patch`: what a later draw hides is not drawn
  either when it is only a part of the picture. For the glow of the lights the game makes the
  picture smaller and smaller in a corner of its own, each one over the one before, and copies
  all of them. The passes that draw again what the picture had (`worth_drawing_again`) drew
  them one over another for the last one to be seen. Now, in the passes with few draws, it is
  noted where each one goes (`DrawPlace`), and those that leave nothing in sight in the part
  that is going to be used are taken out (`forget_hidden_draws`).
- `patches/wiicompiled/aurora-copy-values.patch`: the copies that keep a single value of each
  point are drawn in one go. The game makes three of those in every picture of the field: it
  draws in its own, copies that as a red or a grey, and clears it. To get that value aurora
  read the whole picture in a pass of its own. When nobody else looks at that picture, now each
  draw leaves the value in the copy right away (`CopyValue`, in `lib/gfx/copy_value.hpp`), with
  a pipeline made for it (`find_copy_pipeline`). Until all those of the pass are ready it is
  done as before.
- `patches/wiicompiled/aurora-one-sided-sky-layers.patch`: a layer of the sky that is drawn by
  one side only hides the ones behind it too, if that side is the one that looks at the camera
  (`Shell::clockwise`). The one from 14:30 to 17:30 is.
- `patches/wiicompiled/aurora-exact-width.patch` and
  `patches/wiicompiled/runtime-exact-width.patch`: with the wide picture, the resolution that
  is chosen also goes for the width. At 3x the 640 points across that the game has are 1920 in
  4:3, and 2560 on a 16:9 screen, those of a 1440p one. It drew 2816, a tenth more of
  everything, because the width came from the 528 lines that the Wii's picture has and not
  from the 448 that are seen (`scale_framebuffer_to_wide_picture`, in
  `render_size_limits.hpp`). The points are not square any more, so the shape of the picture
  goes apart from its size (`AuroraWindowSize::fb_aspect`, `AuroraGetFrameAspect`). The
  original 4:3 picture and the window's own resolution stay as they were.
- `patches/wiicompiled/aurora-faded-sky-layers.patch`: a layer of the sky that has faded away is
  not drawn. By night the game goes on drawing two of them with an alpha of zero, each as large
  as the picture, and the graphics card painted them to throw all of it away: on the farm,
  between a sixth and a quarter of all that it painted. The most that its alpha can be tells
  (`never_passes`, in `lib/gx/alpha_range.hpp`).
- `patches/wiicompiled/aurora-shared-blocks.patch`: the pieces of a model go by the same data.
  The game draws each model in several, and for every one it sets the matrix, the lights and
  the colors again, nearly always to what they were. Each piece had its own copy, and the
  graphics card had to be told where that was. Now a draw whose data are the same as those of
  the one before uses those: on the farm, six of every ten. In the inserted pictures they move
  together, and any of them can tell where they were in the frame before
  (`share_interpolation_draw`).
- `patches/wiicompiled/aurora-vertex-heads.patch`: the graphics card is no longer told with each
  draw where its vertices start, nor the game's arrays that they point to. That goes with the
  vertices, right before them (`vertex_head_size`, in `lib/gx/gx.hpp`), and the place comes in
  the upper half of the number of every vertex. So over half of the draws of a scene change
  nothing from the one before: they only say how many corners they have. It counts for more on a
  phone, whose card goes over all the draws for each piece of the picture. With OpenGL ES that
  place is still told apart.
  With this, the corners that are worked out once, the smaller blocks and the data that the
  pieces share, the scene of the farm went from 7.55 to 5.89 ms on an AYN Thor at 3x.
- `patches/wiicompiled/aurora-out-of-view-apart.patch`: what is out of the picture no longer
  takes the graphics card's memory. With inserted pictures it has to be known where everything
  is, also what is not seen, to find it in the next frame; and for that its vertices, its
  arrays and its data were sent like all the rest. On the farm that was some 500 draws, and 2.5
  of the 5.8 MB of each frame. Now it is only noted where it is
  (`record_interpolation_draw`), and its copies for the inserted pictures are made with the
  first draw that is seen (`stage_interpolation_draw`). Its textures and its pipelines are
  still got ready, so that they are there when it comes into the picture.
- `patches/wiicompiled/aurora-joined-pieces.patch`: the pieces of a model go in one draw. The game draws
  each model in many pieces, nearly always with the same texture, the same colours and in the same place.
  Those that have everything as the one before now join it: each corner has in its number where the data
  of its piece starts (`push_corners` and `join_last_draw`, in `lib/gx/command_processor.cpp`). On the farm
  225 of 750 join, and looking the other way 431 of some 900. With OpenGL ES, an AYN Thor went from 90 to
  96 FPS. Mali and PowerVR cards make room for every number between the lowest and the highest, so there
  each piece still goes by itself. Compared pixel by pixel, the pictures are the same.
- `patches/wiicompiled/aurora-even-pictures.patch`: on a screen slower than the chosen FPS, what
  moves goes on evenly. With 180 chosen at 120 Hz aurora made six pictures for each frame of the
  game, the screen left two of them out, and what moves went on now by a sixth of a frame and now
  by two; at 60 Hz, by anything from one to five. Now, if a whole number of pictures fits in each
  frame, those are made and no more (`pictures_for_screen`, in `lib/gfx/screen_pictures.hpp`):
  120 at 120 Hz, 90 at 90 Hz and 60 at 60 Hz. On a screen that is no multiple of the game
  (144 Hz), and without VSync, the chosen ones are made, as before.
- `patches/wiicompiled/aurora-late-pictures.patch`: a frame that starts late no longer loses a picture if
  the device has time to spare (`LatePictures`, in `lib/gfx/late_pictures.hpp`). An inserted picture whose
  moment had passed was left out, and that shows as a small jump. Now it is shown all the same, and the
  ones after it wait their turn in the screen's queue, which has one in reserve from then on: the next
  slow frame is not seen at all. It costs 8 ms of delay at the most. A device that cannot draw as many as
  were chosen is late in every frame; there the reserve would only make it later, and there is none.
- `patches/wiicompiled/aurora-picture-pace.patch`: each picture is of the moment that the screen will show
  it at (`PicturePace`, in `lib/gfx/picture_pace.hpp`, which takes the place of `screen_pictures.hpp`). A
  frame of the game may not have room for a whole number of pictures: there is room for 4.8 at 144 Hz, for
  2.5 at 75 Hz, and for 3.93 on an AYN Thor, which says 120 Hz and goes at 117.7. There the chosen ones
  were made and those that did not fit were thrown away, two a second on the Thor and 36 at 144 Hz, each
  of them a jump. Now some frames have one picture more than others, and everything moves by as much from
  each one to the next. The frame's own commands draw the last one, sometimes a little before its moment:
  its positions are changed when the frame is closed, so it takes no other draw. Compared pixel by pixel
  with an inserted one of the same moment, it is the same. At 60, 90, 120 or 240 Hz nothing changes.
- `patches/wiicompiled/runtime-screen-rate.patch`: F10 tells why the chosen FPS are not seen when it
  is because of the screen (`ScreenRate`, in `runtime/include/screen_rate.h`). Under *Frame
  interpolation* it says how many Hz it is at and, if it can go faster, that this is chosen in the
  system's or the device's settings. On Android the app asks the screen to go that fast
  (`ScreenRate.java`, `runtime/src/platform/android_screen_rate.cpp`). An AYN Thor shows 118 with
  120 chosen at 2x, with its graphics card busy 85 % of the time at 615 of its 680 MHz.
- `patches/wiicompiled/aurora-screen-refresh.patch` and `patches/wiicompiled/runtime-screen-refresh.patch`:
  on Android the real speed of the screen is measured. What it says is a round number, and an AYN Thor says
  120 Hz and goes at 117.7. Android tells of each refresh (`AChoreographer`), and four seconds of that every
  three minutes give the real one (`lib/screen_refresh.cpp`, and `RefreshMeasure` in
  `lib/refresh_measure.hpp`). The pictures are made for that one, and F10 tells it under *Frame
  interpolation*: with 120 FPS chosen, 117.7 are all that can be seen.
- `patches/wiicompiled/runtime-perf-pictures.patch` writes in the log what
  `aurora-left-out-pictures.patch` notes. The `[perf]` line of every 300 frames tells apart how
  much of the drawing thread's time was waiting for the screen, for the second screen or for
  the moment of a picture. With frame interpolation on there is another line with the inserted
  pictures that were left out, and why.
- `patches/wiicompiled/runtime-resolution-1080p.patch` adds 2.5x to the resolutions in
  F10 (1080p in the launcher): 1120 lines, the first that fill a 1080 screen, with a
  third less work for the card than at 3x.
- `patches/wiicompiled/runtime-perf-processor.patch` adds a second `[perf]` line
  on Linux and Android: how much processor each thread really used per frame and
  on which core, how fast the cores go and, where the device lets it be read, the
  graphics card. A thread that is very busy with little processor time was
  waiting for the card.
- `patches/wiicompiled/runtime-android-whole-screen.patch` writes in the log what
  `WholeScreen.java` does (`[android] ...`): Android's bars coming out over the
  game.
- `patches/wiicompiled/aurora-second-screen.patch` and
  `patches/wiicompiled/runtime-second-screen.patch` are the mod
  `second_screen_menu` (docs/MODS.md): the game's menu on a second screen.
  aurora gets a second drawing surface (a second SDL window on Windows, Linux
  and macOS; on Android, the surface `SecondScreen.java` hands it from a
  `Presentation` on another display), its touches, and
  `GXBeginSecondScreen`/`GXEndSecondScreen`, which send there what is drawn
  between the two calls, with the game's whole 640 x 448 picture, unsqueezed.
  The runtime makes and runs the rucksack menu itself each frame while the
  player is free (the game does not pause) and sends its layers, words and
  models there; F10 > Mods turns it on and off live.
- `patches/wiicompiled/foreign-game-translator.patch` makes the translator
  build every game that is not *Mario Kart Wii* for `ForeignGame`
  (`MKW_TRANSLATED_GUEST_REGION 3`). Without it, an unknown ID such as
  `RBIEE9` fell to PAL, and the runtime would have been built for *Mario Kart
  Wii*'s addresses. It also leaves that game's native addresses alone: in its
  folder they are already its own. `emit-build-shards` needs
  `--native-source-dir projects/animal-parade/native`.
- The first patch also turns off what belongs to *Mario Kart Wii* alone and would
  run with any game: its dynamic widescreen (EGG's screens), the music
  attenuation (its sound manager) and the wait for `EGG::sSystem` before the
  post-retrace callback (here it runs as in the SDK). Those 14 constants sat at
  file scope and were computed at startup, so with this game the runtime would
  have stopped before it began; now they use `MKW_GADDR_LAZY`, which looks the
  address up when it is read. `boot_race.cpp` only acts on its command-line
  options.
- `tools/export_wiicompiled_layer.py` writes those two files and
  `native/natives.cpp`, which the translator reads to know which functions are
  native here. It places **271 of WiiCompiled's 582 natives**, each at the
  function of the same name in this game, the map's name first (so `__VIInit`
  is not taken for `VIInit`). Of the rest, 209 are *Mario Kart Wii*'s own code
  and 101 are SDK functions this game does not have or has not named yet. The
  table joins those 271 with the addresses of
  `wiicompiled/RBIEE9-*-addresses.txt`: 374 rows.
- `tests/test_foreign_game_patch.py` writes the layer, builds it with
  `wiicompiled/checks/foreign_game_addresses.cpp` against a patched WiiCompiled
  and runs it: `OSSleepThread` lands at `0x8025B8A0`, an EGG native is left
  unregistered, and an EGG constant declared at file scope does not stop the
  startup, only its reading. The three runtime files the patch touches give,
  when compiled here, the same errors with and without the patch (they come
  from building aurora without its configuration).

With the layer, the translator recognizes the 271 natives and does not inline
them (22,197 inlined calls instead of 24,041). Calls to them go through the
registry (`InvokeDirectCpu<0x8025B8A0u>` in `GXDrawDone`), where the patched
runtime puts the native.

**What was not tried here:** building the whole runtime and running it. It
needs aurora (graphics on Dawn/WebGPU), a GPU and a screen; that is for the
PC.

**To repeat it.** You need the .NET SDK (8.0.200 or newer: the code generator
of Tomlyn, one of the translator's dependencies, needs the C# 4.9 compiler) and
a copy of WiiCompiled at commit `46a53da`:

```sh
git clone https://github.com/patchzyy/wiicompiled
cd wiicompiled
git checkout 46a53da
git apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/skip-calls-outside-ram.patch
git apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/foreign-game-addresses.patch
git apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/foreign-game-translator.patch
git -C aurora-main apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/aurora-storage-buffer.patch
git -C aurora-main apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/aurora-overrun-layout.patch
git -C aurora-main apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/aurora-interpolation-30fps.patch
git -C aurora-main apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/aurora-wide-picture.patch
git -C aurora-main apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/aurora-thread-load.patch
git -C aurora-main apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/aurora-readback-wait.patch
git -C aurora-main apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/aurora-fifo-batches.patch
git -C aurora-main apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/aurora-interpolation-shared-camera.patch
git -C aurora-main apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/aurora-unplaced-controllers.patch
git -C aurora-main apply /path/to/harvest-moon-ap-recomp/patches/wiicompiled/aurora-second-screen.patch

# From harvest-moon-ap-recomp: the function map and the layer.
python3 tools/export_wiicompiled_map.py          # brings wiicompiled/RBIEE9-MAP.txt up to date
python3 tools/export_wiicompiled_layer.py --wiicompiled /path/to/wiicompiled --out build/wiicompiled

# Back in wiicompiled:
mkdir -p projects/animal-parade/native
cp /path/to/harvest-moon-ap-recomp/wiicompiled/RBIEE9.yml projects/animal-parade/recomp.yml
cp /path/to/harvest-moon-ap-recomp/wiicompiled/RBIEE9-MAP.txt projects/animal-parade/MAP.txt
cp /path/to/harvest-moon-ap-recomp/build/wiicompiled/native/natives.cpp projects/animal-parade/native/
cp /path/to/harvest-moon-ap-recomp/build/wiicompiled/guest_abi/*.inc runtime/include/guest_abi/

dotnet build translator/src/Translator.Cli/Translator.Cli.csproj -c Release
export RECOMP_RBIEE9_DOL=/path/to/harvest-moon-ap-recomp/orig/RBIEE9/sys/main.dol
translator="dotnet translator/src/Translator.Cli/bin/Release/net8.0/Translator.Cli.dll"
project=projects/animal-parade/recomp.yml
$translator translate-recursive 0x80004050 --project $project \
    --outdir generated/functions --output-metadata generated/base_translation_metadata.json \
    --production-source-bundle generated/base_translation_sources.bin --no-function-files
$translator generate-data-init --project $project
$translator emit-build-shards --project $project \
    --base-metadata generated/base_translation_metadata.json --base-functions-dir generated/functions \
    --native-source-dir projects/animal-parade/native --out generated/build_shards

cmake -S runtime -B native-build -G Ninja -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_C_COMPILER=clang -DCMAKE_CXX_COMPILER=clang++ \
    -DAURORA_DAWN_PROVIDER=package -DAURORA_SDL3_PROVIDER=vendor
cmake --build native-build --target WiiCompiled
```

`generated/build_shards/shards.cmake` must say
`set(MKW_TRANSLATED_GUEST_REGION 3)`: the translator patch is what sets it. The
three translator commands take under a minute; `generated/` takes about 240 MB
and holds game data, so it is never uploaded anywhere. `emit-base-manifest`,
which WiiCompiled's script runs, is only for *Mario Kart Wii*'s mods (it asks
for its `StaticR.rel`) and is not needed here.

WiiCompiled's `Launcher/LocalBuild.ps1` does not work as it is: it asks for
*Mario Kart Wii*'s files. Its steps are these same ones, though, and on Windows
its compiler is llvm-mingw (`x86_64-w64-mingw32-clang`); for `cmake` on Windows
put that compiler in `CMAKE_C_COMPILER`/`CMAKE_CXX_COMPILER` and `windres` in
`CMAKE_RC_COMPILER`. The first configure downloads Dawn, abseil and the rest.

To run it, set `[paths] dvd_root` in the runtime's `Config.toml` to the
extracted disc folder (the one with `files/` and `sys/fst.bin`).

On Windows, `set RECOMP_RBIEE9_DOL=...` instead of `export`. With the .NET SDK
that Ubuntu ships, add `-p:UseAppHost=false` to `dotnet build`: it has no native
launcher for `linux-x64`, and none is needed because the translator runs
through `dotnet`.

### Finding at once what would stop the game (2026-11-09)

The runtime has no hardware behind the console's registers: a translated
function that touches one stops the game. `tools/find_hardware_access.py` finds
every function that builds a register's address (`0xCC00xxxx`, `0xCD00xxxx`,
`0xCD80xxxx`) or calls `IPCReadReg`/`IPCWriteReg`, follows the calls from
`__start` and from every function pointer without going into the natives, and
lists the ones the game can still reach, with the path to each:

```sh
python3 tools/find_hardware_access.py --natives build/wiicompiled/native/natives.cpp
```

It named at once the 14 functions left on the start-up path (`IPCCltInit`,
`PADRead`, `__DVDCheckDevice`, six `DVDLow`...). The 11 it lists now are only
reached when leaving the game (`OSReturnToMenu`, `OSShutdownSystem`,
`OSRestart`), from interrupt handlers the runtime does not call, or from the
system font functions (`OSGetFontTexel`...), which read the video register only
if nobody set the font encoding.

### An emulated Wii Remote (2026-11-09)

*Animal Parade* is only played with a Wii Remote and Nunchuk, and WiiCompiled
only turns the keyboard and gamepads into a GameCube controller; the Wii Remotes
it hands the game are real ones, through the PC's Bluetooth. The patch adds an
emulated Wii Remote with a Nunchuk (`runtime/src/hle/bluetooth/emulated_remote*.cpp`)
that speaks the controller's HID protocol to the game's Bluetooth stack the way
a real one does: reporting modes 0x30–0x37 and 0x3D, status, memory reads and
writes (calibration, the Nunchuk's ID, encryption), the IR camera and the LEDs.
It takes the first slot only in a foreign game and only while no real Wii Remote
is there.

| GameCube (F10 mapping) | Wii Remote + Nunchuk |
|---|---|
| stick | Nunchuk stick |
| A, B | A, B |
| X, Y | 1, 2 |
| L, R | Z, C |
| Start, Z | +, − (both together: Home) |
| D-pad and C-stick | D-pad |
| mouse | pointer; left click A, right B |

The accelerometer stays still, pointing at the screen, so there is no way to
shake the remote yet. `runtime/tests/emulated_remote_tests.cpp` tests the
protocol without a game.

### What was fixed while playing and what is left (2026-11-09)

- **Deformed character on "Choose Your Character!".** Two ABI faults between
  the translator and the runtime: the helpers `0x802F55E4`–`0x802F56C0` use
  f22–f27 as in/out accumulators. The translator now treats them as paired
  singles at function entry (`ComputeEntryPairedSeed`) and the runtime no
  longer restores them after the call (`accumulatorFprMask`).
- **Grey flicker in the cutscenes and "unsupported primitive type 192".**
  Publishing a draw to Aurora also published the NBT format, which shares a
  field with the normals, so 3-float normals became 9-float ones. The draw ran
  out of data, Aurora dropped the rest of the frame and then read the buffer
  out of step. The NBT format is now left out when the normals are XYZ
  (`PublishAuroraVtxState`).
- **Character split down the middle and flashes of the character and the
  mailbox.** It happened with Direct3D 12 on an Adreno GPU (Snapdragon X) with
  `resolution_multiplier = 3`, and goes away with `graphics_api = "vulkan"`.
  The game draws the same in good and bad frames, so the difference is in how
  Direct3D 12 orders the image copies. **The cause was the graphics driver:**
  it failed with the 2023 Adreno driver, and with the September 2026 one
  (Snapdragon Control Panel) Direct3D 12 draws right at 3x. With that driver,
  on the other hand, Vulkan does not start (`vkQueueSubmit failed`), and on this
  GPU it only gets Dawn's compatibility mode. So `graphics_api = "auto"` uses
  Direct3D 12, and when there is a Qualcomm GPU (`HasQualcommGpu` in
  `main.cpp`) the log advises updating the driver or setting
  `graphics_api = "vulkan"`. It can also be chosen in the
  F10 menu, Graphics tab, with "Graphics API (next launch)": Automatic, Vulkan or
  Direct3D 12 (saved, and applied after a restart).
  These were ruled out, testing on that GPU with Direct3D 12 at 3x: drawing the
  image copies with a shader, waiting for every pipeline to be compiled, turning
  VSync on, and turning Dawn's `use_d3d12_render_pass` and `use_dxc` off. None
  changed anything. At native resolution it almost never happens and it grows
  with the resolution, which points to a fault in Qualcomm's Direct3D 12 driver
  with large images (the GPU draws in tiles), or in Dawn's Direct3D 12 backend.
- **Diagnostic tools.** F9 traces three frames; one press also arms ten more
  traces, one every two seconds, for problems that show up while walking. The
  runtime reports runs of frames with far fewer draws than usual and slow
  frames in the log with `[frame-watch]`.

### The language (2026-11-11)

The US disc (RBIEE9) carries the text in five languages: `files/msglang/` has `eng`, `spa`, `fre`,
`ger` and `ita` (plus `bri`), and so do `talk_la`, `event_la`, `cg_la` and `param_la`. The game picks
its own with `SCGetLanguage` (0x802A4F40), which reads the console's language from its SYSCONF. The
runtime never loads a SYSCONF, so the SDK always fell back to English. `SCGetLanguage` is now native
(`runtime/src/hle/sc.cpp`) and returns `[console] language` from `Config.toml`, chosen in
F10 > Graphics > Language. The European disc is not needed to play in Spanish.

That alone only changed the Wii Remote strap notice. The game picks its own text's language with
another function, 0x8010FF04, which in the US build always answers 1 (English); it stores the answer
while it starts and picks every `msglang`, `talk_la`, `event_la`, `param_la` and `cg_la` file by
it. It uses the console's numbers, so it is now a native for this game
(`runtime/src/hle/foreign_game_natives.cpp`, macro `FOREIGN_GAME_NATIVE`) that answers the same
language. `tools/export_wiicompiled_layer.py` copies it into `natives.cpp` so the translator neither
translates it nor inlines it into its callers.

### The camera's photos (2026-11-28)

The camera's photos (the camera Simon gives the player on meeting them) came out black, as in
Dolphin with "Store EFB Copies to Texture Only". The game takes a photo in two steps. While it draws
a frame (0x8024C71C) it calls 0x801DC000; when its logic asked for a photo (the word at
r13 - 0x6670, 0x806B3FB0, is 0, or 1 to make a small one first), it draws the screen into the
corner of the EFB at the photo's size, copies it with GXCopyTex into the photo's image (0x805D78D4:
320x224, in RGBA8) and sets that word to 2. On a later frame the logic sees the 2 and makes the JPEG
it keeps from that image's memory (0x801DC11C).

The port keeps what GXCopyTex copies on the graphics card, since the game almost always only draws
with it again, so the JPEG was made from memory nobody had written. Now
`runtime/src/hle/animal_parade_photos.cpp` wraps 0x801DC000: what is copied there is asked back from
the graphics card (`AuroraReadbackCaptureCopies`), and when the frame ends, once the card has it,
`GXCopyDisp` waits for it to come back and writes it into main memory (`gx_copies_to_ram.h`, with
`AuroraReadbackWait`), before the logic of the next frame reads it. It only costs anything on the
frame of a photo. Aurora must be able to read from the graphics card (Direct3D 12, Vulkan or Metal
with their full features, no MSAA); when it cannot, the log says so and the photo is black as
before.

In the cloud, with Vulkan, a photo was asked for by putting 0 at 0x806B3FB0: without the fix the
photo's image stayed all zeros in memory, and with it it holds the screen.

### The slowdowns outdoors (2026-11-29)

On a laptop with a Snapdragon X the game ran at 30 frames a second inside the houses and fell to about
20 on the farm and in the village, where it draws about 2,200 things a frame instead of 250 to 500.
The `[perf]` lines of its log gave the game thread about 31 ms a frame and the GX thread about 25, in
frames of 50 ms: a frame taking almost as long as both together meant they were not working at the
same time. In the cloud, on the farm, what held the game thread back was counted:

- Outdoors the game makes 23 copies of the picture a frame with GXCopyTex (the scene and the steps of
  its glow and blur). Each copy waited on the game thread for the GX thread and Aurora's FIFO
  processor to finish everything drawn before it, so the threads took turns 23 times a frame. The copy
  is now handed to the GX thread like one more draw (`GX__CopyTex` in
  `runtime/src/hle/gx/gx_copy.cpp`). Aurora keeps the order of the GX FIFO, so the copy still sees
  everything drawn before it and nothing after, as on the Wii. The game thread's waits for the GX
  thread went from 25 a frame to 2. The copies the CPU reads (the photos) are now captured on the GX
  thread, after the copies; in the cloud, with Vulkan, a photo's image still reaches memory.
- Aurora woke its FIFO processor after every draw and every display list, more than 2,000 times a
  frame. A thread woken that often spends much of its time (and makes the one writing to it spend
  some) going to sleep and waking up, above all on Windows. It is now handed 32 at a time
  (`patches/wiicompiled/aurora-fifo-batches.patch`): on the farm it went from 46 wake-ups a frame to
  10.
- The natives that wrap one of the game's functions (the mods, the loading screen, the photos) looked
  that function up by going through the whole list of translated functions every time they ran: about
  190 times a frame on the farm, a tenth of the game thread. `GuestFunctions::BaseTranslation` and
  `NextTranslation` now look it up in an index built when the list is closed
  (`runtime/src/abi_bridge.cpp`).

In the cloud the frame is held back by the software rendering (llvmpipe), so how much faster it gets
does not show there, but in the same scene the game thread went from 33 to 51 ms of work a frame to 22
to 29. The `[perf]` line now also tells how much the FIFO processor works and how long the game thread
waited for the GX work (`game thread ... (and ... waiting for the GX work), GX thread ..., FIFO thread
..., render thread ...`), so the next log shows which of the four is left holding it back.

### The European release (2026-12-19)

The European disc (RBIP99) is the same build of the game with its addresses moved: 17,098 of its
17,142 functions have the same shape as the US ones. `tools/region_map.py` pairs functions by
shape (the instructions without branch offsets or immediates) and data by the code that uses it.
`tools/port_release.py` writes the European files from that: `config/RBIP99/symbols.txt`,
`wiicompiled/RBIP99*`, and the achievements. An address it cannot translate stops it.

- **The runtime's own code for this game** names US addresses with `FOREIGN_GAME_ADDR(...)`,
  `FOREIGN_GAME_WRAPPER` and `FOREIGN_GAME_NATIVE` (`patches/wiicompiled/runtime-europe.patch`). The
  European layer brings the table `guest_abi/foreign_game_own_addresses.inc` (from
  `wiicompiled/RBIP99-patch-address-map.txt`); an address missing from it does not compile.
- **50 Hz.** The European game counts 25 frames a second and picks its video mode with its own
  `VIGetTvFormat`, which reads the format `VIInit` left in the VI globals: with PAL it uses the
  528-line 50 Hz one; with NTSC a 60 Hz one it runs 20% too fast in. The HLE `VIInit` takes that
  format from the release's `kFacts` row (PAL), so VI ticks every 20 ms. The mods that counted 30
  frames a second use `AnimalParadeFramesPerSecond()`, which follows the mode the game chose.
- **The language.** Function 0x8010FF64 turns the console's language into the game's (English
  gives 6, `bri`). The native answers the game's language directly, so both games offer US
  (`english`) and British (`british_english`) English.
- **The packages** bring one project per release (`projects/animal-parade` and
  `projects/animal-parade-europe`). The play script picks one by disc ID and copies the project's
  `guest_abi/*.inc` into the runtime only when they changed. With the European disc the runtime
  is compiled on the computer: the precompiled archive is the US one.

### What comes next

1. Build WiiCompiled's runtime with the layer (the steps above) on a PC with a
   GPU. It was tried here up to `emit-build-shards`; CMake's configure cannot
   download its dependencies from here.
2. See what else stops when it runs: every `MKW_GADDR` with no address here
   names itself when it stops the runtime, and that is the list of what is
   left.
3. Reach the title screen and compare it with the version on ModernGekko.
