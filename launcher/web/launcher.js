// The launcher's page: what each tab shows, the keys, and the messages to and from the program
// around it (host/launcher.cpp). Opened in a browser on its own, it runs with a pretend program
// (see "Without the program" at the end), which is how the design can be looked at and tried.
//
// Messages to the program:   { cmd: 'hello' | 'prepare' | 'play' | 'cancel' | 'chooseDisc' |
//                               'openLog' | 'openFolder' | 'openPage' | 'installPack' | 'setPack' | 'exit' | 'minimize' | 'drag' | 'setOption' | 'setUiLanguage' |
//                               'setKey' | 'setPad' | 'setKeyboard' | 'resetControls' | 'setMod' |
//                               'update', ... }
//                            { cmd: 'droppedDisc' } + the dropped file   a file dropped on the window
//                               (Windows: its path goes with it, see host/launcher.cpp)
// Messages from the program: { type: 'state', ... }      everything the page shows about the game
//                            { type: 'progress', ... }   a step of the preparation and how far it is
//                            { type: 'finished', ... }   the preparation ended: ok, or the error
//                            { type: 'toast', text }     a line for the message box
//                            { type: 'update', ... }     the update being downloaded: how far, or why it failed

'use strict';

// In the Android app (android/java/.../LauncherActivity.java) the page is the app's first screen:
// touch is the mouse, a controller's buttons come from the app (hostPress), there is nothing to
// prepare (the app is the compiled game), and the rows that open a computer's folders, its window
// settings and the Controls tab are left out. The game's menu opens with Back there, not F10.
const ANDROID = !!window.AndroidHost;

// ---------------------------------------------------------------------------------------------
// Words, in English and Spanish.

const T = {
  es: {
    subtitle: 'versión nativa para PC', tabs: ['Juego', 'Opciones', 'Mods', 'Trucos', 'Controles'],
    panel: ['Animal Parade', 'Imagen y sonido', '', '', 'Botones y teclas'], modsOn: (a, b) => a + ' de ' + b + ' activados',
    disc: 'Disco', version: 'versión', on: 'Activado', off: 'Desactivado',
    updateTo: (v) => 'Actualizar a la v' + v, updateNew: '¡Nueva!', updating: 'Actualizando…',
    updateHint: (v) => 'Ya salió la v' + v + '. Se baja de GitHub y se pone encima de esta: tus partidas y ajustes se quedan. Después el juego se prepara otra vez.',
    updatingHint: 'Bajando la versión nueva. Al terminar, el launcher se cierra un momento, se pone la versión nueva y se vuelve a abrir.',
    updateFailed: (e) => 'No se pudo actualizar: ' + e + ' Puedes bajarla a mano de la página de GitHub.',
    updateLine: (from, to) => 'v' + from + '  →  v' + to, playThis: (v) => 'Jugar con la v' + v,
    finishUpdate: 'Terminar la actualización', finishLine: (v) => 'Programa del launcher  →  v' + v,
    finishHint: (v) => 'La última actualización no pudo cambiar el programa del launcher (otro programa lo tenía abierto). Se baja otra vez la v' + v + ' y se termina de poner: tus partidas y ajustes se quedan.',
    whatsNew: (v) => '¡Novedades de la v' + v + '!', whatsNewClose: '¡A jugar!',
    ready: 'Listo', notPrepared: 'Sin preparar', preparingS: 'Preparando', failed: 'Falló',
    play: 'Jugar', prepare: 'Preparar el juego', preparing: 'Preparando…', tryAgain: 'Intentar de nuevo',
    playHint: 'Abre el juego con tu disco. Dentro del juego, F10 abre el menú de opciones.',
    prepareHint: 'La primera vez extrae el disco, traduce el juego y lo compila. Tarda varios minutos.',
    noDiscHint: 'Primero elige la imagen de tu disco: Harvest Moon: Animal Parade, de EE. UU. (RBIEE9) o de Europa (RBIP99).',
    stages: ['Extraer', 'Traducir', 'Compilar'],
    stageLong: ['extrayendo el disco (una sola vez).', 'traduciendo el código del juego.', 'compilando el juego.'],
    step: (i) => 'Paso ' + i + ' de 3: ',
    changeDisc: 'Cambiar el disco', changeDiscHint: 'Elige otra imagen del disco (.rvz, .iso, .wbfs, .wia o .ciso).',
    openLog: 'Abrir el registro', openLogHint: 'Abre el registro más nuevo de UserData\\Logs.', uiLanguage: 'Idioma', uiLanguageHint: 'El idioma del juego y del launcher. El launcher solo está en español e inglés; en los demás idiomas se ve en inglés.', noLog: 'Todavía no hay registros.',
    notADisc: 'Eso no es una imagen de disco (.rvz, .iso, .wbfs, .wia o .ciso).',
    dropInBrowser: 'Aquí no se puede soltar el disco: elígelo con «Preparar el juego».',
    exit: 'Salir', exitHint: 'Cierra el launcher.', cancel: 'Cancelar', cancelled: 'Se canceló la preparación.',
    prepared: 'El juego está listo.', opening: 'Abriendo el juego…', gameStarted: 'El juego está abierto. Ya puedes cerrar esta pestaña.', noDiscWindow: 'No hay una ventana para elegir archivos (zenity o kdialog). Corre ./play.sh --disc <imagen> una vez.',
    hintMove: 'Elegir', hintChange: 'Cambiar', f10: 'Menú en el juego',
    optionsNote: 'Dentro del juego, F10 abre estas mismas opciones y más (controles, sonido).',
    hdSection: 'Texturas HD',
    pack4k: 'Recomendado: pack 4K de Berny23', pack4kHint: 'Un pack hecho por la comunidad que renueva todas las texturas del juego. Se abre su página en tu navegador.',
    installPack: 'Instalar un pack de texturas…', installingPack: 'Instalando el pack de texturas…', installingPackHint: 'Se está descomprimiendo el pack. Los grandes tardan un poco; puedes seguir usando el launcher mientras.', installPackHint: 'Elige el pack tal como lo bajaste (.zip o .7z, hecho para Dolphin). Se descomprime solo, aparece abajo y se encienden las Texturas HD. Se ve la próxima vez que abras el juego.',
    packHint: 'Un pack instalado. Enter o ◀ ▶ lo activan o desactivan; desactivado se queda guardado para después. Se aplica al abrir el juego.',
    packInstalling: 'Instalando el pack de texturas… (los grandes tardan un poco)', packInstalled: 'Pack de texturas instalado. Se verá al abrir el juego.',
    packNotPack: 'Ese archivo no trae texturas para Dolphin (tex1_…): no se instaló.', packFailed: 'No se pudo descomprimir el pack. ¿Es un .zip o .7z completo?',
    packNoTool: 'Para descomprimir hace falta bsdtar, unzip (.zip) o 7z (.7z).',
    openHdTextures: 'Abrir la carpeta de las texturas HD', openHdTexturesHint: 'UserData\\texture_replacements: pon aquí el pack de texturas tal como viene (puede tener carpetas dentro) y enciende Texturas HD.',
    openSavedTextures: 'Abrir las texturas guardadas', openSavedTexturesHint: 'UserData\\Cache\\texture_dumps: las texturas que el juego guardó con Guardar las texturas del juego.',
    noMods: 'No hay mods.', modNext: 'Se aplica la próxima vez que abras el juego.', modNoSettings: 'Este mod no tiene ajustes.', cheatNoSettings: 'Este truco no tiene ajustes.', noCheats: 'No hay trucos.', setAmountsNote: 'Para poner dinero, aguante, cariño o el nivel de una herramienta, o darte objetos: dentro del juego, F10 > Cheats > Set amounts.', modKeys: (setting) => !setting ? 'Enter o ◀ ▶ lo activan o desactivan.' : setting.yesNo ? 'Enter lo activa o desactiva; ◀ ▶ cambian su ajuste.' : setting.choices ? 'Enter lo activa o desactiva; ◀ ▶ cambian cuántas veces.' : 'Enter lo activa o desactiva; ◀ ▶ cambian la velocidad.', yes: 'Sí', no: 'No', noManifest: 'sin manifiesto',
    noDescription: 'Este mod no trae descripción.', noManifestHint: 'Un mod sin mod.json: se carga, pero no dice qué hace.',
    keyboard: 'Teclado', keyboardHint: 'Con Sí, el teclado maneja el Wii Remote y el Nunchuk con las teclas de abajo, y el mouse es el puntero. Con No, se juega solo con un control o un Wii Remote real.',
    controller: 'Control', controllerHint: 'Conecta un control (Xbox, PlayStation, Switch y otros) y presiona un botón: el juego lo toma como el Wii Remote y el Nunchuk. Sus botones son la columna Control.',
    notConnected: 'No conectado', connected: 'Conectado',
    mouse: 'Mouse', mouseHint: 'El mouse es el puntero del Wii Remote: clic izquierdo A, clic derecho B.', pointer: 'Puntero',
    wiimote: 'Wii Remote real', wiimoteHint: 'Un Wii Remote real se empareja dentro del juego, en F10.', inF10: 'En F10',
    bindHint: (name) => 'Enter y luego presiona la tecla o el botón del control para ' + name + '.',
    bindKeyOnly: 'En el control siempre es el stick izquierdo; aquí se cambia la tecla.',
    homeNote: 'Home es + y − a la vez.',
    walkToggleNote: 'Es del mod Caminar más rápido. Cambia entre su velocidad y la normal; el juego empieza con la del mod. Usa un botón que el juego no use.',
    saveStateNote: 'Estados guardados (F10 > Save states): el teclado siempre; el control solo con el mod Estados guardados con el control. En el control se mantiene el botón de Mantener y se presiona este; mientras, el juego no recibe el control.',
    saveStateHoldNote: 'Es el botón que se mantiene para que los otros guarden, carguen o cambien de espacio. No tiene tecla.',
    saveStatePadOff: 'Apagado', saveStatePadOffHint: 'Enciende el mod Estados guardados con el control (en Mods) para usar el control.',
    cameraNote: 'Es del mod Cámara libre: solo sale mientras está activado. En el control puede ser un botón o una dirección de un stick; el stick derecho ya no le llega al juego, otro botón sí. Cuenta al abrir el juego.',
    capture: (name) => 'Presiona una tecla o un botón del control para ' + name + '. Supr la deja sin tecla; Esc cancela.',
    captureKeyOnly: (name) => 'Presiona una tecla para ' + name + '. Supr la deja sin tecla; Esc cancela.',
    pressNow: 'Presiona…', none: 'Ninguno',
    fastForwardHint: 'Mantenerlo acelera todo el juego hasta cuatro veces. Se enciende en Opciones.',
    reset: 'Restaurar los controles', resetHint: 'Vuelve a poner las teclas y los botones del control como al principio.', resetDone: 'Se restauraron los controles.',
    reserved: 'F10 abre el menú del juego; elige otra tecla.',
    // The Controls tab's parts.
    colGame: 'Botón del Wii', colKeys: 'Teclado', colPad: 'Control',
    sections: { general: 'General', remote: 'Wii Remote', nunchuk: 'Nunchuk', dpad: 'Cruceta del Wii Remote', extras: 'Extras', camera: 'Cámara libre (mod)', walking: 'Caminar más rápido (mod)', saveStates: 'Estados guardados', real: 'Wii Remote de Nintendo (Bluetooth)' },
    realNote: 'Los controles de Xbox, PlayStation, Switch y otros, también los inalámbricos, no necesitan esto',
    padNone: 'Ninguno conectado', padSeen: 'Conectado',
    keyboardOn: 'Activado', keyboardOff: 'Desactivado', mouseValue: 'Puntero', realOn: 'Activado', realOff: 'Desactivado',
    useKeyboard: 'Jugar con el teclado', realRemote: 'Wii Remote de Nintendo', leftStick: 'Stick izquierdo',
    controllerNow: (name) => 'Control conectado: ' + name + '. El juego lo usa como Wii Remote y Nunchuk.',
    hintOk: 'OK', hintBack: 'Atrás', hintTabs: 'Pestañas',
    setupPad: 'Configurar el control, botón por botón', setupPadStart: 'Empezar',
    setupPadHint: 'Tu control ya funciona con los botones de abajo. Para cambiarlos, esto te pide uno por uno los botones del Wii Remote y del Nunchuk: presiona en tu control el que quieras para cada uno. Esc termina. También puedes cambiar uno solo: haz clic en su casilla de la columna Control, o elige su fila y presiona Enter (o A).',
    setupStep: (name, n, total) => 'Presiona en tu control el botón para ' + name + ' (' + n + ' de ' + total + '). Esc termina; si no presionas nada en 10 segundos, pasa al siguiente.',
    setupDone: 'Listo: el control quedó configurado.',
    captureKeys: (name) => 'Presiona una tecla para ' + name + '. Supr la deja sin tecla; Esc cancela.',
    capturePad: (name) => 'Presiona en tu control el botón para ' + name + '. Esc cancela.',
    // Android.
    android: {
      bindHint: (name) => 'Toca la fila (o presiona A) y luego presiona el botón del control para ' + name + '.',
      capturePad: (name) => 'Presiona en tu control el botón para ' + name + '. Toca la pantalla para cancelar.',
      setupStep: (name, n, total) => 'Presiona en tu control el botón para ' + name + ' (' + n + ' de ' + total + '). Toca la pantalla para terminar; si no presionas nada en 10 segundos, pasa al siguiente.',
      setupPadHint: 'Tu control ya funciona con los botones de abajo. Para cambiarlos, esto te pide uno por uno los botones del Wii Remote y del Nunchuk. También puedes cambiar uno solo: toca su fila, o elígela y presiona A.',
      resetHint: 'Regresa todos los botones del control a como venían.',
      subtitle: 'versión nativa para Android', noDisc: 'Sin disco', chooseDisc: 'Elegir el disco',
      playHint: 'Abre el juego. Dentro del juego, Atrás (o el botón ≡ de la pantalla, o el botón Guía del control) abre el menú de opciones.',
      noDiscHint: 'El juego necesita tu disco: Harvest Moon: Animal Parade, de EE. UU. (RBIEE9) o de Europa (RBIP99), como .iso, .rvz, .wbfs, .wia o .ciso. Se desempaca una vez en la app (unos 5 GB, unos minutos).',
      changeDiscHint: 'Elige otra vez la imagen de tu disco (.rvz, .iso, .wbfs, .wia o .ciso) y se desempaca de nuevo.',
      exitHint: 'Cierra la app.', back: 'Atrás',
      optionsNote: 'Dentro del juego, Atrás abre estas mismas opciones y más (controles, sonido).',
      installPackHint: 'Elige el .zip del pack tal como lo bajaste (hecho para Dolphin). Se descomprime solo, aparece abajo y se encienden las Texturas HD. Un .7z hay que pasarlo a .zip antes. Se ve la próxima vez que abras el juego.',
      packHint: 'Un pack instalado. Tócalo (o A) para activarlo o desactivarlo; desactivado se queda guardado para después. Se aplica al abrir el juego.',
      packFailed: 'No se pudo descomprimir el pack. ¿Es un .zip completo?',
      hintTap: 'Elegir', hintChange: 'Cambiar', hintExit: 'Salir',
    },
  },
  en: {
    subtitle: 'native PC port', tabs: ['Game', 'Options', 'Mods', 'Cheats', 'Controls'],
    panel: ['Animal Parade', 'Picture and sound', '', '', 'Buttons and keys'], modsOn: (a, b) => a + ' of ' + b + ' on',
    disc: 'Disc', version: 'version', on: 'On', off: 'Off',
    updateTo: (v) => 'Update to v' + v, updateNew: 'New!', updating: 'Updating…',
    updateHint: (v) => 'v' + v + ' is out. It is downloaded from GitHub and put over this one: your saves and settings stay. Then the game is prepared again.',
    updatingHint: 'Downloading the new version. When it is done, the launcher closes for a moment, puts the new version in place and opens again.',
    updateFailed: (e) => 'The update failed: ' + e + ' You can download it by hand from the GitHub page.',
    updateLine: (from, to) => 'v' + from + '  →  v' + to, playThis: (v) => 'Play v' + v,
    finishUpdate: 'Finish the update', finishLine: (v) => 'Launcher program  →  v' + v,
    finishHint: (v) => 'The last update could not replace the launcher program (another program had it open). v' + v + ' is downloaded again and put in place: your saves and settings stay.',
    whatsNew: (v) => 'What\'s new in v' + v + '!', whatsNewClose: 'Let\'s play!',
    ready: 'Ready', notPrepared: 'Not prepared', preparingS: 'Preparing', failed: 'Failed',
    play: 'Play', prepare: 'Prepare the game', preparing: 'Preparing…', tryAgain: 'Try again',
    playHint: 'Opens the game with your disc. Inside the game, F10 opens the options menu.',
    prepareHint: 'The first time it extracts the disc, translates the game and compiles it. It takes several minutes.',
    noDiscHint: 'First choose your disc image: Harvest Moon: Animal Parade, the USA (RBIEE9) or European (RBIP99) release.',
    stages: ['Extract', 'Translate', 'Compile'],
    stageLong: ['extracting the disc (only once).', 'translating the game\'s code.', 'compiling the game.'],
    step: (i) => 'Step ' + i + ' of 3: ',
    changeDisc: 'Change the disc', changeDiscHint: 'Choose another disc image (.rvz, .iso, .wbfs, .wia or .ciso).',
    openLog: 'Open the log', openLogHint: 'Opens the newest log in UserData\\Logs.', uiLanguage: 'Language', uiLanguageHint: 'The language of the game and of the launcher. The launcher is only in English and Spanish; with the other languages it shows in English.', noLog: 'There are no logs yet.',
    notADisc: 'That is not a disc image (.rvz, .iso, .wbfs, .wia or .ciso).',
    dropInBrowser: 'The disc cannot be dropped here: choose it with “Prepare the game”.',
    exit: 'Exit', exitHint: 'Closes the launcher.', cancel: 'Cancel', cancelled: 'The preparation was cancelled.',
    prepared: 'The game is ready.', opening: 'Opening the game…', gameStarted: 'The game is open. You can close this tab now.', noDiscWindow: 'There is no window to choose files with (zenity or kdialog). Run ./play.sh --disc <image> once.',
    hintMove: 'Select', hintChange: 'Change', f10: 'Menu in the game',
    optionsNote: 'Inside the game, F10 opens these same options and more (controls, sound).',
    hdSection: 'HD textures',
    pack4k: 'Recommended: Berny23\'s 4K pack', pack4kHint: 'A community pack that redoes every texture in the game. Opens its page in your browser.',
    installPack: 'Install a texture pack…', installingPack: 'Installing the texture pack…', installingPackHint: 'The pack is being unpacked. Big ones take a while; you can keep using the launcher meanwhile.', installPackHint: 'Choose the pack as you downloaded it (.zip or .7z, made for Dolphin). It is unpacked for you, shows up below and HD textures turn on. It shows the next time the game starts.',
    packHint: 'An installed pack. Enter or ◀ ▶ turn it on and off; turned off, it stays for later. It applies when the game starts.',
    packInstalling: 'Installing the texture pack… (big ones take a while)', packInstalled: 'Texture pack installed. It shows when the game starts.',
    packNotPack: 'That file has no Dolphin textures (tex1_…) in it: it was not installed.', packFailed: 'The pack could not be unpacked. Is it a whole .zip or .7z?',
    packNoTool: 'Unpacking needs bsdtar, unzip (.zip) or 7z (.7z).',
    openHdTextures: 'Open the HD textures folder', openHdTexturesHint: 'UserData\\texture_replacements: put the texture pack here as it comes (it can have folders inside) and turn on HD textures.',
    openSavedTextures: 'Open the saved textures', openSavedTexturesHint: 'UserData\\Cache\\texture_dumps: the textures the game saved with Save the game\'s textures.',
    noMods: 'There are no mods.', modNext: 'It applies the next time the game starts.', modNoSettings: 'This mod has no settings.', cheatNoSettings: 'This cheat has no settings.', noCheats: 'There are no cheats.', setAmountsNote: 'To set your money, stamina, affection or a tool\'s level, or to give yourself items: in the game, F10 > Cheats > Set amounts.', modKeys: (setting) => !setting ? 'Enter or ◀ ▶ turn it on or off.' : setting.yesNo ? 'Enter turns it on or off; ◀ ▶ change its setting.' : setting.choices ? 'Enter turns it on or off; ◀ ▶ change how many times.' : 'Enter turns it on or off; ◀ ▶ change the speed.', yes: 'Yes', no: 'No', noManifest: 'no manifest',
    noDescription: 'This mod has no description.', noManifestHint: 'A mod without mod.json: it loads, but does not say what it does.',
    keyboard: 'Keyboard', keyboardHint: 'With Yes, the keyboard plays the Wii Remote and Nunchuk with the keys below, and the mouse is the pointer. With No, the game is played only with a controller or a real Wii Remote.',
    controller: 'Controller', controllerHint: 'Connect a controller (Xbox, PlayStation, Switch and others) and press a button: the game takes it as the Wii Remote and Nunchuk. Its buttons are the Controller column.',
    notConnected: 'Not connected', connected: 'Connected',
    mouse: 'Mouse', mouseHint: 'The mouse is the Wii Remote pointer: left click A, right click B.', pointer: 'Pointer',
    wiimote: 'Real Wii Remote', wiimoteHint: 'A real Wii Remote is paired inside the game, in F10.', inF10: 'In F10',
    bindHint: (name) => 'Enter, then press the key or the controller button for ' + name + '.',
    bindKeyOnly: 'On a controller it is always the left stick; here the key is changed.',
    homeNote: 'Home is + and − together.',
    walkToggleNote: 'It belongs to the Faster walking mod. It switches between its speed and the normal one; the game starts at the mod\'s. Use a button the game does not use.',
    saveStateNote: 'Save states (F10 > Save states): the keyboard always; the controller only with the Save states on the controller mod. On the controller, hold the Hold button and press this one; meanwhile the game does not get the controller.',
    saveStateHoldNote: 'The button held so the others save, load or change the slot. It has no key.',
    saveStatePadOff: 'Off', saveStatePadOffHint: 'Turn on the Save states on the controller mod (in Mods) to use the controller.',
    cameraNote: 'It belongs to the Free camera mod: it only shows while the mod is on. On a controller it can be a button or a direction of a stick; the right stick no longer reaches the game, any other button still does. It counts when the game starts.',
    capture: (name) => 'Press a key or a controller button for ' + name + '. Delete leaves it without a key; Esc cancels.',
    captureKeyOnly: (name) => 'Press a key for ' + name + '. Delete leaves it without a key; Esc cancels.',
    pressNow: 'Press…', none: 'None',
    fastForwardHint: 'Holding it runs the whole game up to four times faster. Turn it on in Options.',
    reset: 'Reset the controls', resetHint: 'Puts the keys and the controller buttons back as they start.', resetDone: 'The controls were reset.',
    reserved: 'F10 opens the game\'s menu; choose another key.',
    // The Controls tab's parts.
    colGame: 'Wii button', colKeys: 'Keyboard', colPad: 'Controller',
    sections: { general: 'General', remote: 'Wii Remote', nunchuk: 'Nunchuk', dpad: 'Wii Remote D-pad', extras: 'Extras', camera: 'Free camera (mod)', walking: 'Faster walking (mod)', saveStates: 'Save states', real: 'Nintendo Wii Remote (Bluetooth)' },
    realNote: 'Xbox, PlayStation, Switch and other controllers, wireless ones too, do not need this',
    padNone: 'None connected', padSeen: 'Connected',
    keyboardOn: 'On', keyboardOff: 'Off', mouseValue: 'Pointer', realOn: 'On', realOff: 'Off',
    useKeyboard: 'Play with the keyboard', realRemote: 'Nintendo Wii Remote', leftStick: 'Left stick',
    controllerNow: (name) => 'Controller connected: ' + name + '. The game uses it as the Wii Remote and Nunchuk.',
    hintOk: 'OK', hintBack: 'Back', hintTabs: 'Tabs',
    setupPad: 'Set up the controller, button by button', setupPadStart: 'Start',
    setupPadHint: 'Your controller already works with the buttons below. To change them, this asks one by one for the Wii Remote\'s and the Nunchuk\'s buttons: press on your controller the one you want for each. Esc stops. You can also change a single one: click its box in the Controller column, or choose its row and press Enter (or A).',
    setupStep: (name, n, total) => 'Press on your controller the button for ' + name + ' (' + n + ' of ' + total + '). Esc stops; with nothing pressed for 10 seconds, it goes to the next one.',
    setupDone: 'Done: the controller is set up.',
    captureKeys: (name) => 'Press a key for ' + name + '. Delete leaves it without a key; Esc cancels.',
    capturePad: (name) => 'Press on your controller the button for ' + name + '. Esc cancels.',
    // Android.
    android: {
      bindHint: (name) => 'Tap the row (or press A), then press the controller button for ' + name + '.',
      capturePad: (name) => 'Press on your controller the button for ' + name + '. Tap the screen to cancel.',
      setupStep: (name, n, total) => 'Press on your controller the button for ' + name + ' (' + n + ' of ' + total + '). Tap the screen to stop; with nothing pressed for 10 seconds, it goes to the next one.',
      setupPadHint: 'Your controller already works with the buttons below. To change them, this asks one by one for the Wii Remote\'s and the Nunchuk\'s buttons. You can also change a single one: tap its row, or choose it and press A.',
      resetHint: 'Puts every controller button back as it came.',
      subtitle: 'native Android port', noDisc: 'No disc', chooseDisc: 'Choose the disc',
      playHint: 'Opens the game. Inside the game, Back (or the ≡ button on the screen, or the controller\'s Guide button) opens the options menu.',
      noDiscHint: 'The game needs your disc: Harvest Moon: Animal Parade, the USA (RBIEE9) or European (RBIP99) release, as .iso, .rvz, .wbfs, .wia or .ciso. It is unpacked once into the app (about 5 GB, a few minutes).',
      changeDiscHint: 'Choose your disc image again (.rvz, .iso, .wbfs, .wia or .ciso) and it is unpacked again.',
      exitHint: 'Closes the app.', back: 'Back',
      optionsNote: 'Inside the game, Back opens these same options and more (controls, sound).',
      installPackHint: 'Choose the pack\'s .zip as you downloaded it (made for Dolphin). It is unpacked for you, shows up below and HD textures turn on. A .7z has to be made a .zip first. It shows the next time the game starts.',
      packHint: 'An installed pack. Tap it (or A) to turn it on or off; turned off, it stays for later. It applies when the game starts.',
      packFailed: 'The pack could not be unpacked. Is it a whole .zip?',
      hintTap: 'Choose', hintChange: 'Change', hintExit: 'Exit',
    },
  },
};

