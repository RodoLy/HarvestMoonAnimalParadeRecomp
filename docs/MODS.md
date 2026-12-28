# Mods

[Español abajo](#español)

## English

The port can change the game with **mods**. Each one is a switch in the launcher's **Mods** tab,
saved as a line in `UserData\Config.toml`:

```toml
[mods]
romance_any_gender = true
```

Every mod is off until it is turned on, so out of the box the game is the original. A change in
the launcher applies the next time the game starts.

While playing, the game's **F10** menu has the same mods under **Mods**
(`runtime/src/hle/game_mods/mods_menu.cpp`), and writes the same lines. Faster area changes (and its Ultra-fast setting),
no button prompts, the second screen menu, the second player's heart and the two speed mods change at
once; no startup logos, romance for everyone and the free camera act when the game opens, so the menu
says they apply the next time it starts.

### How a mod is made

Mods live in WiiCompiled's runtime, in `runtime/src/hle/game_mods/` (part of
`patches/wiicompiled/foreign-game-addresses.patch`). A mod can change two things:

- **The game's code.** `FOREIGN_GAME_WRAPPER(RBIEE9, <address>, Name)` puts a C++ function in
  front of one of the game's functions. The game's own translated function is kept, and the
  wrapper can run it with `GuestFunctions::BaseTranslation(address)(ctx)`, before or after its
  own work. With the mod off, the wrapper only runs the original. `tools/export_wiicompiled_layer.py`
  lists each wrapper in `natives.cpp` as `REGISTER_NATIVE_WRAPPER_AS`, so the translator keeps the
  function and calls it through the wrapper.
- **The game's files.** A mod never ships the game's files. When the game starts, it reads the
  file it needs from the player's own disc, writes its changed copy to
  `UserData\Cache\Mods\<mod>\`, and registers that folder as a disc overlay
  (`GameMods::RegisterDiscOverlay`): the game then reads the copy instead of the disc's file.

### Romance for everyone (`romance_any_gender`)

Any bachelor or bachelorette can fall in love with the player and marry them, whether the player
is a man or a woman. **Being tested.**

What the game does, and what the mod changes:

| | Original game | With the mod |
|---|---|---|
| The player's sex | Game variable `0x23` (0 man, 1 woman), read by `0x801071A8` | Unchanged |
| Who is a candidate | A man: characters 1-8, the Harvest Goddess (52), the Witch Princess (59). A woman: 9-16, the Harvest King (60), the Wizard (61) | All twenty, for either |
| Heart events | `event/trig_love.db` marks each event `attr "man"` or `attr "woman"`, and `0x8012E07C` starts it only for that sex | The copy leaves that line out for every event of a candidate (those `event/varSet_love*.db` gives to one), the wedding and the children's included |
| "Is this my candidate?" | `0x801DA2EC`, `0x801DA5BC`, `0x8010F0B0` answer by the player's sex | Wrapped: they answer for the character, as if the player were the sex the original pairs them with |
| The spouse's clothes | `0x80181FF4` looks for the spouse in the costume table as "wife" or "husband" by the player's sex, and each candidate is only listed in one role | Wrapped: if the role finds nothing, it looks in the other one |

**Testing.** With the mod on and `romance_any_gender_testing = true` in `[mods]` (a line for making
the mod, not for playing), F10 > **Mods** has a testing part with *Ready to propose*: load a game, choose
a candidate and press it, then save in the game. It sets that candidate's hearts to the most, marks
their heart events before the proposal as seen (the flags their conditions in
`event/prm_love.epc` ask for) and builds the house up once. *Hold a Blue Feather* gives the player the
feather (item 1269) the way the game's scenes give items (a queue at `0x80502180 + 0x9C` that the
game empties into the rucksack) and puts it in the player's hands, so it can be given right away.
The proposal asks for the feather in the rucksack: one only in the hands is taken as a plain gift. *Confession at any hour*
(read at the next start) makes the candidate's confession start at its own spot in front of the
lighthouse at any hour of the day instead of only in the evening. The proposal stays as in the
game, giving the candidate the Blue Feather: its scene starts with the player holding the feather
out, and started any other way (talking with empty hands, leaving the house) the screen stayed
black.

**The dialogue.** The disc has every candidate's love text in a version for a male player and one
for a female player (`msglang/<language>/male` and `female`), and the game picks the folder by the
player's sex. But in the original game a woman never courts Renee and a man never courts Gill, so
the female packs of the women candidates and the male packs of the men candidates were never
seen, and some of their lines still talk to the player, and of the couple, as the original pairing
would. The mod (`romance_lines.cpp`) fixes those lines in its copies of the packs, so only couples
of the same sex see the change:

| Example (Spanish) | Two women | Two men |
|---|---|---|
| Coming home | "¡Bienvenido a casa!" → "¡Bienvenida a casa!" | "¡Bienvenida…" → "¡Bienvenido…" |
| The wedding | — | "Puedes besar a la novia." → "Puedes besar al novio." |
| What the spouse may call the player | "Marido" → "Esposa" | "Esposa" → "Esposo" |
| What the child calls the player | "Papá / Papi / Papaíto / Padre" → "Mamá / Mami / Mamita / Madre" | the other way |
| The two of them | "juntos", "los dos", "recién casados", "buenos padres" → "juntas", "las dos", "recién casadas", "buenas madres" | (already right) |
| Talking to the player | "ocupado", "seguro", "tímido", "atento"… → "ocupada", "segura", "tímida", "atenta"… | the other way |

Each fix is a piece of one message and what replaces it: 170 in Spanish, 58 in US English (where
nearly everything is neutral: "Dad / Daddy" and "Mom / Mama", "kiss the bride", "husband and
wife") and 61 in British English. The European release rewrote much of its Spanish and British
English, and many of those lines already suit the couple: it gets 123 in Spanish, the same 58 in
US English and 57 in British English, some written for its text (a fix can name the release it
is for). A fix whose piece is not on the disc is left out and logged.
The Witch Princess's packs for a woman get the same kind of fixes ("boyfriend" → "girlfriend",
"novio" → "novia"). Lines about the children keep the original's words, as the original does
for every couple.
French, German and Italian get the same kinds of fixes: 201, 60 and 87 on the US disc, 203, 60
and 151 on the European one (German adjectives do not change with the person, so it needs
fewest).

**The wedding.** Each candidate's wedding (L000007) is the original scene, with one change for a
couple of the same sex. Its last shot, the photo in front of the church, has the groom carrying the
bride: both are placed on the same spot and play motion `0x225`, so two brides or two grooms end up
inside each other. The mod (`romance_adoption.cpp`) answers those weddings (the `0x801320B4` wrap
below) with copies of `loveGirl/LG_L000007.opb` (two brides) and `loveBoy/LB_L000007.opb` (two
grooms) written into the unused `script/test/sample/sample_120.opb` and `sample_121.opb` (files
18421 and 18422). In the copies, that shot has them side by side, as in the vows: the player moves
0.45 along x and the spouse the other way, and they play `0x8D` (the player's cheer earlier in the
scene) and `0x33F` (the spouse's, which candidates of both sexes play) instead of `0x225`. Nothing
else changes.

**The children: adoption.** After the wedding, each candidate's events go on with the family:
L000015, at bedtime, the spouse asks to have a child (and whether a boy or a girl); L000016, days
later, the birth; L000017 to L000020 the baby growing; L000029 and L000030 the second child, the
same way. For a couple of the same sex the mod (`romance_adoption.cpp`) plays new scenes instead,
with the same timing as the original:

1. L000015 (L000029): at bedtime the spouse asks, with their own lines, as in the original: a
   child? a boy or a girl? They say they will ask the Harvest Goddess, who listens to those who
   truly love each other.
2. As after the original question, the question is marked done and command `0x319` puts the birth
   on the game's calendar two weeks ahead (`0x8021B150`; the day's entry `0x10`, or `0x11` for the
   second child). On that day the game itself starts L000016 (L000030).
3. L000016 (L000030): the Harvest Goddess appears in the house with a baby: she has seen their
   great love and gives them the baby to adopt. The player names the baby.
4. The Goddess leaves, and the scene ends as the birth does: what the baby will be like, the
   parenting book (first child), the spouse's hearts, the baby in the family.

**The Harvest Goddess and the Harvest King.** Their scenes are their own (`loveGdss/GDSS_*.opb`
and `loveGod/GOD_*.opb`, events 2815-2861 and 3069-3115), made for a man marrying the Goddess and a
woman marrying the King. With the mod a woman can marry the Goddess and a man the King, and those
scenes play for them as they are, but for these changes:

- Their lines: the Goddess's pack for a woman and the King's for a man had never been seen, and
  talk as the original pairing would: "¿Estás ocupado?", "¡Son marido y mujer!", "Eres un padre
  fabuloso", the child saying "papá" to a woman or "mamá" to a man. `romance_lines.cpp` fixes them
  as it does the villagers', in all six languages.
- The Goddess already brings her baby by magic (GDSS_L000016): nothing more changes.
- The King's births (GOD_L000016 and GOD_L000030, events 3090 and 3106) have the player expecting
  the baby: feeling ill (motion `0x93` with drops of sweat, effect `0x6D`), lying down, and in bed
  after the birth. For a man the mod plays copies (`sample_118.opb` and `sample_119.opb`, files
  18419 and 18420) where the player cheers (`0x8D`) with sparkles (effect `0x74`), and after the
  fade nobody goes to the bed: instead of lying in it as if he had given birth, the player stays on
  his feet where he stood, the King and the baby stand in front of him, face to face, and every
  shot after the fade shows the two from the side (the staging of the mod's own Goddess scene in
  the same house). The King's lines there say that he asked the Harvest Goddess for a baby for the
  two of them, and to close the eyes a moment.
- Their weddings have no shot of one carrying the other, so they play as they are.

| | How |
|---|---|
| Which scene an event plays | A table at `0x80485160`, 12 bytes per event; `0x801320B4` returns the scene's file. The mod wraps it: for a same-sex couple's L000015 and L000029 it answers with the disc's unused test scenes in `script/test/sample/`: for L000015 and L000029 `sample_125.opb` and `sample_126.opb` (the question), for L000016 and L000030 `sample_127.opb`, `sample_122.opb` (first child, a man or a woman playing) and `sample_123.opb` (the Goddess), and for a same-sex couple's wedding with `sample_120.opb` or `sample_121.opb` |
| The scene | OPAL bytecode the mod writes into its copies of those files, staged like the game's own scenes (`LC_L000015.opb`, the Goddess's `GDSS_L000016.opb`, the births `LG/LB_L000016.opb`) |
| The spouse's lines | Their own: the question's message set (`event/msgSet_love*.db`) in the question, the birth's in the Goddess's scene (the name, what the baby will be like, good night, the book). The preview plays both halves as the question, so the question sets also get those ten birth lines (slots 20 to 29) |
| The Goddess's lines | New: messages `0xE000` on, added to every `msglang/<language>/<male|female>/love*.mpc` (in `spa`, `fre`, `ger` and `ita` in their language, English in the others) |
| Flags | Each spouse's question "done" flag in the question, the birth's in the Goddess's scene (their own condition in `prm_love.epc`), and the game's "first child" or "second child" flag |
| When | The game's family values (condition kind 9, written by `0x3A2` and by the day's update `0x8012C24C`): 6 says a child can be asked for, 7 that the birth is today (from the calendar entry `0x319` wrote) |
| The baby's name | The name entry (scene command `0x3C2`, `0x8020DA98`) with "2, -16" names the family's child 0, the character in the table at `0x805021F0`. The game fills that table on the birth's day, when the Goddess's scene plays; the preview is a bedtime scene, where the table says 0, the player, and the name would replace the player's. The mod wraps `0x8020DA98` and, while an adoption scene names its baby and the table does not say it, the table says the baby |

The scene's files are written at start-up to `UserData\Cache\Mods\romance_any_gender_adoption\`.

To see it without a marriage, turn on *Adoption scene at bedtime (next start)* in F10 > Mods and
restart: going to bed at home plays a preview with the candidate chosen in that panel (choose, then
restart) in the spouse's place, in any game, and changes nothing in it (no child, no flags; only the name
typed goes on the first baby's record, which no one has yet and a real birth names again). It is
`romance_any_gender_test_adoption = true` in Config.toml.

With that preview on, a number in `UserData\Cache\Mods\romance_any_gender\test_scene.txt` (or
`romance_any_gender_test_scene` in Config.toml) makes bedtime play that event's scene instead, as
the mod sends it for the player's sex: any love scene can be looked at without playing up to it.
The file is read at every bedtime. A scene that happens somewhere else plays in the dark (only its
lines show), unless it takes the player there itself, as the weddings do.

The spouse calls the player by the name the wedding sets (game variable 0x51). A test that makes a
marriage by changing the game's memory has to set it too (to 0), or those lines show no name.

The disc keeps the developers' set-up scripts in `script/config/` (`03_Marriage.opb`,
`04_Child1.opb`, `05_Child2.opb`, `06_Child2Birth.opb` and more): each puts the game's state where a
part of the family story starts. They are OPAL scenes like any other, so for testing one can be
played in place of a scene the game already plays.

Tried so far: both adoptions in the cloud (the first with a marriage made in memory, the second
after `script/config/05_Child2.opb`, married to Luke, with the player's sex turned to the
spouse's), and the Goddess coming on the birth's day after the scenes were split; the confession, the proposal and the wedding of two women with Selena on a PC, and the new wedding photo with that game in the cloud.

**Still to do:**
- Try the spouse at home.
- Check the rest of the places that read the player's sex: the spouse at home and the rivals.

### No area sign when loading (`no_place_sign`, now part of `fast_area_change`)

Quality of life. Until 0.2.8 this was a mod of its own; it is now part of **Faster area changes**
(`fast_area_change`, below), and `no_place_sign = true` in an older Config.toml turns that one on.

Every change of area fades to black, loads the next area, and then shows a sign
with a picture of the place and its name: it fades in, stays a while, fades out, and
only then does the new area appear. With the mod the new area fades in as soon as it has loaded.

What the game does, and what the mod changes (`runtime/src/hle/game_mods/no_place_sign.cpp` and
`fast_transitions.cpp`):

- The change of area is a list of steps (0x801259F4, and 0x80126B84 for the other kind of change
  of area), kept at 0x8050C590 with the current step at +0x30.
- Four steps are the sign: make it, show it, count 1.5 s (a time, not a number of frames) and put it
  away, wait until it is gone. Putting it away is not quick either: the sign fades in, stays another
  30 frames once told to go, and fades out (0x80173000-0x80173500), so the whole sign takes several
  seconds. Each first reads 0x8050C590+0x68, "show the place sign", and does
  nothing when it is 0. The game sets it to 1 when a change of area starts (0x80124C14) and clears
  it itself for the changes of area that have no sign.
- The mod wraps both step functions (no_place_sign.cpp) and clears that flag before each step, so
  the sign is never made.

Tried: on a Windows ARM PC, crossing several areas.

### Faster area changes (with its Ultra-fast setting), no startup logos (`fast_area_change`, `ultra_fast_area_change`, `skip_startup_logos`)

Quality of life, each off until turned on. The ideas, and the addresses they start from, come from
xArtXtrAx's proposal (pull request #10).

- `fast_area_change`: a change of area no longer fades out and back in (half a second each): the
  screen goes black and comes back at once, and the loading behind the black runs at 24 times the
  speed instead of 8. The music still changes as in the original game: the old one fades out at its
  own pace while the new one starts. The new area still loads everything it needs. And the place
  sign (above) is not shown, so a change of area is almost instant.
- `ultra_fast_area_change`, the setting of `fast_area_change` (Ultra-fast: Yes or No; No when the
  mod is turned on, and it does nothing with the mod off; xArtXtrAx's follow-up in the same pull
  request): the change of area no longer waits for the old music to fade out: it stops at once, and
  you can hear the cut. For players who prefer speed to smooth music. Measured on a Windows ARM PC
  going into and out of the farmhouse: about 210 ms of every change was that wait; with the setting
  on Yes it is about 20 ms, so going in takes 0.17 to 0.26 s instead of 0.38, and going out 0.44 to
  0.51 s instead of 0.62 to 0.84. Into the barn: 0.19 to 0.20 s instead of 0.39 to 0.40; out of the
  barn there is no music fade, so it takes the same 0.37 to 0.39 s on Yes or on No.
- `skip_startup_logos`: when the game opens, the health and safety screen and the companies' logos
  no longer show: as soon as it has loaded, the game goes straight to the title screen, whose film
  and music keep their pace. On one PC the title screen's film now starts about 5 s after the
  game's own loading at start, on a black screen, instead of about 28 s of health and safety screen
  and logos.

A preload into RAM (`preload_disc`: copying the disc's files into memory, so that changes of area read
them from there) was tried too and taken out: on a Windows ARM PC, with and without it, every change
of area spent the same time on a black screen (about 1.0 s, or 0.2 s), so it took 1.5 GB of memory
for nothing. If it helps on some computer (a slow hard disk, say), an issue saying what you see is
welcome.

What the game does, and what the mods change (`runtime/src/hle/game_mods/fast_transitions.cpp`):

- A change of area (0x801259F4) runs one step per frame, the step at 0x8050C590+0x30: 0 a wipe
  fades to black (0x80105DA4), 1 waits for it, 2 loads the next area and, for some areas, fades the
  music out over 30 frames (0x8021D6D4), 3 waits for that music, takes the old area down and waits 5
  more frames (+0x60), 4 to 9 build the new area (the files in 5, the scene in 8; its music starts
  here, the old one fading out under it), 10 to 13 are the place sign, 14 a wipe fades the new area
  in (0x80105CE8), 15 waits for it, 16 is done.
- `fast_area_change` keeps every step that does real work and shortens the waits: while a change of
  area runs, each wipe ends in the frame it starts (the wipes' update, 0x80104094, gets the wipe's
  whole length, +0x58, as its time step); the music fade of step 2 takes 6 frames; step 3 waits 1 frame instead of 5; the place
  sign is never made (above) and steps 10 to 13 are skipped (they would do nothing); and
  `VI_HLE_SetFastLoadingSpeed(24)` raises the speed of fast loading.
- Sounds keep their real pace through it. The game moves every sound's fades on by one step per frame
  (0x803838A0; 0x803972A0 for streamed music, which also fades its tracks), so at 24 times the speed
  a second of music fading out would last 40 ms and sound cut. While a change of area runs faster
  than normal (`VI_HLE_CurrentSpeed`), they move once per 1/30 s of real time: while loading, the
  game runs as fast as the computer lets it, rarely the full 24 times.
- With `ultra_fast_area_change` on Yes, the mod also does every change xArtXtrAx's follow-up
  listed, as runtime hooks: the music fade of step 2 takes 1 frame instead of 6 (both calls,
  0x80125B24 and 0x80126C44, go through 0x8021D6D4); while a change of area runs faster than normal
  the sounds' fades are not held to their real pace, so they move on with the game's frames and
  step 3 finds the music ended almost at once; and the wipes of steps 0 and 14 (0x80125A58 and
  0x80125E5C) are made with no length (a millionth of a second, not 0: the wipe divides by its
  length). His other two changes are already in `fast_area_change`: steps 10 to 13 are skipped
  (0x80125C78), and step 3 takes the old area down after 2 frames instead of 6 (0x80125F44).
  Measured with the log line below, the wipes with no length make no difference that shows: the
  fade-out and fade-in parts take 1 or 2 frames with the setting on Yes or on No.
- Every change of area writes a line to the log, with the mod on or off, with the time it took and
  its parts: `[area-change] 0x801259f4: 193 ms (fade out 12, music and old area 16, new area 131
  (files 27, scene 14), fade in 33), ultra_fast_area_change`. "Music and old area" is steps 2 and 3;
  "new area" is 4 to 13, the real loading, which no mod shortens: "files" is step 5 (the files the
  new area needs) and "scene" step 8 (its scene).
- Frame interpolation does not count the frames made while the game runs faster than normal (fast
  loading, the fast-forward key, the boost at start), nor the first one after (`hle/vi.cpp`). Those
  frames last several of their shortened retraces by design; counted, they looked like a computer
  that cannot keep up, and interpolation dropped to 30 FPS at every change of area and took a
  second or two to come back.
- `skip_startup_logos` moves the game's own scenes on. The main loop (0x8024D644) runs a list of
  scenes kept at 0x8060D028: +104 the scene (its init, update, draw and exit are in the table at
  0x803FB6D8), +128 the phase (0 runs the init; 1 runs the update every frame until it returns 0;
  2 runs the exit and moves on to the next scene), +12 the step inside the scene. At start: 0 the
  health and safety screen, 1 the game's setup, 2 waits for its loading, 3 the logos, 4 the start's
  own checks, 5 the title screen (its init opens the film op_title.thp). At the end of each frame
  (0x8004D470), the mod sets the phase to 2 for the health and safety screen right after its init,
  before its update has read a file, and for the logos once their first step has made the first
  logo (+144 set), under the black wipe their init puts up: their exit frees that logo, and reads
  +144 without looking whether it is 0, so they are never skipped before that. Scenes 1, 2 and 4
  run as always. And from the first logo being read (`cg/2d/logo/`, `DVD_HLE_SetReadObserver`) to
  the first film (`movie/`), the whole game runs 30 times faster (`VI_HLE_SetBoostSpeed`) and each
  frame counts 30 times the time it took (0x8004D470 measures it); never for more than 20 s.

### No button prompts on the field (`no_button_prompts`)

Quality of life, for a cleaner screen. While the player walks around, the top right corner says
what two buttons do: **1**, Help, always, and **A** with the action at hand (Check, Dismount...).
With this mod they are not drawn; the buttons do the same as always. The menus keep their button
guides, and so do the photo camera and placing furniture, which teach their controls.

| With the prompts (the original game) | With the mod |
|---|---|
| ![1 Help and A Check in the top right corner](images/button-prompts-on.jpg) | ![The same room without them](images/button-prompts-off.jpg) |

What the game does, and what the mod changes (`runtime/src/hle/game_mods/no_button_prompts.cpp`):

- 0x801504DC draws one prompt: the button's picture (0x801CC950) and its word, nine times a pixel
  apart, which gives the word its dark outline. The word is an index into the game's own words
  (0x8014FED4): 0x111 Check, 0x116 Dismount, 0x128 Help...
- Four places call it. 0x80150748 draws the field's two prompts each frame, from the slots at
  0x8057C5D8 (0x14 bytes each: shown, word, alpha, picture), which the game fills when a prompt is
  wanted and that function empties after drawing. 0x800D8FB0, a state of the player, shows
  "A Check" alone. 0x8014BECC and 0x801DDCEC are the controls of placing furniture and of the photo
  camera.
- The mod wraps 0x801504DC and leaves out only the calls from the first two (they return to
  0x80150848 and 0x800D8FE4). The slots are filled and emptied as always, so nothing else changes.

Tried: in the cloud, in English and Spanish, in the farmhouse: the prompts are gone, and the map
(the + button) still shows its button guide.

### Clock and money at the sides (part of the wide picture)

Not a mod to turn on: it is part of the wide picture (*Graphics > Picture: Wide*), described here
because it is made like one. Until v0.3.1 it was the `hud_at_edges` mod. The wide picture shows more of
the world at the sides and keeps everything flat (text boxes, menus, the clock) in the 4:3 picture
in the middle, so the clock with the date and the weather sit far from the top left corner of a
wide window, and the money with the stamina far from the bottom right one. So with it those
corners, and the button prompts at the top right, go to the sides of the window. The menus, the
text boxes and everything else stay in the middle; with the 4:3 picture nothing changes. An idea
by CzArtz.

What the game does, and what changes (`runtime/src/hle/game_mods/hud_at_edges.cpp`):

- The field's corners are NW4R layouts: `menu_FLD_000` (the clock, the date, the weather, the
  windmill, the money, the stamina, the compass) and `menu_FLD_000a` to `d` (each character's
  face). Their panes are named `FLD_000...`. Each frame 0x80068954 sets up the draw of each
  layout (r4 the `lyt::Layout`) and `Pane::LoadMtx` places each pane (`GXLoadPosMtxImm`,
  returning to 0x803721F0) around the middle of the screen. The runtime wraps 0x80068954; while the
  layout is one of the field's, each pane moves by the wide picture's extra width to the side it
  is on.
- The texts in those corners (the time, the date, the money) are written by 0x80174C5C into the
  frame's list of texts (0x8022304C, x in r4), by way of 0x8016F880. The runtime wraps 0x8022304C and
  moves those texts the same way, all but that function's text at the top middle.
- The field's button prompts (0x801504DC, x in r3, see `no_button_prompts`) move to the right.
- The face of the person being tracked (from the Friends page) is a model in the compass, in the
  2D pass's model list `+0x30` of the table at 0x8060C790, drawn by 0x80064520. While that list is
  drawn, a model it places (`GXLoadPosMtxImm`) moves with the compass only when it is in the
  compass's corner (the bottom left) and the field's corners are on screen: the same list also
  holds the tool wheel's tools and an item picked up in the rucksack, which stay where they are.
- The map (the game's menu 12, whose number is at 0x805D2358) is a picture of the island 720 wide
  around the 640 x 448 screen, which leaves the wide window's sides empty. While it is open, its own
  layouts (the tiles, the places marked on it, its cursor) are drawn bigger, about the middle,
  until the picture fills the window's width. Its button guide and the place's name (`MAP_000`),
  the window about a place and its words (`Cmn_01_mesW`, `TxtL_`, `TxtT_`) and the frame that cuts
  the map (`MAP_002_clip`) and the game's common layouts (`CMN_000_...`, such as the message window
  under a place's pictures) keep their size; of those, only the map's cursor (`CMN_000_cursor`) grows,
  so it stays on the place it points at. Asked for by CzArtz (issue #13).

### Faster actions and faster walking (`faster_actions`, `faster_walking`)

Quality of life. Each is turned on or off and has a speed, a percentage from 100 (the original
game) to 500, chosen with a bar in the launcher that shows it as ×1, ×1.25, ×1.5… up to ×5. In
`[mods]` they are two lines each, for instance `faster_walking = true` and
`faster_walking_percent = 150` (150 when the percentage is missing).
`faster_actions` speeds up picking things up
and putting them down, taking them out of the rucksack, using the tools, fishing and looking after
the animals (petting, brushing, carrying them, milking), and a villager turning to you and the camera going into and out of a talk; `faster_walking`, the
player's walking and running. The clock and the animals keep their speed, and so do the villagers outside a talk.

While playing, R on the keyboard or LB on a controller switches the walking between the mod's speed
and the original one; the game starts at the mod's. Both can be changed in the launcher's Controls
tab, which shows them while the mod is on: `faster_walking_toggle_key` (an SDL scancode, -1 for
none) and `faster_walking_toggle_button` (a `[controller]` name: a button or a stick direction).

What the game does, and what the mods change (`runtime/src/hle/game_mods/player_speed.cpp`):

- The player is a `BB_CCharaObjePc` (vtable 0x80482454). Every frame the game calls its update,
  0x800CFB30, with the time since the last frame in f1, in seconds; walking, the animations and the
  actions all advance by that time.
- The mods wrap the update and act only while the player's action (+0x5EC) is in one of two lists:
  walking (39, 40, 41, and 21, 22, 23 for the stop after it; 24 to 32 for stepping back, left and
  right with L2 held near the crops, empty-handed, with a tool or carrying something) or the quick
  actions (picking up 94
  and 86, harvesting crops and picking fruit and wild plants 93 and 140 (measured by a player), carrying 90 and 81, putting down 69, 72 and 88, taking out a tool 90 and 87, 91 and 92;
  the tools, with the charged swings of the better ones: the hoe 95 to 100, the sickle 101 to 107,
  the axe 108 to 114, the watering can 115 to 120 and 139, the hammer 95 to 100 and 138; cooking
  at a bonfire 44; the reaction to a gas in the mines 190, 191 and 192; the animals: petting 77, 78 and 79, picking one up 89, brushing 129 to 131, a product into the
  rucksack 135, and the two longer care actions 211, 212, 216, 213 and 203, 208, 205; the fishing
  rod: its own actions 121 to 123 and the steps of fishing 124 to 128, but for 125, the wait for a
  bite, so a fish bites as in the original game). A scene, a talk or anything not listed plays as in
  the original game.
- Talks, with `faster_actions` (an idea and the addresses from issue #9, by xArtXtrAx): when you
  talk to a villager, it goes into its state 1 (+0x5E0) and turns to you for about half a second before
  the camera goes into the talk. While it turns within 8 units of the player, its update (0x800EF940,
  the villager in r3, the step in f1) gets its time step multiplied by the mod's speed; so does it while
  the camera goes into or out of the talk (0x805B0710: 3 and 5, not 4 while it holds). The kind of
  character issue #9 named (0x800F0DC0) gets the same in 3 and 5. The camera goes in and out as fast:
  its counter (0x805B07E8, 1 to 10) moves on the extra steps the speed asks for (`free_camera.cpp`).
  The text, the voices and the clock keep their pace. Measured at 500%: the camera 100 ms in and
  133 ms out instead of 333 ms each; the log has a `[talk]` line per talk with these times.
- The walking switch reads the key (while the game has the keyboard) and the button (on any
  controller) once a frame and switches on each new press; the log says
  `[faster-walking] at the original speed` or `at the mod's speed`.
