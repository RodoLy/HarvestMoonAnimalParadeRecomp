# Second player / Segundo jugador

[Español abajo](#español)

## English

On the Wii somebody else could take a second Wii Remote and point it at the screen: a red heart with
"2P" under it went where they pointed, and rubbing people and animals with it made them like the player
a little more. The game's manual does not say so.

The port plays with a single Wii Remote, so here you choose who moves the heart: in the launcher's
**Controls** tab (*Second player*), in **F10 > Controller settings** (*Second player*, where it changes at
once) or in RecompLauncher. It is a line of `UserData\Config.toml`. At first it is nobody, as on a Wii
with one remote.

```toml
[controller]
second_player = "pointer"   # "none", "pointer" (the mouse, or a finger) or "controller"
```

![The second player's heart over a sheep that likes it](images/second-player-heart.jpg)

| | |
|---|---|
| The mouse, or a finger | The heart follows it. On a device with two screens, the finger on the main one. While a controller is in use the on-screen buttons stay hidden, and the finger presses none of them |
| The second controller | With two controllers connected, the last one moves the heart with its left stick and does nothing else. The last one is the lowest in the list of *F10 > Controller settings*; to change which is which, give each its player there. With a single controller nothing changes: it is the first player's |
| A rub | Take the heart over somebody and away again, over and over: fifteen times are a rub. After three seconds away from them the count starts again |
| What it gives | The same as in the original. The first rub of the day makes them happy; the second gives 5 points of affection (the most is 1000, or 2000 for the player's wife or husband), and then there are no more that day. For farm animals and pets the game never starts that count again, so each of them gets its 5 points once |
| A | With the mouse or a finger, a tap is A, as always, and so is a click that stays where it is, held down or not. A finger that moves or rests is the heart's, and so is the left button while it moves |
| When there is one | While the player walks around, and with the photo camera out, where the game uses it to have people look at the camera. In talks, scenes, shops and menus there is none, and the mouse and the finger work as usual. It goes away 3 seconds after the mouse stops, 5 after the stick does |

A second Nintendo Wii Remote, paired over Bluetooth, needs none of this: the game uses it by itself, as on
the Wii.

### How it works

In `runtime/src/hle/input/second_player.cpp` (`patches/wiicompiled/runtime-second-player.patch`):

- While the player walks around, 0x801DAE4C runs once a frame. For each of the controllers 2 to 4 it
  asks whether it is connected (0x8004B3B8) and where it points (0x8004C760), places its heart
  (0x801DAABC) and follows a line from the camera through that point to find who is there (0x801DB04C).
  0x8008E160 counts the times and gives the affection (0x8008B6D8). How many rubs somebody had today is
  kept with them in the saved game (0x8010A5A8 reads it), and the new day's 0x8009B374 clears the
  villagers'.
- The port answers those two questions for the second player, and only while 0x801DAE4C is the one
  asking. Nothing else in the game learns of another controller. That matters: where up to four can
  play (0x8019C73C), everybody with a controller connected is let in and waited for.
- The heart is drawn on the flat picture, of 640 x 480, and the line goes through the 3D one, of
  640 x 448 and wider with the wide picture. So each question gets its own numbers
  (`GetGamePicturePlace`), and what is under the mouse is what the heart touches. The heart of a real
  second Wii Remote gets the wide picture's part of that too.
- The hearts are models of the same list as the face in the compass, and with the wide picture what that
  list has at the bottom left goes to the side of the window (the clock and the money at the sides). The
  hearts stay where they are.

Tried on Linux with the US disc: the mouse, the mouse as a finger (with the on-screen buttons shown, and
hidden by a controller), and one and two made-up controllers, swapped too; a villager, a sheep and the
pet, with the affection read before and after; several nights; a talk, a shop, the rucksack, the photo
camera and the question at the bed; the picture wide, 4:3 and in a tall window; and every choice changed
from F10 while playing. Not tried: a real touch screen, a real second Wii Remote, the European disc.

## Español

En el Wii, alguien más podía tomar un segundo Wii Remote y apuntar a la pantalla: un corazón rojo con «2P»
debajo iba a donde apuntaba, y al frotar con él a la gente y a los animales le tomaban un poco más de
cariño al personaje. El manual del juego no lo dice.

El port juega con un solo Wii Remote, así que aquí se elige quién mueve el corazón: en la pestaña
**Controles** del launcher (*Segundo jugador*), en **F10 > Controller settings** (*Second player*, donde
cambia al momento) o en RecompLauncher. Es una línea de `UserData\Config.toml`. De inicio es nadie, como en
un Wii con un solo control.

```toml
[controller]
second_player = "pointer"   # "none" (nadie), "pointer" (el ratón, o un dedo) o "controller" (el segundo control)
```

![El corazón del segundo jugador sobre una oveja contenta](images/second-player-heart.jpg)

| | |
|---|---|
| El ratón, o un dedo | El corazón lo sigue. En un aparato con dos pantallas, el dedo en la principal. Mientras se usa un control, los botones en pantalla siguen ocultos y el dedo no presiona ninguno |
| El segundo control | Con dos controles conectados, el último mueve el corazón con su stick izquierdo y no hace nada más. El último es el de más abajo en la lista de *F10 > Controller settings*; para cambiar cuál es cuál, ahí se le da su jugador a cada uno. Con un solo control no cambia nada: es del primer jugador |
| Una caricia | Pasa el corazón por encima de alguien y quítalo, una y otra vez: quince veces son una caricia. Después de tres segundos lejos, la cuenta empieza de nuevo |
| Qué da | Lo mismo que en el original. La primera caricia del día lo pone contento; la segunda da 5 puntos de cariño (lo más son 1000, o 2000 con la pareja del personaje), y ese día ya no hay más. Con los animales de la granja y las mascotas el juego nunca vuelve a empezar esa cuenta, así que cada uno recibe sus 5 puntos una sola vez |
| A | Con el ratón o un dedo, un toque es A, como siempre, y también un clic sin moverse, aunque se mantenga presionado. El dedo que se mueve o se queda es del corazón, y el botón izquierdo mientras se mueve |
| Cuándo hay | Mientras el personaje anda por ahí, y con la cámara de fotos en la mano, donde el juego lo usa para que la gente mire a la cámara. En las pláticas, las escenas, las tiendas y los menús no hay, y el ratón y el dedo funcionan como siempre. Se va 3 segundos después de que el ratón se detiene, 5 después del stick |

Un segundo Wii Remote de Nintendo, emparejado por Bluetooth, no necesita nada de esto: el juego lo usa solo,
como en el Wii.

### Cómo funciona

En `runtime/src/hle/input/second_player.cpp` (`patches/wiicompiled/runtime-second-player.patch`):

- Mientras el personaje anda por ahí, 0x801DAE4C corre una vez por frame. Por cada control del 2 al 4
  pregunta si está conectado (0x8004B3B8) y a dónde apunta (0x8004C760), coloca su corazón (0x801DAABC)
  y sigue una línea desde la cámara a través de ese punto para saber quién está ahí (0x801DB04C).
  0x8008E160 cuenta las veces y da el cariño (0x8008B6D8). Cuántas caricias lleva hoy cada quien se
  guarda con él en la partida (0x8010A5A8 lo lee), y 0x8009B374, la del nuevo día, borra las de los
  habitantes.
- El port contesta esas dos preguntas por el segundo jugador, y solo mientras es 0x801DAE4C quien
  pregunta. Nada más en el juego se entera de otro control. Eso importa: donde pueden jugar hasta cuatro
  (0x8019C73C), a todo el que tiene un control conectado se le deja entrar y se le espera.
- El corazón se dibuja en la imagen plana, de 640 x 480, y la línea pasa por la 3D, de 640 x 448 y más
  ancha con la imagen ancha. Por eso cada pregunta recibe sus propios números (`GetGamePicturePlace`), y
  lo que está bajo el ratón es lo que toca el corazón. El de un segundo Wii Remote de verdad también
  recibe la parte de la imagen ancha.
- Los corazones son modelos de la misma lista que la cara de la brújula, y con la imagen ancha lo que esa
  lista tiene abajo a la izquierda se va a la orilla de la ventana (el reloj y el dinero a las orillas).
  Los corazones se quedan en su lugar.

Probado en Linux con el disco de EE. UU.: el ratón, el ratón como dedo (con los botones en pantalla a la
vista, y ocultos por un control) y uno y dos controles simulados, también cambiados de lugar; una habitante,
una oveja y la mascota, leyendo el cariño antes y después; varias noches; una plática, una tienda, la
mochila, la cámara de fotos y la pregunta de la cama; la imagen ancha, en 4:3 y en una ventana alta; y todas
las opciones cambiadas desde F10 mientras se juega. Sin probar: una pantalla táctil de verdad, un segundo
Wii Remote de verdad, el disco europeo.