// The Options tab. Each one is a setting in UserData\Config.toml; "settings" lists the values it
// takes, in the order the choices show. The first value of each is what the original game does.
const OPTS = [
  { key: 'picture', es: 'Imagen', en: 'Picture',
    values: { es: ['Original (4:3)', 'Ancha'], en: ['Original (4:3)', 'Wide'] }, settings: [false, true],
    hint: { es: 'Ancha llena una ventana panorámica: las cámaras 3D ven más a los lados, el reloj y el dinero van a las orillas de la ventana y los menús conservan su forma en el centro.', en: 'Wide fills a widescreen window: the 3D cameras see more at the sides, the clock and the money go to the sides of the window and the menus keep their shape in the middle.' } },
  { key: 'interpolation', es: 'Interpolación de cuadros', en: 'Frame interpolation',
    values: { es: ['Desactivada', '60 FPS', '120 FPS', '180 FPS'], en: ['Off', '60 FPS', '120 FPS', '180 FPS'] }, settings: [0, 60, 120, 180],
    hint: { es: 'El juego corre a 30 FPS; esto muestra más cuadros, sin cambiar su velocidad. 120 y 180 piden una pantalla de esos Hz. Con el disco europeo a 50 Hz son 25, y aquí 50, 100 y 150.', en: 'The game runs at 30 FPS; this shows more frames, without changing its speed. 120 and 180 take a screen of that many Hz. With the European disc at 50 Hz it is 25, and here 50, 100 and 150.' } },
  { key: 'resolution', es: 'Resolución', en: 'Resolution',
    values: { es: ['Original (480p)', '360p', 'La de la ventana', '720p', '960p', '1080p', '1440p', '4K'], en: ['Original (480p)', '360p', 'The window\'s', '720p', '960p', '1080p', '1440p', '4K'] }, settings: [1, 0.75, 0, 1.5, 2, 2.5, 3, 5],
    hint: { es: 'Más resolución se ve más nítido y pide más a la tarjeta gráfica. 360p se ve más borroso que el original: es para un aparato que no alcanza a dibujarlo completo a buena velocidad.', en: 'More resolution looks sharper and asks more of the graphics card. 360p looks blurrier than the original: it is for a device that cannot draw all of it fast enough.' } },
  { key: 'antialiasing', es: 'Antialiasing (MSAA)', en: 'Anti-aliasing (MSAA)',
    values: { es: ['Desactivado', '4x'], en: ['Off', '4x'] }, settings: [1, 4],
    hint: { es: 'Suaviza los bordes dentados de los modelos. Pide más a la tarjeta gráfica, sobre todo con mucha resolución. Se aplica al abrir el juego.',
      en: 'Smooths the jagged edges of the models. It asks more of the graphics card, above all at high resolutions. It applies when the game starts.' } },
  { key: 'fullscreen', es: 'Pantalla completa', en: 'Fullscreen', flag: true, settings: [false, true],
    hint: { es: 'El juego ocupa toda la pantalla.', en: 'The game fills the whole screen.' } },
  { key: 'api', es: 'API gráfica', en: 'Graphics API',
    values: { es: ['Automática', 'Direct3D 12', 'Vulkan'], en: ['Automatic', 'Direct3D 12', 'Vulkan'] }, settings: ['auto', 'd3d12', 'vulkan'],
    hint: { es: 'Automática elige Direct3D 12, o Vulkan si Direct3D 12 cerró el juego al arrancar. Elige Vulkan solo si Direct3D 12 se ve mal.', en: 'Automatic picks Direct3D 12, or Vulkan if Direct3D 12 made the game close while starting. Choose Vulkan only if Direct3D 12 looks wrong.' } },
  { key: 'language', es: 'Idioma del juego', en: 'Game language',
    values: { es: ['English (US)', 'English (UK)', 'Español', 'Français', 'Deutsch', 'Italiano'], en: ['English (US)', 'English (UK)', 'Español', 'Français', 'Deutsch', 'Italiano'] },
    settings: ['english', 'british_english', 'spanish', 'french', 'german', 'italian'],
    hint: { es: 'El disco trae seis idiomas: inglés de EE. UU. y del Reino Unido, español, francés, alemán e italiano.', en: 'The disc has six languages: US and UK English, Spanish, French, German and Italian.' } },
  { key: 'fastForward', es: 'Avance rápido (mantener)', en: 'Fast-forward (hold)', flag: true, settings: [false, true],
    hint: { es: 'Mantener su tecla (Tab al principio) o su botón acelera todo el juego; se cambian en Controles. Las cargas rápidas están siempre activas.',
      en: 'Holding its key (Tab to begin with) or its button fast-forwards everything; change them in Controls. Fast loading is always on.' } },
  { key: 'showFps', es: 'Mostrar FPS', en: 'Show FPS', flag: true, settings: [false, true],
    hint: { es: 'Muestra los cuadros por segundo en una esquina.', en: 'Shows the frames per second in a corner.' } },
  // The on-screen controller ([input] touch_controls), only in the Android app.
  { key: 'touchControls', android: true, noNote: true, es: 'Controles táctiles', en: 'Touch controls',
    values: { es: ['Automático', 'Siempre', 'Nunca'], en: ['Automatic', 'Always', 'Never'] }, settings: ['auto', 'true', 'false'],
    hint: { es: 'Los botones en pantalla. Automático los esconde mientras usas un control; Siempre los deja; Nunca los quita (el menú del juego se abre con Atrás o el botón Guía). Se aplica al abrir el juego.',
      en: 'The buttons on the screen. Automatic hides them while you use a controller; Always keeps them; Never takes them away (the game\'s menu opens with Back or the Guide button). It applies when the game starts.' } },
  // HD textures ([video] texture_replacements and texture_dumps in Config.toml). Not in F10: the
  // game reads them when it starts. Saving only works while HD textures are on, so turning saving
  // on turns them on too, and turning them off turns saving off (optionRow).
  { key: 'hdTextures', textures: true, es: 'Texturas HD', en: 'HD textures', flag: true, settings: [false, true],
    hint: { es: 'Usa un pack de texturas hecho para Dolphin (archivos tex1_…, .png o .dds). Pon el pack tal como viene, con sus carpetas, en la carpeta de las texturas HD (abajo). Se aplica al abrir el juego.',
      en: 'Uses a texture pack made for Dolphin (tex1_… files, .png or .dds). Put the pack as it comes, folders and all, in the HD textures folder (below). It applies when the game starts.' },
    hintAndroid: { es: 'Usa un pack de texturas hecho para Dolphin (archivos tex1_…, .png o .dds). Instálalo abajo con Instalar un pack de texturas. Se aplica al abrir el juego.',
      en: 'Uses a texture pack made for Dolphin (tex1_… files, .png or .dds). Install one below with Install a texture pack. It applies when the game starts.' } },
  { key: 'saveTextures', textures: true, es: 'Guardar las texturas del juego', en: 'Save the game\'s textures', flag: true, settings: [false, true],
    hint: { es: 'Para hacer un pack: el juego guarda cada textura que dibuja (.dds), con el nombre que lleva su reemplazo. Edita las que quieras, guárdalas como .png o .dds con el mismo nombre y ponlas en la carpeta de las texturas HD. Ocupa mucho espacio (cerca de 1 GB en un minuto). Enciende también Texturas HD y hace el juego un poco más lento.',
      en: 'To make a pack: the game saves each texture it draws (.dds), under the name its replacement takes. Edit the ones you want, save them as .png or .dds with the same name and put them in the HD textures folder. It takes a lot of space (about 1 GB in a minute). It also turns on HD textures, and makes the game a little slower.' } },
  { key: 'checkUpdates', es: 'Buscar versiones nuevas', en: 'Look for new versions', flag: true, yesNo: true, settings: [false, true],
    hint: { es: 'Al abrir el launcher, pregunta a GitHub si salió una versión nueva y la ofrece en Juego. Solo lee la lista pública de versiones.',
      en: 'When the launcher opens, it asks GitHub whether a new version is out and offers it in Game. It only reads the public list of versions.' } },
  // Those with "controls" are not in Options but in the Controls tab, under that heading (T.*.sections).
  // Who plays the second player ([controller] second_player, as F10 > Controller settings keeps it), with
  // a hint for each value.
  { key: 'secondPlayer', controls: 'general', es: 'Segundo jugador (corazón «2P»)', en: 'Second player ("2P" heart)',
    values: { es: ['Nadie', ANDROID ? 'Un dedo' : 'El ratón', 'El segundo control'], en: ['Nobody', ANDROID ? 'A finger' : 'The mouse', 'The second controller'] },
    settings: ['none', 'pointer', 'controller'],
    hint: { es: ['En el Wii, otra persona podía mover un corazón rojo, «2P», con un segundo Wii Remote, y acariciar con él a la gente y a los animales para que quisieran más a tu personaje. ◀ ▶ eligen quién lo mueve aquí.',
        ANDROID ? 'El corazón «2P» sigue a tu dedo. Pásalo quince veces por encima de una persona o un animal y se pone contento; otras quince, y quiere más a tu personaje. Un toque sigue siendo A.'
          : 'El corazón «2P» sigue al ratón. Pásalo quince veces por encima de una persona o un animal y se pone contento; otras quince, y quiere más a tu personaje. Un clic sin moverte sigue siendo A.',
        'Con dos controles conectados, el último mueve el corazón «2P» con su stick izquierdo y no hace nada más. Quince pasadas por encima de alguien lo ponen contento; otras quince, y quiere más a tu personaje.'],
      en: ['On the Wii, somebody else could move a red heart, "2P", with a second Wii Remote, and rub people and animals with it so that they liked your character more. ◀ ▶ choose who moves it here.',
        ANDROID ? 'The "2P" heart follows your finger. Take it over a person or an animal fifteen times and they are happy; fifteen more, and they like your character more. A tap is A as always.'
          : 'The "2P" heart follows the mouse. Take it over a person or an animal fifteen times and they are happy; fifteen more, and they like your character more. A click that stays still is A as always.',
        'With two controllers connected, the last one moves the "2P" heart with its left stick and does nothing else. Fifteen times over somebody make them happy; fifteen more, and they like your character more.'] } },
  // Real Wii Remotes ([controller] in Config.toml, as F10 > Controllers keeps them).
  { key: 'wiiRemotes', controls: 'real', es: 'Usar Wii Remotes de Nintendo', en: 'Use Nintendo Wii Remotes', flag: true, yesNo: true, settings: [false, true],
    hint: { es: 'Juega con Wii Remotes de Nintendo de verdad, por Bluetooth (los controles de Xbox, PlayStation y otros no lo necesitan). Para emparejar uno, con el juego abierto presiona su botón rojo SYNC (o 1 y 2). Se aplica al abrir el juego.',
      en: 'Play with real Nintendo Wii Remotes over Bluetooth (Xbox, PlayStation and other controllers do not need this). To pair one, with the game open press its red SYNC button (or 1 and 2). It applies when the game starts.' } },
  { key: 'wiiAutoPair', controls: 'real', es: 'Buscarlos automáticamente', en: 'Look for them automatically', flag: true, yesNo: true, settings: [false, true],
    hint: { es: 'Mientras no haya un Wii Remote conectado, el juego sigue buscando uno que esté en modo de emparejamiento. Buscar puede cortar un momento el sonido de unos audífonos Bluetooth.',
      en: 'While no Wii Remote is connected, the game keeps looking for one in pairing mode. Looking can briefly cut the sound of Bluetooth headphones.' } },
  { key: 'wiiSensorBar', controls: 'real', es: 'Barra de sensores', en: 'Sensor bar',
    values: { es: ['Abajo de la tele', 'Arriba de la tele'], en: ['Below the TV', 'Above the TV'] }, settings: ['below', 'above'],
    hint: { es: 'Dónde está la barra de sensores de tu Wii Remote real. Se aplica la próxima vez que abras el juego.',
      en: 'Where the sensor bar of your real Wii Remote is. It applies the next time the game starts.' } },
];

