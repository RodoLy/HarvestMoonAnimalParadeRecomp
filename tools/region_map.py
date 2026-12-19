#!/usr/bin/env python3
"""Where each address of the US release is in another release of the game, worked out from both main.dol.

Dónde está cada dirección de la versión de EE. UU. en otra versión del juego, deducido de los dos main.dol.

Why this exists / Para qué sirve
--------------------------------
Every address in this repository (symbols.txt, the tables for WiiCompiled, the game mods) is the US
release's (RBIEE9). The European release (RBIP99) is the same build with small changes: a few
functions differ, so the code after them is shifted, and so is the data after its translated text.
This module matches the two programs and answers, for a US address, the other release's address.

Todas las direcciones del repositorio son las de la versión de EE. UU. La europea es la misma
compilación con pocos cambios, así que el código y los datos quedan desplazados. Este módulo empareja
los dos programas y dice, para una dirección de EE. UU., la de la otra versión.

How / Cómo
----------
- Functions: both programs are split into functions (tools/function_finder.py) and the two lists are
  aligned in order by each function's shape: its instructions with the immediates masked, which are
  what moves between releases. Of 17,142 functions, all but a few dozen have the same shape.
- An address inside a function of the same shape is at the same offset in the other release.
- Data: every address a function of the same shape loads, stores or builds (with lis and addi, or
  from r13 or r2) is paired with the address the other release's function uses at the same place.
  An address between two such pairs with the same shift takes that shift; where the shift changes in
  between, the bytes of the initialized data decide which side the address belongs to.

Usage / Uso:
    python3 tools/region_map.py 0x8050C590 0x801259F4      # the European addresses of these
    python3 tools/region_map.py --summary                   # how well the releases match
"""

import argparse
import bisect
import difflib
import struct
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from dol import Dol  # noqa: E402
from function_finder import FunctionFinder, find_small_data_bases  # noqa: E402
from project import EUROPE_GAME_ID, GAME_ID, main_dol_path, symbols_path  # noqa: E402
from symbols import SymbolTable  # noqa: E402

INSTRUCTION_SIZE = 4

# Primary opcodes (IBM PowerPC 750CL manual, "Instruction Set").
OPCODE_BC = 16
OPCODE_B = 18
OPCODE_XL = 19  # bclr, bcctr and friends
OPCODE_ADDI = 14
OPCODE_ADDIS = 15
OPCODE_ORI = 24
FIRST_LOAD_STORE = 32
LAST_LOAD_STORE = 55
# Opcodes whose destination is the ra field: ori, oris, xori, xoris, andi., andis.
WRITES_RA = range(24, 30)
STORES = {36, 37, 38, 39, 44, 45, 46, 47, 52, 53, 54, 55}
# Opcodes with a 16-bit immediate in the low half (D-form), whose immediate is masked in a shape.
D_FORM = set(range(7, 16)) | set(range(24, 30)) | set(range(FIRST_LOAD_STORE, LAST_LOAD_STORE + 1))

LOW_HALF = 0xFFFF
BRANCH_OFFSET_MASK = 0x03FFFFFC
BRANCH_SIGN_BIT = 0x02000000
ABSOLUTE_BIT = 0x2
LINK_BIT = 0x1

# Bytes of initialized data compared to place an address where the shift changes.
CONTENT_WINDOW = 16


def sign_extend_16(value: int) -> int:
    return value - 0x10000 if value & 0x8000 else value


def instruction_shape(word: int) -> int:
    """The instruction with what moves between releases masked: branch offsets and 16-bit immediates."""
    opcode = word >> 26
    if opcode == OPCODE_B:
        return word & ~BRANCH_OFFSET_MASK & 0xFFFFFFFF
    if opcode == OPCODE_BC or opcode in D_FORM:
        return word & ~LOW_HALF & 0xFFFFFFFF
    return word


@dataclass(frozen=True)
class Function:
    start: int
    size: int
    words: tuple[int, ...]

    @property
    def shape(self) -> tuple[int, ...]:
        return tuple(instruction_shape(word) for word in self.words)


@dataclass(frozen=True)
class FunctionMatch:
    reference: Function
    other: Function
    same_shape: bool  # False for a pair placed only by its position among unmatched functions


@dataclass(frozen=True)
class Translation:
    address: int
    how: str  # a few words saying how it was found


