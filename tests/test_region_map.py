"""Matching the functions of two releases, on hand-made functions and, when given, on the real ones.

Emparejar las funciones de dos versiones, con funciones hechas a mano y, si se dan, con las reales.
"""

import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from ppc_encode import addi, bl, lwz, mr, or_  # noqa: E402
from region_map import Function, instruction_shape, match_functions, pair_unmatched  # noqa: E402

BLR = 0x4E800020


def function(start: int, *words: int) -> Function:
    return Function(start, 4 * len(words), tuple(words))


def test_the_shape_hides_branch_offsets_and_immediates_only():
    assert instruction_shape(bl(0x80001000, 0x80002000)) == instruction_shape(bl(0x80001100, 0x80002400))
    assert instruction_shape(lwz(3, 0x10, 13)) == instruction_shape(lwz(3, -0x7FF0, 13))
    assert instruction_shape(lwz(3, 0x10, 13)) != instruction_shape(lwz(4, 0x10, 13))
    assert instruction_shape(or_(3, 4, 5)) == or_(3, 4, 5)


def test_shifted_functions_match_by_shape_around_a_new_one():
    reference = [
        function(0x80001000, mr(31, 3), bl(0x80001004, 0x80001100), BLR),
        function(0x8000100C, addi(3, 3, 1), BLR),
        function(0x80001014, lwz(3, 0, 4), BLR),
    ]
    other = [
        function(0x80002000, mr(31, 3), bl(0x80002004, 0x80002200), BLR),
        function(0x8000200C, or_(3, 4, 4), or_(5, 6, 6), BLR),  # only in the other release
        function(0x80002018, addi(3, 3, 1), BLR),
        function(0x80002020, lwz(3, 0, 4), BLR),
    ]
    matches = {
        match.reference.start: (match.other.start, match.same_shape)
        for match in match_functions(reference, other)
    }
    assert matches == {
        0x80001000: (0x80002000, True),
        0x8000100C: (0x80002018, True),
        0x80001014: (0x80002020, True),
    }


def test_unmatched_stretches_pair_one_to_one_or_from_both_ends_while_sizes_agree():
    one, two, three = function(0x100, BLR), function(0x104, BLR, BLR), function(0x10C, BLR)
    other_one, other_two = function(0x200, BLR), function(0x204, BLR, BLR, BLR)
    assert pair_unmatched([one, two], [other_one, other_two]) == [(one, other_one), (two, other_two)]
    other_three = function(0x210, BLR)
    assert pair_unmatched([one, two, three], [other_one, other_three]) == [
        (one, other_one),
        (three, other_three),
    ]


DOLS = {name: os.environ.get(name) for name in ("HM_AP_DOL", "HM_AP_EUROPE_DOL")}


@pytest.mark.skipif(
    not all(path and Path(path).is_file() for path in DOLS.values()),
    reason="set HM_AP_DOL and HM_AP_EUROPE_DOL to the two main.dol files",
)
def test_addresses_checked_by_hand_translate_to_the_european_release():
    from dol import Dol
    from project import GAME_ID, symbols_path
    from region_map import RegionMap
    from symbols import SymbolTable

    region_map = RegionMap(
        Dol(Path(DOLS["HM_AP_DOL"])),
        SymbolTable.read(symbols_path(GAME_ID)),
        Dol(Path(DOLS["HM_AP_EUROPE_DOL"])),
    )
    # OSInit's arena (0x80251498 builds 0x806CC680 in the US release, 0x80251598 0x806C7400 here), the
    # text language function (a stub in the US release), a return address inside the field's tick and
    # the change of area's state.
    expected = {
        0x80251498: 0x80251598,
        0x8010FF04: 0x8010FF64,
        0x80129584: 0x80129664,
        0x8050C590: 0x80507310,
    }
    assert {address: region_map.translate(address).address for address in expected} == expected