// The graphics APIs of each system, as the game takes them (IsSupportedGraphicsApi in its
// runtime_config.h, and F10 > Graphics): the host says which system it is ("system" in its state).
// A value the system does not have (Direct3D 12 written on Linux) shows as Automatic, which is what
// the game does with it.
const API_OPTION = OPTS.find((o) => o.key === 'api');
const API_CHOICES = {
  windows: { settings: API_OPTION.settings, values: API_OPTION.values, hint: API_OPTION.hint },
  linux: { settings: ['auto', 'vulkan'], values: { es: ['Automática', 'Vulkan'], en: ['Automatic', 'Vulkan'] },
    hint: { es: 'En Linux el juego dibuja con Vulkan; Automática y Vulkan son lo mismo.', en: 'On Linux the game draws with Vulkan; Automatic and Vulkan are the same.' } },
  macos: { settings: ['auto', 'metal'], values: { es: ['Automática', 'Metal'], en: ['Automatic', 'Metal'] },
    hint: { es: 'En macOS el juego dibuja con Metal; Automática y Metal son lo mismo.', en: 'On macOS the game draws with Metal; Automatic and Metal are the same.' } },
  // OpenGL ES for the Adreno 7xx phones whose Vulkan draws the 3D world black (issues #15, #16) and
  // the PowerVR ones whose Vulkan loses the textures and flashes (a Moto G54): Automatic already
  // picks it on them. The AYN Thor has an Adreno 740 and its Vulkan draws it right.
  android: { settings: ['auto', 'vulkan', 'opengles'], values: { es: ['Automática', 'Vulkan', 'OpenGL ES'], en: ['Automatic', 'Vulkan', 'OpenGL ES'] },
    hint: { es: 'Automática elige Vulkan, u OpenGL ES en las tarjetas donde Vulkan se ve mal (las Adreno 7xx, menos la de la AYN Thor, y las PowerVR) o donde cerró el juego al arrancar. Elige otra solo si el juego se ve mal. Se aplica al abrirlo.',
      en: 'Automatic picks Vulkan, or OpenGL ES on GPUs where Vulkan looks wrong (Adreno 7xx, except the AYN Thor\'s, and PowerVR) or closed the game. Choose another only if the game looks wrong. It applies when the game starts.' } },
};
function useApiChoices(system) {
  if (API_CHOICES[system]) Object.assign(API_OPTION, API_CHOICES[system]);
}

// What each system shows of OPTS: the Android app has no window to fill, no fast-forward key, no
// updates of its own and no folder to find the saved textures in; the touch controls are only there.
const NOT_ON_ANDROID = ['fullscreen', 'fastForward', 'checkUpdates', 'saveTextures'];
const onThisSystem = (o) => (ANDROID ? !NOT_ON_ANDROID.includes(o.key) : !o.android);

// The Controls tab: the Wii Remote and Nunchuk buttons, each with a key and a controller button.
// "id" is the game's own button (host/launcher.cpp); keyOnly ones have no controller button here.
// "section" is the heading each one is listed under (T.*.sections).
const ACTIONS = [
  { id: 'a', es: 'A', en: 'A', section: 'remote' }, { id: 'b', es: 'B', en: 'B', section: 'remote' },
  { id: 'x', es: '1', en: '1', section: 'remote' }, { id: 'y', es: '2', en: '2', section: 'remote' },
  { id: 'start', es: '+ (Más)', en: '+ (Plus)', home: true, section: 'remote' }, { id: 'z', es: '− (Menos)', en: '− (Minus)', home: true, section: 'remote' },
  { id: 'up', es: 'Arriba', en: 'Up', section: 'dpad' }, { id: 'down', es: 'Abajo', en: 'Down', section: 'dpad' },
  { id: 'left', es: 'Izquierda', en: 'Left', section: 'dpad' }, { id: 'right', es: 'Derecha', en: 'Right', section: 'dpad' },
  { id: 'l', es: 'Z', en: 'Z', section: 'nunchuk' }, { id: 'r', es: 'C', en: 'C', section: 'nunchuk' },
  { id: 'stickUp', es: 'Stick arriba', en: 'Stick up', keyOnly: true, section: 'nunchuk' },
  { id: 'stickDown', es: 'Stick abajo', en: 'Stick down', keyOnly: true, section: 'nunchuk' },
  { id: 'stickLeft', es: 'Stick izquierda', en: 'Stick left', keyOnly: true, section: 'nunchuk' },
  { id: 'stickRight', es: 'Stick derecha', en: 'Stick right', keyOnly: true, section: 'nunchuk' },
  { id: 'fastForward', es: 'Avance rápido', en: 'Fast-forward', section: 'extras' },
  // A mod's own controls ([mods] in Config.toml), only while that mod ("mod") is on: the Free
  // camera's, and the Faster walking mod's switch between its speed and the normal one.
  { id: 'cameraLeft', es: 'Girar a la izquierda', en: 'Turn left', mod: 'free_camera', section: 'camera' },
  { id: 'cameraRight', es: 'Girar a la derecha', en: 'Turn right', mod: 'free_camera', section: 'camera' },
  { id: 'cameraUp', es: 'Inclinar hacia arriba', en: 'Tilt up', mod: 'free_camera', section: 'camera' },
  { id: 'cameraDown', es: 'Inclinar hacia abajo', en: 'Tilt down', mod: 'free_camera', section: 'camera' },
  { id: 'cameraReset', es: 'Regresar atrás de ti', en: 'Back behind you', mod: 'free_camera', section: 'camera' },
  { id: 'walkToggle', es: 'Cambiar de velocidad', en: 'Switch the speed', mod: 'faster_walking', section: 'walking' },
  // The save states' (only where the game has them: state.saveStates). Kept with the mods' own
  // controls in [mods]; the hold button is controller only ("padOnly").
  { id: 'saveStateSave', es: 'Guardar el estado', en: 'Save the state', saveState: true, section: 'saveStates' },
  { id: 'saveStateLoad', es: 'Cargar el estado', en: 'Load the state', saveState: true, section: 'saveStates' },
  { id: 'saveStateSlot', es: 'Cambiar de espacio', en: 'Next slot', saveState: true, section: 'saveStates' },
  { id: 'saveStateHold', es: 'Mantener', en: 'Hold', saveState: true, padOnly: true, section: 'saveStates' },
];

// Keys: the browser's name for each key (KeyboardEvent.code), the game's number for it (an SDL
// scancode, the USB key number) and how it shows. -2 to -6 are mouse buttons.
const KEYS = [];
'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((c, i) => KEYS.push(['Key' + c, 4 + i, c]));
'1234567890'.split('').forEach((c, i) => KEYS.push(['Digit' + c, 30 + i, c]));
for (let i = 1; i <= 12; ++i) KEYS.push(['F' + i, 57 + i, 'F' + i]);
'123456789'.split('').forEach((c, i) => KEYS.push(['Numpad' + c, 89 + i, 'Num ' + c]));
KEYS.push(['Enter', 40, 'Enter'], ['Escape', 41, 'Esc'], ['Backspace', 42, 'Backspace'], ['Tab', 43, 'Tab'], ['Space', 44, 'Space'],
  ['Minus', 45, '-'], ['Equal', 46, '='], ['BracketLeft', 47, '['], ['BracketRight', 48, ']'], ['Backslash', 49, '\\'],
  ['Semicolon', 51, ';'], ['Quote', 52, "'"], ['Backquote', 53, '`'], ['Comma', 54, ','], ['Period', 55, '.'], ['Slash', 56, '/'],
  ['CapsLock', 57, 'Caps Lock'], ['PrintScreen', 70, 'Print Screen'], ['ScrollLock', 71, 'Scroll Lock'], ['Pause', 72, 'Pause'],
  ['Insert', 73, 'Insert'], ['Home', 74, 'Home'], ['PageUp', 75, 'Page Up'], ['Delete', 76, 'Delete'], ['End', 77, 'End'],
  ['PageDown', 78, 'Page Down'], ['ArrowRight', 79, '→'], ['ArrowLeft', 80, '←'], ['ArrowDown', 81, '↓'], ['ArrowUp', 82, '↑'],
  ['NumLock', 83, 'Num Lock'], ['NumpadDivide', 84, 'Num /'], ['NumpadMultiply', 85, 'Num *'], ['NumpadSubtract', 86, 'Num -'],
  ['NumpadAdd', 87, 'Num +'], ['NumpadEnter', 88, 'Num Enter'], ['Numpad0', 98, 'Num 0'], ['NumpadDecimal', 99, 'Num .'],
  ['IntlBackslash', 100, '<'], ['ContextMenu', 101, 'Menu'], ['ControlLeft', 224, 'Left Ctrl'], ['ShiftLeft', 225, 'Left Shift'],
  ['AltLeft', 226, 'Left Alt'], ['MetaLeft', 227, 'Left Win'], ['ControlRight', 228, 'Right Ctrl'], ['ShiftRight', 229, 'Right Shift'],
  ['AltRight', 230, 'Right Alt'], ['MetaRight', 231, 'Right Win'],
  [null, -2, 'Mouse left'], [null, -3, 'Mouse middle'], [null, -4, 'Mouse right'], [null, -5, 'Mouse side 1'], [null, -6, 'Mouse side 2']);
const KEY_NUMBER = Object.fromEntries(KEYS.filter((k) => k[0]).map((k) => [k[0], k[1]]));
const KEY_LABEL = Object.fromEntries(KEYS.map((k) => [k[1], k[2]]));
function keyLabel(n) { return n == null || n < 0 && !KEY_LABEL[n] ? '—' : KEY_LABEL[n] || '#' + n; }

// Controller buttons: the standard layout's button numbers (the Gamepad API) as the game's names
// ([controller] in Config.toml), and how each shows (Xbox names, the most common).
const PAD_BUTTONS = ['south', 'east', 'west', 'north', 'left_shoulder', 'right_shoulder', 'left_trigger', 'right_trigger',
  'back', 'start', 'left_stick', 'right_stick', 'dpad_up', 'dpad_down', 'dpad_left', 'dpad_right', 'guide'];
const PAD_AXES = [['left_stick_left', 'left_stick_right'], ['left_stick_up', 'left_stick_down'], ['right_stick_left', 'right_stick_right'], ['right_stick_up', 'right_stick_down']];
const PAD_LABEL = { south: 'A', east: 'B', west: 'X', north: 'Y', left_shoulder: 'LB', right_shoulder: 'RB', left_trigger: 'LT', right_trigger: 'RT',
  back: 'Back', start: 'Start', guide: 'Guide', left_stick: 'L3', right_stick: 'R3', dpad_up: 'D-pad ↑', dpad_down: 'D-pad ↓', dpad_left: 'D-pad ←', dpad_right: 'D-pad →',
  left_stick_left: 'L-stick ←', left_stick_right: 'L-stick →', left_stick_up: 'L-stick ↑', left_stick_down: 'L-stick ↓',
  right_stick_left: 'R-stick ←', right_stick_right: 'R-stick →', right_stick_up: 'R-stick ↑', right_stick_down: 'R-stick ↓',
  disabled: '—', unmapped: '—' };
// What the buttons are called on the first controller the page has seen: the ones above are an Xbox
// controller's; a PlayStation or Nintendo controller has its own. The names kept are the button's
// place, the same on all of them (the bottom button is A on Xbox, ✕ on PlayStation, B on Nintendo).
const PAD_MAKER_LABEL = {
  playstation: { south: '✕', east: '○', west: '□', north: '△', left_shoulder: 'L1', right_shoulder: 'R1', left_trigger: 'L2',
    right_trigger: 'R2', back: 'Create', start: 'Options', guide: 'PS' },
  nintendo: { south: 'B', east: 'A', west: 'Y', north: 'X', left_shoulder: 'L', right_shoulder: 'R', left_trigger: 'ZL',
    right_trigger: 'ZR', back: '−', start: '+', guide: 'Home', left_stick: 'LS', right_stick: 'RS' },
};
function padMaker() {
  const id = (state.pads[0] || '').toLowerCase();
  if (/xbox|xinput|045e/.test(id)) return '';
  if (/054c|playstation|dualsense|dualshock|wireless controller/.test(id)) return 'playstation';
  if (/057e|nintendo|switch|pro controller|joy-con/.test(id)) return 'nintendo';
  return '';
}
function padLabel(name) { const own = PAD_MAKER_LABEL[padMaker()]; return (own && own[name]) || PAD_LABEL[name] || name || '—'; }

