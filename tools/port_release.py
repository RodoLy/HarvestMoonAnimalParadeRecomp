#!/usr/bin/env python3
"""Write the European release's address files from the US release's ones.

Escribe los archivos de direcciones de la versión europea a partir de los de la versión de EE. UU.

Why this exists / Para qué sirve
--------------------------------
The packages are built without game data, so every address WiiCompiled and the runtime need is kept
in the repository as text. For the US release (RBIEE9) those files were made by hand, with evidence;
for the European release (RBIP99) this tool writes the same files with each address translated by
tools/region_map.py. A row that cannot be translated stops it.

Los paquetes se arman sin datos del juego, así que cada dirección que necesitan WiiCompiled y el
runtime se guarda en el repositorio como texto. Para la versión de EE. UU. se hicieron a mano, con
evidencia; para la europea, esta herramienta escribe los mismos archivos con cada dirección traducida
por tools/region_map.py. Una fila que no se puede traducir la detiene.

What it writes / Qué escribe
----------------------------
- config/RBIP99/symbols.txt: the function finder's table of the European main.dol, with the US names.
- wiicompiled/RBIP99-MAP.txt: that table as WiiCompiled's function map.
- wiicompiled/RBIP99-*-addresses.txt: the tables of wiicompiled/RBIEE9-*-addresses.txt.
- wiicompiled/RBIP99-patch-address-map.txt: the game's own addresses the runtime patches use
  (FOREIGN_GAME_ADDR, FOREIGN_GAME_WRAPPER, FOREIGN_GAME_NATIVE), US -> European.
- wiicompiled/RBIP99.yml: the translator's project.
- achievements/animalparade-eur.json: the achievements, with their memory addresses translated.

It needs both discs extracted, into orig/RBIEE9 and orig/RBIP99.

Usage / Uso:
    python3 tools/port_release.py
"""

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from analyze import build_symbol_table  # noqa: E402
from dol import Dol  # noqa: E402
from export_wiicompiled_map import map_lines, thunk_names  # noqa: E402
from function_finder import FunctionFinder, find_small_data_bases  # noqa: E402
from project import EUROPE_GAME_ID, GAME_ID, REPOSITORY_ROOT, main_dol_path, symbols_path  # noqa: E402
from region_map import RegionMap  # noqa: E402
from sdk_names import name_sdk_functions  # noqa: E402
from symbols import SymbolTable  # noqa: E402

WIICOMPILED_DIRECTORY = REPOSITORY_ROOT / "wiicompiled"
PATCH_DIRECTORY = REPOSITORY_ROOT / "patches" / "wiicompiled"
ACHIEVEMENTS_DIRECTORY = REPOSITORY_ROOT / "achievements"
ACHIEVEMENTS_FILES = {GAME_ID: "animalparade-usa.json", EUROPE_GAME_ID: "animalparade-eur.json"}
PATCH_ADDRESS_MAP_NAME = "patch-address-map.txt"

# A row of an address table: the Mario Kart Wii address, this game's (or "-"), what it is, the evidence.
TABLE_ROW = re.compile(
    r"^(?P<pal>0x[0-9A-F]{8})(?P<gap>\s{2,})(?P<address>0x[0-9A-F]{8}|-)(?P<rest>\s{2,}.*)$"
)
HEX_ADDRESS = re.compile(r"0x[0-9A-F]{8}")
# The game's own addresses in the runtime patches' added lines.
GAME_ADDRESS_USES = re.compile(
    r"FOREIGN_GAME_ADDR\((?P<address>[0-9A-Fa-f]{8})\)"
    rf"|FOREIGN_GAME_(?:WRAPPER|NATIVE)\(\s*{GAME_ID}\s*,\s*(?P<function>[0-9A-Fa-f]{{8}})"
)
# rcheevos: "I:" adds a value to the address of the next condition, whose address is then an offset.
ADD_ADDRESS_FLAG = "I:"
# Alternative groups are joined by S; an S right after 0x is a size (bit 6), not a separator.
GROUP_SEPARATOR = re.compile(r"(?<!x)S")
MEMORY_OPERAND = re.compile(r"0x(?P<size>[A-Z ]?)(?P<address>[0-9a-fA-F]+)")
CACHED_MEMORY_BASE = 0x80000000


class PortError(Exception):
    pass


