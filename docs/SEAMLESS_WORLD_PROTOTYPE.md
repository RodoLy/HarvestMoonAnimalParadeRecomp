# Seamless World: experimental technical proposal (Animal Parade v0.2.8)

[English](#english) | [Español](#español)

> Status: locally compiled and played on Windows x64. Technical documentation only, **not yet a portable upstream implementation or a ready-to-merge PR**. This fork branch contains no copyrighted game data, extracted assets, compiled binaries, private save data or ROM images.
>
> Related QoL enhancements are already discussed in [upstream issue #9](https://github.com/RodoLy/HarvestMoonAnimalParadeRecomp/issues/9). Thank you to RodoLy for the PC recompilation and its existing fast-loading support.

## English

### Goals and user experience

**Seamless World** aims to make traversal between existing areas almost instantaneous, while **preserving every normal transition point and the game's scene/resource loading behavior**. It is not an open-world map conversion. Tested traversal included farm, mining-town, buildings and barns. The prototype runs on a local Windows 11 x64 build of Animal Parade port v0.2.8, retail disc ID RBIEE9 revision 1.

It adds a single **Seamless World** switch under the launcher's Quality-of-life Mods section, persisted as a boolean setting in the [mods] section of Config.toml under the key seamless_world. The option is read at startup; changing it requires a game restart. When disabled, the additional preload and transition modifications are switched off, while the original port's independent settings remain available.

**Important attribution:** the upstream port *already* supports up to 8x fast loading across black screens, hidden 3D drawing while covered, and a separate No Area Sign mod. Seamless World builds on those existing mechanisms and does not claim them as new inventions.

### 1. Host RAM preload (~1.48 GiB)

The prototype preloads raw files from the already resolved disc filesystem (FST) into the **host process's memory** rather than exhausting the emulated Wii guest's memory. It preserves the game's guest addresses, allocations, original DVD/DMA copies and callback contracts.

- Starts an asynchronous C++20 std::jthread after static boot-logo screens, triggered by entry into title/menu resource loading. The menu remains usable while the cache builds.
- Walks resolved FST file entries, skips directories/empty files and duplicate host paths, and excludes selected nonessential categories (movie, sys, test, viewer paths). A hard budget of 2 GiB prevents unlimited growth.
- Reads file bytes using the existing DvdReadContract::ReadExact contract, accumulates a map from filesystem paths to byte vectors, and publishes a shared_ptr to an immutable cache behind a mutex when the preload finishes.
- Active readers take a shared_ptr snapshot; if the snapshot is not ready, a file is absent, or an offset/length cannot be served from it, the original disk reader is used.
- Read call sites used in the local build include DVDReadPrio_8015E834, DVD__ReadAbsAsyncPrio_HLE_801628cc and DVDLowRead_80166330. The **original DMA copy path** remains unchanged.
- The cache is disabled when Seamless World is off. For development, the environment override AP_DISABLE_WORLD_CACHE also bypasses it.
- Measured preload from one run: **19,563 files, 1,590,586,774 bytes (about 1.48 GiB), zero preload-read failures, about 36 seconds of background loading**. This is a startup background task, **not** a transition time.
- This is a **raw disc-resource cache**, NOT a cache of decompressed pBin data, prepared 3D models, decoded GPU textures or shaders. Avoid claiming that it eliminates all actual asset preparation.

The validation PC had 32 GiB of system RAM. An upstream version should evaluate lower-memory systems, memory-budget adaptation, graceful worker shutdown/cancellation, failure paths and cross-platform filesystem behavior.

### 2. Faster transitions with all real resource checks intact

The following changes were made experimentally against the generated translated body of the transition state machines:

| Location | Prototype change | Reason and caveat |
|---|---|---|
| runtime/src/hle/vi.cpp, RetraceIntervalLocked | 24x retrace acceleration on black/covered loading screens instead of the existing upstream 8x | Regular gameplay speed is unchanged |
| guest 0x80125A58 and 0x80125E5C | Request **zero-duration wipes** using the existing native wipe manager | The wipe manager supports zero duration; the main path no longer waits for a long black fade |
| guest 0x80125B24 and 0x80126C44 | Reduce a transition interpolation/ramp argument from 30 to 1 | Original completion gate preserved. Exact function semantics (0x8021D6D4) need upstream verification |
| guest 0x80125F44 | Change a settling-cycle threshold from 6 to 2 | Retains one or more settling cycles |
| guest 0x80125C78 in transition routine 0x801259F4 | When the area sign is already disabled, skip only empty states 10 to 13 and resume at 14 | The subsequent fade setup/completion check remains intact |
| guest 0x80126B84 | Alternate transition routine | Changes to the ramp only; keep actual scene logic and special paths |

**Do not skip** the actual resource-readiness checks in stage 5 or scene initialization in stage 8. The existing No Area Sign option can remain independent; Seamless World may suppress the sign automatically in this local implementation. Preserve the ability to disable the whole feature.

The prototype uses a helper equivalent to AP_SeamlessEnabled() to gate alterations, restoring original constants when the option is false. **The patches currently reside partly in generated C++ shards, which are content-addressed and explicitly translator-owned. They must not be committed as a permanent upstream solution.** Proposed upstream approach: an explicit maintained runtime or translation hook for the named guest addresses, with tests demonstrating original behavior when the mod is off.

### 3. Faster startup videos, logos and opening screens — precise distinction

A separate local improvement shortens the opening wait substantially:

1. During the **static startup logos / publisher splash / strap images** (for example sketch.tpl, mmv.tpl and logo_01.tpl), temporarily increase the retrace rate by up to **50x**.
2. Shorten the associated black fade-wipes by approximately **30x** using the existing wipe implementation. The local reference functions are 0x80105CE8 and 0x80105DA4.
3. Stop the special 50x startup mode when the title/menu resources appear, so gameplay, music and normal menus are unaffected.
4. **Actual THP video movie files are intentionally *not* accelerated.** Their playback rate and audio synchronization are left as in the original port. Although the improvement has informally been described as “faster startup videos,” the measured implementation is accelerated **static logo/intro screens**, NOT speed-changing THP video frames.

An upstream implementation should keep these startup changes separate from the Seamless World runtime toggle, or add a second user-facing **Skip/accelerate startup logos** option. Do not apply 50x to real THP movies without investigating media clocks and A/V sync.

### 4. Measurements from live playtests

Logs recorded each transition state and its elapsed wall-clock time. State 16 is excluded because it can include ordinary gameplay idle time. Alternate-path stage 0 can also include idle gameplay and needs better instrumentation. Session routes and cold caches varied; **these are not controlled A/B comparisons**.

| Local iteration | Typical average | Best observed | Notes |
|---|---:|---:|---|
| V4: zero-duration wipes | 481 ms | 233 ms | 31 main-path transitions |
| V5: shorter transition waits | 323 ms | 196 ms | 57 typical main-path transitions, outliers excluded |
| V6: skip disabled sign states | **269 ms** | **150.5 ms** | 54 normal main-path transitions, two outliers excluded |
| V7: frame profiler | 311 ms | 167 ms | Diagnostic only; no attempted speedup |
| V8: GX-worker profiler | 267 ms | 166 ms | Diagnostic only; no attempted speedup |
| V9: 250-microsecond bounded active spin | 270 ms | 154.6 ms | No meaningful consistent improvement: **removed** |

The first cold transition sometimes exceeded 1 second. Rare alternate-path readings of 5 to 8 seconds are not trustworthy because the earlier tracing method can include idle time between calls. These must be investigated with isolated markers before being reported as actual load times.

Residual slow transitions were typically in the 370–440 ms range; their expensive stages were **5 (resource readiness)** and **8 (scene initialization)**. Graphics-present profiling showed many stalls in work outside the direct transition function. Worker-wait diagnostics found repeated waits around 15 ms, but adding active spin gave no reliable improvement, and the modification was rejected. Diagnostic hooks and the V9 spin were not included in the consolidated local stable version.

### 5. Suggested upstream integration split

1. **RAM cache:** clean host-side cache class, bounded and configurable, thread-safe publication and cancellation, exact DMA/async callback preservation, cold/warm read tests.
2. **State-machine transition speedups:** maintained address-aware hooks, no checked-in generated shards, original semantics when disabled, tests for alternate transition routes.
3. **Startup splash accelerator:** separate static-intro/logo feature, with a specific exemption for genuine THP movies and soundtrack timing.
4. **Launcher:** optional switch and 1.48-GiB **observed** memory footprint estimate, startup-only configuration and clear requirements for restarting.
5. **Benchmarks and regression:** p50/p95/p99 timings under fixed routes, cold/warm caches, resident-memory accounting, Save/Load and exit tests, farm/barn/house/mine/town transitions, THP movies, Windows ARM/Linux/macOS/Android validation.

This fork does **not yet contain a portable implementation of the translated-area hooks**. It deliberately publishes the design, symbols, observations, limitations and test recipe first so maintainers can review the architecture without a large, fragile, generated-code diff.

### Local file map and symbols (reference only)

| File in local generated build | Prototype responsibility |
|---|---|
| runtime/src/hle/storage/dvd.cpp | AP_PreloadWorld, AP_ReadWorldCache, original read fallback |
| runtime/src/hle/vi.cpp | RetraceIntervalLocked, covered-screen loading interval, startup static speed |
| runtime/src/hle/game_mods/no_place_sign.cpp | AP_SeamlessEnabled and wrappers for guest 0x801259F4, 0x80126B84 |
| generated/build_shards/base_common/shard_8f617590e512a79445ea7617.cpp | Experimental translated-state edits (must replace with maintained hooks upstream) |
| launcher/web/launcher.js and launcher/host/launcher_core.cpp | Seamless World UI, persistence in Config.toml |
| 0x80105CE8 and 0x80105DA4 | Startup static-logo black-fade timing |

## Español

### Qué logramos

Se desarrolló un prototipo **Seamless World** opcional para la versión nativa v0.2.8 de *Harvest Moon: Animal Parade*. Conserva los puntos originales de transición entre escenarios pero acelera muchísimo sus cargas. El launcher guarda el interruptor **seamless_world** en la sección de mods y se aplica al reiniciar.

**La precarga** almacena los archivos originales de recursos en la RAM del proceso anfitrión, no en la RAM emulada de Wii: aproximadamente **1.48 GiB / 19,563 archivos**, obtenidos en unos **36 segundos en segundo plano** después de los logos. Se conserva la ruta original de lectura cuando la caché aún no está lista o falta un recurso. No se alteran los contratos DMA ni callbacks y no se afirma que exista caché de texturas ya decodificadas.

**Las transiciones** emplean el mecanismo existente de carga acelerada del port (8x) a mayor velocidad (24x) exclusivamente durante cargas, fundidos nativos de duración cero, reducción de rampas/esperas, y omisión exclusiva de estados vacíos del cartel de zona cuando ya estaba desactivado. No se saltan la disponibilidad real de archivos ni la inicialización del escenario.

**El arranque:** se lograron hasta **50x** en pantallas **estáticas** de logos de inicio y fundidos de esas pantallas unas **30x** más cortos. Es importante aclararle al autor que **los videos reales THP NO se aceleraron**, para no desincronizar imagen y sonido. «Videos de arranque acelerados» es una descripción informal del efecto perceptible al pasar rápido por logos y pantallas introductorias.

**Pruebas:** en una sesión V6 se registraron aproximadamente **269 ms promedio habitual** y **150.5 ms mínimo**; diferentes recorridos y caches no permiten considerarlos un benchmark comparativo estricto. Las primeras cargas pueden superar un segundo. Se descartaron cambios experimentales de espera activa del hilo gráfico por no aportar mejora convincente.

**Advertencia para colaborar:** los cambios locales de la máquina de estados se hicieron en archivos C++ generados. **No deberían enviarse así para integrarlos**, pues el traductor puede regenerarlos. El PR definitivo debe portar dichos cambios a hooks mantenibles, añadir pruebas y verificar otras plataformas. Esta rama es documentación técnica detallada de un prototipo, no un PR con código portable listo para integrar. No incluye ROMs, archivos del disco, partidas ni ejecutables.