// The game's mods: each one is a line in Config.toml [mods] (host/launcher.cpp kMods), off until it is
// turned on, and made inside the game itself (WiiCompiled's runtime/src/hle/game_mods). A mod's
// "setting", when it has one, is a speed kept as a percentage in its own line of [mods] (100 is the
// original game; it only goes up), shown as ×1, ×1.25, ×1.5… up to ×5; or, with "choices", one of
// those numbers in its own line of [mods], shown as ×2, ×3…; or, with "yesNo", a yes or
// no in its own line of [mods] (true or false), which is "fallback" while the line is missing. The mods of one "group" are
// listed together under the group's title; the "cheats" group has a tab of its own (TAB.cheats).
const MOD_GROUPS = {
  game: { es: 'Juego', en: 'Game' },
  qol: { es: 'Calidad de vida', en: 'Quality of life' },
  cheats: { es: 'Trucos', en: 'Cheats' },
};
const MODS = [
  { id: 'romance_any_gender', group: 'game', es: 'Amor para todos', en: 'Romance for everyone',
    summary: { es: 'Cualquier candidato o candidata, seas chico o chica.', en: 'Any bachelor or bachelorette, boy or girl.' },
    hint: { es: 'Cualquier candidato o candidata puede enamorarse de ti y casarse contigo, seas chico o chica. Las parejas del mismo sexo adoptan a sus hijos: la Diosa trae al bebé. En pruebas.',
      en: 'Any bachelor or bachelorette can fall in love with you and marry you, whether you play as a boy or a girl. Couples of the same sex adopt their children: the Harvest Goddess brings the baby. Being tested.' } },
  // Its setting, ultra_fast_area_change (xArtXtrAx's follow-up), trades the music's fade for less
  // black screen; off ("No") when its line is missing.
  { id: 'fast_area_change', group: 'qol', es: 'Transiciones más rápidas', en: 'Faster area changes',
    setting: { key: 'ultra_fast_area_change', yesNo: true, fallback: false,
      es: 'Ultrarrápidas (corta la música)', en: 'Ultra-fast (cuts the music)' },
    summary: { es: 'Sin fundidos a negro ni letrero al cambiar de zona.', en: 'No fades to black or area sign when you change area.' },
    hint: { es: 'Al cambiar de zona, la pantalla ya no se oscurece y se aclara poco a poco (medio segundo cada vez), la carga en negro va más rápido y no sale el letrero con la foto y el nombre del lugar: el cambio de zona es casi instantáneo. La música sigue cambiando como en el juego original, sin cortes. Con el ajuste en Sí, el cambio de zona ya no espera a que la música anterior se desvanezca: se corta de golpe, y el corte se oye, pero cuando la música cambia pasas la mitad del tiempo en negro (unos 0.2 s menos). En pruebas.',
      en: 'When you change area, the screen no longer fades out and back in (half a second each time), the loading behind the black goes faster, and the sign with the picture and name of the place does not show: a change of area is almost instant. The music still changes as in the original game, with no cuts. With the setting on Yes, the change of area no longer waits for the old music to fade out: it stops at once, and you can hear the cut, but when the music changes you spend half the time on the black screen (about 0.2 s less). Being tested.' } },
  { id: 'skip_startup_logos', group: 'qol', es: 'Sin logos al inicio', en: 'No startup logos',
    summary: { es: 'El juego abre directo en la pantalla de título.', en: 'The game opens straight at the title screen.' },
    hint: { es: 'Al abrir el juego ya no salen la pantalla de salud y seguridad ni los logos de las compañías: en cuanto termina de cargar, pasa directo a la pantalla de título, con su video y su música como siempre. Lo demás que el juego prepara al abrir se hace igual, y más rápido. En pruebas.',
      en: 'When the game opens, the health and safety screen and the companies\' logos no longer show: as soon as it has loaded, it goes straight to the title screen, with its film and music as always. Everything else the game sets up when it opens runs as always, only faster. Being tested.' } },
  { id: 'no_button_prompts', group: 'qol', es: 'Sin avisos de botones en el campo', en: 'No button prompts on the field',
    summary: { es: 'Una pantalla más limpia, sin los botones 1 y A de la esquina.', en: 'A cleaner screen, without the 1 and A buttons in the corner.' },
    hint: { es: 'Mientras caminas, la esquina de arriba a la derecha dice qué hacen dos botones: el 1, Ayuda, siempre, y el A con la acción del momento (Revisar, Bajarse…). Con este mod no se dibujan, para una pantalla más limpia; los botones hacen lo mismo de siempre. Los menús conservan sus guías de botones, igual que la cámara de fotos y la colocación de muebles, que enseñan sus controles.',
      en: 'While you walk around, the top right corner says what two buttons do: 1, Help, always, and A with the action at hand (Check, Dismount…). With this mod they are not drawn, for a cleaner screen; the buttons do the same as always. The menus keep their button guides, and so do the photo camera and placing furniture, which teach their controls.' } },
  { id: 'faster_actions', group: 'qol', es: 'Acciones más rápidas', en: 'Faster actions',
    summary: { es: 'Herramientas, pesca, animales, recoger y soltar cosas, pláticas.', en: 'Tools, fishing, animals, picking up and putting down, talks.' },
    hint: { es: 'Recoger y soltar cosas, sacarlas de la mochila, usar las herramientas (la azada, la regadera, la hoz…), pescar y cuidar a los animales (acariciarlos, cepillarlos, cargarlos, ordeñarlos) van a la velocidad que elijas. Al pescar, la espera hasta que pica un pez es la de siempre. Al hablar con alguien, la cámara entra y sale de la plática y el aldeano voltea hacia ti más rápido; el texto va igual. Fuera de eso el reloj, los aldeanos y los animales van igual. ×1 es la velocidad del juego original.',
      en: 'Picking things up and putting them down, taking them out of the rucksack, using the tools (the hoe, the watering can, the sickle…), fishing and looking after the animals (petting, brushing, carrying, milking) go at the speed you choose. When fishing, the wait until a fish bites is the same as always. When you talk with someone, the camera goes into and out of the talk and the villager turns to you faster; the text is unchanged. Otherwise the clock, the villagers and the animals are unchanged. ×1 is the original game\'s speed.' },
    setting: { key: 'faster_actions_percent', es: 'Velocidad de las acciones', en: 'Speed of the actions', min: 100, max: 500, step: 25, fallback: 150 } },
  { id: 'faster_walking', group: 'qol', es: 'Caminar más rápido', en: 'Faster walking',
    summary: { es: 'Tu personaje camina y corre más rápido.', en: 'Your character walks and runs faster.' },
    hint: { es: 'Tu personaje camina y corre a la velocidad que elijas. Mientras juegas, R o LB cambian entre esa velocidad y la normal (se cambian en Controles). Solo tu personaje: el reloj, los aldeanos y los animales van igual. ×1 es la velocidad del juego original.',
      en: 'Your character walks and runs at the speed you choose. While playing, R or LB switch between that speed and the normal one (change them in Controls). Only your character: the clock, the villagers and the animals are unchanged. ×1 is the original game\'s speed.' },
    setting: { key: 'faster_walking_percent', es: 'Velocidad al caminar', en: 'Walking speed', min: 100, max: 500, step: 25, fallback: 150 } },
  { id: 'free_camera', group: 'qol', es: 'Cámara libre', en: 'Free camera',
    setting: { key: 'free_camera_talk', yesNo: true, fallback: true,
      es: 'Al hablar, la cámara del juego', en: 'The game\'s camera in talks' },
    summary: { es: 'Gira la cámara con el stick derecho, como en los juegos de hoy.', en: 'Turn the camera with the right stick, as in today\'s games.' },
    hint: { es: 'Al aire libre, el stick derecho gira la cámara alrededor de tu personaje y la inclina; R3 (apretar el stick derecho) la regresa atrás de ti. Caminas con el stick izquierdo como siempre, hacia donde mira la cámara. Con teclado: J y L giran, I y K inclinan, U la regresa; estas teclas y botones se cambian en Controles. Dentro de los edificios, las minas y las escenas se queda la cámara del juego. Con el ajuste en Sí, al hablar con alguien la cámara se pone como en el juego original y al terminar vuelve a donde la tenías. En pruebas.',
      en: 'Outdoors, the right stick turns the camera around your character and tilts it; R3 (pressing the right stick) puts it back behind you. You walk with the left stick as always, towards where the camera looks. On the keyboard: J and L turn, I and K tilt, U puts it back; these keys and buttons are changed in Controls. In buildings, the mines and scenes the game\'s camera stays. With the setting on Yes, talking with someone puts the camera as in the original game, and it goes back to where you had it when the talk ends. Being tested.' } },
  // Only on an Android device with another display (state.secondScreen): the page lists it nowhere else.
  { id: 'second_screen_menu', group: 'qol', secondScreen: true, es: 'Segunda pantalla', en: 'Second screen',
    summary: { es: 'La mochila y el mapa en tu otra pantalla, con el dedo, mientras juegas.', en: 'The rucksack and the map on your other screen, by touch, while you play.' },
    hint: { es: 'El menú de la mochila del juego (Mochila, Granja, Trabajo, Amigos) y el mapa del juego se quedan abiertos en la otra pantalla de tu aparato (la de abajo, en la AYN Thor) mientras sigues caminando y jugando en la principal: el juego no se pausa. Se usa con el dedo. Toca las flechas junto al nombre de la página o desliza a los lados para cambiar de página (el mapa está a la izquierda de la Mochila), y los iconos de arriba a la derecha para las pestañas de Granja y Amigos. En la Mochila, toca un objeto para levantarlo y luego la casilla donde va, o arrástralo: a otra casilla, a la mano o a Tirar. Sostener lo pone en la mano de tu personaje, y Tirar pregunta antes; de una pila puedes tirar o mover solo una parte. En el mapa, toca un lugar para ver qué hay, arrastra para moverlo, y usa − y + para alejar y acercar. Mientras está abierto, los botones del menú y del mapa no abren nada en la pantalla principal. Durante pláticas, eventos y tiendas se pone gris, y vuelve cuando quedas libre, en la misma página. Por ahora solo con el disco de EE. UU. En pruebas.',
      en: 'The game\'s rucksack menu (Rucksack, Farm, Work, Friends) and the game\'s map stay open on your device\'s other screen (the lower one, on the AYN Thor) while you keep walking and playing on the main one: the game does not pause. It is used with a finger. Tap the arrows beside the page\'s name or swipe sideways to change pages (the map is left of the Rucksack), and the icons at the top right for the tabs of Farm and Friends. In the Rucksack, tap an item to take it up and then the cell it goes to, or drag it: to another cell, to the hand or to Throw Away. Hold puts it in your character\'s hand, and Throw Away asks first; of a stack you can throw away or move only a part. On the map, tap a place to see what is there, drag to move it, and use − and + to zoom out and in. While it is open, the menu and map buttons open nothing on the main screen. During talks, events and shops it turns grey, and comes back when you are free, on the same page. For now only with the US disc. Being tested.' } },
  // Not a change to the game: it turns on the save states' controller combinations (F10 > Save
  // states; runtime save_states.cpp). Only where the game has save states (state.saveStates).
  { id: 'save_state_buttons', group: 'qol', saveStates: true, es: 'Estados guardados con el control', en: 'Save states on the controller',
    summary: { es: 'Guarda y carga estados con una combinación del control.', en: 'Save and load states with a combination on the controller.' },
    hint: { es: 'Los estados guardados (F10 > Save states) guardan el juego entero tal como va, hasta que lo cierras. Con el teclado siempre se usan F5 (guardar), F7 (cargar) y F6 (cambiar de espacio). Con esto, también el control: mantén Back / Select / Create / − y presiona RB / R1 / R para guardar, LB / L1 / L para cargar o la cruceta a la derecha para cambiar de espacio. Mientras lo mantienes, el juego no recibe el control. Los botones y las teclas se cambian en Controles. Cargar un estado cuenta como truco para los logros (Casual).',
      en: 'Save states (F10 > Save states) keep the whole game as it is, until you close it. On the keyboard F5 (save), F7 (load) and F6 (change the slot) always work. With this, the controller too: hold Back / Select / Create / − and press RB / R1 / R to save, LB / L1 / L to load or the D-pad\'s right to change the slot. While you hold it, the game does not get the controller. The buttons and keys are changed in Controls. Loading a state counts as a cheat for achievements (Casual).' } },
  { id: 'cheat_infinite_stamina', group: 'cheats', es: 'Estamina infinita', en: 'Infinite stamina',
    summary: { es: 'Trabajar nunca te cansa.', en: 'Work never tires you.' },
    hint: { es: 'La barra de estamina siempre está llena: puedes trabajar todo el día sin cansarte ni desmayarte.',
      en: 'The stamina bar is always full: you can work all day without getting tired or fainting.' } },
  { id: 'cheat_infinite_money', group: 'cheats', es: 'Dinero infinito', en: 'Infinite money',
    summary: { es: 'Siempre tienes 999,999 G.', en: 'You always have 999,999 G.' },
    hint: { es: 'Tu dinero se queda en 999,999 G: lo que gastes vuelve enseguida. Si lo apagas, te quedas con lo que tengas en ese momento.',
      en: 'Your money stays at 999,999 G: what you spend comes straight back. If you turn it off, you keep what you have at that moment.' } },
  { id: 'cheat_infinite_lumber', group: 'cheats', es: 'Madera infinita', en: 'Infinite lumber',
    summary: { es: 'Siempre tienes 9,999 de madera.', en: 'You always have 9,999 lumber.' },
    hint: { es: 'La madera se queda en 9,999, lo más que deja el juego: lo que use el carpintero vuelve enseguida. Si lo apagas, te quedas con lo que tengas en ese momento.',
      en: 'The lumber stays at 9,999, the most the game allows: what the carpenter uses comes straight back. If you turn it off, you keep what you have at that moment.' } },
  { id: 'cheat_infinite_stone', group: 'cheats', es: 'Piedra infinita', en: 'Infinite material stone',
    summary: { es: 'Siempre tienes 9,999 de piedra.', en: 'You always have 9,999 material stone.' },
    hint: { es: 'La piedra se queda en 9,999, lo más que deja el juego: lo que use el carpintero vuelve enseguida. Si lo apagas, te quedas con lo que tengas en ese momento.',
      en: 'The material stone stays at 9,999, the most the game allows: what the carpenter uses comes straight back. If you turn it off, you keep what you have at that moment.' } },
  { id: 'cheat_infinite_feed', group: 'cheats', es: 'Alimento infinito', en: 'Infinite feed',
    summary: { es: 'Siempre tienes 9,999 de heno y de pienso.', en: 'You always have 9,999 fodder and bird feed.' },
    hint: { es: 'El heno y el pienso para las aves se quedan en 9,999, lo más que deja el juego: tus animales siempre tienen qué comer. Si lo apagas, te quedas con lo que tengas en ese momento.',
      en: 'The fodder and the bird feed stay at 9,999, the most the game allows: your animals always have something to eat. If you turn it off, you keep what you have at that moment.' } },
  { id: 'cheat_stop_time', group: 'cheats', es: 'Detener el tiempo', en: 'Stop time',
    summary: { es: 'El reloj no avanza.', en: 'The clock does not move.' },
    hint: { es: 'El reloj del juego se queda quieto mientras juegas. Dormir sí te lleva al día siguiente, y las escenas que adelantan la hora siguen haciéndolo.',
      en: 'The game\'s clock stands still while you play. Sleeping still takes you to the next day, and the scenes that move the time on still do.' } },
  { id: 'cheat_villager_affection', group: 'cheats', es: 'Cariño de los aldeanos más rápido', en: 'Faster villager affection',
    summary: { es: 'Los corazones de los aldeanos suben más rápido.', en: 'Villagers\' hearts go up faster.' },
    hint: { es: 'Cada vez que sube el cariño de un aldeano (al hablarle, con un regalo, en un evento), sube las veces que elijas. Lo que baja, baja igual que siempre. Cuenta a la Diosa, al Rey de la Cosecha, al Mago y a la Princesa Bruja.',
      en: 'Each time a villager\'s affection goes up (talking, a gift, an event), it goes up as many times as you choose. What lowers it lowers it as always. The Harvest Goddess, the Harvest King, the Wizard and the Witch Princess count too.' },
    setting: { key: 'cheat_villager_affection_times', es: 'Cuántas veces', en: 'How many times', choices: [2, 3, 4, 8, 16, 64], fallback: 2 } },
  { id: 'cheat_animal_affection', group: 'cheats', es: 'Cariño de los animales más rápido', en: 'Faster animal affection',
    summary: { es: 'Los corazones de los animales suben más rápido.', en: 'Animals\' hearts go up faster.' },
    hint: { es: 'Cada vez que sube el cariño de un animal de tu granja o de uno salvaje (al acariciarlo, cepillarlo, alimentarlo…), sube las veces que elijas. Lo que baja, baja igual que siempre.',
      en: 'Each time the affection of an animal on your farm or a wild one goes up (petting, brushing, feeding…), it goes up as many times as you choose. What lowers it lowers it as always.' },
    setting: { key: 'cheat_animal_affection_times', es: 'Cuántas veces', en: 'How many times', choices: [2, 3, 4, 8, 16, 64], fallback: 2 } },
  { id: 'cheat_breed_any', group: 'cheats', es: 'Criar sin límites', en: 'Breed without limits',
    summary: { es: 'Tus animales se pueden cruzar aunque el juego diga que no.', en: 'Your animals can be bred even when the game says no.' },
    hint: { es: 'Al pedir una cría para los animales de tu granja, el juego ya no se niega por casi ninguna de sus razones (deja una, igual que el código). En pruebas.',
      en: 'When you ask for a newborn for your farm animals, the game no longer refuses for almost any of its reasons (it keeps one, as the code does). Being tested.' } },
  { id: 'cheat_no_aging', group: 'cheats', es: 'Los animales no envejecen', en: 'Animals do not age',
    summary: { es: 'Los animales de la granja conservan su edad.', en: 'Farm animals keep their age.' },
    hint: { es: 'Cada día el juego suma edad a tus animales; con este truco se quedan como están. En pruebas.',
      en: 'Every day the game adds to your animals\' age; with this cheat they stay as they are. Being tested.' } },
  { id: 'cheat_grow_overnight', group: 'cheats', es: 'Los animales crecen en una noche', en: 'Animals grow up overnight',
    summary: { es: 'Una cría de la granja amanece ya grande.', en: 'A young farm animal wakes up grown up.' },
    hint: { es: 'Las crías de tu granja tardan días en crecer; con este truco, al día siguiente ya son adultas. En pruebas.',
      en: 'Young farm animals take days to grow up; with this cheat they are grown up the next day. Being tested.' } },
  { id: 'cheat_short_pregnancy', group: 'cheats', es: 'Embarazo más corto', en: 'Shorter pregnancy',
    summary: { es: 'Un animal embarazado da a luz en 3 días o menos.', en: 'A pregnant animal gives birth within 3 days.' },
    hint: { es: 'Un animal de tu granja que espera cría da a luz en 3 días o menos, en vez de esperar semanas: más fácil conseguir los otros colores. En pruebas.',
      en: 'A farm animal expecting a newborn gives birth within 3 days instead of weeks: the other colors are easier to get. Being tested.' } },
  { id: 'cheat_never_sleepy', group: 'cheats', es: 'Nunca con sueño', en: 'Never sleepy',
    summary: { es: 'Por tarde que sea, nunca te da sueño.', en: 'However late it gets, you never get sleepy.' },
    hint: { es: 'El juego cuenta las horas que llevas despierto y, de noche, te da sueño; con este truco esa cuenta se queda en cero.',
      en: 'The game counts the hours you have been awake and, late at night, makes you sleepy; with this cheat that count stays at zero.' } },
  { id: 'cheat_never_fatigued', group: 'cheats', es: 'Nunca agotado', en: 'Never fatigued',
    summary: { es: 'Acostarte sin energía no te deja agotado ni enfermo.', en: 'Going to bed worn out never leaves you fatigued or ill.' },
    hint: { es: 'Si te acuestas sin energía varias noches, el juego te deja agotado y luego enfermo (con la energía a un cuarto), aunque tengas la energía infinita. Con este truco esa cuenta se queda en cero.',
      en: 'If you go to bed worn out several nights, the game leaves you fatigued and then ill (with a quarter of your stamina), even with infinite stamina. With this cheat that count stays at zero.' } },
  { id: 'cheat_quick_tool_skill', group: 'cheats', es: 'Habilidad con herramientas más rápida', en: 'Quick tool skill',
    summary: { es: 'Las herramientas suben de nivel más rápido.', en: 'Tools level up faster.' },
    hint: { es: 'Cada uso de una herramienta que sube su habilidad (hoz, azada, hacha, martillo, regadera y caña) la sube las veces que elijas.',
      en: 'Each use of a tool that raises its skill (sickle, hoe, axe, hammer, watering can and fishing rod) raises it as many times as you choose.' },
    setting: { key: 'cheat_quick_tool_skill_times', es: 'Cuántas veces', en: 'How many times', choices: [2, 3, 4, 8, 16, 64], fallback: 2 } },
  { id: 'cheat_never_mad_livestock', group: 'cheats', es: 'Animales de la granja nunca enfadados', en: 'Farm animals never upset',
    summary: { es: 'Un animal de la granja nunca empieza el día de mal humor.', en: 'A farm animal never starts the day in a bad mood.' },
    hint: { es: 'Cada mañana el juego decide el humor de tus animales; si alguno fuera a empezar con el peor, empieza un paso por encima (uno enfermo sigue enfermo). En pruebas.',
      en: 'Each morning the game sets your animals\' mood; if one would start at the worst, it starts one step above (an ill one is still ill). Being tested.' } },
  { id: 'cheat_no_weeds', group: 'cheats', es: 'Sin malas hierbas', en: 'No weeds',
    summary: { es: 'Ya no salen malas hierbas en tus campos por la noche.', en: 'Weeds no longer sprout in your fields overnight.' },
    hint: { es: 'Cada noche el juego pone malas hierbas nuevas en parte de la tierra libre de los campos; con este truco no pone ninguna. Las que ya hay se quedan, y lo que deja una tormenta también. En pruebas.',
      en: 'Each night the game puts new weeds on part of the fields\' free ground; with this cheat it puts none. The ones already there stay, and so does what a storm leaves. Being tested.' } },
  { id: 'cheat_shining_crops', group: 'cheats', es: 'Las mejores cosechas', en: 'Best crops',
    summary: { es: 'Cada cosecha sale con la mejor calidad.', en: 'Every crop comes out at the best quality.' },
    hint: { es: 'El juego sortea la calidad de cada cosecha (la mitad sale normal); con este truco siempre sale la mejor. Las brillantes solo salen cuando el juego ya las permite en tu partida; hasta entonces salen un paso por debajo. En pruebas.',
      en: 'The game draws each crop\'s quality at random (half come out plain); with this cheat it always draws the best. Shining crops come only once the game allows them in your file; until then they come out one step below. Being tested.' } },
  { id: 'cheat_items_stay_99', group: 'cheats', es: 'Los montones se quedan en 99', en: 'Stacks stay at 99',
    summary: { es: 'Lo que tengas de dos en adelante en la mochila se queda en 99.', en: 'Anything you have two or more of in the rucksack stays at 99.' },
    hint: { es: 'Lo que tengas de dos en adelante en la mochila sube a 99 y se queda ahí aunque lo uses, lo vendas o lo envíes. Las herramientas y lo demás que no se amontona no cambia.',
      en: 'Anything you have two or more of in the rucksack goes up to 99 and stays there when you use, sell or ship it. Tools and the rest of what does not stack are left alone.' } },
];

// The tabs, in the order they are drawn. Mods and Cheats are the same kind of list: the cheats are
// mods too (lines of [mods] in Config.toml), shown apart so that playing with mods is not playing
// with cheats.
const TAB = { game: 0, options: 1, mods: 2, cheats: 3, controls: 4 };
const TAB_COUNT = 5;
const isModList = (tab) => tab === TAB.mods || tab === TAB.cheats;
// The mods each of those two tabs lists: the cheats group on Cheats, every other group on Mods
// (those marked notOnAndroid only on a PC, and secondScreen only where the device has another display).
const modsOfTab = (tab) => MODS.filter((m) => (m.group === 'cheats') === (tab === TAB.cheats) && !(ANDROID && m.notOnAndroid) &&
  !(m.saveStates && !state.saveStates) && !(m.secondScreen && !state.secondScreen));
const ROW_ANIMALS = [['elephant', 'giraffe', 'zebra', 'hippo'], ['cow', 'horse', 'sheep', 'chicken', 'duck', 'chick', 'lion', 'ostrich'], ['cow'], ['cow'], ['sheep', 'chicken', 'duck', 'zebra']];
const PARADE_BOTTOM = [{ n: 'horse', w: 48, h: 48 }, { n: 'cow', w: 46, h: 46, ml: -4 }, { n: 'sheep', w: 42, h: 42, ml: -4 }, { n: 'chicken', w: 36, h: 36, ml: -4, hop: true },
  { n: 'chick', w: 18, h: 18, ml: -2, hop: true }, { n: 'duck', w: 36, h: 36, hop: true }, { n: 'chick', w: 18, h: 18, ml: -2, hop: true }];

// ---------------------------------------------------------------------------------------------
// What the page knows. The program sends the game's part in a 'state' message.

const state = {
  lang: 'en',          // the launcher's own language; the game's is the 'language' option
  tab: 0, sel: 0, scroll: 0, toast: '',
  status: 'notPrepared', // 'ready' | 'notPrepared' | 'preparing' | 'failed'
  hasDisc: false, discId: '—', error: '',
  stage: 0, fraction: 0, // the preparation: which step (0 extract, 1 translate, 2 compile) and how far, 0..1
  options: { picture: 0, interpolation: 0, resolution: 0, antialiasing: 0, fullscreen: 0, api: 0, language: 0, fastForward: 0, showFps: 0, touchControls: 0, hdTextures: 0, saveTextures: 0, checkUpdates: 1, secondPlayer: 0, wiiRemotes: 0, wiiAutoPair: 1, wiiSensorBar: 0 },
  controllers: 0,        // how many controllers the system sees (the program counts them)
  pads: [],              // the names of the controllers the page itself sees (the Gamepad API)
  input: 'keys',         // what was used last to move around the page: 'keys' or 'pad'
  controls: { keyboard: true, keys: {}, pad: {}, fastForwardKey: 43, fastForwardButton: 'disabled' },
  capture: null,         // the button waiting for a key or a controller button: { action, until }
  mods: MODS, modsOn: {}, modSettings: {},
  packs: [],             // the HD texture packs installed: { name, on }
  packProgress: null,    // how far a texture pack being installed is unpacked (0 to 1), or null
  version: 'dev',
  // A newer version on GitHub: { version, status: 'available' | 'downloading' | 'failed', fraction, error }.
  // Not looked for when RecompLauncher started the launcher (it updates the game itself).
  update: null, recompLauncher: false,
  // After an update the program says which version's notes to show (whatsNewFor); the page reads
  // them from that version's release on GitHub and shows them once, as a window over the page,
  // until it is closed. whatsNew: { version, notes } or null.
  whatsNewFor: null, whatsNew: null,
};

let send = () => {};
const t = () => T[state.lang];

// ---------------------------------------------------------------------------------------------
// The animals. Each is drawn inside the page (not as a picture) so that its eyes can blink.