class Porter:
    def __init__(self, region_map: RegionMap, other_dol: Dol, other_id: str):
        self.region_map = region_map
        self.other_dol = other_dol
        self.other_id = other_id
        self.failures: list[str] = []

    def address(self, address: int, where: str) -> int:
        translation = self.region_map.translate(address)
        if translation is None:
            self.failures.append(f"{where}: 0x{address:08X} has no counterpart")
            return 0
        return translation.address

    # -- symbols.txt and the function map -------------------------------------

    def symbol_table(self, reference: SymbolTable) -> SymbolTable:
        finder = FunctionFinder(self.other_dol)
        finder.run()
        table = build_symbol_table(self.other_dol, finder, name_sdk_functions(self.other_dol, finder))
        by_address = {symbol.address: symbol for symbol in table}
        for symbol in reference:
            if symbol.has_generated_name:
                continue
            translation = self.region_map.translate(symbol.address)
            if translation is None:
                continue
            here = by_address.get(translation.address)
            if here is not None and here.kind == symbol.kind:
                here.name = symbol.name
                here.scope = symbol.scope or here.scope
        return table

    # -- the tables for WiiCompiled -----------------------------------------------

    def address_table(self, path: Path) -> str:
        lines = [
            f"# Written by tools/port_release.py from {path.name}: the same rows, at the addresses",
            f"# of {self.other_id}.",
            "# Escrito por tools/port_release.py a partir de esa tabla; no editar a mano.",
            "#",
        ]
        for line in path.read_text(encoding="utf-8").splitlines():
            match = TABLE_ROW.match(line)
            if match is None:
                # The header explains the US table; only the covers line and the section titles stay.
                if line.startswith("# covers:") or line.startswith("# ---") or not line.strip():
                    lines.append(line)
                continue
            where = f"{path.name} 0x{match['pal'][2:]}"
            address = match["address"]
            if address != "-":
                address = f"0x{self.address(int(address, 16), where):08X}"
            rest = HEX_ADDRESS.sub(
                lambda found, where=where: f"0x{self.address(int(found[0], 16), where):08X}", match["rest"]
            )
            lines.append(f"{match['pal']}{match['gap']}{address}{rest}")
        return "\n".join(lines).lstrip("\n") + "\n"

    def game_addresses(self) -> str:
        used = set()
        for patch in sorted(PATCH_DIRECTORY.glob("*.patch")):
            for line in patch.read_text(encoding="utf-8").splitlines():
                if line.startswith("+") and not line.startswith("+++"):
                    for match in GAME_ADDRESS_USES.finditer(line):
                        used.add(int(match["address"] or match["function"], 16))
        lines = [
            f"# The game's own addresses that the runtime patches use, {GAME_ID} -> {self.other_id}.",
            f"# Las direcciones propias del juego que usan los parches del runtime, {GAME_ID} ->"
            f" {self.other_id}.",
            "#",
            "# Written by tools/port_release.py; tools/export_wiicompiled_layer.py turns it into",
            "# guest_abi/foreign_game_own_addresses.inc. Columns: the US address, this release's,",
            "# how it was found.",
            "",
        ]
        for address in sorted(used):
            translation = self.region_map.translate(address)
            if translation is None:
                self.failures.append(f"runtime patches: 0x{address:08X} has no counterpart")
                continue
            lines.append(f"0x{address:08X}  0x{translation.address:08X}  {translation.how}")
        return "\n".join(lines) + "\n"

    # -- the translator's project ---------------------------------------------

    def project(self, reference_text: str, folder: str) -> str:
        bases = find_small_data_bases(self.other_dol)
        reference_bases = find_small_data_bases(self.region_map.reference)
        sha256 = hashlib.sha256(self.other_dol.data).hexdigest()
        replacements = [
            (
                "Harvest Moon: Animal Parade (USA), RBIEE9 revision 1",
                "Harvest Moon: Animal Parade (Europe), RBIP99 revision 1",
            ),
            ("Harvest Moon: Animal Parade (USA).", "Harvest Moon: Animal Parade (Europe)."),
            ("projects/animal-parade/recomp.yml", f"projects/{folder}/recomp.yml"),
            ("harvest-moon-animal-parade-rbiee9", "harvest-moon-animal-parade-rbip99"),
            ('"Harvest Moon: Animal Parade (USA)"', '"Harvest Moon: Animal Parade (Europe)"'),
            ("game_id: RBIEE9", "game_id: RBIP99"),
            (f"sda_base: 0x{reference_bases[13]:08X}", f"sda_base: 0x{bases[13]:08X}"),
            (f"sda2_base: 0x{reference_bases[2]:08X}", f"sda2_base: 0x{bases[2]:08X}"),
            ("RECOMP_RBIEE9_DOL", "RECOMP_RBIP99_DOL"),
            ("orig/RBIEE9/sys/main.dol", "orig/RBIP99/sys/main.dol"),
            (
                "RBIEE9-MAP.txt, written by tools/export_wiicompiled_map.py",
                "RBIP99-MAP.txt, written by tools/port_release.py",
            ),
            (
                "RBIEE9-MAP.txt, lo escribe tools/export_wiicompiled_map.py",
                "RBIP99-MAP.txt, lo escribe tools/port_release.py",
            ),
            ("projects/animal-parade/MAP.txt", f"projects/{folder}/MAP.txt"),
            ("projects/animal-parade/native", f"projects/{folder}/native"),
        ]
        text = re.sub(r"sha256: [0-9a-f]{64}", f"sha256: {sha256}", reference_text)
        for old, new in replacements:
            if old not in text:
                raise PortError(f"wiicompiled/{GAME_ID}.yml no longer has {old!r}")
            text = text.replace(old, new)
        header = f"# Written by tools/port_release.py from wiicompiled/{GAME_ID}.yml; do not edit by hand.\n"
        return header + text

    # -- achievements -----------------------------------------------------------

    def trigger(self, trigger: str, title: str) -> str:
        """The trigger with its absolute addresses translated; an address after "I:" is an offset."""

        def absolute(found: re.Match) -> str:
            value = int(found["address"], 16)
            address = self.address(CACHED_MEMORY_BASE + value, f"achievement {title!r}")
            return f"0x{found['size']}{address - CACHED_MEMORY_BASE:0{len(found['address'])}x}"

        groups = []
        for group in GROUP_SEPARATOR.split(trigger):
            conditions = []
            adds_address = False
            for condition in group.split("_"):
                conditions.append(condition if adds_address else MEMORY_OPERAND.sub(absolute, condition))
                adds_address = condition.startswith(ADD_ADDRESS_FLAG)
            groups.append("_".join(conditions))
        return "S".join(groups)

    def achievements(self, reference_text: str) -> str:
        document = json.loads(reference_text)
        document["copies"] = [self.other_id]
        for achievement in document["achievements"]:
            achievement["trigger"] = self.trigger(achievement["trigger"], achievement["title"])
        return json.dumps(document, indent=4, ensure_ascii=True) + "\n"


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Same bytes on every OS: Windows would otherwise write CRLF in its ANSI code page.
    path.write_text(text, encoding="utf-8", newline="\n")
    print(f"wrote {path.relative_to(REPOSITORY_ROOT)}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Write the European release's address files.")
    parser.parse_args()
    for game_id in (GAME_ID, EUROPE_GAME_ID):
        if not main_dol_path(game_id).is_file():
            parser.error(f"{main_dol_path(game_id)} not found; extract that disc first (README.md)")

    reference_dol = Dol(main_dol_path(GAME_ID))
    reference_symbols = SymbolTable.read(symbols_path(GAME_ID))
    other_dol = Dol(main_dol_path(EUROPE_GAME_ID))
    porter = Porter(RegionMap(reference_dol, reference_symbols, other_dol), other_dol, EUROPE_GAME_ID)

    table = porter.symbol_table(reference_symbols)
    outputs = {
        WIICOMPILED_DIRECTORY / f"{EUROPE_GAME_ID}-MAP.txt": "\n".join(
            map_lines(table, thunk_names(other_dol))
        )
        + "\n",
        WIICOMPILED_DIRECTORY / f"{EUROPE_GAME_ID}-{PATCH_ADDRESS_MAP_NAME}": porter.game_addresses(),
        WIICOMPILED_DIRECTORY / f"{EUROPE_GAME_ID}.yml": porter.project(
            (WIICOMPILED_DIRECTORY / f"{GAME_ID}.yml").read_text(encoding="utf-8"), "animal-parade-europe"
        ),
        ACHIEVEMENTS_DIRECTORY / ACHIEVEMENTS_FILES[EUROPE_GAME_ID]: porter.achievements(
            (ACHIEVEMENTS_DIRECTORY / ACHIEVEMENTS_FILES[GAME_ID]).read_text(encoding="utf-8")
        ),
    }
    for path in sorted(WIICOMPILED_DIRECTORY.glob(f"{GAME_ID}-*-addresses.txt")):
        outputs[path.with_name(path.name.replace(GAME_ID, EUROPE_GAME_ID, 1))] = porter.address_table(path)

    if porter.failures:
        print("nothing written; these addresses could not be translated:", file=sys.stderr)
        for failure in porter.failures:
            print(f"  {failure}", file=sys.stderr)
        return 1
    symbols_path(EUROPE_GAME_ID).parent.mkdir(parents=True, exist_ok=True)
    table.write(symbols_path(EUROPE_GAME_ID))
    print(f"wrote {symbols_path(EUROPE_GAME_ID).relative_to(REPOSITORY_ROOT)}")
    for path, text in outputs.items():
        write(path, text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