def read_functions(dol: Dol, starts_and_sizes: dict[int, int]) -> list[Function]:
    functions = []
    for start, size in sorted(starts_and_sizes.items()):
        count = size // INSTRUCTION_SIZE
        words = struct.unpack(f">{count}I", dol.read(start, count * INSTRUCTION_SIZE)) if count else ()
        functions.append(Function(start, size, words))
    return functions


def functions_of_table(dol: Dol, table: SymbolTable) -> list[Function]:
    return read_functions(dol, {symbol.address: symbol.size for symbol in table if symbol.kind == "function"})


def functions_found_in(dol: Dol) -> list[Function]:
    finder = FunctionFinder(dol)
    finder.run()
    return read_functions(dol, finder.function_sizes)


def pair_unmatched(reference: list[Function], other: list[Function]) -> list[tuple[Function, Function]]:
    """Pairs for a stretch the alignment left unmatched: one to one when both sides have as many
    functions, otherwise only from both ends while the sizes agree."""
    if len(reference) == len(other):
        return list(zip(reference, other, strict=True))
    pairs = []
    front = 0
    while front < min(len(reference), len(other)) and reference[front].size == other[front].size:
        pairs.append((reference[front], other[front]))
        front += 1
    back = 1
    while back <= min(len(reference), len(other)) - front and reference[-back].size == other[-back].size:
        pairs.append((reference[-back], other[-back]))
        back += 1
    return pairs


def match_functions(reference: list[Function], other: list[Function]) -> list[FunctionMatch]:
    reference_shapes = [hash(function.shape) for function in reference]
    other_shapes = [hash(function.shape) for function in other]
    matcher = difflib.SequenceMatcher(None, reference_shapes, other_shapes, autojunk=False)
    matches = []
    for tag, reference_first, reference_end, other_first, other_end in matcher.get_opcodes():
        if tag == "equal":
            for offset in range(reference_end - reference_first):
                pair = reference[reference_first + offset], other[other_first + offset]
                matches.append(FunctionMatch(pair[0], pair[1], same_shape=True))
        else:
            unmatched = pair_unmatched(reference[reference_first:reference_end], other[other_first:other_end])
            matches += [FunctionMatch(left, right, same_shape=False) for left, right in unmatched]
    return matches


def data_references(function: Function, small_data_bases: dict[int, int]) -> list[tuple[int, int]]:
    """(instruction index, address) for each data address the function loads, stores or builds.

    A register set by lis is followed until something else writes it; any branch forgets them all,
    so an address is only paired within straight-line code."""
    references = []
    high_halves: dict[int, int] = {}
    for index, word in enumerate(function.words):
        opcode = word >> 26
        destination = (word >> 21) & 0x1F
        base_register = (word >> 16) & 0x1F
        immediate = word & LOW_HALF
        if opcode in (OPCODE_BC, OPCODE_B, OPCODE_XL):
            high_halves.clear()
            continue
        if opcode == OPCODE_ADDIS and base_register == 0:
            high_halves[destination] = immediate << 16
            continue
        if opcode in (OPCODE_ADDI, OPCODE_ORI) or FIRST_LOAD_STORE <= opcode <= LAST_LOAD_STORE:
            if base_register in small_data_bases:
                base = small_data_bases[base_register]
            elif base_register != 0 and base_register in high_halves:
                base = high_halves[base_register]
            else:
                base = None
            if base is not None:
                offset = immediate if opcode == OPCODE_ORI else sign_extend_16(immediate)
                references.append((index, (base + offset) & 0xFFFFFFFF))
        if opcode in WRITES_RA:
            high_halves.pop(base_register, None)
        elif opcode in STORES:
            if opcode & 1:  # the update forms write the base register
                high_halves.pop(base_register, None)
        else:
            high_halves.pop(destination, None)
            if FIRST_LOAD_STORE <= opcode <= LAST_LOAD_STORE and opcode & 1:
                high_halves.pop(base_register, None)
    return references