const drawings = {};
for (const [name, text] of Object.entries(window.ANIMALS || {})) {
  const box = /viewBox="0 0 ([0-9.]+) ([0-9.]+)"/.exec(text);
  let svg = text.slice(text.indexOf('<svg'));
  const shapes = {};
  svg.replace(/<g id="([^"]+)">([\s\S]*?)<\/g>/g, (all, id, inside) => { shapes[id] = inside; return all; });
  svg = svg.replace(/<use href="#([^"]+)"([^>]*)>\s*<\/use>/g, (all, id, attributes) => (shapes[id] ? '<g' + attributes + '>' + shapes[id] + '</g>' : all));
  // Each animal on the page gets its own ids, so that two of them do not share gradients.
  svg = svg.replace(/id="([^"]+)"/g, 'id="ap-@@-$1"').replace(/url\(#([^)]+)\)/g, 'url(#ap-@@-$1)').replace(/href="#([^"]+)"/g, 'href="#ap-@@-$1"');
  drawings[name] = { svg, ratio: box ? parseFloat(box[1]) / parseFloat(box[2]) : 1 };
}
let uid = 0;

function css(style) {
  return Object.entries(style).filter(([, v]) => v != null).map(([k, v]) =>
    k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + ':' + (typeof v === 'number' && !/opacity|flex/.test(k) ? v + 'px' : v)).join(';');
}

function animal(name, style) {
  const drawing = drawings[name];
  const { objectFit, ...box } = style;
  if (!drawing) return '<img class="drawing" src="animals/' + name + '.svg" alt="" style="' + css(style) + '">';
  if (box.width == null && box.height != null) box.width = box.height * drawing.ratio;
  let seed = 0;
  for (const c of name + uid) seed = (seed * 31 + c.charCodeAt(0)) % 997;
  const blink = 'apBlink ' + (7 + (seed % 50) / 10) + 's ease-in-out -' + (seed % 70) / 10 + 's infinite';
  const svg = drawing.svg.split('@@').join(name + (uid++))
    .replace('<svg ', '<svg width="100%" height="100%" style="display:block" preserveAspectRatio="' + (objectFit ? 'xMidYMin slice' : 'xMidYMid meet') + '" ');
  return '<div class="drawing" data-blink="' + blink + '" style="' + css(box) + '">' + svg + '</div>';
}

// The blinking: every eye (a group with class "e") closes now and then.
function blinkEyes(root) {
  root.querySelectorAll('[data-blink]').forEach((el) => {
    el.querySelectorAll('.e').forEach((g) => {
      g.style.transformBox = 'fill-box'; g.style.transformOrigin = 'center'; g.style.animation = el.dataset.blink;
    });
  });
}

// The animals come up from behind the edge one after another, and then hop (or sway, the tall ones).
function parade(list, flex) {
  return list.map((p, i) => {
    const breathe = (3.3 + (i * 0.47) % 1.4).toFixed(2), act = (6.5 + (i * 1.3) % 4.2).toFixed(2), lag = (-(i * 1.9) % 7).toFixed(2);
    const idle = p.sway ? 'apSway ' + (5.2 + i * 0.4) + 's ease-in-out ' + lag + 's infinite' : 'apBreathe ' + breathe + 's ease-in-out ' + lag + 's infinite';
    const action = p.sway ? 'none' : (p.hop ? 'apHopOnce ' : 'apShift ') + act + 's ease-in-out ' + lag + 's infinite';
    const place = flex ? { flex: 'none', marginLeft: p.ml || 0 } : { position: 'absolute', left: p.left, bottom: 0 };
    return '<div style="' + css({ ...place, animation: 'apRise .9s cubic-bezier(.3,.7,.3,1) ' + (0.35 + i * 0.13) + 's both' }) + '">' +
      '<div style="transform-origin:50% 100%;animation:' + action + '">' +
      animal(p.n, { width: p.w, height: p.h, animation: idle }) + '</div></div>';
  }).join('');
}

// ---------------------------------------------------------------------------------------------
// The rows of each tab. A row has a label, maybe a value, a hint for the message box, and what
// Enter (activate) and the arrows (change) do.

// A button's name in the messages: its section and its own ("Nunchuk: Z").
function actionName(a) { return t().sections[a.section] + ': ' + a[state.lang]; }

// One of OPTS as a row: the arrows (or Enter) go through its values.
function optionRow(o, note) {
  const w = t(), v = state.options[o.key], n = o.settings.length;
  const change = (step) => {
    const next = (v + step + n) % n;
    state.options[o.key] = next;
    send({ cmd: 'setOption', key: o.key, value: o.settings[next] });
    // The game only saves its textures while HD textures are on.
    const other = o.key === 'saveTextures' && next ? 'hdTextures' : o.key === 'hdTextures' && !next ? 'saveTextures' : null;
    if (other && state.options[other] !== next) {
      state.options[other] = next;
      send({ cmd: 'setOption', key: other, value: !!next });
    }
  };
  const value = o.flag ? (v ? (o.yesNo ? w.yes : w.on) : (o.yesNo ? w.no : w.off)) : o.values[state.lang][v];
  const text = (ANDROID && o.hintAndroid ? o.hintAndroid : o.hint)[state.lang], hint = Array.isArray(text) ? text[v] : text;
  return { label: o[state.lang], hint: hint + (o.noNote ? '' : note), arrows: true, value,
    tone: o.flag ? (v ? 'on' : 'off') : 'value', change, activate: () => change(1) };
}

function rows() {
  const w = t(), st = state.status;
  if (state.tab === TAB.game && ANDROID) {
    // Nothing to prepare on Android: with the disc there the game plays; without it, Play asks
    // for it (SetupActivity) and then plays.
    const a = w.android, ready = st === 'ready';
    return [{ play: true, value: 'OK', label: ready ? w.play : a.chooseDisc, hint: ready ? a.playHint : a.noDiscHint,
        activate: () => { if (ready) state.toast = w.opening; send({ cmd: 'play' }); } },
      ...(state.hasDisc ? [{ label: w.changeDisc, value: state.discId || '—', tone: 'value', hint: a.changeDiscHint, activate: () => send({ cmd: 'chooseDisc' }) }] : []),
      { label: w.uiLanguage, value: LANGUAGE.values.en[state.options.language], tone: 'value', arrows: true, hint: w.uiLanguageHint,
        change: (step) => setLanguage(state.options.language + step), activate: () => setLanguage(state.options.language + 1) },
      { label: w.exit, value: a.back, tone: 'key', hint: a.exitHint, activate: () => send({ cmd: 'exit' }) }];
  }
  if (state.tab === TAB.game) {
    const play = { play: true, value: 'Enter' };
    if (st === 'preparing') {
      const i = state.stage;
      Object.assign(play, { label: w.preparing, value: Math.floor(overall() * 100) + '%', progress: overall(), hint: w.step(i + 1) + w.stageLong[i] });
    } else if (st === 'ready') {
      Object.assign(play, { label: w.play, hint: w.playHint, activate: () => { state.toast = w.opening; send({ cmd: 'play' }); } });
    } else {
      const hint = !state.hasDisc ? w.noDiscHint : st === 'failed' ? state.error : w.prepareHint;
      Object.assign(play, { label: st === 'failed' ? w.tryAgain : w.prepare, hint, activate: () => send({ cmd: 'prepare' }) });
    }
    // A newer version on GitHub comes first, as the main choice; playing this one stays right under it.
    if (state.update && st !== 'preparing') {
      const u = state.update, downloading = u.status === 'downloading';
      const update = { update: true, label: downloading ? w.updating : u.finish ? w.finishUpdate : w.updateTo(u.version),
        value: downloading ? Math.floor((u.fraction || 0) * 100) + '%' : 'Enter', progress: downloading ? u.fraction || 0 : null,
        hint: downloading ? w.updatingHint : u.status === 'failed' ? w.updateFailed(u.error) : u.finish ? w.finishHint(u.version) : w.updateHint(u.version),
        activate: () => { if (downloading) return; u.status = 'downloading'; u.fraction = 0; send({ cmd: 'update', version: u.version }); } };
      if (st === 'ready') play.label = w.playThis(bareVersion());
      return [update, play,
        { label: w.changeDisc, value: state.discId || '—', tone: 'value', hint: w.changeDiscHint, activate: () => { if (st !== 'preparing') send({ cmd: 'chooseDisc' }); } },
        { label: w.uiLanguage, value: LANGUAGE.values.en[state.options.language], tone: 'value', arrows: true, hint: w.uiLanguageHint,
          change: (step) => setLanguage(state.options.language + step), activate: () => setLanguage(state.options.language + 1) },
        { label: w.openLog, hint: w.openLogHint, activate: () => send({ cmd: 'openLog' }) },
        { label: w.exit, value: 'Esc', tone: 'key', hint: w.exitHint, activate: escape }];
    }
    return [play,
      { label: w.changeDisc, value: state.discId || '—', tone: 'value', hint: w.changeDiscHint, activate: () => { if (st !== 'preparing') send({ cmd: 'chooseDisc' }); } },
      { label: w.uiLanguage, value: LANGUAGE.values.en[state.options.language], tone: 'value', arrows: true, hint: w.uiLanguageHint,
        change: (step) => setLanguage(state.options.language + step), activate: () => setLanguage(state.options.language + 1) },
      { label: w.openLog, hint: w.openLogHint, activate: () => send({ cmd: 'openLog' }) },
      { label: st === 'preparing' ? w.cancel : w.exit, value: 'Esc', tone: 'key', hint: w.exitHint, activate: escape }];
  }
  if (state.tab === TAB.options) {
    // The HD textures together at the end: the two options, installing a pack, each pack installed
    // (Enter or the arrows turn it on and off) and the two folders.
    const packRow = (p) => {
      const toggle = () => {
        p.on = !p.on;
        send({ cmd: 'setPack', name: p.name, value: p.on });
        // A pack turned on shows only with HD textures on.
        if (p.on && !state.options.hdTextures) { state.options.hdTextures = 1; send({ cmd: 'setOption', key: 'hdTextures', value: true }); }
      };
      return { label: p.name, value: p.on ? w.on : w.off, tone: p.on ? 'on' : 'off', arrows: true, hint: ANDROID ? w.android.packHint : w.packHint,
        change: toggle, activate: toggle };
    };
    const note = ' ' + (ANDROID ? w.android.optionsNote : w.optionsNote);
    return [...OPTS.filter((o) => o.key !== 'language' && !o.controls && !o.textures && onThisSystem(o)).map((o) => optionRow(o, note)),
      { section: w.hdSection },
      ...OPTS.filter((o) => o.textures && onThisSystem(o)).map((o) => optionRow(o, '')),
      state.packProgress != null
        ? { label: w.installingPack, value: Math.floor(state.packProgress * 100) + '%', progress: state.packProgress,
            hint: w.installingPackHint, activate: () => {} }
        : { label: w.installPack, value: ANDROID ? 'OK' : 'Enter', tone: 'key', hint: ANDROID ? w.android.installPackHint : w.installPackHint,
            activate: () => send({ cmd: 'installPack' }) },
      // A pack made for this game, on its author's page.
      { label: w.pack4k, value: ANDROID ? 'OK' : 'Enter', tone: 'key', hint: w.pack4kHint, activate: () => send({ cmd: 'openPage', name: 'pack4k' }) },
      ...state.packs.map(packRow),
      // An app's folder cannot be opened on Android.
      ...(ANDROID ? [] : [
        { label: w.openHdTextures, hint: w.openHdTexturesHint, activate: () => send({ cmd: 'openFolder', name: 'hd' }) },
        { label: w.openSavedTextures, hint: w.openSavedTexturesHint, activate: () => send({ cmd: 'openFolder', name: 'saved' }) }])];
  }
  if (state.tab === TAB.controls) {
    // In sections: General, then the Wii Remote's and the Nunchuk's buttons (each with its key and
    // its controller button, in two columns), the extras, the free camera's while its mod is on, and
    // the real Wii Remotes' settings.
    // The Android app shows the controller's column alone: no keyboard, fast-forward or real Wii Remotes.
    const c = state.controls, text = ANDROID ? { ...w, ...w.android } : w;
    const toggleKeyboard = () => { c.keyboard = !c.keyboard; send({ cmd: 'setKeyboard', value: c.keyboard }); };
    const optionsUnder = (section) => OPTS.filter((o) => o.controls === section).map((o) => optionRow(o, ''));
    const list = [{ section: w.sections.general },
      ...(ANDROID ? [] : [{ label: w.useKeyboard, value: c.keyboard ? w.yes : w.no, tone: c.keyboard ? 'on' : 'off', arrows: true, hint: w.keyboardHint,
        change: toggleKeyboard, activate: toggleKeyboard }]),
      // Only while a controller is connected: it already plays with the default buttons, and this
      // changes them one after the other.
      ...(controllerNames().length ? [{ label: w.setupPad, value: w.setupPadStart, tone: 'key', hint: text.setupPadHint, activate: startPadSetup }] : []),
      ...optionsUnder('general'),
      { label: w.reset, value: ANDROID ? 'OK' : 'Enter', tone: 'key', hint: text.resetHint, activate: () => { send({ cmd: 'resetControls' }); state.toast = w.resetDone; } }];
    let section = '';
    for (const a of ACTIONS) {
      if (a.mod && !state.modsOn[a.mod]) continue;
      if (a.saveState && !state.saveStates) continue;
      if (ANDROID && (a.keyOnly || a.id === 'fastForward')) continue;
      if (a.section !== section) { section = a.section; list.push({ section: w.sections[section], columns: true }); }
      const name = actionName(a), waiting = state.capture && state.capture.action === a;
      const own = c.modControls || { keys: {}, pad: {} }, kept = a.mod || a.saveState;
      // The save states' controller buttons do nothing until their mod is on.
      const padOff = a.saveState && !state.modsOn.save_state_buttons;
      const key = kept ? own.keys[a.id] : a.id === 'fastForward' ? c.fastForwardKey : c.keys[a.id];
      const pad = a.keyOnly || padOff ? null : kept ? own.pad[a.id] : a.id === 'fastForward' ? c.fastForwardButton : c.pad[a.id];
      let hint = a.id === 'fastForward' ? w.fastForwardHint + ' ' + w.bindHint(name) : text.bindHint(name);
      if (a.keyOnly) hint += ' ' + w.bindKeyOnly;
      if (a.home) hint += ' ' + w.homeNote;
      if (a.mod) hint += ' ' + (a.mod === 'free_camera' ? w.cameraNote : w.walkToggleNote);
      if (a.saveState) hint = (a.padOnly ? w.saveStateHoldNote : text.bindHint(name) + ' ' + w.saveStateNote) + (padOff ? ' ' + w.saveStatePadOffHint : '');
      const off = () => { state.toast = w.saveStatePadOffHint; render(); };
      list.push({ label: a[state.lang], hint, binding: true, waiting, action: a,
        keyText: a.padOnly ? null : keyLabel(key),
        padText: a.keyOnly || padOff ? null : pad === 'disabled' || pad == null ? w.none : padLabel(pad),
        padMuted: padOff ? w.saveStatePadOff : null,
        activate: () => ((a.padOnly || ANDROID) && padOff ? off() : startCapture(a, padOff ? 'keys' : a.padOnly || ANDROID ? 'pad' : undefined)) });
    }
    return ANDROID ? list : [...list, { section: w.sections.real, note: w.realNote }, ...optionsUnder('real')];
  }
  if (isModList(state.tab)) {
    // Each group's mods together (on Cheats, only the cheats). Enter turns the chosen one on or off; the arrows change its
    // setting, or turn it on and off when it has none.
    return modsInOrder().map((m) => {
      const on = !!state.modsOn[m.id];
      const toggle = () => {
        state.modsOn[m.id] = !on;
        send({ cmd: 'setMod', name: m.id, value: !on });
        // Turned on with its bar empty (never moved, or left at ×1): it starts at ×1.5. A speed
        // someone chose before stays as they left it.
        if (!on && m.setting && !m.setting.yesNo && !m.setting.choices && !(Number(state.modSettings[m.setting.key]) > m.setting.min)) {
          state.modSettings[m.setting.key] = m.setting.fallback;
          send({ cmd: 'setModSetting', name: m.setting.key, value: m.setting.fallback });
        }
      };
      const change = m.setting ? (step) => changeModSetting(m, step) : toggle;
      return { mod: m, label: m[state.lang], hint: w.modKeys(m.setting) + ' ' + w.modNext, change, activate: toggle };
    });
  }
  return [];
}

// The preparation as one number: extracting is the first 45%, translating the next 10%.
function overall() {
  const starts = [0, 0.45, 0.55], sizes = [0.45, 0.10, 0.45];
  return starts[state.stage] + sizes[state.stage] * state.fraction;
}

function count() { return rows().length; }
// Section headings are not rows to choose: moving goes past them.
const choosable = (r) => r && !r.section;
function firstChoosable() { const list = rows(); const i = list.findIndex(choosable); return i < 0 ? 0 : i; }
function move(step) {
  const list = rows(), n = list.length;
  if (!n) return;
  let i = state.sel;
  for (let k = 0; k < n; ++k) { i = (i + step + n) % n; if (choosable(list[i])) break; }
  // Going past the last row back to the first (or the other way) also shows the headings there.
  if (step > 0 && i < state.sel) state.scroll = 0;
  state.sel = i; state.toast = '';
  render();
  showChosenRow();
}
function setTab(i) { state.tab = (i + TAB_COUNT) % TAB_COUNT; state.scroll = 0; state.toast = ''; state.sel = firstChoosable(); render(); }
function escape() {
  if (state.status === 'preparing') send({ cmd: 'cancel' });
  else send({ cmd: 'exit' });
}

// ---------------------------------------------------------------------------------------------
// Drawing the page.

const $ = (id) => document.getElementById(id);
const TONES = { on: '#2f7d12', off: '#a08a4a', value: '#4a2c12', warning: '#c25a00' };
const glow = (chosen) => chosen ? '<div style="position:absolute;left:0;top:0;right:0;bottom:0;border-radius:6px;background:#ffec94;animation:apPulse 1.2s ease-in-out infinite"></div>' : '';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The new version, as the Game tab's first and biggest row: what it is, from which version to which,
// and how far the download is.
function updateRow(r, i, chosen) {
  const w = t(), u = state.update;
  const hero = animal('lion', { width: 94, height: 94, animation: chosen ? 'apJoy .55s ease-out, apBreathe 3.6s ease-in-out .55s infinite' : 'apBreathe 3.6s ease-in-out infinite' });
  const badge = u.status === 'downloading' || u.finish ? '' : '<span style="margin-left:auto;padding:3px 14px;border-radius:14px;background:#d2401a;color:#fff8d8;font:800 22px/1.2 \'Baloo 2\',sans-serif;letter-spacing:.06em;animation:apHopOnce 2.6s ease-in-out infinite">' + esc(w.updateNew) + '</span>';
  return '<div data-row="' + i + '" style="position:relative;flex:none;height:124px;border-radius:6px;background:#bfe36a;display:flex;align-items:center;cursor:pointer">' + glow(chosen) +
    (r.progress != null ? '<div style="position:absolute;left:0;top:0;bottom:0;border-radius:6px 0 0 6px;background:rgba(255,255,255,.45);width:' + (r.progress * 100) + '%"></div>' : '') +
    '<span style="position:relative;flex:none;width:44px;align-self:stretch;border-radius:6px 0 0 6px;background:#7cc22e;display:grid;place-items:center;font:800 24px/1 \'Baloo 2\',sans-serif;color:#fff8d8">★</span>' +
    '<div style="position:relative;flex:none;margin-left:12px;width:100px;height:100px;box-sizing:border-box;border-radius:6px;border:2px solid #5a9a1c;background:linear-gradient(#fff3b0 0 66%,#a8d830 66%);overflow:hidden;display:grid;place-items:end center">' + hero + '</div>' +
    '<div style="position:relative;flex:1;min-width:0;margin:0 22px 0 20px;display:flex;flex-direction:column;gap:10px">' +
      '<div style="display:flex;align-items:center;gap:14px;padding-bottom:4px;border-bottom:2px solid rgba(255,255,255,.7)">' +
        '<span style="font-size:42px;line-height:46px;letter-spacing:.04em;white-space:nowrap;color:' + (chosen ? '#d2401a' : '#4a2c12') + '">' + esc(r.label) + '</span>' + badge + '</div>' +
      '<div style="display:flex;align-items:center;gap:10px;padding-bottom:5px;border-bottom:2px solid rgba(255,255,255,.7)">' +
        '<span style="font:800 24px/1 \'Baloo 2\',sans-serif;letter-spacing:.06em;color:#3f6d12;white-space:nowrap">' + esc(u.finish ? w.finishLine(u.version) : w.updateLine(bareVersion(), u.version)) + '</span>' +
        '<span style="flex:none;margin-left:auto;min-width:58px;box-sizing:border-box;text-align:center;padding:2px 12px;border-radius:8px;background:#5e3712;color:#fff3d0;font-size:19px;letter-spacing:.05em">' + esc(r.value) + '</span>' +
      '</div></div></div>';
}