- The tools' numbers were read from the log while playing with the first tools, and the rest (the
  charged swings, the axe) from the game itself: the functions that start each tool's actions
  (0x800BE79C to 0x800BF3E8, each calling the change of action 0x800BB038) and the game's table of
  the player's actions by tool (`param/chara/ActLstH.alh`).
- Walking advances by the time step, so `faster_walking` hands the player a longer one. The actions'
  animations move one step per update whatever the time, so `faster_actions` runs the player's update
  more than once in the frame instead (twice at 200%, five times at 500%, and in between twice in
  some frames and once in others: at 150%, twice every other frame) and stops as soon as the action
  is over.
- The numbers were read from the log while playing: with either mod on, every change of action goes
  there as `[player-action] <action> for <ms> ms, then <next>`.

**Being tested.** Tried at 200% on a Windows ARM PC: walking, and the hoe, the watering can and the
sickle take half the time. At 500%: walking, the switch with R and petting an animal. Fishing still
has to be tried.

### Free camera (`free_camera`)

Off by default, in the launcher's Mods tab under Quality of life. Outdoors, the right stick (or J L,
I K on the keyboard) turns the camera around the player and tilts it, and R3 (U) puts it back; its
keys and buttons can be changed in the launcher's Controls tab. The camera stops in front of walls
but looks over fences and past lamp posts, and in talks the game's own camera shows, as in the
original game (`free_camera_talk`). Everything it does runs only while the mod is on. How it works:
[FREE_CAMERA.md](FREE_CAMERA.md).

**Known.** By the edge of the sea the camera comes in close: the sea has an invisible wall the
camera counts as one.

### Menu on a second screen (`second_screen_menu`)

Off by default, in the launcher's Mods tab under Quality of life (also in RecompLauncher, and live
in the F10 menu). The game's own rucksack menu (its four tabs: Rucksack, Farm, Work, Friends) and the
game's own map stay open on a second screen while you keep walking and playing on the main one:
**the game does not pause**. For now only with the US disc (RBIEE9): with the European one it stays
off (see "Releases" below). It is used by touch:

| On the second screen | Does |
|---|---|
| Rucksack: tap an item | Takes it up, as the A button would. Then tap another cell to move it there (it joins a stack of its kind, or changes places with what is in it), or off the grid to put it back |
| Rucksack: with a stack taken up, tap it again | Takes only part of it: `−` and `+` say how many (held down they go on). **OK** takes them up, and the next tap says where they go; **Throw Away** throws that many away |
| Rucksack: drag an item | It goes with the finger, and where it can be let go of lights up: another cell, the hand's cell or **Throw Away**. Let go of anywhere else, it stays where it was |
| Rucksack: tap an item twice, quickly | It goes in your character's hand |
| Rucksack: the hand's cell, at the top right | What your character holds, under "In hand" in the disc's language. Drag it out of the cell to put it away |
| Rucksack: **Hold** and **Throw Away** | Hold puts the chosen item in the hand, and says **Put Away** when it is the one in it. Throw Away asks first, in the game's own window on this same screen, with **Yes** and **No** as buttons; the controller can answer it too, and your character stands still meanwhile. With a stack it also has a count, *5 / 11*, on all of it to begin with: a bar to drag or tap, and `−` and `+` at its sides, say how many go, and the rest stays in its cell (or in your character's hand). A grey button has nothing to do: no item is chosen, or the game does not let that one be thrown away (the watering can, say) |
| Friends: **Information**, **Track** and **Back** | Information shows the card of the person or the animal chosen (a touch anywhere closes it). Track follows that person with the compass, which stays on the main screen, and so does a tap on the magnifying glass of a row. Back comes out of the list |
| Tap the arrows beside the page's name, or swipe sideways | The next or previous page. The map is one more of that ring, with its own round icon (a folded map) and its own name: the Rucksack's left arrow goes to it, and its arrows go on to Friends or back to the Rucksack |
| Tap a tab's icon at the top right (Farm: farm, player, skills; Friends: people and the three kinds of animal) | That tab of the page (as the D-pad would) |
| Drag up or down on a list (Friends, the Farm page's lists) | Scrolls it, as on a phone: a row for each row's height the finger goes. A list the game enters with A first (Friends) is entered by the drag itself |
| Press and hold, or the right mouse button | Back (as the B button would), where there is something to come back from |
| On the map: tap a place | The cursor goes there (to the place nearest to it) and its window opens. **Back**, or a touch anywhere, closes it |
| On the map: drag | The map goes with the finger, once it is nearer |
| On the map: `+` and `−` | Nearer and farther: three touches go from the whole map to its nearest, and held down they go on. Grey when there is no more |

What can be touched looks like it: buttons that stand out and go in under the finger, with a picture of
what they do and the game's own word for it, in the disc's language. They take the place of the game's
guide to the controller's buttons.

The toolbox, the refrigerator and the game's other boxes stay on the main screen, as in the original.

While the second screen shows the menu, the field's buttons for the rucksack menu and the map open
nothing on the main screen (the second screen has them), and the map there is moved only by touch:
the real stick and buttons keep moving your character. The map page is drawn inside the menu's own
frame, as if it had always been one of its pages: the menu's background, the ring of tabs with the
map's icon and the name "Map" at the top, and the whole map, a little smaller, in a frame like the
other pages', with its two buttons beside it. Going to the map and back looks like the game's own
change of tab: the ring of tabs turns with the map's icon on it, the name changes at once, the page
fades into the menu's background, which stays (with the ring) while the other page loads, and the new
page fades in.

Where it shows:

- **Windows, Linux, macOS:** a second window. With two monitors it fills the one the game is not
  on; with one it opens beside the game's window if it fits on the screen, and otherwise in the screen's
  lower right corner, over the game and always on top. The mouse plays the finger. It never takes the
  keyboard from the game's window. Closing it turns the mod off until it is turned on again in F10.
- **Android:** another display: the lower screen of a dual-screen device such as the AYN Thor, or a
  monitor plugged into a phone (an `android.app.Presentation`, `SecondScreen.java`). Without another
  display nothing changes, and the device's screens stay as they are. Android's own buttons on that
  display are hidden while the menu is there (`SecondScreenBackdrop.java`).

The menu is the game's: the game draws it and runs it, the mod only sends it to the other screen
and turns touches into the buttons it reads. During talks, events, shops, sleep and the game's own
menus it closes, and it comes back when you are free again, on the page and tab it was on;
meanwhile the second screen keeps its last picture, mostly grey and a little darker, so it shows it
cannot be used right now (plain grey before it has shown anything). The same grey picture stays
while the menu closes and is made again (after a change of place, for instance), so the screen never
goes black in between; it comes back a moment after you are free (about half a second, most of it
the menu loading its files), and without the menu's opening sound, since you did not open it. Swinging a
tool changes nothing there: the page stays as it was, with the same item chosen. When what your
character does takes longer (fishing, eating, or the game asks something of its own on the main
screen), the page stays in grey and takes no touches until it is over, so nothing in the bag moves
under it.

How it works (`runtime/src/hle/game_mods/second_screen.cpp`, in the patches `runtime-second-screen*.patch`
and `aurora-second-screen*.patch` of `patches/wiicompiled/`):

| | How |
|---|---|
| The pause | Each menu is a "mode" of the game's scheduler (table `0x8050C2D0`, 19 modes of `0x24` bytes; menus are mode 16). While a mode runs, `0x8050C2D0+0x2B0` is set and about 35 systems hold still (the player `0x800ED744`, villagers, animals, the clock `0x8022D0F8`). The mod runs the menu outside the scheduler, so that flag stays clear |
| The menu | The main menu is the menu manager's (`0x805D2358`) id 10. `0x801A2824(&menu, &step)` makes the menu object (`0x6B2C` bytes: five layouts and the tabs `BB_CMenuBag` and the others) in steps (0 make, 1 wait until open, 2 wait until closed, 3 close, 4 destroy); `0x801A25CC` updates it and `0x801A273C` queues it for drawing. The mod calls the three from the field's update `0x8024EBB8` and drawing `0x8024F2A0`. Its darkening of the screen behind it (`0x8016A1F8`, `0x8016A204`) is left out, and so is its opening sound: the menus' sounds go through `0x8016D7D0(sound)` (33 of them, table `0x803F21E0`), and the mod skips them while its menu is being made, and sound 1 played as the rucksack menu enters its open state (`0x801A1EB8`, the call returning to `0x801A1EF4`) |
| The buttons | Aurora draws them (`AuroraSecondScreenDrawShape`, `lib/gfx/second_screen_shapes.cpp`): a box with round corners, a front that shows under its face, a shine, a shadow and a picture (a hand, a bin, a magnifying glass...), all worked out pixel by pixel in one shader, in the order they are asked for among the game's own layouts. Their words are the game's: `0x8022304C(layer, x, y, text, width, height)` adds one to the frame's list, in the style at `0x805F1688` (colour at `+4`), and `0x80222FA0` tells how wide it is. A button does its thing when the finger leaves it on it, and one a quick touch let go of stays in for five frames more, so that it is seen |
| The button guide | The menus' guide (`0x80165DE4` makes it, `0x80166264` draws it) has five rows, each a button of the controller's and its words. With the flag at `0x8060C790+0x830` the game leaves the rows out; the mod sets it while it draws the page, and keeps the guide (its words at `+0x674`, `0x20` bytes a row) to write on its own buttons what the rows of `−` ("Throw Away", "Information") and A ("Track") say |
| Save states | What the mod keeps of the game's memory (its page's object, the map's ring, whether the question up is its own) goes into each save state with that memory (`SaveStateWriteSecondScreen`, next to the others in `save_state_hooks.h`), and a load puts it back as it was when the state was saved. Kept from the frame before the load, they would point at objects the loaded memory does not have and the game would jump to address 0. What is only one frame's (the drawn lists, the panes, the finger) starts again |
| Releases | For now the mod is the US release's (RBIEE9): every address it uses is that release's. With the European one (RBIP99) it stays off, even when Config.toml or F10 turn it on. The game's functions it goes through (`FOREIGN_GAME_ADDR` and `FOREIGN_GAME_WRAPPER`) are in `wiicompiled/RBIP99-patch-address-map.txt`, so the European release builds and only runs the game's own. Their rows come from lining up the functions of `config/RBIEE9/symbols.txt` and `config/RBIP99/symbols.txt` in order by size, the pairing that gives the functions the table already had. `tools/port_release.py` writes them again from both discs |
| The rucksack's page | It is at `menu+0x32C`: its state at `+0x08` and the next one at `+0x0C` (4 choosing, 5 an item taken up, 6 how many of a stack, 7 that part taken up, 8 asking), its cursor at `+0x150` (column and row). A touch writes the cursor and has the page come into its choosing state again, so that it says what is under it, and then presses A. Only state 4 reads `−` (`0x801A025C`), so "Throw Away" presses B till the page is there. `0x80156C0C(item)` says whether the game lets it be thrown away. The game throws away a whole slot (`0x80107E1C(slot, -1, 0)` when the answer is Yes, and the hand's slot is emptied if it was that one). For only some of a stack the mod keeps what is left with the same function, `0x80107E1C(slot, item, count)`, and tells the game No |
| What the menu asks | Yes and No are the talks' question window, an object at `0x805B8E4C` that `0x801BD580` makes, `0x801BB2AC` updates and `0x801BD438` draws: its state at `+0x10CBC`, the choice the cursor is on at `+0x10CB8` and how many there are at `+0x10CB4`. One that the mod's page opened is drawn on the second screen over the page, darker, with its choices as buttons; touching one writes the choice and `+0x10CD0`, which takes it as A does. Meanwhile the mod answers "nothing" to everyone else who reads the controller. If a talk or an event starts with the question up, the last choice (No) is taken |
| The models | The items in the slots, the faces and the map's places are models in the draw lists at `0x8060C790+4*i` (27 lists; those added this frame are counted at `+0x564` and `+0x568`), which the 2D pass draws with `0x80064520` between the layouts. The menus use `+0x2C`, drawn after layer 1, and `+0x30` (the item taken up, a card's face), after layer 2. The field uses both too: `0x801CC9C8` puts the buttons beside what they do (1, A...) in the first one just before the pass, and the second one has the face of the person being tracked, in the compass. So that each screen keeps what is its own, `+0x30` points at `+0x40`'s list while the page's own code runs, and `0x801CC9C8` is given `+0x30` instead of `+0x2C` while the page is up. A list's drawing commands have 128 KB in those two and 16 or 32 in the other four, and nothing stops the game from writing past them: the map's places alone take 40, so they stay where the game puts them |
| What goes to the second screen | `0x801A273C` appends its layouts to the four layer lists at `0x8060C790+0x6C` (count at `+0x400`) and its words to the frame's list (`0x805EC688`, `0x28` bytes each, count `0x806B419C`, layer at `+0xC`). The frame's 2D pass (`0x8024C71C`) draws each list with `0x8006CB04` and the words of each layer with `0x80222D4C`; the mod draws the entries its call added between `GXBeginSecondScreen` and `GXEndSecondScreen`, and the rest as always |
| Touches | The menu reads its buttons through `0x8004B5D0` (pressed), `0x8004B908` (repeating) and `0x8004B464` (held). While the mod updates the menu they answer from the touches: `0x10` decide, `0x20` cancel, `0x4`/`0x8` next/previous tab (the tab is at `menu+0x28`), `0x10000`–`0x80000` the directions. `0x10000`/`0x20000` are one pair of directions and `0x40000`/`0x80000` the other (the helpers `0x800F5C44`, `0x800F5D5C`, `0x800F5CD0`, `0x800F5DE8`); which of a pair is which, the mod checks on the cursor itself. On the pages other than the rucksack a tap is walked to by reading the menu's panes (nw4r `lyt::Pane`: global matrix `+0x84`, size `+0x4C`, name `+0xBC`) and stepping the cursor pane (`CMN_000_select`, drawn around a 48-pixel slot) towards it; the panes `cursorL` and `cursorR` are the arrows beside the tab's name. A press the page does not read in that frame waits for one in which it does, and turns asked for while the page changes are kept, so quick touches are not lost |
| When it closes | A mode starting (`0x8050C2D0+0x2B0`; its number at `0x8050C2D0`, and 3, the player in the middle of an action, does not count) or another menu in the manager closes the mod's menu (steps 3 and 4 at once, where the game takes a frame or two: so its last picture is waited for first (`GXDrawDone`), or its textures would be read from memory the talk is already using); it is made again four frames after the player is free (player `*(0x80501D58+0x50)`, state `+0x5E0`, action `+0x3438`, as `0x800ED55C` checks), and turned back to the tab it had. The game opens its menus with `0x801CAFE4(id)` (from the field `0x80128074`: `0x100` the rucksack menu, id 10; `0x2000` the map, id 12; `0x2` the tool ring, id 1); the mod wraps it to put its own menu away first, because the game's menus load their files into the same heap |
| The tabs within a page | The icons `icon_*` in a row at the page's top right; `tab_*` is the raised tab behind the one shown. `0x80000` (D-pad) goes to the next one round and `0x40000` to the one before; the mod presses one at a time and waits for the page to show it, because a press made while the page changes is lost |
| The map | The map is the manager's id 12 and an object of its own: `0x8017DCDC(&map, &step)` makes and closes it as `0x801A2824` does the menu, `0x8017D868` updates it and `0x8017DAD4` queues it for drawing; its states are at `map+0xC` (8 closing, 9 closed). Its cursor is at `map+616`/`+620` in the map's units, and what is in view at `+48`/`+52` (middle) and `+40`/`+44` (size) on a 640 x 480 picture: a tap is turned into those units, then A. The size goes from 842.1 x 631.6 (the whole map) to a third of it, 5% a frame while C or Z is held, which is what the two buttons do. A drag moves the middle and the cursor by what the finger goes, within the map; the stick (`0x8004BA68` x, `0x8004BBA8` y) reads 0 meanwhile, as it moves your character. The window about a place is open while its pane `TxtT_00_BLDname` is there |
| The map page | The mod builds the menu's frame for it from the menu's own layout packages: `0x8019E8A4` loads packages 1 (the background) and 13 (the ring of tabs, `menu_CMN_000_Mring`), `0x8019F904` waits for them and `0x8019FAB8` frees them. Each is a holder of `0x8C` bytes (`0x8019DA00` makes it, `0x8019EE68` builds the package into it, `0x8019E438` starts it, `0x8019DE40` plays an animation (the ring's round icon, 1), `0x8019DCD0` shows it, `0x8019DC08` updates it and `0x8019DC48` queues it in a layer). The ring's texture `Mring_icon.tpl` (256 x 64) has only the four tabs' icons, so the mod writes its own 64 x 64 map icon (`second_screen_map_icon.h`, RGB5A3) into the pane `icon`'s texture (material `+0x28`, its GX memory `+0x40`). The name is the menu's title object (`0x8016F748` makes it, `0x8016F7FC` sets the Rucksack's own message for its size and colour, `0x8016F880` draws it) with its words pointed at the mod's "Map" (in the disc's language). The map's own layouts, models and words are drawn into an inset of the screen (aurora's `GXSetSecondScreenInset`: 66% of the screen, under the ring, with room at its right for the buttons), in a frame drawn with the shapes above |
| Going to the map and back | The game's change of tab is `0x801A1A78`: it plays the ring's arrow animation (10 next, 12 previous; their flash counters at `menu+0x30` and `+0x38`), turns the ring with `0x8019DE40` to the new tab's animation (table `0x804A7618`; the ring's animations 1 to 8 are its icons, the odd ones rolling the texture a quarter over 13 frames) and sets the title (messages at `0x803F4BB0`). The mod does the same with its own rings: from the menu it turns the menu's ring (`menu+388`) with the map's icon written into the slot it rolls to (in a copy of the ring's texture) and sets the title to "Map"; from the map it turns its ring to the tab it goes to. Then it fades the page out, with the menu's two covers (the copies of the background and window at `menu+528` and `+668`, shown with `0x8019E218`, their alpha set with `0x8019E42C`) or, on the map, a background holder of its own over the page; keeps the background, the ring and the name on screen while the other page loads (over the cover, so that they stay solid; the background's animation goes on from the frame it was in); and fades the new page in once it has all it shows: its name, its buttons, the map's icon and, on the map, no button guide. The icon rolls backward from the frame before its last, which shows as its first. The menu opens on the tab it goes to through the saved tab `0x80502C0C`. Back on the map, with no place's information open (no `TxtT_00_BLDname` pane), is turned into the left arrow, so it goes back with this change of tab instead of the map closing itself and the menu being made after it |
| Scrolling a list | A drag mostly up or down (20 pixels, at least 1.5 times as far as sideways) on a page with a list (the pane `MAIN_006_p`, rows of 48) scrolls it a row for each row's height the finger goes. The menu scrolls only when its cursor goes past the rows shown, so the cursor is taken to the last row first and goes on while the list's arrow (`CMN_000_scrollC`) says there are more. If the page does not read up or down yet (the Friends list, which takes A before its rows), A goes first |
| Taking an item in hand | The game's data `*(r13-27296)` keeps the hand's slot at `+0x55D58` and the rucksack's 30 slots at `+0x55D5C` (the item in the upper 16 bits). Holding an item (the button, a double tap or a drop on the hand's cell) waits for the player to be free, sets the slot with `0x8011203C` and calls the player's hold (`0x800F416C`, its vtable `+0x54`, with the item, or -1 to empty the hand), as the game's tool ring does. The cell and the dragged item are copies of the slot's drawing: the slot's layouts and models drawn again, moved, and cut to its 48-pixel cell (aurora's `GXSetSecondScreenClip`); a model list is emptied as it is drawn (`list+4`), so the mod puts it back before each copy. The hand's cell is on a tab raised from the page's box, drawn with the shapes above, with its words ("In hand", "En la mano", "En main", "In der Hand", "In mano", picked from the disc's "Friends" word). An item taken up shows a second `CMN_000_select` on its slot: a double tap (two taps on one item within 0.45 s) puts B after the first tap's A, and so does a tap off the grid. The layouts are 640 x 480 and the game draws each into its 448 lines (`0x80068954`: the layout's rectangle as the projection, a 640 x 448 viewport), so a finger's height and a copy's place are turned by 448/480 |
| The second screen (aurora) | `GXBeginSecondScreen` suspends the frame's pass and draws to a picture of its own, at the frame buffer's height with the frame's proportions, with the viewports and scissors the game sets mapped onto it and without the wide picture: the game's whole visible 640 x 448 picture (not the 640 x 528 of the frame buffer), and with the squeeze the game gives its 2D in 16:9 undone, so the menu fills the screen with its own shape. A screen up to 30% taller than that shape (an AYN Thor's lower one) is filled to its full height, the picture stretched. After the frame's last present, aurora draws that picture to a second surface (an SDL window, or the Android display's `ANativeWindow`) and presents it, without waiting for its vsync when the surface allows. All that goes to it in a frame is one render pass, whatever the number of times the game goes back and forth, and the frames that frame interpolation inserts leave it out, as it is presented with the game's own frames only. While the menu is away the mod sends `GXSetSecondScreenPaused(GX_TRUE)` instead of drawing (a command of the frame, so that the picture turns grey, or back to colour, with the frame that says so): the picture is kept and drawn with a grey copy (`fs_grey`: two thirds grey, at 85%) on a dark grey background. It does the same on a frame where the page draws nothing (its first frames after being made again, about ten after a change of place, and a menu closing itself), rather than presenting a black picture: only what the menu or map, and the page's background and ring, drew counts, not the mod's own shapes |

**Known / not tested.** Tested on Linux with a second window and the mouse, with the picture wide
and 4:3, in English, Spanish and German, and with windows from 320 x 240 to the shape of an AYN Thor's
lower screen: everything in the table above; the question answered by touch and with the controller;
tools, the hoe outside, drinking and petting with the page up; the toolbox, the wardrobe, the diary and
sleeping; leaving the house; a talk with Finn and a purchase by telephone, with the page back afterwards
on the same item and what was bought in it; the grey second screen while the menu is away; save states
made on the map and with a question up; seven minutes with touches only; part of a stack thrown away with
a finger, with the controller, from the hand's cell and from the "how many" row; and the turns between the
map and the menu, and the way back from a talk, looked at picture by picture. Earlier versions of the mod ran
on Windows and on a real AYN Thor. Not tested: other dual-screen Android devices, macOS. A device whose
second display only presents at its own vsync (FIFO) may slow the main screen a little.

### Second player's heart (`second_player_heart`)

Off by default, in the launcher's Mods tab under Quality of life (also in RecompLauncher, and live in
*F10 > Mods*). On the Wii somebody else could take a second Wii Remote and point it at the screen: a
red heart with "2P" under it went where they pointed, and rubbing people and animals with it made them
like the player a little more. The game's manual does not say so. With this mod no other Wii Remote is
needed.

![The second player's heart over a sheep that likes it](images/second-player-heart.jpg)

| | |
|---|---|
| Moving it | The mouse or, on a touch screen, a finger (on a device with two screens, on the main one). While a controller is in use the on-screen buttons stay hidden, and the finger presses none of them. With *Move it with a second controller* on and two controllers connected, the left stick of the last one, which then does nothing else |
| A rub | Take the heart over somebody and away again, over and over: fifteen times are a rub. After three seconds away from them the count starts again |
| What it gives | The same as in the original. The first rub of the day makes them happy; the second gives 5 points of affection (the most is 1000, or 2000 for the player's wife or husband), and then there are no more that day. For farm animals and pets the game never starts that count again, so each of them gets its 5 points once |
| A | A tap is A, as always, and so is a click that stays where it is, held down or not. A finger that moves or rests is the heart's, and so is the left button while it moves |
| When there is one | While the player walks around, and with the photo camera out, where the game uses it to have people look at the camera. In talks, scenes, shops and menus there is none, and the mouse and the finger work as usual. It goes away 3 seconds after the mouse stops, 5 after the stick does |

What the game does, and what the mod changes (`runtime/src/hle/game_mods/second_player.cpp`):

- While the player walks around, 0x801DAE4C runs once a frame. For each of the controllers 2 to 4 it
  asks whether it is connected (0x8004B3B8) and where it points (0x8004C760), places its heart
  (0x801DAABC) and follows a line from the camera through that point to find who is there (0x801DB04C).
  0x8008E160 counts the times and gives the affection (0x8008B6D8). How many rubs somebody had today is
  kept with them in the saved game (0x8010A5A8 reads it), and the new day's 0x8009B374 clears the
  villagers'.
- The mod answers those two questions for the second player, and only while 0x801DAE4C is the one
  asking. Nothing else in the game learns of another controller. That matters: where up to four can
  play (0x8019C73C), everybody with a controller connected is let in and waited for.
- The heart is drawn on the flat picture, of 640 x 480, and the line goes through the 3D one, of
  640 x 448 and wider with the wide picture. So each question gets its own numbers
  (`GetGamePicturePlace`), and what is under the mouse is what the heart touches. The heart of a real
  second Wii Remote gets the wide picture's part of that too.
- The hearts are models of the same list as the face in the compass, and with the wide picture what that
  list has at the bottom left goes to the side of the window (see *Clock and money at the sides*). The
  hearts now stay where they are.

Tried on Linux with the US disc: the mouse, the mouse as a finger (with the on-screen buttons shown, and
hidden by a controller), and two made-up controllers; a villager, a sheep and the pet, with the affection
read before and after; several nights; a talk, a shop, the rucksack, the photo camera and the question at
the bed; the picture wide, 4:3 and in a tall window; and the mod turned on and off from F10. Not tried: a
real touch screen, a real second Wii Remote, the European disc.

### Save states on the controller (`save_state_buttons`)

Off by default, in the launcher's Mods tab under Quality of life (also in
RecompLauncher, and live in *F10 > Save states*). It is not a change to the game: it lets the
controller use the save states. Hold Back (View, Select, Create, −) and press RB (R1, R) to save the
chosen state, LB (L1, L) to load it, or the D-pad's right for the next state. While the hold button
is down the game does not get the controller, so neither button does what it does in the game, and
the Faster walking switch (LB at first) does not change. On the keyboard F5, F7 and F6 always work.
The keys and buttons can be changed in the launcher's Controls tab or in *F10 > Save states*; they
are kept by the button's place (`save_state_<save|load|slot|hold>_key` and `_button` in `[mods]`),
so they are the same buttons on an Xbox, PlayStation or Nintendo controller, and both menus show
the names of the controller that is connected.

### Cheats (`cheat_infinite_stamina`, `cheat_infinite_money`, `cheat_infinite_lumber`, `cheat_infinite_stone`, `cheat_infinite_feed`, `cheat_stop_time`, `cheat_villager_affection`, `cheat_animal_affection`, `cheat_breed_any`, `cheat_no_aging`, `cheat_grow_overnight`, `cheat_short_pregnancy`, `cheat_never_sleepy`, `cheat_never_fatigued`, `cheat_quick_tool_skill`, `cheat_never_mad_livestock`, `cheat_no_weeds`, `cheat_shining_crops`, `cheat_items_stay_99`)

In the launcher's own Cheats tab (next to Mods) and in the game's F10 menu, under Cheats, where
each can be turned on and off while playing: the change applies at once and is saved to the same
line of `Config.toml`. All off until turned on. In `Config.toml` they
are lines of `[mods]` like any mod. Infinite stamina keeps
the stamina bar full; infinite money keeps the money at 999,999 G; infinite lumber and infinite
material stone keep each at 9,999; infinite feed keeps the fodder and the bird feed at 9,999;
stop time leaves the clock still
while you play (sleeping still goes on to the next day, and scenes that move the time on still do).
Faster villager affection and faster animal affection make what raises the hearts raise them so many
times as much (×2, ×3, ×4, ×8, ×16 or ×64: `cheat_villager_affection_times` and
`cheat_animal_affection_times`, 2 when missing); what lowers them lowers them as always. In the F10
menu the number shows under each while it is on.
For breeding (TNTkryzt's Gecko codes and an idea by sandwich11132, issue #8): breed without limits
lets the farm's animals be bred when the game would say no; animals do not age keeps their age as
it is; animals grow up overnight makes a young animal grown up the next day; and shorter pregnancy
has a pregnant animal give birth within 3 days. **Being tested.**
From TNTkryzt's list in issue #22 and FarhanHA442's issue #19: never sleepy keeps the hours you
have been awake at zero, so it never gets late enough to be sleepy; never fatigued keeps at zero
the nights you went to bed worn out, so you are never left fatigued or ill (that is what infinite
stamina alone does not stop, issue #19); quick tool skill makes each use of a tool raise its skill
so many times as much (`cheat_quick_tool_skill_times`, as the affection ones); farm animals never
upset start a farm animal one step above the worst mood when the day would start it there (an ill
one is still ill); no weeds stops the new weeds of each night (the ones already there stay, and so
does what a storm leaves); best crops always draws the best quality for a crop (shining ones once
the game allows them in your file, one step below until then); and stacks stay at 99 keeps at 99
anything you have two or more of in the rucksack, leaving alone what does not stack (tools,
cameras, keys and maps). The farm animals', the weeds' and the crops' ones are **being tested**.

**Set amounts and give items** (issue #25) is a part of the F10 menu's Cheats only, at its bottom:
it sets the money, the stamina, the affection of one villager (0 to 1000, 100 a heart; their names
come from the disc), or a tool's level (1 to 5, or its exact skill), and gives any item of the game,
chosen by its kind (tools, seeds, crops, fish, dishes, ores and gems...) and its name, 1 to 99 at a
time (one at a time for what does not stack). It says how many of the rucksack's slots are used,
and when the item does not fit (no slot free and no stack of it with room) Give stays off: the game
would make you throw something away, and tools cannot be thrown. Each shows what the game has now next to it; the
game does it in its next frame while you are playing, and saving in the game keeps it. The
launcher's Cheats tab says where it is, under every cheat: it changes the game you are playing,
so it is only in the game.

Where the game keeps what they change (`runtime/src/hle/game_mods/animal_parade_cheats.cpp`):

- `*(0x806B3B80)` is the game's state; the money is at +0x1454 and the stamina and its maximum at
  +0x1468 and +0x146C (800 for a new farmer). Once a frame, from the player's update, the cheats set
  the money to 999,999 when it is lower and the stamina to its maximum. `*(0x806B3A24)` is where the
  last save file was read to: the same place right after loading, another one once the save screen
  opens (issue #28).
- The fodder, the bird feed, the lumber and the material stone are at +0x1458, +0x145C, +0x1460 and
  +0x1464: game variables 0x29 to 0x2C, each from 0 to 9,999 (the limits the game keeps at
  `*(0x8050AA10 + 8)`, 12 bytes a variable). Told apart by who changes them: the shops add items
  0x4CE (Fodder) and 0x4CF (Bird Feed) to the first two, and the carpenter takes a building's cost
  from the last two. The cheats put each at 9,999 when it is lower, once a frame.
- 0x80107944 is the clock's tick (two seconds of game time). The field's update calls it every frame
  while the clock runs (from 0x80129580); stop time leaves out that call only, so a script that moves
  the time on (0x8010EEFC, thirty ticks for a minute) still does.
- The affection cheats wrap the two functions the Gecko codes of issue #8 change, and multiply the
  change on its way in when it is more than 0 (never past 100,000, so the game's own sum cannot
  overflow). 0x8010A2E4 (a character in r3, the change in r4) adds the change to that character's
  affection (at 0x8010A470) and keeps it between 0 and its most (1000 for a villager); the villagers
  are characters 1 to 63, the Harvest Goddess (52), the Witch Princess (59), the Harvest King (60)
  and the Wizard (61) among them, and any other character is left alone. 0x8008B6D8 (an animal in
  r3, the change in r4) is the same for an animal of the farm or a wild one (at 0x8008B700). Each
  raised change goes to the log as `[affection] villager <n>: +X raised to +Y` (or `animal`), the
  first 40.
- Game variables (the ones the limits above are for) are kept at `*(0x806B3B80) + 0x1398` plus
  their place in the table `0x8050AA10`. Never sleepy and never fatigued put variables 0x32 (the
  hours awake: the clock adds 1 each hour, up to 24, at 0x80107AE8) and 0x33 (the nights gone to
  bed worn out: 0x8012BBD8 adds 1 at 0x8012BD2C, and 0x8012A7D4 makes the farmer ill at 3) at 0
  once a frame.
- The tools' skills are variables 0x3B to 0x40, in this order (tried in the game, it isn't the
  items' order): hoe, sickle, axe, hammer, watering can, fishing rod. A tool's use puts what it earns in the player (+0x3B0C the tool, -1
  for none; +0x3B10 how much), and 0x800D1730 adds it (through 0x801075C0) and puts it back at 0.
  Quick tool skill raises that number before the player's update and after it, once a use, and logs
  the first 40 as `[tool skill] tool <n>: +X raised to +Y`.
- 0x800915F0 sets an animal's mood (its data +0x44, 0 the worst) in its new day (0x8009116C);
  +0x48 is 1 while it is ill. The cheat writes 1 after that day when it is 0 and the animal is well.
- 0x80244750 spreads new weeds over a field each night, as a percent of its free ground taken from
  a table of six 16-bit numbers for each value of variable 1 (0x804AEEF0 in the US release, found by
  what it holds): the first two are the least and the most. No weeds puts those two at 0 while on
  and back when off. A storm's mess (0x80240D14) comes from elsewhere and stays.
- 0x80244B60 draws a crop's quality from 0 to 99 against `{50, 30, 15, 5}` (16-bit, at 0x806B3120);
  the best one also needs flag 0x5F9, or it comes out one below. Best crops writes `{0, 0, 0, 100}`
  there while on, after checking it holds one or the other.
- The rucksack is at `*(0x806B3B80) + 0x55D5C`, variable 0x27 slots of a 16-bit item and a 16-bit
  count (-1 an empty slot, 99 the most). Whether an item stacks is the lowest bit of the 16 bits at
  +0x4A of its 0x50-byte record in `param_la/<language>/<male|female>/item/item.dat`, after three
  numbers of 4 bytes (the game reads the same bit at 0x80156B74).
- Set amounts writes the money and the stamina where the other cheats look; a villager's affection
  at `*(0x806B3B80) + (n - 1) * 0x400 + 0x1B98` plus its place in the table `0x8050AA24`; a tool's
  skill in its variable, between that variable's limits. A tool's level is where the game says it
  starts: it loads the table from its data into `*(0x80500E80 + 0xC)` (0x24 bytes a tool; levels 2
  to 5 start at +8, +0xC, +0x10 and +0x14, which 0x80089110 compares the skill with), and each tool
  has its own: the hoe 0, 150, 2400, 21600 and 43200; the sickle, the hammer and the watering can
  0, 210, 3360, 30240 and 60480; the axe 0, 126, 2016, 8064 and 24192; the fishing rod 0, 1050,
  9000, 48000 and 99000. An item's kind is the 16-bit number at +0x44 of its record
  in `item.dat` (0 to 5 the six tools, 8 seeds, 11 crops, 16 fish, 17 dishes, 22 ores and gems,
  33 key items...). An item goes in the game's queue of items
  to give (`0x80502180 + 0x9C`, 30 pairs of a 16-bit item and count, -1 an empty one), which
  0x80122D90 empties into the rucksack (0x8010DC5C, 0x80107E88). With no slot free it opens Items
  Obtained ("You have too many items! Choose an item to throw away."), where B does not close it
  and tools are crossed out; a stacking item that has a stack with room joins it without asking.
  The panel gives only what fits, counting the items still in the queue as a slot each.
  The villagers' names come from `param_la/eng/male/init/valPeopleDataBase.dat` (63 records of
  0x258 bytes at the end, the name at +0x14).

- The four breeding cheats do what TNTkryzt's Gecko codes in issue #8 do, with the functions around
  what those codes change. A farm animal keeps at +4020 a pointer to its data: +64 the days it has
  grown, +72 a 1 once it is grown up, +80 its age (a number the day adds to), +108 the days left until
  it gives birth (-1 when it is not pregnant). Breed without limits wraps 0x801B4660, the breeding
  menu's check (0x801B5250, called at 0x801B52FC): it returns 0 when breeding can go on and a reason
  when not, and with the cheat every reason but 2 becomes 0, as the code at 0x801B52FC does.
  0x8009116C is an animal's new day: it adds to the age (0x8009124C), grows the animal (0x80091494)
  and takes a day off a pregnancy (0x80091270). No aging puts the age back as it was; a shorter
  pregnancy leaves never more than 3 days before that day. Growing up overnight starts that day's
  growth at 29 days (the day's +1 makes 30, what the code at 0x800914BC sets). Each leaves a
  `[breeding]` line in the log.
Tried: the money, the stamina, the lumber, the stone and the feed in the cloud, after saving and sleeping too. Stop time still has to be tried outdoors.
Faster animal affection: petting a wild chipmunk at ×64 (+10 raised to +640). Faster villager
affection still has to be tried.
Quick tool skill: watering at ×4 (+1 raised to +4). Set amounts: the money; giving a tool (it comes
alone) and turnip seeds (they stack, and stacks stay at 99 took them to 99); the hoe at level 4,
then 5 (the game said the hoe was maxed and gave a Power Berry); the level lists of the six tools;
the watering can's exact skill (5000 is level 3); every kind of item shows its own items, and the
search finds them by any part of the name, in capitals too; with stacks at 99 off, 3 Rainbow Trout
gave 3, a Gold Sickle came alone, and 150 Rice Balls asked became 99; the money, the stamina and
Gill's affection, set to 12345, 50 and 500. Leaving the menu open for minutes makes the game say
the Wii Remote's communications were interrupted, as on a Wii left alone; A goes back to the game.
The rucksack full (30 of 30): one more tool opened Items Obtained, which made me throw the brush
away; two Herbal Teas joined the eleven already there without asking.

---

## Español

El port puede cambiar el juego con **mods**. Cada uno es un interruptor en la pestaña **Mods**
del launcher y se guarda como una línea en `UserData\Config.toml`:

```toml
[mods]
romance_any_gender = true
```

Todos los mods empiezan apagados, así que de inicio el juego es el original. Un cambio en el
launcher se aplica la próxima vez que se abre el juego.

Mientras juegas, el menú **F10** del juego tiene los mismos mods en **Mods**
(`runtime/src/hle/game_mods/mods_menu.cpp`) y escribe las mismas líneas. Transiciones más rápidas (y su ajuste Ultrarrápidas),
sin avisos de botones, el menú en una segunda pantalla, el corazón del segundo jugador y los dos mods de velocidad
cambian al momento; sin logos al inicio, amor para todos y la cámara libre actúan al abrir el juego, así que el menú
dice que se aplican la próxima vez que se abra.

### Cómo se hace un mod

Los mods viven en el runtime de WiiCompiled, en `runtime/src/hle/game_mods/` (dentro de
`patches/wiicompiled/foreign-game-addresses.patch`). Un mod puede cambiar dos cosas:

- **El código del juego.** `FOREIGN_GAME_WRAPPER(RBIEE9, <dirección>, Nombre)` pone una función
  de C++ delante de una función del juego. La función traducida del juego se conserva, y el
  envoltorio puede correrla con `GuestFunctions::BaseTranslation(dirección)(ctx)`, antes o después
  de lo suyo. Con el mod apagado, el envoltorio solo corre la original.
  `tools/export_wiicompiled_layer.py` pone cada envoltorio en `natives.cpp` como
  `REGISTER_NATIVE_WRAPPER_AS`, así el traductor conserva la función y la llama a través del
  envoltorio.
- **Los archivos del juego.** Un mod nunca trae archivos del juego. Al abrir el juego, lee el
  archivo que necesita del disco del jugador, escribe su copia cambiada en
  `UserData\Cache\Mods\<mod>\` y registra esa carpeta como una capa sobre el disco
  (`GameMods::RegisterDiscOverlay`): el juego lee entonces la copia en lugar del archivo del
  disco.

### Amor para todos (`romance_any_gender`)

Cualquier candidato o candidata puede enamorarse de quien juega y casarse, sea hombre o mujer.
**En pruebas.**

Lo que hace el juego y lo que cambia el mod:

| | Juego original | Con el mod |
|---|---|---|
| El sexo de quien juega | La variable `0x23` del juego (0 hombre, 1 mujer), que lee `0x801071A8` | Igual |
| Quién es candidato | Un hombre: los personajes 1-8, la Diosa de la Cosecha (52) y la Princesa Bruja (59). Una mujer: 9-16, el Rey de la Cosecha (60) y el Mago (61) | Los veinte, para cualquiera |
| Eventos de corazón | `event/trig_love.db` marca cada evento con `attr "man"` o `attr "woman"`, y `0x8012E07C` solo lo inicia para ese sexo | La copia quita esa línea en todos los eventos de un candidato (los que `event/varSet_love*.db` le da), también la boda y los de los hijos |
| «¿Es mi candidato?» | `0x801DA2EC`, `0x801DA5BC` y `0x8010F0B0` responden según el sexo de quien juega | Envueltas: responden por el personaje, como si quien juega fuera del sexo con el que el original lo empareja |
| La ropa de la pareja | `0x80181FF4` busca a la pareja en la tabla de vestuario como «esposa» o «esposo» según el sexo de quien juega, y cada candidato solo aparece en un papel | Envuelta: si el papel no encuentra nada, busca en el otro |

**Para probar.** Con el mod encendido y `romance_any_gender_testing = true` en `[mods]` (una línea
para hacer el mod, no para jugar), F10 > **Mods** tiene una parte de pruebas con *Ready to propose*: carga
una partida, elige un candidato, púlsalo y guarda en el juego. Pone los corazones de ese candidato
al máximo, marca como vistos sus eventos de corazón anteriores a la pedida (las banderas que piden
sus condiciones en `event/prm_love.epc`) y amplía la casa una vez. *Hold a Blue Feather* le da la pluma
(objeto 1269) a quien juega como la dan las escenas del juego (una cola en `0x80502180 + 0x9C` que el
juego vacía en la mochila) y se la pone en las manos, para darla en seguida. La pedida pide la pluma
en la mochila: una que solo está en las manos se toma como un regalo normal. *Confession at any hour*
(se lee al siguiente arranque) hace que la declaración del candidato empiece en su propio punto
frente al faro a cualquier hora del día en vez de solo por la tarde. La pedida queda como en el
juego, dándole al candidato la Pluma Azul: su escena empieza con quien juega ofreciendo la pluma, y
empezada de otra forma (hablando con las manos vacías, al salir de la casa) la pantalla se quedaba
en negro.

**Los diálogos.** El disco trae los textos de amor de cada candidato en una versión para jugador
hombre y otra para jugadora mujer (`msglang/<idioma>/male` y `female`), y el juego elige la carpeta
según el sexo de quien juega. Pero en el juego original una mujer nunca corteja a Renee y un hombre
nunca corteja a Gill, así que los paquetes `female` de las candidatas y los `male` de los
candidatos nunca se veían, y algunas de sus frases todavía le hablan a quien juega, y de la pareja,
como lo haría la pareja original. El mod (`romance_lines.cpp`) corrige esas frases en sus copias de
los paquetes, así que solo las parejas del mismo sexo ven el cambio:

| Ejemplo (español) | Dos mujeres | Dos hombres |
|---|---|---|
| Al volver a casa | "¡Bienvenido a casa!" → "¡Bienvenida a casa!" | "¡Bienvenida…" → "¡Bienvenido…" |
| La boda | — | "Puedes besar a la novia." → "Puedes besar al novio." |
| Cómo puede llamar la pareja a quien juega | "Marido" → "Esposa" | "Esposa" → "Esposo" |
| Cómo llama el hijo a quien juega | "Papá / Papi / Papaíto / Padre" → "Mamá / Mami / Mamita / Madre" | al revés |
| Las dos personas | "juntos", "los dos", "recién casados", "buenos padres" → "juntas", "las dos", "recién casadas", "buenas madres" | (ya está bien) |
| Hablándole a quien juega | "ocupado", "seguro", "tímido", "atento"… → "ocupada", "segura", "tímida", "atenta"… | al revés |

Cada corrección es un trozo de un mensaje y lo que lo sustituye: 170 en español, 58 en inglés de
EE. UU. (donde casi todo es neutro: "Dad / Daddy" y "Mom / Mama", "kiss the bride", "husband and
wife") y 61 en inglés británico. La versión europea reescribió buena parte de su español y su inglés
británico, y muchas de esas frases ya le van bien a la pareja: recibe 123 en español, las mismas 58
en inglés de EE. UU. y 57 en inglés británico, algunas escritas para su texto (una corrección puede
decir para qué versión es). Si el trozo no está en el disco, esa corrección se omite y queda en el
registro. Los paquetes de la Princesa Bruja para una mujer reciben el mismo tipo de correcciones
("boyfriend" → "girlfriend", "novio" → "novia"). Las frases sobre los hijos mantienen las
palabras del original, como hace el original con cualquier pareja. Francés, alemán e italiano
reciben el mismo tipo de correcciones: 201, 60 y 87 en el disco de EE. UU., 203, 60 y 151 en el
europeo (en alemán los adjetivos no cambian según la persona, así que necesita menos).

**La boda.** La boda de cada candidato (L000007) es la escena original, con un cambio para una
pareja del mismo sexo. Su última toma, la foto frente a la iglesia, tiene al novio cargando a la
novia: los dos se colocan en el mismo punto y hacen el movimiento `0x225`, así que dos novias o dos
novios acaban uno dentro del otro. El mod (`romance_adoption.cpp`) responde a esas bodas (el
envoltorio de `0x801320B4`, abajo) con copias de `loveGirl/LG_L000007.opb` (dos novias) y
`loveBoy/LB_L000007.opb` (dos novios) escritas en `script/test/sample/sample_120.opb` y
`sample_121.opb`, que el disco no usa (archivos 18421 y 18422). En las copias esa toma los pone uno
al lado del otro, como en los votos: quien juega se mueve 0,45 en x y la pareja al otro lado, y
hacen `0x8D` (el festejo de quien juega antes en la escena) y `0x33F` (el de la pareja, que hacen
candidatos de los dos sexos) en lugar de `0x225`. Nada más cambia.

**Los hijos: la adopción.** Después de la boda, los eventos de cada candidato siguen con la
familia: L000015, a la hora de dormir, la pareja propone tener un hijo (y si niño o niña); L000016,
días después, el parto; L000017 a L000020 el bebé creciendo; L000029 y L000030 el segundo hijo,
igual. Para una pareja del mismo sexo el mod (`romance_adoption.cpp`) pone escenas nuevas en su
lugar, con los mismos tiempos que el original:

1. L000015 (L000029): a la hora de dormir la pareja pregunta, con sus propias frases, como en el
   original: ¿un hijo? ¿niño o niña? Dice que se lo pedirán a la Diosa de la Cosecha, que escucha a
   quienes se quieren de verdad.
2. Como tras la pregunta original, la pregunta queda hecha y la orden `0x319` pone el parto en el
   calendario del juego dos semanas después (`0x8021B150`; la entrada del día `0x10`, o `0x11` para
   el segundo hijo). Ese día el propio juego inicia L000016 (L000030).
3. L000016 (L000030): la Diosa de la Cosecha aparece en la casa con un bebé: ha visto su gran amor
   y les da el bebé en adopción. Quien juega le pone nombre.
4. La Diosa se va y la escena termina como el parto: cómo será el bebé, el libro de crianza (primer
   hijo), los corazones de la pareja, el bebé en la familia.

**La Diosa y el Rey de la Cosecha.** Sus escenas son las suyas (`loveGdss/GDSS_*.opb` y
`loveGod/GOD_*.opb`, eventos 2815-2861 y 3069-3115), hechas para un hombre que se casa con la Diosa y
una mujer que se casa con el Rey. Con el mod una mujer puede casarse con la Diosa y un hombre con el
Rey, y esas escenas les salen tal cual, salvo estos cambios:

- Sus frases: el paquete de la Diosa para una mujer y el del Rey para un hombre nunca se habían
  visto, y hablan como la pareja original: "¿Estás ocupado?", "¡Son marido y mujer!", "Eres un padre
  fabuloso", el hijo diciéndole "papá" a una mujer o "mamá" a un hombre. `romance_lines.cpp` las
  arregla como las de los aldeanos, en los seis idiomas.
- La Diosa ya trae a su bebé por magia (GDSS_L000016): no cambia nada más.
- Los partos del Rey (GOD_L000016 y GOD_L000030, eventos 3090 y 3106) tienen a quien juega
  esperando al bebé: se siente mal (movimiento `0x93` con gotas de sudor, efecto `0x6D`), se acuesta
  y queda en cama tras el parto. Para un hombre el mod pone copias (`sample_118.opb` y
  `sample_119.opb`, archivos 18419 y 18420) donde quien juega celebra (`0x8D`) con destellos (efecto
  `0x74`) y, tras el fundido, nadie va a la cama: en lugar de quedar acostado como si hubiera dado a
  luz, quien juega sigue de pie donde estaba, el Rey y el bebé quedan frente a él, cara a cara, y
  todas las tomas después del fundido los muestran de lado (como la escena de la Diosa que hace el
  mod en la misma casa). Las frases del Rey ahí dicen que le pidió a la Diosa de la Cosecha un bebé
  para los dos, y que cierre los ojos un momento.
- Sus bodas no tienen una toma de uno cargando al otro, así que salen tal cual.

| | Cómo |
|---|---|
| Qué escena pone un evento | Una tabla en `0x80485160`, 12 bytes por evento; `0x801320B4` devuelve el archivo de la escena. El mod la envuelve: para L000015 y L000029 de una pareja del mismo sexo responde con escenas de prueba que el disco no usa, en `script/test/sample/`: para L000015 y L000029 `sample_125.opb` y `sample_126.opb` (la pregunta), para L000016 y L000030 `sample_127.opb`, `sample_122.opb` (primer hijo, si juega un hombre o una mujer) y `sample_123.opb` (la Diosa), y para la boda de una pareja del mismo sexo con `sample_120.opb` o `sample_121.opb` |
| La escena | Código OPAL que el mod escribe en sus copias de esos archivos, montado como las escenas del juego (`LC_L000015.opb`, la de la Diosa `GDSS_L000016.opb`, los partos `LG/LB_L000016.opb`) |
| Las frases de la pareja | Las suyas: el conjunto de mensajes de la pregunta (`event/msgSet_love*.db`) en la pregunta, el del parto en la escena de la Diosa (el nombre, cómo será el bebé, buenas noches, el libro). La versión de prueba pone las dos mitades como la pregunta, así que a los conjuntos de la pregunta también se les añaden esas diez frases del parto (posiciones 20 a 29) |
| Las frases de la Diosa | Nuevas: mensajes `0xE000` en adelante, añadidos a cada `msglang/<idioma>/<male|female>/love*.mpc` (en `spa`, `fre`, `ger` e `ita` en su idioma, inglés en los demás) |
| Banderas | La de "hecho" de la pregunta de cada pareja en la pregunta, la del parto en la escena de la Diosa (su propia condición en `prm_love.epc`) y la del juego de "primer hijo" o "segundo hijo" |
| Cuándo | Los valores de familia del juego (condición tipo 9, escritos por `0x3A2` y por la actualización del día `0x8012C24C`): el 6 dice que se puede pedir un hijo, el 7 que el parto es hoy (por la entrada del calendario que escribió `0x319`) |
| El nombre del bebé | La pantalla de nombre (orden de escena `0x3C2`, `0x8020DA98`) con "2, -16" nombra al hijo 0 de la familia, el personaje de la tabla en `0x805021F0`. El juego llena esa tabla el día del parto, cuando sale la escena de la Diosa; la versión de prueba es una escena de antes de dormir, donde la tabla dice 0, quien juega, y el nombre sustituiría al suyo. El mod envuelve `0x8020DA98` y, mientras una escena de adopción nombra a su bebé y la tabla no lo dice, la tabla dice el bebé |

Los archivos de la escena se escriben al abrir el juego en `UserData\Cache\Mods\romance_any_gender_adoption\`.

Para verla sin casarse, activa *Adoption scene at bedtime (next start)* en F10 > Mods y reinicia: al
irse a dormir en casa se ve una versión de prueba con el candidato elegido en ese panel (elígelo y
reinicia) en el lugar de la pareja, en cualquier partida, y no cambia nada en ella (ni hijo ni
banderas; solo el nombre escrito queda en la ficha del primer bebé, que nadie tiene aún y que un
parto de verdad vuelve a nombrar). Es `romance_any_gender_test_adoption = true` en Config.toml.

Con esa versión de prueba activada, un número en
`UserData\Cache\Mods\romance_any_gender\test_scene.txt` (o `romance_any_gender_test_scene` en
Config.toml) hace que al irse a dormir salga la escena de ese evento, tal como el mod la manda para
el sexo de quien juega: cualquier escena de amor se puede ver sin jugar hasta ella. El archivo se
lee cada vez. Una escena que pasa en otro lugar sale a oscuras (solo se ven sus frases), salvo que
ella misma lleve a quien juega allí, como las bodas.

La pareja llama a quien juega por el nombre que fija la boda (variable 0x51 del juego). Una prueba
que hace un matrimonio cambiando la memoria del juego también tiene que fijarla (a 0), o esas frases
salen sin nombre.

El disco guarda los scripts de preparación de los desarrolladores en `script/config/`
(`03_Marriage.opb`, `04_Child1.opb`, `05_Child2.opb`, `06_Child2Birth.opb` y más): cada uno deja el
estado del juego donde empieza una parte de la historia de la familia. Son escenas OPAL como las
demás, así que para probar se puede poner una en lugar de una escena que el juego ya pone.

Probado hasta ahora: las dos adopciones en la nube (la primera con un matrimonio hecho en memoria,
la segunda tras `script/config/05_Child2.opb`, casada con Luke, cambiando el sexo de quien juega al
de la pareja), y la Diosa llegando el día del parto tras separar las escenas; la declaración, la pedida y la boda de dos mujeres con Selena en un PC, y la nueva foto de la boda con esa partida en la nube.

**Falta:**
- Probar la pareja en casa.
- Revisar el resto de los lugares que leen el sexo de quien juega: la pareja en casa y los rivales.

### Sin letrero de las zonas al cargar (`no_place_sign`, ahora parte de `fast_area_change`)

Calidad de vida. Hasta la 0.2.8 era un mod aparte; ahora es parte de **Transiciones más rápidas**
(`fast_area_change`, abajo), y `no_place_sign = true` en un Config.toml de antes activa ese.

Cada cambio de zona funde a negro, carga la zona siguiente y luego muestra un
letrero con la foto del lugar y su nombre: aparece, se queda un rato, desaparece, y solo
entonces sale la zona nueva. Con el mod la zona nueva aparece en cuanto termina de cargar.

Qué hace el juego y qué cambia el mod (`runtime/src/hle/game_mods/no_place_sign.cpp` y
`fast_transitions.cpp`):

- El cambio de zona es una lista de pasos (0x801259F4, y 0x80126B84 para el otro tipo de cambio de
  zona), guardada en 0x8050C590 con el paso actual en +0x30.
- Cuatro pasos son del letrero: crearlo, mostrarlo, contar 1.5 s (un tiempo, no un número de
  cuadros) y quitarlo, y esperar a que desaparezca. Cada uno lee antes 0x8050C590+0x68, "mostrar el
  letrero del lugar", y no hace nada si vale 0. El juego lo pone en 1 al empezar un cambio de zona
  (0x80124C14) y lo apaga él mismo en los cambios de zona que no llevan letrero.
  Quitarlo tampoco es rápido: el letrero aparece poco a poco, se queda otros 30 cuadros cuando se le
  pide irse y desaparece poco a poco (0x80173000-0x80173500), así que el letrero entero tarda varios
  segundos.
- El mod envuelve las dos funciones de pasos (no_place_sign.cpp) y apaga esa bandera antes de cada
  paso, así que el letrero nunca se crea.

Probado: en una PC Windows ARM, cruzando varias zonas.

### Transiciones más rápidas (con su ajuste Ultrarrápidas), sin logos al inicio (`fast_area_change`, `ultra_fast_area_change`, `skip_startup_logos`)

Calidad de vida, cada uno apagado hasta que se activa. Las ideas, y las direcciones de las que
parten, vienen de la propuesta de xArtXtrAx (pull request #10).

- `fast_area_change`: al cambiar de zona la pantalla ya no se oscurece y se aclara poco a poco (medio
  segundo cada vez): pasa a negro y vuelve al instante, y la carga en negro va a 24 veces la velocidad
  en vez de 8. La música sigue cambiando como en el juego original: la anterior baja a su ritmo
  mientras empieza la nueva. La zona nueva carga todo lo que necesita, como siempre. Y no sale
  el letrero del lugar (arriba), así que el cambio de zona es casi instantáneo.
- `ultra_fast_area_change`, el ajuste de `fast_area_change` (Ultrarrápidas: Sí o No; No al prender
  el mod, y sin el mod prendido no hace nada; la propuesta siguiente de xArtXtrAx en el mismo pull
  request): el cambio de zona ya no espera a que la música anterior baje: se corta de golpe, y el
  corte se oye. Para quien prefiere velocidad a una música suave. Medido en una PC con Windows ARM
  entrando y saliendo de la casa de la granja: unos 210 ms de cada cambio eran esa espera; con el
  ajuste en Sí son unos 20 ms, así que entrar toma de 0.17 a 0.26 s en vez de 0.38, y salir de 0.44
  a 0.51 s en vez de 0.62 a 0.84. Entrar al establo: de 0.19 a 0.20 s en vez de 0.39 a 0.40; al
  salir del establo no hay música que baje, así que tarda lo mismo con Sí o con No, de 0.37 a 0.39 s.
- `skip_startup_logos`: al abrir el juego ya no salen la pantalla de salud y seguridad ni los logos
  de las compañías: en cuanto termina de cargar, el juego pasa directo a la pantalla de título, con
  su video y su música a su ritmo. En una PC, el video de la pantalla de título ahora empieza unos 5 s
  después de la carga del inicio, con la pantalla en negro, en vez de unos 28 s de pantalla de salud
  y seguridad y logos.

Se probó también una precarga en RAM (`preload_disc`: copiar los archivos del disco a la memoria
para que los cambios de zona los lean de ahí) y se quitó: en una PC con Windows ARM, con y sin ella,
cada cambio de zona pasó el mismo tiempo en negro (como 1.0 s, o 0.2 s), así que gastaba 1.5 GB de
memoria sin ganar nada. Si en alguna computadora sí ayuda (un disco duro lento, por ejemplo), un
issue con lo que se ve es bienvenido.

Qué hace el juego y qué cambian los mods (`runtime/src/hle/game_mods/fast_transitions.cpp`):

- Un cambio de zona (0x801259F4) corre un paso por cuadro, el paso en 0x8050C590+0x30: 0 un
  fundido a negro (0x80105DA4), 1 lo espera, 2 carga la zona nueva y, en algunas zonas, baja la
  música en 30 cuadros (0x8021D6D4), 3 espera a esa música, quita la zona vieja y espera 5 cuadros
  más (+0x60), 4 a 9 arman la zona nueva (los archivos en el 5, la escena en el 8; aquí empieza su
  música, con la anterior bajando debajo), 10 a 13 son el letrero, 14 un fundido aclara la zona
  nueva (0x80105CE8), 15 lo espera, 16 terminó.
- `fast_area_change` deja todos los pasos que hacen trabajo real y acorta las esperas: mientras
  corre un cambio de zona, cada fundido termina en el cuadro en que empieza (la actualización de
  los fundidos, 0x80104094, recibe todo su largo, +0x58, como paso de tiempo); la música del paso 2 baja en 6 cuadros; el paso 3
  espera 1 cuadro en vez de 5; el letrero nunca se crea (arriba) y los pasos 10 a 13 se saltan (no harían nada); y
  `VI_HLE_SetFastLoadingSpeed(24)` sube la velocidad de la carga rápida.
- Los sonidos mantienen su ritmo real. El juego avanza los fundidos de cada sonido un paso por
  cuadro (0x803838A0; 0x803972A0 para la música en streaming, que también baja sus pistas), así que
  a 24 veces la velocidad un segundo de música bajando duraría 40 ms y sonaría cortado. Mientras un
  cambio de zona va más rápido de lo normal (`VI_HLE_CurrentSpeed`), avanzan una vez cada 1/30 s de
  tiempo real: mientras carga, el juego va tan rápido como la PC le deja, pocas veces las 24 veces
  completas.
- Con `ultra_fast_area_change` en Sí, el mod hace además todos los cambios que listó la propuesta
  siguiente de xArtXtrAx, como hooks del runtime: la música del paso 2 baja en 1 cuadro en vez de 6
  (las dos llamadas, 0x80125B24 y 0x80126C44, pasan por 0x8021D6D4); mientras un cambio de zona va
  más rápido de lo normal los fundidos de los sonidos no se frenan a su ritmo real, así que avanzan
  con los cuadros del juego y el paso 3 encuentra la música terminada casi al momento; y los wipes
  de los pasos 0 y 14 (0x80125A58 y 0x80125E5C) se crean sin duración (una millonésima de segundo,
  no 0: el wipe divide entre su duración). Sus otros dos cambios ya están en `fast_area_change`: los
  pasos 10 a 13 se saltan (0x80125C78), y el paso 3 baja la zona anterior a los 2 cuadros en vez de
  6 (0x80125F44). Medido con la línea del log de abajo, los wipes sin duración no hacen una
  diferencia que se note: las partes "fade out" y "fade in" toman 1 o 2 cuadros con el ajuste en Sí
  o en No.
- Cada cambio de zona escribe una línea en el log, con el mod prendido o apagado, con
  lo que tardó y sus partes: `[area-change] 0x801259f4: 193 ms (fade out 12, music and old area 16,
  new area 131 (files 27, scene 14), fade in 33), ultra_fast_area_change`. "Music and old area" son
  los pasos 2 y 3; "new area" son del 4 al 13, la carga de verdad, que ningún mod acorta: "files" es
  el paso 5 (los archivos que necesita la zona nueva) y "scene" el paso 8 (su escena).
- La interpolación de cuadros no cuenta los cuadros hechos mientras el juego va más rápido de lo
  normal (la carga rápida, la tecla de avance rápido, el inicio acelerado), ni el primero después
  (`hle/vi.cpp`). Esos cuadros duran varias de sus vueltas de pantalla, acortadas, a propósito;
  contados, parecían una PC que no alcanza, y la interpolación bajaba a 30 FPS en cada cambio de
  zona y tardaba uno o dos segundos en volver.
- `skip_startup_logos` hace avanzar las escenas del propio juego. El ciclo principal (0x8024D644)
  corre una lista de escenas guardada en 0x8060D028: +104 la escena (su inicio, actualización, dibujo
  y salida están en la tabla de 0x803FB6D8), +128 la fase (0 corre el inicio; 1 corre la
  actualización cada cuadro hasta que devuelve 0; 2 corre la salida y pasa a la escena siguiente),
  +12 el paso dentro de la escena. Al abrir: 0 la pantalla de salud y seguridad, 1 la preparación
  del juego, 2 espera su carga, 3 los logos, 4 las revisiones propias del inicio, 5 la pantalla de
  título (su inicio abre el video op_title.thp). Al final de cada cuadro (0x8004D470), el mod pone
  la fase en 2 para la pantalla de salud y seguridad justo después de su inicio, antes de que su
  actualización lea un archivo, y para los logos en cuanto su primer paso creó el primer logo (+144
  puesto), bajo el fundido negro que pone su inicio: su salida libera ese logo, y lee +144 sin ver
  si es 0, así que nunca se saltan antes. Las escenas 1, 2 y 4 corren como siempre. Y desde que se
  lee el primer logo (`cg/2d/logo/`, `DVD_HLE_SetReadObserver`) hasta el primer video (`movie/`),
  todo el juego va 30 veces más rápido (`VI_HLE_SetBoostSpeed`) y cada cuadro cuenta 30 veces el
  tiempo que tomó (0x8004D470 lo mide); nunca más de 20 s.

### Sin avisos de botones en el campo (`no_button_prompts`)

Calidad de vida, para una pantalla más limpia. Mientras caminas, la esquina de arriba a la derecha
dice qué hacen dos botones: el **1**, Ayuda, siempre, y el **A** con la acción del momento
(Revisar, Bajarse...). Con este mod no se dibujan; los botones hacen lo mismo de siempre. Los menús
conservan sus guías de botones, igual que la cámara de fotos y la colocación de muebles, que
enseñan sus controles.

| Con los avisos (el juego original) | Con el mod |
|---|---|
| ![1 Ayuda y A Revisar en la esquina de arriba a la derecha](images/button-prompts-on-es.jpg) | ![El mismo cuarto sin ellos](images/button-prompts-off-es.jpg) |

Qué hace el juego y qué cambia el mod (`runtime/src/hle/game_mods/no_button_prompts.cpp`):

- 0x801504DC dibuja un aviso: el dibujo del botón (0x801CC950) y su palabra, nueve veces a un píxel
  de distancia, lo que le da a la palabra su contorno oscuro. La palabra es un índice de las
  palabras del propio juego (0x8014FED4): 0x111 Revisar, 0x116 Bajarse, 0x128 Ayuda...
- La llaman cuatro lugares. 0x80150748 dibuja los dos avisos del campo en cada cuadro, desde los
  espacios en 0x8057C5D8 (0x14 bytes cada uno: se muestra, palabra, transparencia, dibujo), que el
  juego llena cuando quiere un aviso y esa función vacía después de dibujar. 0x800D8FB0, un estado
  del personaje, muestra "A Revisar" solo. 0x8014BECC y 0x801DDCEC son los controles de la
  colocación de muebles y de la cámara de fotos.
- El mod envuelve 0x801504DC y deja fuera solo las llamadas de los dos primeros (regresan a
  0x80150848 y 0x800D8FE4). Los espacios se llenan y se vacían como siempre, así que no cambia nada
  más.

Probado: en la nube, en inglés y en español, en la casa de la granja: los avisos ya no salen, y el
mapa (el botón +) sigue mostrando su guía de botones.

### Reloj y dinero a las orillas (parte de la imagen ancha)

No es un mod que se encienda: es parte de la imagen ancha (*Gráficos > Imagen: Ancha*), y se describe
aquí porque está hecho como uno. Hasta la v0.3.1 era el mod `hud_at_edges`. La imagen ancha muestra más del mundo
a los lados y deja todo lo plano (cuadros de texto, menús, el reloj) en el cuadro 4:3 del centro,
así que el reloj con la fecha y el clima quedan lejos de la esquina de arriba a la izquierda de una
ventana ancha, y el dinero con la estamina lejos de la de abajo a la derecha. Por eso con ella esas
esquinas, y los avisos de botones de arriba a la derecha, se van a las orillas de la ventana. Los
menús, los cuadros de texto y lo demás se quedan en el centro; con la imagen 4:3 no cambia nada.
Idea de CzArtz.

Qué hace el juego y qué cambia (`runtime/src/hle/game_mods/hud_at_edges.cpp`):

- Las esquinas del campo son layouts NW4R: `menu_FLD_000` (el reloj, la fecha, el clima, el
  molinillo, el dinero, la estamina, la brújula) y `menu_FLD_000a` a `d` (la cara de cada
  personaje). Sus paneles se llaman `FLD_000...`. En cada cuadro 0x80068954 prepara el dibujo de
  cada layout (r4 el `lyt::Layout`) y `Pane::LoadMtx` coloca cada panel (`GXLoadPosMtxImm`, que
  regresa a 0x803721F0) alrededor del centro de la pantalla. El runtime envuelve 0x80068954; mientras
  el layout es del campo, cada panel se corre hacia su lado lo que la imagen ancha tiene de más.
- Los textos de esas esquinas (la hora, la fecha, el dinero) los escribe 0x80174C5C en la lista de
  textos del cuadro (0x8022304C, x en r4), por medio de 0x8016F880. El runtime envuelve 0x8022304C y
  corre esos textos igual, menos el texto de esa función que va arriba al centro.
- Los avisos de botones del campo (0x801504DC, x en r3, ver `no_button_prompts`) se van a la
  derecha.
- La cara de la persona que sigues (desde la página Amigos) es un modelo en la brújula, en la lista
  de modelos `+0x30` de la tabla en 0x8060C790 de la pasada 2D, que dibuja 0x80064520. Mientras se
  dibuja esa lista, un modelo que coloca (`GXLoadPosMtxImm`) se mueve con la brújula solo si está
  en su esquina (abajo a la izquierda) y se ven las esquinas del campo: la misma lista tiene las
  herramientas de la rueda y el objeto que agarras en la mochila, que se quedan en su sitio.
- El mapa (el menú 12 del juego, cuyo número está en 0x805D2358) es un dibujo de la isla de 720 de
  ancho alrededor de la pantalla de 640 x 448, así que deja vacíos los lados de una ventana ancha.
  Mientras está abierto, sus propios layouts (los cuadros del mapa, los lugares marcados, su
  cursor) se dibujan más grandes, alrededor del centro, hasta que el dibujo llena el ancho de la
  ventana. Su guía de botones y el nombre del lugar (`MAP_000`), la ventana de un lugar y sus
  palabras (`Cmn_01_mesW`, `TxtL_`, `TxtT_`) y el marco que recorta el mapa (`MAP_002_clip`) se
  quedan de su tamaño, igual que los layouts comunes del juego (`CMN_000_...`, como la ventana de
  mensajes bajo las fotos de un lugar); de esos solo crece el cursor del mapa (`CMN_000_cursor`),
  para que siga sobre el lugar que señala. Lo pidió CzArtz (issue #13).

### Acciones más rápidas y caminar más rápido (`faster_actions`, `faster_walking`)

Calidad de vida. Cada uno se activa o desactiva y tiene una velocidad, un porcentaje de 100 (el
juego original) a 500, que se elige con una barra en el launcher que lo muestra como ×1, ×1.25,
×1.5… hasta ×5. En `[mods]` son dos líneas cada uno, por ejemplo `faster_walking = true` y
`faster_walking_percent = 150` (150 si falta el porcentaje). `faster_actions` acelera
recoger y soltar cosas, sacarlas de la mochila, usar las herramientas, pescar y cuidar a los
animales (acariciarlos, cepillarlos, cargarlos, ordeñarlos), y en una plática el aldeano que voltea hacia ti y la cámara que entra y sale; `faster_walking`, caminar y
correr. El reloj y los animales van a su velocidad de siempre, y los aldeanos también fuera de una plática.

Mientras juegas, R en el teclado o LB en el control cambian la caminata entre la velocidad del mod y
la original; el juego empieza con la del mod. Las dos se pueden cambiar en la pestaña Controles del
launcher, que las muestra mientras el mod está activado: `faster_walking_toggle_key` (un scancode de
SDL, -1 para ninguna) y `faster_walking_toggle_button` (un nombre de `[controller]`: un botón o una
dirección de stick).

Qué hace el juego y qué cambian los mods (`runtime/src/hle/game_mods/player_speed.cpp`):

- Quien juega es un `BB_CCharaObjePc` (vtable 0x80482454). En cada cuadro el juego llama a su
  actualización, 0x800CFB30, con el tiempo desde el cuadro anterior en f1, en segundos; la caminata,
  las animaciones y las acciones avanzan todas con ese tiempo.
- Los mods envuelven la actualización y actúan solo mientras la acción de quien juega (+0x5EC) está
  en una de dos listas: caminar (39, 40, 41, y 21, 22, 23 al frenar; 24 a 32 al ir hacia atrás, a
  la izquierda y a la derecha con L2 cerca de los cultivos, con las manos vacías, con una
  herramienta o cargando algo) o las acciones rápidas (recoger
  94 y 86, cosechar y recoger fruta y plantas silvestres 93 y 140 (medidas por un jugador), cargar 90 y 81, soltar 69, 72 y 88, sacar una herramienta 90 y 87, 91 y 92; las
  herramientas, con los golpes cargados de las mejores: la azada 95 a 100, la hoz 101 a 107, el
  hacha 108 a 114, la regadera 115 a 120 y 139, el martillo 95 a 100 y 138; cocinar en una fogata
  44; la reacción a un gas en las minas 190, 191 y 192; los animales: acariciar
  77, 78 y 79, levantar uno 89, cepillar 129 a 131, un producto a la mochila 135, y los dos cuidados
  más largos 211, 212, 216, 213 y 203, 208, 205; la caña de pescar: sus propias acciones 121 a 123
  y los pasos de la pesca 124 a 128, menos 125, la espera a que pique, así que un pez pica como en
  el juego original). Una escena, una plática o cualquier cosa fuera de las listas va como en el
  juego original.
- Las pláticas, con `faster_actions` (idea y direcciones del issue #9, de xArtXtrAx): cuando le
  hablas a un aldeano, pasa a su estado 1 (+0x5E0) y voltea hacia ti cerca de medio segundo antes de
  que la cámara entre a la plática. Mientras gira a menos de 8 unidades del jugador, su actualización
  (0x800EF940, el aldeano en r3, el paso en f1) recibe el paso multiplicado por la velocidad del mod;
  igual mientras la cámara entra o sale (0x805B0710: 3 y 5, no 4 mientras la sostiene). El tipo de
  personaje que nombró el issue #9 (0x800F0DC0) recibe lo mismo en 3 y 5. La cámara entra y sale igual
  de rápido: su contador (0x805B07E8, de 1 a 10) avanza los pasos de más que pide la velocidad
  (`free_camera.cpp`). El texto, las voces y el reloj van a su ritmo. Medido al 500 %: la cámara
  tarda 100 ms en entrar y 133 ms en salir en vez de 333 ms cada una; el log trae una línea `[talk]`
  por plática con estos tiempos.
- El cambio de velocidad al caminar lee la tecla (mientras el juego tiene el teclado) y el botón (en
  cualquier control) una vez por cuadro y cambia con cada pulsación nueva; el log dice
  `[faster-walking] at the original speed` o `at the mod's speed`.
- Los números de las herramientas salieron del log jugando con las primeras herramientas, y los
  demás (los golpes cargados, el hacha) del juego mismo: las funciones que empiezan las acciones de
  cada herramienta (0x800BE79C a 0x800BF3E8, que llaman todas al cambio de acción 0x800BB038) y la
  tabla del juego con las acciones de quien juega por herramienta (`param/chara/ActLstH.alh`).
- Caminar avanza con el paso de tiempo, así que `faster_walking` le da uno más largo. Las animaciones
  de las acciones avanzan un paso por actualización sin importar el tiempo, así que `faster_actions`
  corre la actualización de quien juega más de una vez en el cuadro (dos veces a 200%, cinco a 500%,
  y en medio dos veces en unos cuadros y una en otros: a 150%, dos veces cada dos cuadros) y para en
  cuanto la acción termina.
- Los números salieron del log jugando: con cualquiera de los dos mods activo, cada cambio de acción
  se anota ahí como `[player-action] <acción> for <ms> ms, then <siguiente>`.

**En pruebas.** Probado a 200% en una PC Windows ARM: caminar, y la azada, la regadera y la hoz tardan
la mitad. A 500%: caminar, el cambio con R y acariciar a un animal. La pesca falta probarla.

### Cámara libre (`free_camera`)

Apagado de inicio, en la pestaña Mods del launcher, en Calidad de vida. Al aire libre, el stick
derecho (o J L, I K con el teclado) gira la cámara alrededor del personaje y la inclina, y R3 (U) la
regresa; sus teclas y botones se pueden cambiar en la pestaña Controles del launcher. La cámara se
detiene delante de las paredes pero mira por encima de las cercas y a un lado de los postes de luz, y
al hablar se ve la cámara del propio juego, como en el original (`free_camera_talk`). Todo lo que
hace corre solo mientras el mod está activado. Cómo funciona: [FREE_CAMERA.md](FREE_CAMERA.md).

**Conocido.** A la orilla del mar la cámara se acerca: el mar tiene una pared invisible que la
cámara cuenta como pared.

### Menú en una segunda pantalla (`second_screen_menu`)

Apagado al principio, en la pestaña Mods del launcher, en Calidad de vida (también en
RecompLauncher, y al momento en el menú F10). El propio menú de la mochila del juego (sus cuatro
pestañas: Mochila, Granja, Trabajo, Amigos) y el propio mapa del juego se quedan abiertos en una
segunda pantalla mientras sigues caminando y jugando en la principal: **el juego no se pausa**. Por
ahora solo con el disco de EE. UU. (RBIEE9): con el europeo se queda apagado (ver "Versiones" más
abajo). Se usa con el dedo:

| En la segunda pantalla | Hace |
|---|---|
| Mochila: tocar un objeto | Lo levanta, como el botón A. Luego toca otra casilla para moverlo ahí (se junta con una pila igual, o cambia de lugar con lo que haya), o fuera de la cuadrícula para dejarlo donde estaba |
| Mochila: con una pila levantada, tocarla otra vez | Toma solo una parte: `−` y `+` dicen cuántos (si los mantienes presionados siguen). **OK** los levanta y el siguiente toque dice dónde van; **Tirar** tira esos |
| Mochila: arrastrar un objeto | Va con el dedo, y se ilumina donde se puede soltar: otra casilla, la casilla de la mano o **Tirar**. Si lo sueltas en otro lado, se queda donde estaba |
| Mochila: tocar dos veces rápido un objeto | Va a la mano de tu personaje |
| Mochila: la casilla de la mano, arriba a la derecha | Lo que trae tu personaje, junto a "En la mano" en el idioma del disco. Arrástralo fuera de la casilla para guardarlo |
| Mochila: **Sostener** y **Tirar** | Sostener pone en la mano el objeto elegido, y dice **Guardar** cuando es el que ya está en ella. Tirar pregunta antes, en la propia ventana del juego y en esta misma pantalla, con **Sí** y **No** como botones; también se puede contestar con el control, y mientras tanto tu personaje se queda quieto. Con una pila trae además la cuenta, *5 / 11*, que empieza en todos: una barra para arrastrar o tocar, y `−` y `+` a los lados, dicen cuántos se van, y los demás se quedan en su casilla (o en la mano de tu personaje). Un botón gris no tiene nada que hacer: no hay objeto elegido, o el juego no deja tirar ese (la regadera, por ejemplo) |
| Amigos: **Información**, **Perseguir** y **Atrás** | Información muestra la tarjeta de la persona o del animal elegido (se cierra tocando donde sea). Perseguir sigue a esa persona con la brújula, que se queda en la pantalla principal, y lo mismo hace tocar la lupa de una fila. Atrás sale de la lista |
| Tocar las flechas junto al nombre de la página, o deslizar a los lados | La página siguiente o la anterior. El mapa es una más de ese anillo, con su propio icono redondo (un mapa doblado) y su propio nombre: la flecha izquierda de la Mochila lleva a él, y sus flechas siguen a Amigos o vuelven a la Mochila |
| Tocar el icono de una pestaña arriba a la derecha (Granja: granja, jugador, habilidades; Amigos: personas y los tres tipos de animal) | Esa pestaña de la página (como la cruceta) |
| Arrastrar hacia arriba o hacia abajo en una lista (Amigos, las listas de la página Granja) | La recorre, como en un celular: una fila por cada alto de fila que avanza el dedo. A una lista en la que el juego entra primero con A (Amigos) entra el propio arrastre |
| Mantener presionado, o el botón derecho del ratón | Regresar (como el botón B), donde haya algo de lo que regresar |
| En el mapa: tocar un lugar | El cursor va ahí (al lugar más cercano) y se abre su ventana. **Atrás**, o tocar donde sea, la cierra |
| En el mapa: arrastrar | El mapa va con el dedo, cuando está más cerca |
| En el mapa: `+` y `−` | Acercar y alejar: tres toques van del mapa entero a lo más cerca, y si los mantienes presionados siguen. Grises cuando ya no hay más |

Lo que se puede tocar se ve como tal: botones que sobresalen y se hunden bajo el dedo, con un dibujo de lo
que hacen y la palabra del propio juego, en el idioma del disco. Van en lugar de la guía de botones del
control que trae el juego.

La caja de herramientas, el refrigerador y las demás cajas del juego se quedan en la pantalla
principal, como en el original.

Mientras la segunda pantalla muestra el menú, los botones del campo para el menú de la mochila y el
mapa no abren nada en la pantalla principal (los tiene la segunda pantalla), y el mapa de allá solo
se mueve con el dedo: la palanca y los botones reales siguen moviendo a tu personaje. La página del
mapa se dibuja dentro del propio marco del menú, como si siempre hubiera sido una de sus páginas: el
fondo del menú, el anillo de pestañas con el icono del mapa y el nombre "Mapa" arriba, y el mapa
entero, un poco más chico, en un marco como el de las demás páginas y con sus dos botones al lado. Ir
al mapa y volver se ve como el propio cambio de pestaña del juego: el anillo de pestañas gira con el
icono del mapa, el nombre cambia al momento, la página se desvanece en el fondo del menú, que se queda
(con el anillo) mientras carga la otra página, y la nueva página aparece poco a poco.

Dónde sale:

- **Windows, Linux, macOS:** una segunda ventana. Con dos monitores llena aquel en el que no está
  el juego; con uno se abre junto a la ventana del juego si cabe en la pantalla, y si no en la esquina
  de abajo a la derecha, encima del juego y siempre al frente. El ratón hace de dedo. Nunca le quita el
  teclado a la ventana del juego. Cerrarla apaga el mod hasta que se vuelva a activar en F10.
- **Android:** otra pantalla: la de abajo de un aparato con dos pantallas como el AYN Thor, o un
  monitor conectado a un teléfono (una `android.app.Presentation`, `SecondScreen.java`). Sin otra
  pantalla no cambia nada, y las pantallas del aparato se quedan como están. Los botones de Android de
  esa pantalla se ocultan mientras está el menú (`SecondScreenBackdrop.java`).

El menú es el del juego: el juego lo dibuja y lo hace funcionar, el mod solo lo manda a la otra
pantalla y convierte los toques en los botones que lee. Durante pláticas, eventos, tiendas, al
dormir y en los menús propios del juego se cierra, y vuelve cuando quedas libre, en la página y la
pestaña donde estaba; mientras tanto la segunda pantalla se queda con su última imagen, casi gris y
un poco más oscura, para que se vea que en ese momento no se puede usar (gris liso si todavía no ha
mostrado nada). La misma imagen gris se queda mientras el menú se cierra y se vuelve a crear (al
cambiar de lugar, por ejemplo), para que la pantalla nunca se ponga negra entre medias; vuelve un
momento después de que quedas libre (como medio segundo, casi todo el menú cargando sus archivos), y
sin el sonido de abrir el menú, porque no lo abriste tú. Usar una herramienta no cambia nada ahí: la
página se queda como estaba, con el mismo objeto elegido. Cuando lo que hace tu personaje dura más
(pescar, comer, o el juego pregunta algo suyo en la pantalla principal), la página se queda en gris y no
recibe toques hasta que termina, para que nada de la mochila se mueva mientras tanto.

Cómo funciona (`runtime/src/hle/game_mods/second_screen.cpp`, en los parches `runtime-second-screen*.patch`
y `aurora-second-screen*.patch` de `patches/wiicompiled/`):

| | Cómo |
|---|---|
| La pausa | Cada menú es un "modo" del planificador del juego (tabla `0x8050C2D0`, 19 modos de `0x24` bytes; los menús son el modo 16). Mientras corre un modo, `0x8050C2D0+0x2B0` está activo y unos 35 sistemas se quedan quietos (el personaje `0x800ED744`, aldeanos, animales, el reloj `0x8022D0F8`). El mod hace funcionar el menú fuera del planificador, así que esa bandera no se activa |
| El menú | El menú principal es el id 10 del gestor de menús (`0x805D2358`). `0x801A2824(&menú, &paso)` crea el objeto del menú (`0x6B2C` bytes: cinco layouts y las pestañas `BB_CMenuBag` y las demás) por pasos (0 crear, 1 esperar a que abra, 2 esperar a que cierre, 3 cerrar, 4 destruir); `0x801A25CC` lo actualiza y `0x801A273C` lo pone en cola para dibujarse. El mod llama a las tres desde la actualización del campo `0x8024EBB8` y su dibujo `0x8024F2A0`. El oscurecimiento de la pantalla de atrás (`0x8016A1F8`, `0x8016A204`) se omite, y también su sonido al abrir: los sonidos de los menús pasan por `0x8016D7D0(sonido)` (33, tabla `0x803F21E0`), y el mod los salta mientras crea su menú, y el sonido 1 que suena cuando el menú de la mochila entra en su estado abierto (`0x801A1EB8`, la llamada que vuelve a `0x801A1EF4`) |
| Los botones | Los dibuja aurora (`AuroraSecondScreenDrawShape`, `lib/gfx/second_screen_shapes.cpp`): una caja de esquinas redondas, un frente que asoma bajo su cara, un brillo, una sombra y un dibujo (una mano, un bote, una lupa...), todo calculado pixel por pixel en un solo shader, en el orden en que se piden entre los propios layouts del juego. Sus palabras son las del juego: `0x8022304C(capa, x, y, texto, ancho, alto)` añade una a la lista del frame, en el estilo de `0x805F1688` (el color en `+4`), y `0x80222FA0` dice cuánto mide. Un botón hace lo suyo cuando el dedo lo suelta estando encima, y el que suelta un toque rápido se queda hundido cinco frames más, para que se vea |
| La guía de botones | La guía de los menús (la crea `0x80165DE4` y la dibuja `0x80166264`) tiene cinco filas, cada una con un botón del control y sus palabras. Con la bandera de `0x8060C790+0x830` el juego no dibuja las filas; el mod la pone mientras dibuja la página, y guarda la guía (sus palabras en `+0x674`, `0x20` bytes por fila) para escribir en sus propios botones lo que dicen las filas de `−` ("Tirar", "Información") y de A ("Perseguir") |
| Save states | Lo que el mod guarda de la memoria del juego (el objeto de su página, el anillo del mapa, si es suya la pregunta que está abierta) entra en cada save state con esa memoria (`SaveStateWriteSecondScreen`, junto a los demás de `save_state_hooks.h`), y una carga lo devuelve como estaba al guardar. Si se quedaran los del frame antes de la carga, apuntarían a objetos que la memoria cargada no tiene y el juego saltaría a la dirección 0. Lo que es solo de un frame (las listas dibujadas, los paneles, el dedo) vuelve a empezar |
| Versiones | Por ahora el mod es de la versión de EE. UU. (RBIEE9): todas sus direcciones son de esa versión. Con la europea (RBIP99) se queda apagado, aunque Config.toml o F10 lo enciendan. Las funciones del juego por las que pasa (`FOREIGN_GAME_ADDR` y `FOREIGN_GAME_WRAPPER`) están en `wiicompiled/RBIP99-patch-address-map.txt`, así que la versión europea compila y solo corre las del juego. Sus filas salen de alinear en orden las funciones de `config/RBIEE9/symbols.txt` y `config/RBIP99/symbols.txt` por tamaño, el mismo emparejamiento que da las funciones que la tabla ya tenía. `tools/port_release.py` las vuelve a escribir con los dos discos |
| La página de la mochila | Está en `menu+0x32C`: su estado en `+0x08` y el siguiente en `+0x0C` (4 eligiendo, 5 un objeto levantado, 6 cuántos de una pila, 7 esa parte levantada, 8 preguntando), su cursor en `+0x150` (columna y fila). Un toque escribe el cursor y hace que la página entre otra vez en su estado de elegir, para que diga qué hay debajo, y luego presiona A. Solo el estado 4 lee `−` (`0x801A025C`), así que "Tirar" presiona B hasta que la página esté ahí. `0x80156C0C(objeto)` dice si el juego deja tirarlo. El juego tira la casilla entera (`0x80107E1C(casilla, -1, 0)` al contestar Sí, y vacía la de la mano si era esa). Para tirar solo algunos de una pila, el mod deja los que quedan con la misma función, `0x80107E1C(casilla, objeto, cuántos)`, y al juego le contesta No |
| Lo que pregunta el menú | El Sí y No es la ventana de pregunta de las pláticas, un objeto en `0x805B8E4C` que `0x801BD580` crea, `0x801BB2AC` actualiza y `0x801BD438` dibuja: su estado en `+0x10CBC`, la opción donde está el cursor en `+0x10CB8` y cuántas hay en `+0x10CB4`. La que abrió la página del mod se dibuja en la segunda pantalla sobre la página, más oscura, con sus opciones como botones; tocar una escribe la opción y `+0x10CD0`, que la toma como la A. Mientras tanto el mod contesta "nada" a todos los demás que leen el control. Si empieza una plática o un evento con la pregunta abierta, se toma la última opción (No) |
| Los modelos | Los objetos de las casillas, las caras y los lugares del mapa son modelos en las listas de dibujo de `0x8060C790+4*i` (27 listas; los añadidos en el frame se cuentan en `+0x564` y `+0x568`), que la pasada 2D dibuja con `0x80064520` entre los layouts. Los menús usan la `+0x2C`, que se dibuja tras la capa 1, y la `+0x30` (el objeto levantado, la cara de una tarjeta), tras la capa 2. El campo también usa las dos: `0x801CC9C8` pone en la primera los botones junto a lo que hacen (1, A...) justo antes de la pasada, y la segunda lleva la cara de la persona que sigues, en la brújula. Para que cada pantalla se quede con lo suyo, `+0x30` apunta a la lista de `+0x40` mientras corre el código de la propia página, y a `0x801CC9C8` se le da `+0x30` en vez de `+0x2C` mientras la página está a la vista. Los comandos de dibujo de una lista tienen 128 KB en esas dos y 16 o 32 en las otras cuatro, y nada impide que el juego escriba de más: solo los lugares del mapa ocupan 40, así que se quedan donde el juego los pone |
| Qué va a la segunda pantalla | `0x801A273C` añade sus layouts a las cuatro listas de capas en `0x8060C790+0x6C` (cuántos en `+0x400`) y sus palabras a la lista del frame (`0x805EC688`, `0x28` bytes cada una, cuántas en `0x806B419C`, la capa en `+0xC`). La pasada 2D del frame (`0x8024C71C`) dibuja cada lista con `0x8006CB04` y las palabras de cada capa con `0x80222D4C`; el mod dibuja lo que añadió su llamada entre `GXBeginSecondScreen` y `GXEndSecondScreen`, y lo demás como siempre |
| Los toques | El menú lee sus botones con `0x8004B5D0` (recién presionado), `0x8004B908` (repetición) y `0x8004B464` (mantenido). Mientras el mod actualiza el menú, responden según los toques: `0x10` elegir, `0x20` cancelar, `0x4`/`0x8` pestaña siguiente/anterior (la pestaña está en `menú+0x28`), `0x10000`–`0x80000` las direcciones. `0x10000`/`0x20000` son un par de direcciones y `0x40000`/`0x80000` el otro (las funciones `0x800F5C44`, `0x800F5D5C`, `0x800F5CD0`, `0x800F5DE8`); cuál de cada par es cuál, el mod lo revisa en el propio cursor. En las páginas que no son la mochila, a un toque se llega leyendo los paneles del menú (`lyt::Pane` de nw4r: matriz global `+0x84`, tamaño `+0x4C`, nombre `+0xBC`) y moviendo el panel del cursor (`CMN_000_select`, dibujado alrededor de una casilla de 48 píxeles) hacia él; los paneles `cursorL` y `cursorR` son las flechas junto al nombre de la pestaña. Un botón que la página no lee en ese frame espera a uno en que sí, y las vueltas que se piden mientras cambia la página se guardan, así que los toques rápidos no se pierden |
| Cuándo se cierra | Un modo que empieza (`0x8050C2D0+0x2B0`; su número en `0x8050C2D0`, y el 3, el personaje a media acción, no cuenta) u otro menú en el gestor cierra el menú del mod (pasos 3 y 4 de golpe, donde el juego se toma uno o dos frames: por eso antes se espera a que esté dibujada su última imagen (`GXDrawDone`), o sus texturas se leerían de memoria que la plática ya está usando); se vuelve a crear cuatro frames después de que el personaje queda libre (personaje `*(0x80501D58+0x50)`, estado `+0x5E0`, acción `+0x3438`, como revisa `0x800ED55C`), y vuelve a la pestaña que tenía. El juego abre sus menús con `0x801CAFE4(id)` (desde el campo `0x80128074`: `0x100` el menú de la mochila, id 10; `0x2000` el mapa, id 12; `0x2` el anillo de herramientas, id 1); el mod lo envuelve para guardar antes su propio menú, porque los menús del juego cargan sus archivos en el mismo heap |
| Las pestañas dentro de una página | Los iconos `icon_*` en fila arriba a la derecha de la página; `tab_*` es la pestaña levantada detrás de la que se ve. `0x80000` (cruceta) pasa a la siguiente, dando la vuelta, y `0x40000` a la anterior; el mod pulsa una a la vez y espera a que la página la muestre, porque una pulsación hecha mientras la página cambia se pierde |
| El mapa | El mapa es el id 12 del gestor y un objeto propio: `0x8017DCDC(&mapa, &paso)` lo crea y lo cierra como `0x801A2824` al menú, `0x8017D868` lo actualiza y `0x8017DAD4` lo pone en cola para dibujarse; sus estados están en `mapa+0xC` (8 cerrándose, 9 cerrado). Su cursor está en `mapa+616`/`+620` en unidades del mapa, y lo que se ve en `+48`/`+52` (centro) y `+40`/`+44` (tamaño) sobre un dibujo de 640 x 480: un toque se pasa a esas unidades, y luego A. El tamaño va de 842.1 x 631.6 (el mapa entero) a la tercera parte, un 5 % por frame mientras se mantiene C o Z, que es lo que hacen los dos botones. Un arrastre mueve el centro y el cursor lo que avanza el dedo, sin salirse del mapa; la palanca (`0x8004BA68` x, `0x8004BBA8` y) se lee en 0 mientras tanto, porque mueve a tu personaje. La ventana de un lugar está abierta mientras esté su panel `TxtT_00_BLDname` |
| La página del mapa | El mod le arma el marco del menú con los propios paquetes de layouts del menú: `0x8019E8A4` carga los paquetes 1 (el fondo) y 13 (el anillo de pestañas, `menu_CMN_000_Mring`), `0x8019F904` espera a que estén y `0x8019FAB8` los libera. Cada uno va en un contenedor de `0x8C` bytes (`0x8019DA00` lo crea, `0x8019EE68` construye el paquete en él, `0x8019E438` lo arranca, `0x8019DE40` pone una animación (el icono redondo del anillo, 1), `0x8019DCD0` lo muestra, `0x8019DC08` lo actualiza y `0x8019DC48` lo pone en cola en una capa). La textura del anillo `Mring_icon.tpl` (256 x 64) solo tiene los iconos de las cuatro pestañas, así que el mod escribe su propio icono de mapa de 64 x 64 (`second_screen_map_icon.h`, RGB5A3) en la textura del panel `icon` (material `+0x28`, su memoria GX `+0x40`). El nombre es el objeto de título del menú (`0x8016F748` lo crea, `0x8016F7FC` pone el propio mensaje de la Mochila por su tamaño y color, `0x8016F880` lo dibuja) con sus palabras apuntando al "Mapa" del mod (en el idioma del disco). Los layouts, modelos y palabras del propio mapa se dibujan en un recuadro de la pantalla (`GXSetSecondScreenInset` de aurora: el 66 % de la pantalla, bajo el anillo y con lugar a su derecha para los botones), en un marco dibujado con las formas de arriba |
| Ir al mapa y volver | El cambio de pestaña del juego es `0x801A1A78`: pone la animación de flecha del anillo (10 siguiente, 12 anterior; sus contadores de destello en `menu+0x30` y `+0x38`), gira el anillo con `0x8019DE40` a la animación de la nueva pestaña (tabla `0x804A7618`; las animaciones 1 a 8 del anillo son sus iconos, y las impares ruedan la textura un cuarto en 13 frames) y pone el título (mensajes en `0x803F4BB0`). El mod hace lo mismo con sus propios anillos: desde el menú gira el anillo del menú (`menu+388`) con el icono del mapa escrito en la casilla a la que rueda (en una copia de la textura del anillo) y pone el título "Mapa"; desde el mapa gira su anillo a la pestaña a la que va. Luego desvanece la página, con las dos cubiertas del menú (las copias del fondo y de la ventana en `menu+528` y `+668`, mostradas con `0x8019E218` y con su alpha puesto con `0x8019E42C`) o, en el mapa, un contenedor de fondo propio sobre la página; deja el fondo, el anillo y el nombre en pantalla mientras carga la otra página (sobre la cubierta, para que se queden firmes; la animación del fondo sigue en el frame en que iba); y hace aparecer la nueva cuando ya tiene todo lo que muestra: su nombre, sus botones, el icono del mapa y, en el mapa, sin la guía de botones. Hacia atrás el icono rueda desde el frame anterior al último, que se ve como el primero. El menú abre en la pestaña a la que va por la pestaña guardada `0x80502C0C`. Regresar en el mapa, sin la información de un lugar abierta (sin el panel `TxtT_00_BLDname`), se convierte en la flecha izquierda, para que vuelva con este cambio de pestaña en vez de que el mapa se cierre solo y el menú se cree después |
| Recorrer una lista | Un arrastre sobre todo hacia arriba o hacia abajo (20 píxeles, al menos 1.5 veces lo que va de lado) en una página con lista (el panel `MAIN_006_p`, filas de 48) la recorre una fila por cada alto de fila que avanza el dedo. El menú solo se recorre cuando su cursor pasa las filas que se ven, así que primero se lleva el cursor a la última fila y sigue mientras la flecha de la lista (`CMN_000_scrollC`) diga que hay más. Si la página todavía no lee arriba ni abajo (la lista de Amigos, que pide A antes de sus filas), primero va la A |
| Tomar un objeto en la mano | Los datos del juego `*(r13-27296)` guardan la casilla de la mano en `+0x55D58` y las 30 casillas de la mochila en `+0x55D5C` (el objeto en los 16 bits de arriba). Sostener un objeto (el botón, un doble toque o soltarlo en la casilla de la mano) espera a que el personaje esté libre, pone la casilla con `0x8011203C` y llama al tomar del personaje (`0x800F416C`, su vtable `+0x54`, con el objeto, o -1 para vaciar la mano), como hace el anillo de herramientas del juego. La casilla y el objeto arrastrado son copias del dibujo de la casilla: sus layouts y modelos dibujados otra vez, movidos y recortados a su casilla de 48 píxeles (`GXSetSecondScreenClip` de aurora); una lista de modelos se vacía al dibujarse (`lista+4`), así que el mod la repone antes de cada copia. La casilla de la mano está en una pestaña que sobresale del cuadro de la página, dibujada con las formas de arriba, con sus palabras ("In hand", "En la mano", "En main", "In der Hand", "In mano", elegidas por la palabra "Friends" del disco). Un objeto levantado muestra un segundo `CMN_000_select` en su casilla: un doble toque (dos toques en el mismo objeto en menos de 0.45 s) pone B después de la A del primer toque, y también un toque fuera de la cuadrícula. Los layouts miden 640 x 480 y el juego dibuja cada uno en sus 448 líneas (`0x80068954`: el rectángulo del layout como proyección, un viewport de 640 x 448), así que la altura de un dedo y el lugar de una copia se convierten por 448/480 |
| La segunda pantalla (aurora) | `GXBeginSecondScreen` suspende la pasada del frame y dibuja en una imagen propia, a la altura del framebuffer y con las proporciones del frame, con los viewports y scissors que pone el juego ajustados a ella y sin la imagen ancha: la imagen visible entera del juego, de 640 x 448 (no los 640 x 528 del framebuffer), y sin el apretado que el juego le da a su 2D en 16:9, para que el menú llene la pantalla con su propia forma. Una pantalla hasta un 30 % más alta que esa forma (la de abajo de un AYN Thor) se llena a todo el alto, con la imagen estirada. Después del último present del frame, aurora dibuja esa imagen en una segunda superficie (una ventana de SDL, o el `ANativeWindow` de la pantalla de Android) y la presenta, sin esperar a su vsync cuando la superficie lo permite. Todo lo que va a ella en un frame es una sola pasada de dibujo, por más veces que el juego vaya y venga, y los frames que inserta la interpolación no la dibujan, porque solo se presenta con los del propio juego. Mientras el menú no está, el mod manda `GXSetSecondScreenPaused(GX_TRUE)` en vez de dibujar (un comando del frame, para que la imagen se ponga gris, o vuelva a color, con el frame que lo dice): la imagen se conserva y se dibuja con una copia en gris (`fs_grey`: dos tercios gris, al 85%) sobre un fondo gris oscuro. Hace lo mismo en un frame en el que la página no dibuja nada (sus primeros frames al volver a crearse, unos diez después de cambiar de lugar, y un menú que se cierra solo), en vez de presentar una imagen negra: solo cuenta lo que dibujaron el menú o el mapa, y el fondo y el anillo de la página, no las formas del propio mod |

**Conocido / sin probar.** Probado en Linux con una segunda ventana y el ratón, con la imagen ancha y en
4:3, en inglés, español y alemán, y con ventanas desde 320 x 240 hasta la forma de la pantalla de abajo de
un AYN Thor: todo lo de la tabla de arriba; la pregunta contestada con el dedo y con el control; las
herramientas, la azada afuera, beber y acariciar con la página a la vista; la caja de herramientas, el
ropero, el diario y dormir; salir de la casa; una plática con Finn y una compra por teléfono, con la página
de vuelta en el mismo objeto y con lo comprado ya en ella; la segunda pantalla en gris mientras el menú no
está; save states hechos en el mapa y con una pregunta abierta; siete minutos solo con toques; tirar parte de
una pila con el dedo, con el control, desde la casilla de la mano y desde la fila de "cuántos"; y los cambios
entre el mapa y el menú, y el regreso de una plática, vistos imagen por imagen. Versiones anteriores del mod corrieron en Windows y en un AYN Thor real. Sin probar: otros Android con dos pantallas
ni macOS. Un aparato cuya segunda pantalla solo presenta a su propio vsync (FIFO) puede frenar un poco la
pantalla principal.

### Corazón del segundo jugador (`second_player_heart`)

Apagado de inicio, en la pestaña Mods del launcher, en Calidad de vida (también en RecompLauncher, y al
momento en *F10 > Mods*). En el Wii, alguien más podía tomar un segundo Wii Remote y apuntar a la
pantalla: un corazón rojo con «2P» debajo iba a donde apuntaba, y al frotar con él a la gente y a los
animales le tomaban un poco más de cariño al personaje. El manual del juego no lo dice. Con este mod no
hace falta otro Wii Remote.

![El corazón del segundo jugador sobre una oveja contenta](images/second-player-heart.jpg)

| | |
|---|---|
| Moverlo | El ratón o, en una pantalla táctil, un dedo (en un aparato con dos pantallas, en la principal). Mientras se usa un control, los botones en pantalla siguen ocultos y el dedo no presiona ninguno. Con *Moverlo con un segundo control* en Sí y dos controles conectados, el stick izquierdo del último, que entonces no hace nada más |
| Una caricia | Pasa el corazón por encima de alguien y quítalo, una y otra vez: quince veces son una caricia. Después de tres segundos lejos, la cuenta empieza de nuevo |
| Qué da | Lo mismo que en el original. La primera caricia del día lo pone contento; la segunda da 5 puntos de cariño (lo más son 1000, o 2000 con la pareja del personaje), y ese día ya no hay más. Con los animales de la granja y las mascotas el juego nunca vuelve a empezar esa cuenta, así que cada uno recibe sus 5 puntos una sola vez |
| A | Un toque es A, como siempre, y también un clic sin moverse, aunque se mantenga presionado. El dedo que se mueve o se queda es del corazón, y el botón izquierdo mientras se mueve |
| Cuándo hay | Mientras el personaje anda por ahí, y con la cámara de fotos en la mano, donde el juego lo usa para que la gente mire a la cámara. En las pláticas, las escenas, las tiendas y los menús no hay, y el ratón y el dedo funcionan como siempre. Se va 3 segundos después de que el ratón se detiene, 5 después del stick |

Qué hace el juego y qué cambia el mod (`runtime/src/hle/game_mods/second_player.cpp`):

- Mientras el personaje anda por ahí, 0x801DAE4C corre una vez por frame. Por cada control del 2 al 4
  pregunta si está conectado (0x8004B3B8) y a dónde apunta (0x8004C760), coloca su corazón (0x801DAABC)
  y sigue una línea desde la cámara a través de ese punto para saber quién está ahí (0x801DB04C).
  0x8008E160 cuenta las veces y da el cariño (0x8008B6D8). Cuántas caricias lleva hoy cada quien se
  guarda con él en la partida (0x8010A5A8 lo lee), y 0x8009B374, la del nuevo día, borra las de los
  habitantes.
- El mod contesta esas dos preguntas por el segundo jugador, y solo mientras es 0x801DAE4C quien
  pregunta. Nada más en el juego se entera de otro control. Eso importa: donde pueden jugar hasta cuatro
  (0x8019C73C), a todo el que tiene un control conectado se le deja entrar y se le espera.
- El corazón se dibuja en la imagen plana, de 640 x 480, y la línea pasa por la 3D, de 640 x 448 y más
  ancha con la imagen ancha. Por eso cada pregunta recibe sus propios números (`GetGamePicturePlace`), y
  lo que está bajo el ratón es lo que toca el corazón. El de un segundo Wii Remote de verdad también
  recibe la parte de la imagen ancha.
- Los corazones son modelos de la misma lista que la cara de la brújula, y con la imagen ancha lo que esa
  lista tiene abajo a la izquierda se va a la orilla de la ventana (ver *Reloj y dinero a las orillas*).
  Ahora los corazones se quedan en su lugar.

Probado en Linux con el disco de EE. UU.: el ratón, el ratón como dedo (con los botones en pantalla a la
vista, y ocultos por un control) y dos controles simulados; una habitante, una oveja y la mascota, leyendo
el cariño antes y después; varias noches; una plática, una tienda, la mochila, la cámara de fotos y la
pregunta de la cama; la imagen ancha, en 4:3 y en una ventana alta; y el mod encendido y apagado desde F10.
Sin probar: una pantalla táctil de verdad, un segundo Wii Remote de verdad, el disco europeo.

### Estados guardados con el control (`save_state_buttons`)

Apagado al principio, en la pestaña Mods del launcher, en Calidad de
vida (también en RecompLauncher, y al momento en *F10 > Save states*). No cambia el juego: deja usar
los estados guardados con el control. Se mantiene Back (View, Select, Create, −) y se presiona RB
(R1, R) para guardar el estado elegido, LB (L1, L) para cargarlo o la cruceta a la derecha para
pasar al siguiente. Mientras se mantiene, el juego no recibe el control, así que ningún botón hace
lo que hace en el juego, y el cambio de Caminar más rápido (LB al principio) no se activa. Con el
teclado, F5, F7 y F6 siempre funcionan. Las teclas y los botones se cambian en la pestaña Controles
del launcher o en *F10 > Save states*; se guardan por el lugar del botón
(`save_state_<save|load|slot|hold>_key` y `_button` en `[mods]`), así que son los mismos botones en un
control de Xbox, PlayStation o Nintendo, y los dos menús muestran los nombres del control conectado.

### Trucos (`cheat_infinite_stamina`, `cheat_infinite_money`, `cheat_infinite_lumber`, `cheat_infinite_stone`, `cheat_infinite_feed`, `cheat_stop_time`, `cheat_villager_affection`, `cheat_animal_affection`, `cheat_breed_any`, `cheat_no_aging`, `cheat_grow_overnight`, `cheat_short_pregnancy`, `cheat_never_sleepy`, `cheat_never_fatigued`, `cheat_quick_tool_skill`, `cheat_never_mad_livestock`, `cheat_no_weeds`, `cheat_shining_crops`, `cheat_items_stay_99`)

En su propia pestaña del launcher, Trucos (junto a Mods), y en el menú F10 del juego, en Cheats,
donde cada uno se activa o desactiva mientras juegas: el cambio se aplica al momento y se guarda en
la misma línea de `Config.toml`. Todos apagados hasta que se encienden. En
`Config.toml` son líneas de `[mods]` como cualquier mod. Estamina
infinita mantiene llena la barra de estamina; dinero infinito deja el dinero en 999,999 G; madera
infinita y piedra infinita dejan cada una en 9,999; alimento infinito deja el heno y el pienso en 9,999;
detener el tiempo deja quieto el reloj mientras juegas (dormir sí lleva al día siguiente, y las escenas que
adelantan la hora lo siguen haciendo). Cariño de los aldeanos más rápido y cariño de los animales
más rápido hacen que lo que sube los corazones los suba varias veces más (×2, ×3, ×4, ×8, ×16 o ×64:
`cheat_villager_affection_times` y `cheat_animal_affection_times`, 2 si falta); lo que los baja,
los baja igual que siempre. En el menú F10 el número sale debajo de cada uno mientras está activado.
Para la cría (códigos Gecko de TNTkryzt e idea de sandwich11132, issue #8): criar sin límites deja
cruzar a los animales de la granja aunque el juego diría que no; los animales no envejecen les deja la
edad que tienen; los animales crecen en una noche hace adulta a una cría al día siguiente; y embarazo
más corto hace que un animal que espera cría dé a luz en 3 días o menos. **En pruebas.**
De la lista de TNTkryzt en el issue #22 y del issue #19 de FarhanHA442: nunca con sueño deja en
cero las horas que llevas despierto, así que nunca se hace tan tarde como para tener sueño; nunca
agotado deja en cero las noches que te acostaste sin energía, así que nunca quedas agotado ni
enfermo (eso es lo que la estamina infinita sola no evita, issue #19); habilidad con herramientas
más rápida hace que cada uso de una herramienta suba su habilidad varias veces más
(`cheat_quick_tool_skill_times`, como los de cariño); animales de la granja nunca enfadados hace
que un animal empiece un paso por encima del peor humor cuando el día lo iba a dejar ahí (uno
enfermo sigue enfermo); sin malas hierbas quita las malas hierbas nuevas de cada noche (las que ya
hay se quedan, y lo que deja una tormenta también); las mejores cosechas siempre saca la mejor
calidad (las brillantes cuando el juego ya las permite en tu partida, un paso por debajo hasta
entonces); y los montones se quedan en 99 deja en 99 lo que tengas de dos en adelante en la
mochila, sin tocar lo que no se amontona (herramientas, cámaras, llaves y mapas). Los de los
animales, las malas hierbas y las cosechas están **en pruebas**.

**Set amounts and give items** (issue #25) está solo en el menú F10, abajo de Cheats: pone el
dinero, la estamina, el cariño de un aldeano (0 a 1000, 100 por corazón; los nombres salen del
disco) o el nivel de una herramienta (1 a 5, o su habilidad exacta), y da cualquier objeto del
juego, elegido por su tipo (herramientas, semillas, cosechas, pescados, platos, minerales y
gemas...) y su nombre, de 1 a 99 a la vez (de uno en uno lo que no se amontona). Dice cuántos
huecos de la mochila están ocupados, y cuando el objeto no cabe (ningún hueco libre ni un montón
suyo con sitio) Give se queda apagado: el juego te obligaría a tirar algo, y las herramientas no se
pueden tirar. Junto a cada uno
se ve lo que tiene el juego ahora; el juego lo hace en su siguiente cuadro mientras juegas, y
guardar en el juego lo conserva. La pestaña Trucos del launcher dice dónde está, debajo de cada
truco: cambia la partida que estás jugando, así que solo está en el juego.

Dónde guarda el juego lo que cambian (`runtime/src/hle/game_mods/animal_parade_cheats.cpp`):

- `*(0x806B3B80)` es el estado del juego; el dinero está en +0x1454 y la estamina y su máximo en
  +0x1468 y +0x146C (800 al empezar). Una vez por cuadro, desde la actualización del personaje, los
  trucos ponen el dinero en 999,999 si es menor y la estamina en su máximo. `*(0x806B3A24)` es donde
  se leyó el último archivo de guardado: el mismo lugar recién cargada la partida, y otro desde que se
  abre la pantalla de guardar (issue #28).
- El heno, el pienso, la madera y la piedra están en +0x1458, +0x145C, +0x1460 y +0x1464: las
  variables del juego 0x29 a 0x2C, cada una de 0 a 9,999 (los límites que el juego guarda en
  `*(0x8050AA10 + 8)`, 12 bytes por variable). Se distinguen por quién las cambia: las tiendas suman
  los objetos 0x4CE (Heno) y 0x4CF (Pienso) a las dos primeras, y el carpintero resta de las dos
  últimas lo que cuesta una construcción. Los trucos ponen cada una en 9,999 si es menor, una vez
  por cuadro.
- 0x80107944 es el tic del reloj (dos segundos del juego). La actualización del campo lo llama en
  cada cuadro mientras el reloj corre (desde 0x80129580); detener el tiempo quita solo esa llamada,
  así que un guion que adelanta la hora (0x8010EEFC, treinta tics por minuto) lo sigue haciendo.
- Los trucos de cariño envuelven las dos funciones que cambian los códigos Gecko del issue #8, y
  multiplican el cambio al entrar cuando es mayor que 0 (nunca más de 100,000, para que la suma del
  propio juego no se desborde). 0x8010A2E4 (un personaje en r3, el cambio en r4) suma el cambio al
  cariño de ese personaje (en 0x8010A470) y lo deja entre 0 y su máximo (1000 para un aldeano); los
  aldeanos son los personajes 1 a 63, entre ellos la Diosa (52), la Princesa Bruja (59), el Rey de la
  Cosecha (60) y el Mago (61), y cualquier otro personaje se deja igual. 0x8008B6D8 (un animal en
  r3, el cambio en r4) es lo mismo para un animal de la granja o uno salvaje (en 0x8008B700). Cada
  cambio aumentado se anota en el log como `[affection] villager <n>: +X raised to +Y` (o `animal`),
  los primeros 40.
- Las variables del juego (las de los límites de arriba) se guardan en `*(0x806B3B80) + 0x1398` más
  su lugar en la tabla `0x8050AA10`. Nunca con sueño y nunca agotado ponen en 0 una vez por cuadro
  las variables 0x32 (las horas despierto: el reloj suma 1 cada hora, hasta 24, en 0x80107AE8) y
  0x33 (las noches que te acostaste sin energía: 0x8012BBD8 suma 1 en 0x8012BD2C, y 0x8012A7D4
  deja enfermo al granjero al llegar a 3).
- Las habilidades de las herramientas son las variables 0x3B a 0x40, en este orden (probado en el
  juego; no es el de los objetos): azada, hoz, hacha, martillo, regadera, caña. Un uso de una herramienta deja lo que gana en el
  personaje (+0x3B0C la herramienta, -1 ninguna; +0x3B10 cuánto), y 0x800D1730 lo suma (con
  0x801075C0) y lo vuelve a 0. La habilidad más rápida aumenta ese número antes de la actualización
  del personaje y después, una vez por uso, y anota los primeros 40 como
  `[tool skill] tool <n>: +X raised to +Y`.
- 0x800915F0 pone el humor de un animal (sus datos +0x44, 0 el peor) en su día nuevo (0x8009116C);
  +0x48 es 1 mientras está enfermo. El truco escribe 1 después de ese día si es 0 y el animal está sano.
- 0x80244750 reparte malas hierbas nuevas en un campo cada noche, como un porcentaje de su tierra
  libre sacado de una tabla de seis números de 16 bits para cada valor de la variable 1 (0x804AEEF0
  en la versión de EE. UU., encontrada por lo que tiene): los dos primeros son el mínimo y el
  máximo. Sin malas hierbas los deja en 0 mientras está activo y los devuelve al apagarlo. Lo que
  deja una tormenta (0x80240D14) viene de otro lado y se queda.
- 0x80244B60 sortea la calidad de una cosecha de 0 a 99 contra `{50, 30, 15, 5}` (16 bits, en
  0x806B3120); la mejor además necesita la bandera 0x5F9, o sale una por debajo. Las mejores
  cosechas escribe ahí `{0, 0, 0, 100}` mientras está activo, después de ver que tiene uno u otro.
- La mochila está en `*(0x806B3B80) + 0x55D5C`: tantas casillas como dice la variable 0x27, de un
  objeto y una cantidad de 16 bits (-1 una casilla vacía, 99 lo más). Si un objeto se amontona lo
  dice el bit más bajo de los 16 bits en +0x4A de su registro de 0x50 bytes en
  `param_la/<idioma>/<male|female>/item/item.dat`, después de tres números de 4 bytes (el juego lee
  el mismo bit en 0x80156B74).
- Set amounts escribe el dinero y la estamina donde los miran los otros trucos; el cariño de un
  aldeano en `*(0x806B3B80) + (n - 1) * 0x400 + 0x1B98` más su lugar en la tabla `0x8050AA24`; la
  habilidad de una herramienta en su variable, entre los límites de esa variable. El nivel de una
  herramienta es donde el juego dice que empieza: carga la tabla de sus datos en
  `*(0x80500E80 + 0xC)` (0x24 bytes por herramienta; los niveles 2 a 5 empiezan en +8, +0xC,
  +0x10 y +0x14, con los que 0x80089110 compara la habilidad), y cada herramienta tiene
  los suyos: la azada 0, 150, 2400, 21600 y 43200; la hoz, el martillo y la regadera 0, 210, 3360,
  30240 y 60480; el hacha 0, 126, 2016, 8064 y 24192; la caña 0, 1050, 9000, 48000 y 99000. El tipo de un objeto es el número de 16 bits en +0x44 de su registro en `item.dat` (0 a 5
  las seis herramientas, 8 semillas, 11 cosechas, 16 pescados, 17 platos, 22 minerales y gemas, 33
  objetos clave...). Un objeto va a la
  cola de objetos por dar del juego (`0x80502180 + 0x9C`, 30 pares de un objeto y una cantidad de
  16 bits, -1 uno vacío), que 0x80122D90 vacía en la mochila (0x8010DC5C, 0x80107E88). Sin hueco
  libre abre Items Obtained ("You have too many items! Choose an item to throw away."), donde B no
  la cierra y las herramientas salen tachadas; un objeto que se amontona y tiene un montón con sitio
  se junta sin preguntar. El panel solo da lo que cabe, y cuenta lo que sigue en la cola como un
  hueco cada uno. Los nombres de los aldeanos salen de
  `param_la/eng/male/init/valPeopleDataBase.dat` (63 registros de 0x258 bytes al final, el nombre en
  +0x14).

- Los cuatro trucos de cría hacen lo de los códigos Gecko de TNTkryzt del issue #8, con las funciones
  alrededor de lo que esos códigos cambian. Un animal de la granja guarda en +4020 un puntero a sus
  datos: +64 los días que lleva creciendo, +72 un 1 cuando ya es adulto, +80 su edad (un número que
  el día aumenta), +108 los días que le faltan para dar a luz (-1 si no espera cría). Criar sin
  límites envuelve 0x801B4660, la revisión del menú de cría (0x801B5250, llamada en 0x801B52FC):
  devuelve 0 cuando se puede y una razón si no, y con el truco toda razón menos la 2 vuelve 0, como
  el código en 0x801B52FC. 0x8009116C es el día nuevo de un animal: suma a la edad (0x8009124C), lo
  hace crecer (0x80091494) y le quita un día al embarazo (0x80091270). Sin envejecer deja la edad
  como estaba; el embarazo más corto le deja nunca más de 3 días antes de ese día. Crecer en una
  noche empieza el crecimiento de ese día en 29 días (el +1 del día da 30, lo que pone el código en
  0x800914BC). Cada uno deja una línea `[breeding]` en el log.
Probado: el dinero, la estamina, la madera, la piedra y el alimento en la nube, también después de guardar y dormir. Detener el tiempo falta probarlo al aire libre.
Cariño de los animales más rápido: acariciar a una ardilla salvaje a ×64 (+10 se volvió +640). Cariño
de los aldeanos más rápido falta probarlo.
Habilidad con herramientas más rápida: regar a ×4 (+1 se volvió +4). Set amounts: el dinero; dar una
herramienta (llega sola) y semillas de nabo (se amontonan, y los montones en 99 las subieron a 99);
la azada al nivel 4 y luego al 5 (el juego dijo que la azada llegó al máximo y dio una Power
Berry); las listas de niveles de las seis herramientas; la habilidad exacta de la regadera (5000 es
el nivel 3); cada tipo de objeto muestra los suyos, y la búsqueda los encuentra por cualquier parte
del nombre, también en mayúsculas; sin los montones en 99, 3 Rainbow Trout dieron 3, una Gold Sickle
llegó sola y 150 Rice Balls pedidas se quedaron en 99; el dinero, la estamina y el cariño de Gill, en
12345, 50 y 500. Dejar el menú abierto unos minutos hace que el juego diga que se cortó la
comunicación con el mando de Wii, como una Wii que se deja sola; A vuelve al juego. Con la mochila
llena (30 de 30): una herramienta más abrió Items Obtained, que me obligó a tirar el cepillo; dos
Herbal Tea se juntaron con las once que había sin preguntar.
