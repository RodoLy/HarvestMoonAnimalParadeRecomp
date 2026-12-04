"""Trim a package's BuildWorkspace to what preparing the game reads.

Two things in BuildWorkspace\\Dependencies are mostly never read on a player's computer:

- C++/WinRT (cppwinrt), about 60 MB of headers for every part of the Windows API. The runtime uses
  a handful of them (music_attenuation.cpp, which lowers the game's music while another app plays
  some). What the runtime and aurora include is kept, with every header those include in turn;
  the rest goes.
- The documents, tests, examples and tools that come with the libraries' sources (SDL's tests,
  Tracy's profiler program, FreeType's manual...). The sources themselves stay: when the
  precompiled package does not fit a computer (the x64 package on a Windows on ARM PC, for one),
  play.ps1 builds aurora and its libraries from them, and none of those builds reads what goes.

The package workflows run it right after BuildWorkspace is assembled, and later compile every
C++/WinRT header that is left, so a missing one shows there and not on a player's computer.

Usage:
    python tools/trim_build_workspace.py <BuildWorkspace folder>

----

Recorta el BuildWorkspace de un paquete a lo que se lee al preparar el juego.

En BuildWorkspace\\Dependencies hay dos cosas que en la computadora del jugador casi nunca se leen:

- C++/WinRT (cppwinrt), unos 60 MB de encabezados para toda la API de Windows. El runtime usa unos
  cuantos (music_attenuation.cpp, que baja la música del juego mientras otra app reproduce algo).
  Se queda lo que incluyen el runtime y aurora, con todo lo que esos encabezados incluyen a su vez;
  lo demás se va.
- Los documentos, pruebas, ejemplos y herramientas que traen las fuentes de las bibliotecas (las
  pruebas de SDL, el programa del profiler de Tracy, el manual de FreeType...). Las fuentes se
  quedan: cuando el paquete precompilado no le sirve a una computadora (el paquete x64 en una PC
  Windows on ARM, por ejemplo), play.ps1 compila aurora y sus bibliotecas con ellas, y ninguna de
  esas compilaciones lee lo que se va.

Los workflows de los paquetes lo corren justo después de armar BuildWorkspace, y después compilan
cada encabezado de C++/WinRT que queda, para que si falta alguno se vea ahí y no en la computadora
de un jugador.
"""

from __future__ import annotations

import argparse
import re
import shutil
import sys
from pathlib import Path

# Folders of Dependencies that no build in the package reads: SDL builds its tests and examples
# only when asked (SDL_TESTS, SDL_EXAMPLES), fmt its documents and tests only as the main project,
# the Tracy client only compiles public/, and aurora takes from Dear ImGui its sources, backends and
# misc/.
NOT_BUILT = (
    "SDL/test",
    "SDL/examples",
    "SDL/docs",
    "SDL/VisualC",
    "SDL/Xcode",
    "SDL/android-project",
    "fmt/doc",
    "fmt/test",
    "freetype/docs",
    "imgui/docs",
    "imgui/examples",
    "tracy/profiler",
    "tracy/examples",
    "tracy/manual",
    "tracy/capture",
    "tracy/csvexport",
    "tracy/import",
    "tracy/update",
)

INCLUDE = re.compile(r'^\s*#\s*include\s*[<"]([^>"]+)[>"]', re.MULTILINE)
SOURCE_SUFFIXES = {".c", ".cc", ".cpp", ".cxx", ".h", ".hh", ".hpp", ".inl"}


def folder_size(folder: Path) -> int:
    return sum(path.stat().st_size for path in folder.rglob("*") if path.is_file())


def winrt_headers_used(workspace: Path) -> set[str]:
    """The winrt/ headers the runtime and aurora include themselves."""
    used = set()
    for folder in (workspace / "runtime", workspace / "aurora-main"):
        for path in folder.rglob("*"):
            if path.suffix.lower() in SOURCE_SUFFIXES and path.is_file():
                text = path.read_text(encoding="utf-8", errors="ignore")
                used.update(name for name in INCLUDE.findall(text) if name.startswith("winrt/"))
    return used


def trim_cppwinrt(cppwinrt: Path, used: set[str]) -> int:
    """Keeps the headers in use and everything they include; returns the bytes removed.

    Every #include line counts, whatever #if it is under, so what is kept can only be more than a
    build reads, never less. An include is found next to cppwinrt's root or next to the header
    that names it (windowsnumerics.impl.h is included that way)."""
    keep: set[Path] = set()
    waiting = [cppwinrt / name for name in used]
    while waiting:
        header = waiting.pop().resolve()
        if header in keep or not header.is_file():
            continue
        keep.add(header)
        for name in INCLUDE.findall(header.read_text(encoding="utf-8", errors="ignore")):
            for candidate in (cppwinrt / name, header.parent / name):
                if candidate.is_file():
                    waiting.append(candidate)
    removed = 0
    for path in sorted(cppwinrt.rglob("*")):
        if path.is_file() and path.resolve() not in keep and not path.name.lower().startswith("license"):
            removed += path.stat().st_size
            path.unlink()
    return removed


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("workspace", type=Path, help="the package's BuildWorkspace folder")
    arguments = parser.parse_args(argv)

    workspace: Path = arguments.workspace
    dependencies = workspace / "Dependencies"
    cppwinrt = dependencies / "cppwinrt"
    if not (workspace / "runtime").is_dir() or not cppwinrt.is_dir():
        print(f"{workspace} is not a BuildWorkspace with runtime and Dependencies/cppwinrt", file=sys.stderr)
        return 1

    used = winrt_headers_used(workspace)
    if "winrt/base.h" not in used:
        # The runtime's fingerprint hashes winrt/base.h, so it always stays.
        used.add("winrt/base.h")
    removed_winrt = trim_cppwinrt(cppwinrt, used)
    missing = [name for name in sorted(used) if not (cppwinrt / name).is_file()]
    if missing:
        print("C++/WinRT has no " + ", ".join(missing), file=sys.stderr)
        return 1

    removed_extras = 0
    for relative in NOT_BUILT:
        folder = dependencies / relative
        if folder.is_dir():
            removed_extras += folder_size(folder)
            shutil.rmtree(folder)

    print(f"C++/WinRT: kept what {', '.join(sorted(used))} need, {removed_winrt / 2**20:.0f} MB removed")
    print(f"Documents, tests, examples and tools of the libraries: {removed_extras / 2**20:.0f} MB removed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