function playRow(r, i, chosen) {
  const w = t(), st = state.status;
  const done = st === 'ready' ? 3 : st === 'preparing' ? state.stage : 0;
  // The preparation's three steps; the Android app has none.
  const tokens = ANDROID ? '' : w.stages.map((name, k) => {
    const lit = k < done, active = st === 'preparing' && k === done;
    return '<div style="display:flex;align-items:center;gap:6px"><span style="width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font:800 16px/1 \'Baloo 2\',sans-serif;background:' +
      (lit ? '#5cab1f' : active ? '#f59a1c' : 'rgba(150,110,10,.3)') + ';color:' + (lit || active ? '#fff' : 'rgba(255,255,255,.85)') + '">' + (lit ? '✓' : k + 1) +
      '</span><span style="font-size:19px;letter-spacing:.05em;color:#6a4a1a">' + name + '</span></div>';
  }).join('');
  const dot = { ready: '#5cc93a', notPrepared: '#ffd84a', preparing: '#f59a1c', failed: '#e2452b' }[st];
  const statusText = { ready: w.ready, notPrepared: ANDROID ? w.android.noDisc : w.notPrepared, preparing: w.preparingS, failed: w.failed }[st];
  const hero = animal('elephant', { width: 94, height: 94, animation: chosen ? 'apJoy .55s ease-out, apBreathe 3.6s ease-in-out .55s infinite' : 'apBreathe 3.6s ease-in-out infinite' });
  return '<div data-row="' + i + '" style="position:relative;flex:none;height:124px;border-radius:6px;background:#f1d250;display:flex;align-items:center;cursor:pointer">' + glow(chosen) +
    (r.progress != null ? '<div style="position:absolute;left:0;top:0;bottom:0;border-radius:6px 0 0 6px;background:rgba(255,255,255,.34);width:' + (r.progress * 100) + '%"></div>' : '') +
    '<span style="position:relative;flex:none;width:44px;align-self:stretch;border-radius:6px 0 0 6px;background:#d6ac28;display:grid;place-items:center;font:800 24px/1 \'Baloo 2\',sans-serif;color:#fff8d8">▶</span>' +
    '<div style="position:relative;flex:none;margin-left:12px;width:100px;height:100px;box-sizing:border-box;border-radius:6px;border:2px solid #b9982e;background:linear-gradient(#cdeaf7 0 66%,#a8d830 66%);overflow:hidden;display:grid;place-items:end center">' + hero + '</div>' +
    '<div style="position:relative;flex:1;min-width:0;margin:0 22px 0 20px;display:flex;flex-direction:column;gap:10px">' +
      '<div style="display:flex;align-items:baseline;gap:14px;padding-bottom:4px;border-bottom:2px solid rgba(255,255,255,.7)">' +
        '<span style="font-size:42px;line-height:46px;letter-spacing:.04em;white-space:nowrap;color:' + (chosen ? '#d2401a' : '#4a2c12') + '">' + esc(r.label) + '</span>' +
        '<span style="margin-left:auto;font-size:21px;letter-spacing:.08em;color:#8a6a2a">' + w.disc + '</span>' +
        '<span style="font:800 28px/1 \'Baloo 2\',sans-serif;letter-spacing:.06em;color:#4a2c12">' + esc(state.discId || '—') + '</span></div>' +
      '<div style="display:flex;align-items:center;gap:10px;padding-bottom:5px;border-bottom:2px solid rgba(255,255,255,.7)">' +
        '<span style="flex:none;width:18px;height:18px;box-sizing:border-box;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 2px #8a6a2a;background:' + dot + '"></span>' +
        '<span style="font-size:23px;letter-spacing:.06em;color:#4a2c12;white-space:nowrap">' + statusText + '</span>' +
        '<div style="margin-left:auto;display:flex;align-items:center;gap:16px">' + tokens + '</div>' +
        '<span style="flex:none;margin-left:14px;min-width:58px;box-sizing:border-box;text-align:center;padding:2px 12px;border-radius:8px;background:#5e3712;color:#fff3d0;font-size:19px;letter-spacing:.05em">' + esc(r.value) + '</span>' +
      '</div></div></div>';
}

function normalRow(r, i, chosen) {
  const pet = ROW_ANIMALS[state.tab][i % ROW_ANIMALS[state.tab].length];
  const value = r.html ? r.html : !r.value ? '' : r.tone === 'key'
    ? '<span style="min-width:58px;box-sizing:border-box;text-align:center;padding:2px 12px;border-radius:8px;background:#5e3712;color:#fff3d0;font:700 19px/1.3 Dosis,sans-serif;letter-spacing:.05em">' + esc(r.value) + '</span>'
    : '<span style="font:700 24px/1.2 Dosis,sans-serif;letter-spacing:.05em;white-space:nowrap;color:' + (TONES[r.tone] || '#4a2c12') + '">' + esc(r.value) + '</span>';
  const arrow = (dir, sign) => '<span data-step="' + sign + '" style="width:18px;text-align:center;cursor:pointer">' + (chosen && r.arrows ? dir : '') + '</span>';
  return '<div data-row="' + i + '" style="position:relative;flex:none;height:56px;border-radius:6px;background:#f1d250;display:flex;align-items:center;cursor:pointer">' + glow(chosen) +
    // A row with something going on (a texture pack unpacking) fills as a bar, like Prepare's.
    (r.progress != null ? '<div style="position:absolute;left:0;top:0;bottom:0;border-radius:6px 0 0 6px;background:rgba(255,255,255,.34);width:' + (r.progress * 100) + '%"></div>' : '') +
    '<span style="position:relative;flex:none;width:56px;align-self:stretch;border-radius:6px 0 0 6px;background:#d6ac28;display:grid;place-items:end center;overflow:hidden">' +
      animal(pet, { width: 48, height: 51, objectFit: 'cover', animation: chosen ? 'apJoy .55s ease-out' : 'none' }) + '</span>' +
    '<span style="position:relative;margin-left:18px;font-size:27px;letter-spacing:.05em;white-space:nowrap;color:' + (chosen ? '#d2401a' : '#4a2c12') + '">' + esc(r.label) + '</span>' +
    '<span style="position:relative;flex:1;align-self:flex-end;margin:0 14px 13px;border-bottom:2px solid rgba(255,255,255,.7)"></span>' +
    '<div style="position:relative;flex:none;margin-right:16px;display:flex;align-items:center;gap:10px;font:800 18px/1 \'Baloo 2\',sans-serif;color:#f08a2c">' +
      arrow('◀', -1) + value + arrow('▶', 1) + '</div></div>';
}

// ---------------------------------------------------------------------------------------------
// The Controls tab: a bar with what is connected on top, and the list in sections. The buttons'
// rows have two columns, the key and the controller button, named in each section's heading.

