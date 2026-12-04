"""Trim the portable compiler (llvm-mingw) of a Windows package to what preparing the game uses.

A player's computer only builds the game for its own processor: aarch64 with the Windows on ARM
package, x86_64 with the x64 one, through <processor>-w64-mingw32-clang, -clang++ and -windres
(play.ps1). llvm-mingw comes with compilers and system libraries for five processors, the Linux
runtimes of clang, the debugger, the language server and other tools that never run here, so most
of its size goes. This is the same trimming as Magical Melody's package (package_native_windows.py).

The package workflows run it right after copying llvm-mingw into Toolkit, and then build and run
a small program with what is left, so a missing piece shows there and not on a player's computer.

Usage:
    python tools/trim_llvm_mingw.py <llvm-mingw folder> --processor aarch64|x86_64

----

Recorta el compilador portátil (llvm-mingw) de un paquete de Windows a lo que se usa para
preparar el juego. La computadora del jugador solo compila el juego para su propio procesador
(aarch64 con el paquete de Windows on ARM, x86_64 con el de x64), con
<procesador>-w64-mingw32-clang, -clang++ y -windres (play.ps1). llvm-mingw trae compiladores y
bibliotecas del sistema para cinco procesadores, las bibliotecas de clang para Linux, el
depurador, el servidor de lenguaje y otras herramientas que aquí nunca corren, así que se va la
mayor parte de su tamaño. Es el mismo recorte que el paquete de Magical Melody.

Los workflows de los paquetes lo corren justo después de copiar llvm-mingw a Toolkit y luego
compilan y corren un programa pequeño con lo que queda, para que si falta algo se vea ahí y no en
la computadora de un jugador.
"""

from __future__ import annotations

import argparse
import fnmatch
import sys
from pathlib import Path

# Paths relative to the llvm-mingw folder, in lower case with "/"; a "*" also crosses folders.
NEVER_USED = (
    # The other processors: their system libraries and their compiler names.
    "armv7-w64-mingw32/*",
    "i686-w64-mingw32/*",
    "arm64ec-w64-mingw32/*",
    "bin/armv7-*",
    "bin/i686-*",
    "bin/arm64ec-*",
    "bin/*uwp-*",
    # clang's runtimes for Linux and for the other processors.
    "lib/clang/*/lib/linux/*",
    "lib/clang/*/lib/windows/*-i386.*",
    "lib/clang/*/lib/windows/*-arm.*",
    "lib/clang/*/lib/windows/*-armhf.*",
    # The debugger and the Python it runs with.
    "bin/lldb*",
    "bin/liblldb*",
    "bin/libpython*",
    "bin/libffi-*",
    "python/*",
    # Tools for people writing code: the language server, the linter, the formatter, scan-build.
    "bin/clangd.exe",
    "bin/clang-tidy.exe",
    "bin/clang-format.exe",
    "bin/run-clang-tidy",
    "bin/git-clang-format",
    "bin/analyze-build",
    "bin/intercept-build",
    "bin/scan-build*",
    "lib/libear/*",
    "lib/libscanbuild/*",
    # The Unix tools for Windows, and the manuals and scripts of the tools above.
    "busybox/*",
    "share/clang/*",
    "share/clang-doc/*",
    "share/man/*",
    "share/make/*",
    "share/gendef/*",
    "share/widl/*",
)

# Everything for the processor the package does not build for.
OTHER_PROCESSOR = {
    "aarch64": ("x86_64-w64-mingw32/*", "bin/x86_64-*", "lib/clang/*/lib/windows/*-x86_64.*"),
    "x86_64": ("aarch64-w64-mingw32/*", "bin/aarch64-*", "lib/clang/*/lib/windows/*-aarch64.*"),
}

# What play.ps1 and the build call; the trimming must leave all of it.
def needed_files(processor: str) -> list[str]:
    triple = f"{processor}-w64-mingw32"
    return [
        f"bin/{triple}-clang.exe",
        f"bin/{triple}-clang++.exe",
        f"bin/{triple}-windres.exe",
        "bin/clang.exe",
        "bin/ld.lld.exe",
        f"{triple}/lib/libc++.a",
        "include/windows.h",
    ]


def is_trimmed(relative: str, patterns: tuple[str, ...]) -> bool:
    return any(fnmatch.fnmatchcase(relative, pattern) for pattern in patterns)


def trim(llvm_mingw: Path, processor: str) -> tuple[int, int]:
    """Removes what is never used; returns the bytes removed and the bytes kept."""
    patterns = NEVER_USED + OTHER_PROCESSOR[processor]
    removed = kept = 0
    for path in sorted(llvm_mingw.rglob("*")):
        if not path.is_file() and not path.is_symlink():
            continue
        size = path.lstat().st_size
        relative = path.relative_to(llvm_mingw).as_posix().lower()
        if is_trimmed(relative, patterns):
            path.unlink()
            removed += size
        else:
            kept += size
    # The folders left empty go too, deepest first.
    for folder in sorted((p for p in llvm_mingw.rglob("*") if p.is_dir()), key=lambda p: len(p.parts), reverse=True):
        if not any(folder.iterdir()):
            folder.rmdir()
    return removed, kept


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("llvm_mingw", type=Path, help="the llvm-mingw folder inside the package's Toolkit")
    parser.add_argument("--processor", required=True, choices=sorted(OTHER_PROCESSOR),
                        help="the processor the package builds the game for")
    arguments = parser.parse_args(argv)

    folder: Path = arguments.llvm_mingw
    if not (folder / "bin").is_dir():
        print(f"{folder} is not an llvm-mingw folder (no bin)", file=sys.stderr)
        return 1
    removed, kept = trim(folder, arguments.processor)
    missing = [name for name in needed_files(arguments.processor) if not (folder / name).exists()]
    if missing:
        print("The trimming took something the build needs: " + ", ".join(missing), file=sys.stderr)
        return 1
    total = removed + kept
    print(f"llvm-mingw for {arguments.processor}: {removed / 2**20:.0f} MB removed, {kept / 2**20:.0f} MB kept "
          f"({100 * removed / max(total, 1):.0f}% less)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