class RegionMap:
    """The reference release's addresses (US) in another release, from both programs."""

    def __init__(self, reference: Dol, reference_symbols: SymbolTable, other: Dol):
        self.reference = reference
        self.other = other
        self.matches = match_functions(
            functions_of_table(reference, reference_symbols), functions_found_in(other)
        )
        self.by_reference_start = {match.reference.start: match for match in self.matches}
        self._reference_starts = sorted(self.by_reference_start)
        self._pair_data(find_small_data_bases(reference), find_small_data_bases(other))

    def _pair_data(self, reference_bases: dict[int, int], other_bases: dict[int, int]) -> None:
        votes: dict[int, Counter] = defaultdict(Counter)
        for match in self.matches:
            if not match.same_shape:
                continue
            left = data_references(match.reference, reference_bases)
            right = data_references(match.other, other_bases)
            if [index for index, _ in left] != [index for index, _ in right]:
                continue
            for (_, reference_address), (_, other_address) in zip(left, right, strict=True):
                votes[reference_address][other_address] += 1
        self.data_pairs: dict[int, int] = {}
        for reference_address, counter in votes.items():
            other_address, _ = counter.most_common(1)[0]
            if (
                self.reference.is_mapped(reference_address)
                and not self.reference.is_code(reference_address)
                and self.other.is_mapped(other_address)
            ):
                self.data_pairs[reference_address] = other_address
        self._data_addresses = sorted(self.data_pairs)

    # -- lookups -------------------------------------------------------------

    def function_containing(self, address: int) -> FunctionMatch | None:
        index = bisect.bisect_right(self._reference_starts, address) - 1
        if index < 0:
            return None
        match = self.by_reference_start[self._reference_starts[index]]
        return match if address < match.reference.start + match.reference.size else None

    def _same_bytes(self, address: int, other_address: int) -> bool:
        section = self.reference.section_at(address)
        other_section = self.other.section_at(other_address)
        if section is None or other_section is None or section.is_text:
            return False
        size = min(CONTENT_WINDOW, section.end - address, other_section.end - other_address)
        return size > 0 and self.reference.read(address, size) == self.other.read(other_address, size)

    def _translate_data(self, address: int) -> Translation | None:
        if address in self.data_pairs:
            return Translation(self.data_pairs[address], "used at the same place by the same code")
        index = bisect.bisect_left(self._data_addresses, address)
        if index == 0 or index == len(self._data_addresses):
            return None
        below = self._data_addresses[index - 1]
        above = self._data_addresses[index]
        shift_below = self.data_pairs[below] - below
        shift_above = self.data_pairs[above] - above
        if shift_below == shift_above:
            return Translation(address + shift_below, f"between 0x{below:08X} and 0x{above:08X}, same shift")
        matching = [
            shift for shift in (shift_below, shift_above) if self._same_bytes(address, address + shift)
        ]
        if len(matching) == 1:
            return Translation(address + matching[0], "where the shift changes, placed by its bytes")
        return None

    def translate(self, address: int) -> Translation | None:
        """The other release's address for a reference address, or None when it cannot be told."""
        if self.reference.is_code(address):
            match = self.function_containing(address)
            if match is None:
                return None
            offset = address - match.reference.start
            if offset == 0:
                how = "function of the same shape" if match.same_shape else "function in the same place"
                return Translation(match.other.start, how)
            if match.same_shape:
                return Translation(
                    match.other.start + offset, f"0x{offset:X} into a function of the same shape"
                )
            return None
        return self._translate_data(address)


def load_region_map(reference_id: str = GAME_ID, other_id: str = EUROPE_GAME_ID) -> RegionMap:
    return RegionMap(
        Dol(main_dol_path(reference_id)),
        SymbolTable.read(symbols_path(reference_id)),
        Dol(main_dol_path(other_id)),
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Translate US addresses into another release's.")
    parser.add_argument("addresses", nargs="*", help="US addresses, in hex")
    parser.add_argument(
        "--release", default=EUROPE_GAME_ID, help=f"the other release (default: {EUROPE_GAME_ID})"
    )
    parser.add_argument("--summary", action="store_true", help="print how well the two programs match")
    arguments = parser.parse_args()
    for game_id in (GAME_ID, arguments.release):
        if not main_dol_path(game_id).is_file():
            parser.error(f"{main_dol_path(game_id)} not found; extract that disc first (README.md)")

    region_map = load_region_map(GAME_ID, arguments.release)
    if arguments.summary:
        same = sum(1 for match in region_map.matches if match.same_shape)
        print(f"functions matched: {len(region_map.matches)}, {same} of them with the same shape")
        print(f"data addresses paired through the code: {len(region_map.data_pairs)}")
        for match in region_map.matches:
            if not match.same_shape:
                print(
                    f"  changed: 0x{match.reference.start:08X} (0x{match.reference.size:X})"
                    f" -> 0x{match.other.start:08X} (0x{match.other.size:X})"
                )
    for text in arguments.addresses:
        address = int(text, 16)
        translation = region_map.translate(address)
        if translation is None:
            print(f"0x{address:08X}  -  not found")
        else:
            print(f"0x{address:08X}  0x{translation.address:08X}  {translation.how}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