const CELL = 210;  // the width of each column
function controllerNames() {
  // The names the page sees (once a controller has been touched, the browser tells its name), or
  // the program's count.
  const names = state.pads.map((id) => id.replace(/\s*\(.*\)\s*$/, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || id);
  return names.length ? names : state.controllers > 0 ? [t().padSeen] : [];
}
function deviceBar() {
  const w = t(), names = controllerNames(), c = state.controls;
  const card = (title, value, color, wide) =>
    '<div style="flex:' + (wide ? '1 1 0' : 'none') + ';min-width:0;height:46px;box-sizing:border-box;border-radius:12px;background:#fffbe2;border:2px solid #dcc06a;display:flex;align-items:center;gap:9px;padding:0 14px">' +
      '<span style="flex:none;width:14px;height:14px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 2px rgba(90,60,20,.35);background:' + color + '"></span>' +
      '<span style="flex:none;font-size:19px;letter-spacing:.04em;color:#8a6a2a">' + title + '</span>' +
      '<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:800 19px/1.2 \'Baloo 2\',sans-serif;color:#4a2c12">' + esc(value) +
        '</span></div>';
  const real = state.options.wiiRemotes;
  return '<div class="abs" style="left:62px;top:122px;width:1124px;display:flex;gap:10px">' +
    card(w.colPad, names.length ? names.join(', ') : w.padNone, names.length ? '#5cc93a' : '#f59a1c', true) + (ANDROID ? '' :
    card(w.colKeys, c.keyboard ? w.keyboardOn : w.keyboardOff, c.keyboard ? '#5cc93a' : '#bba870') +
    card(w.mouse, w.mouseValue, '#5cc93a') +
    card(w.realRemote, real ? w.realOn : w.realOff, real ? '#5cc93a' : '#bba870')) + '</div>';
}

function controlsRow(r, i, chosen) {
  const w = t();
  if (r.section) {
    const columns = r.columns ? (ANDROID ? '' : '<span style="width:' + CELL + 'px;text-align:center">' + w.colKeys + '</span>') + '<span style="width:' + CELL + 'px;text-align:center">' + w.colPad + '</span>' : '';
    return '<div style="flex:none;height:30px;margin-top:' + (i ? 8 : 0) + 'px;display:flex;align-items:flex-end;gap:16px;padding:0 20px 3px 14px;border-bottom:3px solid #e2c65a;font-size:19px;letter-spacing:.08em;color:#7a5418">' +
      '<span style="flex:1">' + esc(r.section) + '</span>' +
      (r.note ? '<span style="font:700 15px Dosis,sans-serif;letter-spacing:.02em;color:#a07a3a">' + esc(r.note) + '</span>' : '') + columns + '</div>';
  }
  const label = '<span style="position:relative;flex:1;min-width:0;margin-left:22px;font-size:25px;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:' + (chosen ? '#d2401a' : '#4a2c12') + '">' + esc(r.label) + '</span>';
  let right;
  if (r.binding) {
    const only = state.capture && state.capture.only;
    const cell = (text, muted, kind) => '<span' + (muted ? '' : ' data-cell="' + kind + '"') + ' style="position:relative;width:' + CELL + 'px;display:grid;place-items:center">' + (r.waiting && (!only || only === kind)
      ? '<span style="font:800 18px \'Baloo 2\',sans-serif;color:#d2401a">' + w.pressNow + '</span>'
      : muted ? '<span style="font-size:18px;letter-spacing:.04em;color:#a08a4a">' + esc(text) + '</span>'
      : '<span style="min-width:140px;max-width:' + (CELL - 10) + 'px;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;padding:1px 12px;border-radius:9px;background:#fff;border:2px solid #5e3712;box-shadow:0 2px 0 #5e3712;font:800 18px/1.4 \'Baloo 2\',sans-serif;color:#5e3712">' + esc(text) + '</span>') + '</span>';
    right = '<div style="position:relative;flex:none;display:flex;gap:16px;margin-right:20px">' + (ANDROID ? '' : cell(r.keyText == null ? '—' : r.keyText, r.keyText == null, 'keys')) + cell(r.padText == null ? r.padMuted || w.leftStick : r.padText, r.padText == null, 'pad') + '</div>';
  } else {
    const value = r.tone === 'key'
      ? '<span style="min-width:58px;box-sizing:border-box;text-align:center;padding:2px 12px;border-radius:8px;background:#5e3712;color:#fff3d0;font:700 19px/1.3 Dosis,sans-serif;letter-spacing:.05em">' + esc(r.value) + '</span>'
      : '<span style="font:700 24px/1.2 Dosis,sans-serif;letter-spacing:.05em;white-space:nowrap;color:' + (TONES[r.tone] || '#4a2c12') + '">' + esc(r.value) + '</span>';
    const arrow = (dir, sign) => '<span data-step="' + sign + '" style="width:18px;text-align:center;cursor:pointer">' + (r.arrows ? dir : '') + '</span>';
    right = '<div style="position:relative;flex:none;width:' + (ANDROID ? CELL : 2 * CELL + 16) + 'px;margin-right:20px;display:flex;align-items:center;justify-content:center;gap:12px;font:800 18px/1 \'Baloo 2\',sans-serif;color:' + (chosen ? '#f08a2c' : '#d8b860') + '">' +
      arrow('◀', -1) + value + arrow('▶', 1) + '</div>';
  }
  return '<div data-row="' + i + '" style="position:relative;flex:none;height:48px;border-radius:6px;background:#f1d250;display:flex;align-items:center;cursor:pointer">' + glow(chosen) + label + right + '</div>';
}

// ---------------------------------------------------------------------------------------------
// The Mods tab: the mods in a column on the left, each a card with its switch, and the chosen one
// told in full on the right, with its setting at the bottom.

function modsInOrder() {
  const order = Object.keys(MOD_GROUPS);
  return modsOfTab(state.tab).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

function modSetting(m) {
  if (m.setting.yesNo) {
    const v = state.modSettings[m.setting.key];
    return v === true || v === false ? v : m.setting.fallback;
  }
  const v = Number(state.modSettings[m.setting.key]);
  if (m.setting.choices) return m.setting.choices.includes(v) ? v : m.setting.fallback;
  return Number.isFinite(v) && v >= m.setting.min && v <= m.setting.max ? v : m.setting.fallback;
}

// A speed kept as a percentage, shown as a multiple: 125 is ×1.25, 150 is ×1.5, 200 is ×2.
function speedText(percent) {
  return '×' + String(Math.round(percent) / 100);
}

function changeModSetting(m, step) {
  if (m.setting.yesNo) {  // either arrow flips it
    const next = !modSetting(m);
    state.modSettings[m.setting.key] = next;
    send({ cmd: 'setModSetting', name: m.setting.key, value: next });
    return;
  }
  const choices = m.setting.choices;
  const next = choices ? choices[Math.max(0, Math.min(choices.length - 1, choices.indexOf(modSetting(m)) + step))]
    : Math.max(m.setting.min, Math.min(m.setting.max, modSetting(m) + step * m.setting.step));
  state.modSettings[m.setting.key] = next;
  send({ cmd: 'setModSetting', name: m.setting.key, value: next });
}

function modSwitch(on, i) {
  return '<span data-toggle="' + i + '" style="position:relative;flex:none;width:54px;height:30px;box-sizing:border-box;border-radius:15px;cursor:pointer;' +
    'background:' + (on ? '#5aae22' : '#c9b26a') + ';border:3px solid #fff;box-shadow:0 2px 0 rgba(74,44,18,.3)">' +
    '<span style="position:absolute;top:2px;left:' + (on ? 26 : 2) + 'px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 0 rgba(74,44,18,.35);transition:left .12s"></span></span>';
}

function modCard(r, i, chosen) {
  const m = r.mod, on = !!state.modsOn[m.id];
  return '<div data-row="' + i + '" style="position:relative;flex:none;height:66px;border-radius:8px;background:#f1d250;display:flex;align-items:center;gap:14px;padding:0 14px;cursor:pointer">' + glow(chosen) +
    '<span style="position:relative;display:flex">' + modSwitch(on, i) + '</span>' +
    '<span style="position:relative;display:flex;flex-direction:column;min-width:0">' +
      '<span style="font-size:23px;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:' + (chosen ? '#d2401a' : '#4a2c12') + '">' + esc(m[state.lang]) + '</span>' +
      '<span style="font:700 15px/1.25 Dosis,sans-serif;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#8a6a2a">' + esc(m.summary[state.lang]) + '</span>' +
    '</span></div>';
}

function modDetails(r, i) {
  const w = t(), m = r.mod, on = !!state.modsOn[m.id];
  const chip = '<span style="flex:none;padding:3px 14px;border-radius:14px;font:800 17px/1.3 \'Baloo 2\',sans-serif;letter-spacing:.04em;' +
    (on ? 'background:#5aae22;color:#fff' : 'background:#e6d79a;color:#7a6224') + '">' + (on ? w.on : w.off) + '</span>';
  let setting = '<div style="font:700 17px/1.3 Dosis,sans-serif;letter-spacing:.05em;color:#a08a4a">' + esc(m.group === 'cheats' ? w.cheatNoSettings : w.modNoSettings) + '</div>';
  if (m.setting && m.setting.yesNo) {
    const v = modSetting(m);
    const arrow = (dir, sign) => '<span data-step="' + sign + '" style="flex:none;width:26px;text-align:center;cursor:pointer;font:800 20px/1 \'Baloo 2\',sans-serif;color:#f08a2c">' + dir + '</span>';
    setting = '<div style="display:flex;align-items:center;gap:10px">' +
      '<span style="flex:1;min-width:0;font:700 19px/1.2 Dosis,sans-serif;letter-spacing:.05em;color:#4a2c12">' + esc(m.setting[state.lang]) + '</span>' +
      arrow('◀', -1) +
      '<span style="flex:none;min-width:70px;box-sizing:border-box;text-align:center;padding:2px 10px;border-radius:10px;background:' + (v ? '#5aae22' : '#fff') + ';border:2px solid #5e3712;box-shadow:0 2px 0 #5e3712;font:800 19px/1.3 \'Baloo 2\',sans-serif;color:' + (v ? '#fff' : '#5e3712') + '">' + (v ? w.yes : w.no) + '</span>' +
      arrow('▶', 1) +
    '</div>';
  } else if (m.setting) {
    const v = modSetting(m), choices = m.setting.choices;
    const share = choices ? choices.indexOf(v) / (choices.length - 1) : (v - m.setting.min) / (m.setting.max - m.setting.min);
    const arrow = (dir, sign) => '<span data-step="' + sign + '" style="flex:none;width:26px;text-align:center;cursor:pointer;font:800 20px/1 \'Baloo 2\',sans-serif;color:#f08a2c">' + dir + '</span>';
    setting = '<div style="display:flex;align-items:center;gap:10px">' +
      '<span style="flex:none;font:700 19px/1.2 Dosis,sans-serif;letter-spacing:.05em;color:#4a2c12;white-space:nowrap">' + esc(m.setting[state.lang]) + '</span>' +
      arrow('◀', -1) +
      '<span style="position:relative;flex:1;height:16px;box-sizing:border-box;border-radius:8px;background:#efe2a0;border:2px solid #b9982e;overflow:hidden">' +
        '<span style="position:absolute;left:0;top:0;bottom:0;width:' + (share * 100).toFixed(1) + '%;background:linear-gradient(#a8d830,#5aae22)"></span></span>' +
      arrow('▶', 1) +
      '<span style="flex:none;min-width:70px;box-sizing:border-box;text-align:center;padding:2px 10px;border-radius:10px;background:#fff;border:2px solid #5e3712;box-shadow:0 2px 0 #5e3712;font:800 19px/1.3 \'Baloo 2\',sans-serif;color:#5e3712">' + (choices ? '×' + v : speedText(v)) + '</span>' +
    '</div>';
  }
  return '<div data-row="' + i + '" class="abs" style="left:640px;top:122px;width:540px;height:340px;box-sizing:border-box;border-radius:12px;background:#fffbe2;border:3px solid #dff29a;box-shadow:inset 0 0 0 2px #f1d250;padding:16px 20px;display:flex;flex-direction:column;gap:12px">' +
    '<div style="display:flex;align-items:center;gap:12px">' +
      '<span style="flex:1;min-width:0;font-size:27px;letter-spacing:.04em;color:#4a2c12;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(m[state.lang]) + '</span>' + chip + '</div>' +
    '<div style="flex:1;overflow:hidden;font:600 19px/1.4 Dosis,sans-serif;letter-spacing:.03em;color:#5e3712;text-wrap:pretty">' + esc(m.hint[state.lang]) + '</div>' +
    setting +
    // On every cheat, where the panel for amounts and items is (it changes the game you are
    // playing, so it is only in the game's F10 menu).
    (m.group === 'cheats' ? '<div style="flex:none;padding-top:8px;border-top:2px dashed #e6d79a;font:700 15px/1.3 Dosis,sans-serif;letter-spacing:.03em;color:#3f7d14">' + esc(w.setAmountsNote) + '</div>' : '') +
    '</div>';
}

function renderMods(list, sel) {
  const groups = modsInOrder();
  let cards = '';
  list.forEach((r, i) => {
    if (state.tab === TAB.mods && (i === 0 || groups[i - 1].group !== r.mod.group)) {
      cards += '<div style="flex:none;padding:4px 4px 0 6px;font:800 21px/1.2 \'Baloo 2\',sans-serif;letter-spacing:.06em;color:#3f7d14">' + esc(MOD_GROUPS[r.mod.group][state.lang]) + '</div>';
    }
    cards += modCard(r, i, i === sel);
  });
  return '<div class="abs wheel" style="left:56px;top:116px;width:572px;height:352px;overflow:hidden">' +
    '<div id="list" style="display:flex;flex-direction:column;gap:6px;padding:6px;box-sizing:content-box;width:560px">' + cards + '</div></div>' +
    (list[sel] ? modDetails(list[sel], sel) : '');
}

// The "What's new" window now on the page (its version and language), or ''.
let shownWhatsNew = '';
// A WebView that was never updated, like the one some Android 10 devices still have (Chrome 74), leaves
// the gaps of a grid but not those of a flex box, and the things in a row stick together. There, each
// thing gets the gap as a margin.
const FLEX_GAPS = (() => {
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;display:flex;flex-direction:column;row-gap:1px';
  box.append(document.createElement('div'), document.createElement('div'));
  document.body.append(box);
  const works = box.scrollHeight === 1;
  box.remove();
  return works;
})();

function gapsAsMargins() {
  for (const box of document.querySelectorAll('[style*="gap:"]')) {
    const style = getComputedStyle(box), column = style.flexDirection === 'column';
    if (!style.display.includes('flex')) continue;
    const side = column ? 'marginTop' : 'marginLeft', gap = parseFloat(column ? style.rowGap : style.columnGap);
    let first = true;
    for (const item of box.childNodes) {
      if (item.nodeType === Node.TEXT_NODE && item.data.trim()) first = false;
      if (item.nodeType !== Node.ELEMENT_NODE) continue;
      const own = getComputedStyle(item);
      if (own.display === 'none' || own.position === 'absolute') continue;
      if (!first && !item.dataset.spaced && item.style[side] !== 'auto') {
        item.style[side] = parseFloat(own[side]) + gap + 'px';
        item.dataset.spaced = 'yes';
      }
      first = false;
    }
  }
}

function render() {
  uid = 0;
  const w = t(), tab = state.tab, list = rows();
  let sel = Math.min(state.sel, Math.max(0, list.length - 1));
  if (list[sel] && !choosable(list[sel])) sel = state.sel = Math.max(0, list.findIndex((r, i) => i > sel && choosable(r)));

  $('subtitle').textContent = ANDROID ? w.android.subtitle : w.subtitle;
  const hint = (key, text, id, round) => '<div' + (id ? ' id="' + id + '"' : '') + ' style="display:flex;align-items:center;gap:8px' + (id ? ';cursor:pointer' : '') + '"><span class="key"' + (round ? ' style="border-radius:14px"' : '') + '>' + key + '</span><span>' + text + '</span></div>';
  // On Android: touch (a finger chooses, the arrows change, Back leaves) or a controller, without F10.
  $('hints').innerHTML = ANDROID
    ? (state.input === 'pad'
      ? hint('✚', w.hintMove) + hint('A', w.hintOk, null, true) + hint('B', w.hintBack, null, true) + hint('LB RB', w.hintTabs)
      : hint('☝', w.android.hintTap) + hint('◀ ▶', w.android.hintChange) + hint(w.android.back, w.android.hintExit))
    : state.input === 'pad'
    ? hint('✚', w.hintMove) + hint('A', w.hintOk, null, true) + hint('B', w.hintBack, null, true) + hint('LB RB', w.hintTabs) + hint('F10', w.f10)
    : hint('▲▼', w.hintMove) + hint('◀▶', w.hintChange) + hint('Enter', 'OK', null, true) +
      hint('Esc', state.status === 'preparing' ? w.cancel : w.exit, 'esc') + hint('F10', w.f10);
  $('versionLabel').textContent = w.version;
  $('version').textContent = state.version;
  for (const [id, code] of [['langEs', 'es'], ['langEn', 'en']]) {
    $(id).style.background = state.lang === code ? '#fff3a0' : 'transparent';
    $(id).style.color = state.lang === code ? '#5e3712' : '#e9cf9c';
  }

  // Tabs.
  // Tabs: each with its name; the chosen one joins the board. L and R (or Q and E, or the
  // controller's LB and RB) go to the one beside it.
  const step = (dir, text) => '<div data-tabstep="' + dir + '" style="margin:0 ' + (dir < 0 ? '2px' : '0') + ' 18px ' + (dir > 0 ? '2px' : '0') + ';height:28px;padding:0 8px;border-radius:8px;background:#fff;border:2px solid #5e3712;box-shadow:0 2px 0 #5e3712;display:grid;place-items:center;font:800 14px/1 \'Baloo 2\',sans-serif;color:#5e3712;cursor:pointer;white-space:nowrap">' + text + '</div>';
  const padKeys = state.input === 'pad';
  $('tabs').innerHTML = step(-1, padKeys ? '◀ LB' : ANDROID ? '◀' : '◀ Q') +
    w.tabs.slice(0, TAB_COUNT).map((name, i) => i === tab
      ? '<div style="height:60px;box-sizing:border-box;padding:0 18px 6px;border-radius:18px 18px 0 0;background:#a8d830;border:4px solid #3f7d14;border-bottom:none;display:grid;place-items:center;font-size:23px;letter-spacing:.05em;color:#234a08;white-space:nowrap">' + name + '</div>'
      : '<div class="tabcircle" data-tab="' + i + '" style="height:40px;margin-bottom:10px;box-sizing:border-box;padding:0 13px;border-radius:20px;background:#fff6d6;border:3px solid #fff;box-shadow:0 3px 0 rgba(74,44,18,.28);display:grid;place-items:center;font-size:19px;letter-spacing:.04em;color:#7a4a1a;cursor:pointer;white-space:nowrap">' + name + '</div>').join('') +
    step(1, padKeys ? 'RB ▶' : ANDROID ? '▶' : 'E ▶');

  const shown = modsOfTab(tab), onCount = shown.filter((m) => state.modsOn[m.id]).length;
  $('panelTitle').textContent = isModList(tab) ? w.modsOn(onCount, shown.length) : w.panel[tab];
  $('tabAnimal').innerHTML = animal(['lion', 'elephant', 'hippo', 'zebra', 'giraffe'][tab], { width: 66, height: 66, objectFit: 'cover', marginTop: 4 });


  // The list (or the mods).
  let html = '';
  if (list.length && isModList(tab)) {
    html += renderMods(list, sel);
  } else if (list.length) {
    const top = tab === TAB.controls ? CONTROLS_LIST_TOP : LIST_TOP;
    if (tab === TAB.controls) html += deviceBar();
    html += '<div class="abs wheel" style="left:56px;top:' + top + 'px;width:1136px;height:' + visible() + 'px;overflow:hidden">' +
      '<div id="list" style="display:flex;flex-direction:column;gap:6px;padding:6px;box-sizing:content-box;width:1124px">' +
      list.map((r, i) => (r.update ? updateRow(r, i, i === sel) : r.play ? playRow(r, i, i === sel) : tab === TAB.controls || r.section ? controlsRow(r, i, i === sel) : normalRow(r, i, i === sel))).join('') + '</div></div>';
  }
  if (!list.length) {
    html += '<div class="abs" style="left:62px;top:122px;width:1124px;height:340px;box-sizing:border-box;border-radius:6px;border:3px dashed #c9a83a;display:grid;place-items:center;font-size:25px;letter-spacing:.06em;color:#8a6a2a">' + (tab === TAB.cheats ? w.noCheats : w.noMods) + '</div>';
  }
  $('content').innerHTML = html;
  // Built only when it opens (or the language changes): built again on every render, it would rise
  // in again each time, as if it opened twice.
  const whatsNewKey = state.whatsNew ? state.whatsNew.version + '|' + state.lang : '';
  if (whatsNewKey !== shownWhatsNew) { shownWhatsNew = whatsNewKey; $('whatsNew').innerHTML = whatsNewKey ? whatsNewWindow() : ''; }
  $('whatsNew').style.display = state.whatsNew ? 'block' : 'none';
  if (!FLEX_GAPS) gapsAsMargins();
  applyScroll(false);
  blinkEyes($('stage'));

  // The message box: what just happened, or what the chosen row does.
  let message = state.toast;
  if (state.capture) {
    const c = state.capture, name = actionName(c.action), w = ANDROID ? { ...t(), ...t().android } : t();
    message = c.setup ? w.setupStep(name, c.setup.at + 1, c.setup.list.length)
      : c.only === 'pad' || c.action.padOnly ? w.capturePad(name) : c.only === 'keys' || c.action.keyOnly ? w.captureKeys(name) : w.capture(name);
  }
  if (!message && !list.length) message = (tab === TAB.cheats ? w.noCheats : w.noMods);
  if (!message && list[sel]) message = list[sel].hint || '';
  $('message').textContent = message;
  $('message').style.fontSize = message.length > 105 ? '22px' : '27px';
}

// ---------------------------------------------------------------------------------------------
// Mouse and keys.

// A finger dragged on the list scrolls it; the tap the drag ends with chooses nothing.
let touchY = null, touchMoved = false, dragged = false;
$('stage').addEventListener('touchstart', (e) => {
  touchY = e.target.closest('.wheel') ? e.touches[0].clientY : null;
  touchMoved = dragged = false;
}, { passive: true });
$('stage').addEventListener('touchmove', (e) => {
  if (touchY == null) return;
  const y = e.touches[0].clientY, scale = $('stage').getBoundingClientRect().height / 752;
  if (!touchMoved && Math.abs(y - touchY) < 8) return;
  touchMoved = true;
  e.preventDefault();
  state.scroll -= (y - touchY) / scale;
  touchY = y;
  applyScroll(false);
}, { passive: false });
$('stage').addEventListener('touchend', () => { dragged = touchMoved; touchY = null; }, { passive: true });
$('stage').addEventListener('click', (e) => {
  if (dragged) { dragged = false; return; }
  if (state.capture) { endCapture(); return; }
  if (e.target.closest('#esc')) return escape();
  const stepEl = e.target.closest('[data-step]');
  const rowEl = e.target.closest('[data-row]');
  const tabEl = e.target.closest('[data-tab]');
  const tabStep = e.target.closest('[data-tabstep]');
  if (tabEl) return setTab(Number(tabEl.dataset.tab));
  if (tabStep) return setTab(state.tab + Number(tabStep.dataset.tabstep));
  const toggleEl = e.target.closest('[data-toggle]');
  if (isModList(state.tab) && rowEl) {
    const i = Number(rowEl.dataset.row), r = rows()[i];
    state.sel = i; state.toast = '';
    if (toggleEl && r) r.activate();
    else if (stepEl && r && r.mod.setting) changeModSetting(r.mod, Number(stepEl.dataset.step));
    render();
    return;
  }
  if (rowEl) {
    const i = Number(rowEl.dataset.row), r = rows()[i];
    state.sel = i;
    const cellEl = e.target.closest('[data-cell]');
    if (cellEl && r && r.action) { startCapture(r.action, cellEl.dataset.cell); return; }
    if (stepEl && r && r.change) r.change(Number(stepEl.dataset.step));
    else if (r && r.activate) r.activate();
    render();
  }
});
$('stage').addEventListener('mousemove', (e) => {
  const rowEl = e.target.closest('[data-row]');
  if (rowEl && Number(rowEl.dataset.row) !== state.sel) { state.sel = Number(rowEl.dataset.row); state.toast = ''; render(); }
});
$('stage').addEventListener('wheel', (e) => { if (e.target.closest('.wheel')) { e.preventDefault(); scrollBy(e.deltaY); } }, { passive: false });
// The scroll bar, like any other: the handle's size is how much of the list shows, dragging it
// or the mouse wheel moves the list smoothly, a click on the bar jumps there, the arrows step.
// The height of the list's window: on Controls the bar with the devices takes its top.
const LIST_TOP = 116, CONTROLS_LIST_TOP = 182, LIST_BOTTOM = 468;
function visible() { return LIST_BOTTOM - (state.tab === TAB.controls ? CONTROLS_LIST_TOP : LIST_TOP); }
const TRACK = 300;       // the inside of the bar
function listHeight() { const list = $('list'); return list ? list.offsetHeight : 0; }
function maxScroll() { return Math.max(0, listHeight() - visible()); }
function handleSize() { const total = listHeight(); return total > visible() ? Math.max(28, TRACK * visible() / total) : TRACK; }

function applyScroll(smooth) {
  state.scroll = Math.max(0, Math.min(state.scroll, maxScroll()));
  const list = $('list');
  if (list) {
    list.style.transition = smooth ? 'transform .14s ease-out' : 'none';
    list.style.transform = 'translateY(' + (-state.scroll) + 'px)';
  }
  const size = handleSize(), room = TRACK - size;
  $('handle').style.height = size + 'px';
  $('handle').style.top = (1 + (maxScroll() ? room * state.scroll / maxScroll() : 0)) + 'px';
  $('handle').style.opacity = maxScroll() ? 1 : 0.45;
}

function scrollBy(pixels) { state.scroll += pixels; applyScroll(true); }

// After the keys change the chosen row, bring it into view.
function showChosenRow() {
  const row = document.querySelector('[data-row="' + state.sel + '"]');
  if (!row) return;
  // A section's first row brings its heading into view with it.
  const above = row.previousElementSibling, heading = above && !above.hasAttribute('data-row') ? above : null;
  const top = (heading || row).offsetTop - 6, bottom = row.offsetTop + row.offsetHeight + 6;
  if (top < state.scroll) state.scroll = top;
  else if (bottom > state.scroll + visible()) state.scroll = bottom - visible();
  applyScroll(true);
}

$('scrollUp').addEventListener('click', () => scrollBy(-62));
$('scrollDown').addEventListener('click', () => scrollBy(62));
$('track').addEventListener('mousedown', (e) => {
  e.preventDefault();
  const bar = $('track').getBoundingClientRect();
  const scale = bar.height / 304;  // the page is scaled to the window
  const size = handleSize(), room = TRACK - size;
  if (!room) return;
  const handle = $('handle').getBoundingClientRect();
  // A click outside the handle first centres the handle there; then it follows the mouse.
  if (e.clientY < handle.top || e.clientY > handle.bottom) {
    const y = (e.clientY - bar.top) / scale - size / 2;
    state.scroll = Math.max(0, Math.min(room, y)) / room * maxScroll();
    applyScroll(true);
  }
  const startY = e.clientY, startScroll = state.scroll;
  const follow = (m) => {
    state.scroll = startScroll + (m.clientY - startY) / scale * maxScroll() / room;
    applyScroll(false);
  };
  const stop = () => { window.removeEventListener('mousemove', follow); window.removeEventListener('mouseup', stop); };
  window.addEventListener('mousemove', follow);
  window.addEventListener('mouseup', stop);
});
$('close').addEventListener('click', () => send({ cmd: 'exit' }));
$('whatsNew').addEventListener('click', (e) => { if (e.target.closest('#whatsNewClose')) closeWhatsNew(); });
$('minimize').addEventListener('click', () => send({ cmd: 'minimize' }));
$('titlebar').addEventListener('mousedown', (e) => { if (!e.target.closest('.titlebutton')) send({ cmd: 'drag' }); });

// A disc image dropped on the page. On Windows the page takes the drop and sends the file to the
// program with a message, and the program reads its path and prepares it (host/launcher.cpp). Left
// to WebView2, a dropped .rvz or .iso became a download. A WebView2 too old to send files keeps the
// old way: it opens the dropped file and the program catches that. In a browser (Linux, macOS) the
// page cannot know where the file is, so it only says to choose it.
// Un disco soltado en la página: en Windows se manda al programa, que lo prepara.
const canSendFiles = !!(window.chrome && window.chrome.webview && window.chrome.webview.postMessageWithAdditionalObjects);
const oldWebView = !canSendFiles && !!(window.chrome && window.chrome.webview);
document.addEventListener('dragover', (e) => {
  if (oldWebView) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
});
document.addEventListener('drop', (e) => {
  if (oldWebView) return;
  e.preventDefault();
  const files = e.dataTransfer ? e.dataTransfer.files : null;
  if (!files || files.length === 0) return;
  if (canSendFiles) window.chrome.webview.postMessageWithAdditionalObjects({ cmd: 'droppedDisc' }, files);
  else if (!ANDROID) receive({ type: 'toast', key: 'dropInBrowser' });
});
// One language for both: the game's (Config.toml [console] language, six of them) and the
// launcher's, which has Spanish and English and shows the others in English.
const LANGUAGE = OPTS.find((o) => o.key === 'language');
function launcherLanguage() { return LANGUAGE.settings[state.options.language] === 'spanish' ? 'es' : 'en'; }
function setLanguage(index) {
  const n = LANGUAGE.settings.length;
  state.options.language = (index + n) % n;
  send({ cmd: 'setOption', key: 'language', value: LANGUAGE.settings[state.options.language] });
  state.lang = launcherLanguage();
  send({ cmd: 'setUiLanguage', value: state.lang });
  state.toast = '';
  render();
}
$('langEs').addEventListener('click', () => setLanguage(LANGUAGE.settings.indexOf('spanish')));
$('langEn').addEventListener('click', () => setLanguage(LANGUAGE.settings.indexOf('english')));

// What the keys and the controller do on the page: 'up', 'down', 'left', 'right', 'ok', 'back'
// (the controller's B: back to the Game tab), 'prev' and 'next' (the tab beside).
function press(what) {
  if (state.whatsNew) {
    // The list scrolls with the arrows; Enter (A) or Esc (B) closes it.
    if (what === 'up' || what === 'down') { const list = $('whatsNewList'); if (list) list.scrollTop += what === 'up' ? -60 : 60; }
    else if (what === 'ok' || what === 'back') closeWhatsNew();
    return;
  }
  if (what === 'prev' || what === 'next') return setTab(state.tab + (what === 'prev' ? -1 : 1));
  if (what === 'up' || what === 'down') return move(what === 'up' ? -1 : 1);
  if (what === 'back') { if (state.tab !== TAB.game) setTab(TAB.game); return; }
  const r = rows()[state.sel];
  if (!r) return;
  const step = what === 'right' ? 1 : what === 'left' ? -1 : 0;
  if (step && r.change) { r.change(step); render(); }
  if (what === 'ok' && r.activate) { r.activate(); render(); }
}
function usedInput(kind) { if (state.input !== kind) { state.input = kind; render(); } }

window.addEventListener('keydown', (e) => {
  if (state.capture) { e.preventDefault(); if (!e.repeat) captureKey(e.code); return; }
  usedInput('keys');
  const k = e.key;
  if (k === 'Escape') return state.whatsNew ? closeWhatsNew() : escape();
  const what = { q: 'prev', Q: 'prev', e: 'next', E: 'next', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok' }[k];
  if (!what) return;
  if (k.startsWith('Arrow')) e.preventDefault();
  press(what);
});

// The controller moves around the page too: the D-pad or the left stick choose and change, A is
// OK, B goes back, LB and RB change the tab. Held, a direction repeats. Nothing happens while a
// control waits for its new button, and a button still held from then does nothing until let go.
const PAD_ACTIONS = { dpad_up: 'up', left_stick_up: 'up', dpad_down: 'down', left_stick_down: 'down', dpad_left: 'left', left_stick_left: 'left',
  dpad_right: 'right', left_stick_right: 'right', south: 'ok', east: 'back', left_shoulder: 'prev', right_shoulder: 'next' };
const REPEATS = new Set(['up', 'down', 'left', 'right']);
let padHeld = new Map();  // what is held now -> when it fires next (ms)
function readPads() {
  const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
  const ids = pads.map((p) => p.id);
  if (ids.join('|') !== state.pads.join('|')) { state.pads = ids; render(); }
  const now = performance.now(), held = new Set();
  for (const name of pressedNow(0.55)) if (PAD_ACTIONS[name]) held.add(PAD_ACTIONS[name]);
  const next = new Map();
  for (const what of held) {
    const due = padHeld.get(what);
    if (state.capture) { next.set(what, Infinity); continue; }
    if (due === undefined) {
      usedInput('pad');
      press(what);
      next.set(what, REPEATS.has(what) ? now + 380 : Infinity);
    } else if (now >= due) {
      press(what);
      next.set(what, now + 110);
    } else next.set(what, due);
  }
  padHeld = next;
  requestAnimationFrame(readPads);
}
if (!ANDROID) requestAnimationFrame(readPads);

// ---------------------------------------------------------------------------------------------
// Changing a control: Enter on a button's row waits up to ten seconds for a key or a controller
// button. Keys come from the keyboard events; controller buttons are read with the Gamepad API.

// The controller buttons held now; a stick direction counts past "reach" (0..1) of the way.
function pressedNow(reach) {
  const held = new Set();
  for (const pad of (navigator.getGamepads ? navigator.getGamepads() : [])) {
    if (!pad) continue;
    pad.buttons.forEach((b, i) => { if (b.pressed && PAD_BUTTONS[i]) held.add(PAD_BUTTONS[i]); });
    PAD_AXES.forEach((names, i) => {
      const v = pad.axes[i] || 0;
      if (v < -reach) held.add(names[0]);
      if (v > reach) held.add(names[1]);
    });
  }
  return held;
}

// "only" is 'keys' or 'pad' when one column's box was clicked (or in the walk-through); "setup"
// is the walk-through's place: { list, at }.
function startCapture(action, only, setup) {
  state.capture = { action, only, setup, until: Date.now() + 10000, held: pressedNow(0.3) };
  state.toast = '';
  // The row being asked for is chosen and brought into view.
  const row = rows().findIndex((r) => r.action === action);
  if (row >= 0) state.sel = row;
  render();
  if (row >= 0) showChosenRow();
  const watch = () => {
    const capture = state.capture;
    if (!capture || capture.action !== action) return;
    if (Date.now() > capture.until) return capture.setup ? nextSetupStep(capture.setup) : endCapture();
    if (!action.keyOnly && capture.only !== 'keys') {
      // A button that was not already held when the wait began; a stick has to go most of the way.
      for (const name of pressedNow(0.6)) if (!capture.held.has(name)) return bindPad(action, name);
      const resting = pressedNow(0.3);
      for (const name of capture.held) if (!resting.has(name)) capture.held.delete(name);
    }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
}

function endCapture() { state.capture = null; render(); }

// The controller walk-through: every Wii Remote and Nunchuk button a controller can have (not the
// Nunchuk stick, which is the left stick), one after the other, controller buttons only.
function startPadSetup() {
  const list = ACTIONS.filter((a) => !a.keyOnly && !a.mod && !a.saveState && a.id !== 'fastForward');
  startCapture(list[0], 'pad', { list, at: 0 });
}
function nextSetupStep(setup) {
  const at = setup.at + 1;
  if (at >= setup.list.length) { state.capture = null; state.toast = t().setupDone; render(); return; }
  startCapture(setup.list[at], 'pad', { list: setup.list, at });
}

function captureKey(code) {
  const action = state.capture.action, w = t();
  if (code === 'Escape') return endCapture();
  if (state.capture.only === 'pad' || action.padOnly) return;
  if (code === 'F10') { state.toast = w.reserved; state.capture = null; return render(); }
  const number = code === 'Delete' ? -1 : KEY_NUMBER[code];
  if (number == null) return;
  if (action.mod || action.saveState) modControls().keys[action.id] = number;
  else if (action.id === 'fastForward') state.controls.fastForwardKey = number;
  else { state.controls.keys[action.id] = number; state.controls.keyboard = true; }
  send({ cmd: 'setKey', action: action.id, scancode: number });
  endCapture();
}

// The mods' own keys and buttons in the page's state (filled by the program's "controls").
function modControls() {
  if (!state.controls.modControls) state.controls.modControls = { keys: {}, pad: {} };
  return state.controls.modControls;
}

function bindPad(action, name) {
  if (action.mod || action.saveState) modControls().pad[action.id] = name;
  else if (action.id === 'fastForward') state.controls.fastForwardButton = name;
  else state.controls.pad[action.id] = name;
  send({ cmd: 'setPad', action: action.id, value: name });
  const setup = state.capture && state.capture.setup;
  if (setup) nextSetupStep(setup);
  else endCapture();
}

// The page is drawn at 1280 x 752 and scaled to fill the window, in its middle when the window has
// another shape (a phone's screen is wider). The window's size is read from the document and not from
// innerWidth: on Android that one grows to hold whatever is drawn, so on a screen narrower than 1280
// it says 1280 and the page came out too big and cut off (an AYN Thor's upper screen).
function fit() {
  const width = document.documentElement.clientWidth, height = document.documentElement.clientHeight;
  if (!width || !height) return;  // not on screen yet: the observer below calls again
  const scale = Math.min(width / 1280, height / 752);
  const left = Math.max(0, (width - 1280 * scale) / 2), top = Math.max(0, (height - 752 * scale) / 2);
  $('stage').style.transform = 'translate(' + left + 'px,' + top + 'px) scale(' + scale + ')';
}
new ResizeObserver(fit).observe(document.documentElement);

// ---------------------------------------------------------------------------------------------
// Messages from the program.

function receive(message) {
  const w = t();
  if (message.type === 'state') {
    for (const key of ['status', 'hasDisc', 'discId', 'error', 'controllers', 'version', 'controls', 'recompLauncher', 'whatsNewFor', 'saveStates', 'secondScreen']) if (key in message) state[key] = message[key];
    // A handheld's own controller is there from the start: its buttons show before the first press.
    if (ANDROID && message.controllers > 0) state.input = 'pad';
    // The program older than its page: an update put the new version in place but the program
    // (another program still had it open; update.ps1 of v0.3.0 and before gave up after 5 seconds).
    // It says its own version since v0.3.1. The Game tab's update row downloads this version again.
    const program = message.launcherVersion;
    if (!ANDROID && !state.recompLauncher && !state.update && isVersion(bareVersion()) &&
        (program === undefined || (isVersion(program) && program !== bareVersion())))
      state.update = { version: bareVersion(), finish: true, status: 'available', fraction: 0, error: '' };
    if (message.mods) state.modsOn = message.mods;
    if (message.modSettings) state.modSettings = message.modSettings;
    if (message.packs) state.packs = message.packs;

    if (message.system) useApiChoices(message.system);
    if (message.options) {
      for (const o of OPTS) {
        const i = o.settings.findIndex((s) => s === message.options[o.key]);
        state.options[o.key] = i < 0 ? 0 : i;
      }
      state.lang = launcherLanguage();
    }
  } else if (message.type === 'packProgress') {
    state.packProgress = message.fraction < 0 ? null : message.fraction;
  } else if (message.type === 'progress') {
    state.status = 'preparing'; state.stage = message.stage; state.fraction = message.fraction; state.toast = '';
  } else if (message.type === 'finished') {
    state.status = message.ok ? 'ready' : message.cancelled ? 'notPrepared' : 'failed';
    state.error = message.error || '';
    state.toast = message.ok ? w.prepared : message.cancelled ? w.cancelled : '';
    state.tab = 0; state.sel = 0;
  } else if (message.type === 'toast') {
    state.toast = message.key ? (ANDROID && w.android[message.key]) || w[message.key] : message.text;
  } else if (message.type === 'update' && state.update) {
    state.update.status = message.error ? 'failed' : 'downloading';
    state.update.fraction = message.fraction || 0;
    state.update.error = message.error || '';
  }
  render();
  if (message.type === 'state') { lookForUpdate(); lookForNotes(); }
}

// ---------------------------------------------------------------------------------------------
// New versions: once, when the launcher opens, the page asks GitHub for the newest release (the
// public list, the same one the Releases page shows) and offers it in Game when it is newer than
// this one. The program does the rest: it downloads this system's package, and after the launcher
// closes puts it over this folder and opens the launcher again.

const RELEASES = 'https://api.github.com/repos/RodoLy/HarvestMoonAnimalParadeRecomp/releases/';
const isVersion = (text) => /^\d+(\.\d+)+$/.test(text);
let lookedForNotes = false;

// This version's notes, once, after an update: the text of its release on GitHub. Without internet
// they show the next time the launcher opens with it.
function lookForNotes() {
  const version = state.whatsNewFor;
  if (ANDROID || lookedForNotes || !version || !isVersion(version) || !state.options.checkUpdates) return;
  lookedForNotes = true;
  fetch(RELEASES + 'tags/v' + version, { headers: { Accept: 'application/vnd.github+json' } })
    .then((answer) => (answer.ok ? answer.json() : null))
    .then((release) => {
      if (release && release.body && newsItems(release.body, 'en').length) { state.whatsNew = { version, notes: release.body }; render(); }
    })
    .catch(() => {});
}

// The "What's new" list of the release notes (docs/releases/vX.md, the release's text): the English
// part's bullets under "### What's new", or the Spanish part's under "Qué hay de nuevo".
function newsItems(notes, lang) {
  const spanish = notes.indexOf('### Español');
  const part = lang === 'es' && spanish >= 0 ? notes.slice(spanish) : notes.slice(0, spanish >= 0 ? spanish : undefined);
  const lines = part.split(/\r?\n/);
  const start = lines.findIndex((line) => /^(###\s*What's new|Qué hay de nuevo)/i.test(line.trim()));
  const items = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\s*-\s+/.test(line)) items.push(line.replace(/^\s*-\s+/, ''));
    else if (items.length && /^\s{2,}\S/.test(line)) items[items.length - 1] += ' ' + line.trim();
    else if (items.length && line.trim()) break;
  }
  return start < 0 ? [] : items;
}

// The little Markdown the notes use: **bold**, `code` and [links](...) (shown as their text).
function inlineMarkdown(text) {
  return esc(text).replace(/\*\*(.+?)\*\*/g, '<b style="color:#d2401a">$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>')
    .replace(/`(.+?)`/g, '<span style="font-family:monospace">$1</span>').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
}

function whatsNewWindow() {
  const w = t(), items = newsItems(state.whatsNew.notes || '', state.lang);
  const pets = ['cow', 'sheep', 'chicken', 'duck', 'chick'];
  return '<div class="abs" style="left:0;top:0;right:0;bottom:0;background:rgba(58,31,8,.55)"></div>' +
    '<div class="abs" style="left:190px;top:70px;width:900px;height:560px;box-sizing:border-box;border-radius:22px;background:#a8d830;border:5px solid #3f7d14;box-shadow:0 10px 0 rgba(58,31,8,.35);padding:12px;animation:apRise .5s cubic-bezier(.3,.7,.3,1) both">' +
      '<div style="width:100%;height:100%;box-sizing:border-box;border-radius:14px;background:#fbf8d2;border:3px solid #dff29a;display:flex;flex-direction:column;padding:22px 34px 20px">' +
        '<div style="display:flex;align-items:center;gap:18px">' +
          '<span style="flex:none;width:86px;height:86px;border-radius:50%;background:#fff6d6;border:4px solid #fff;box-shadow:0 3px 0 rgba(58,31,8,.25);display:grid;place-items:center;overflow:hidden">' +
            animal('lion', { width: 70, height: 70, animation: 'apJoy .55s ease-out, apBreathe 3.6s ease-in-out .55s infinite' }) + '</span>' +
          '<span style="font-size:40px;letter-spacing:.04em;color:#4a2c12">' + esc(w.whatsNew(state.whatsNew.version)) + '</span></div>' +
        '<div id="whatsNewList" style="flex:1;min-height:0;overflow:auto;margin:16px 0 12px;display:flex;flex-direction:column;gap:12px;scrollbar-width:thin">' +
          items.map((item, k) => '<div style="display:flex;gap:14px;align-items:flex-start;font-size:21px;line-height:1.35;letter-spacing:.03em;color:#4a2c12">' +
            '<span style="flex:none;width:34px;height:34px;margin-top:1px;border-radius:50%;background:#f1d250;display:grid;place-items:end center;overflow:hidden">' +
              animal(pets[k % pets.length], { width: 30, height: 30 }) + '</span><span>' + inlineMarkdown(item) + '</span></div>').join('') + '</div>' +
        '<div style="display:flex;justify-content:center"><span id="whatsNewClose" style="display:inline-flex;align-items:center;gap:14px;white-space:nowrap;padding:6px 30px;border-radius:22px;background:#d2401a;color:#fff8d8;font:800 26px/1.3 \'Baloo 2\',sans-serif;letter-spacing:.06em;cursor:pointer;box-shadow:0 4px 0 #8a2a10">' +
          esc(w.whatsNewClose) + '<span class="key">Enter</span></span></div>' +
      '</div></div>';
}

// Closed: the program remembers this version's notes were seen, so they show only once.
function closeWhatsNew() {
  if (!state.whatsNew) return;
  send({ cmd: 'seenWhatsNew', version: state.whatsNew.version });
  state.whatsNew = null;
  // The new version's package is not prepared yet: it is done now, as after choosing a disc.
  if (!ANDROID && state.hasDisc && state.status !== 'preparing') send({ cmd: 'prepare' });
  render();
}
let lookedForUpdate = false;
// version.txt says "v0.2.3"; GitHub's tags too, and the comparisons use the numbers alone. The
// Android app's says its build too, "v0.2.8 (4)": the version is what comes before it.
const bareVersion = () => String(state.version || '').replace(/^v/, '').split(' ')[0];

// "0.2.10" is newer than "0.2.9": each part as a number.
function newer(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

function lookForUpdate() {
  if (ANDROID || lookedForUpdate || !state.options.checkUpdates || state.recompLauncher || !isVersion(bareVersion())) return;
  lookedForUpdate = true;
  // Without internet (or with GitHub out of reach) nothing happens: no row, no message.
  fetch(RELEASES + 'latest', { headers: { Accept: 'application/vnd.github+json' } })
    .then((answer) => (answer.ok ? answer.json() : null))
    .then((release) => {
      const version = release && !release.draft && String(release.tag_name || '').replace(/^v/, '');
      if (version && isVersion(version) && newer(version, bareVersion())) {
        state.update = { version, status: 'available', fraction: 0, error: '' };
        render();
      }
    })
    .catch(() => {});
}

// ---------------------------------------------------------------------------------------------
// Start: with the program around it (WebView2 on Windows; on Linux and macOS the browser, with the
// program serving the page at http://127.0.0.1 - host/launcher_unix.cpp), or without it (the file
// opened in a browser, to look at the design).

if (ANDROID) {
  // The Android app: messages as JSON text to it, and back with receive(...).
  send = (m) => window.AndroidHost.postMessage(JSON.stringify(m));
  document.body.classList.add('android');
  // A controller's button, from the app: the page's own move.
  // "button" is which one it was, by the game's name, only when it is newly pressed: a control waiting
  // for its button takes it. The same button held on after that moves nothing until another press.
  let taken = false;
  window.hostPress = (what, button) => {
    if (state.capture) {
      if (button) { taken = true; bindPad(state.capture.action, button); }
      return;
    }
    if (button) taken = false;
    if (taken || !what) return;
    usedInput('pad');
    press(what);
  };
  // The phone's back button: closes the notes, ends a wait for a button or goes back to the Game
  // tab; false when there is nowhere to go back to, and the app closes.
  window.androidBack = () => {
    if (state.whatsNew) { closeWhatsNew(); return true; }
    if (state.capture) { endCapture(); return true; }
    if (state.tab !== TAB.game) { setTab(TAB.game); return true; }
    return false;
  };
} else if (window.chrome && window.chrome.webview) {
  send = (m) => window.chrome.webview.postMessage(m);
  window.chrome.webview.addEventListener('message', (e) => receive(e.data));
} else if (location.protocol === 'http:') {
  // The program's own address: messages go to "message", and come back from "events" as they happen.
  send = (m) => { fetch('message', { method: 'POST', body: JSON.stringify(m) }).catch(() => {}); };
  new EventSource('events').onmessage = (e) => receive(JSON.parse(e.data));
  document.body.classList.add('inBrowser');
} else {
  // Without the program: the controls start as the program's defaults, and preparing pretends to
  // take a few seconds.
  state.controls = { keyboard: true, fastForwardKey: 43, fastForwardButton: 'disabled',
    keys: { a: 44, b: 225, x: 30, y: 31, start: 40, z: 42, l: 20, r: 8, up: 82, down: 81, left: 80, right: 79, stickRight: 7, stickLeft: 4, stickUp: 26, stickDown: 22 },
    pad: { a: 'south', b: 'east', x: 'west', y: 'north', start: 'start', z: 'right_shoulder', l: 'left_trigger', r: 'right_trigger',
      up: 'dpad_up', down: 'dpad_down', left: 'dpad_left', right: 'dpad_right' },
    modControls: { keys: { cameraLeft: 13, cameraRight: 15, cameraUp: 12, cameraDown: 14, cameraReset: 24, walkToggle: 21, saveStateSave: 62, saveStateLoad: 64, saveStateSlot: 63, saveStateHold: -1 },
      pad: { cameraLeft: 'right_stick_left', cameraRight: 'right_stick_right', cameraUp: 'right_stick_up', cameraDown: 'right_stick_down',
        cameraReset: 'right_stick', walkToggle: 'left_shoulder',
        saveStateSave: 'right_shoulder', saveStateLoad: 'left_shoulder', saveStateSlot: 'dpad_right', saveStateHold: 'back' } } };
  state.saveStates = true;
  send = (m) => {
    if (m.cmd === 'prepare' || m.cmd === 'chooseDisc') {
      state.hasDisc = true;
      let f = 0;
      const timer = setInterval(() => {
        f += 0.02;
        const stage = f < 0.45 ? 0 : f < 0.55 ? 1 : 2;
        const start = [0, 0.45, 0.55][stage], size = [0.45, 0.1, 0.45][stage];
        if (f >= 1) { clearInterval(timer); receive({ type: 'finished', ok: true }); } else receive({ type: 'progress', stage, fraction: (f - start) / size });
      }, 90);
    }
  };
}

document.getElementById('paradeBottom').innerHTML = parade(PARADE_BOTTOM, true);
fit();
state.sel = firstChoosable();
render();
blinkEyes(document.body);
send({ cmd: 'hello' });
