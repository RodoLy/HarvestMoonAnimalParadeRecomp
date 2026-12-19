"""Placing WiiCompiled's natives in this game, on hand-made registrations and symbol tables.

Colocar las funciones nativas de WiiCompiled en este juego, con registros y tablas de símbolos hechos a mano.
"""

import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from code_facts import read_code_facts  # noqa: E402
from dol import Dol  # noqa: E402
from export_wiicompiled_layer import (  # noqa: E402
    IOS_VERSION,
    RELEASE_FACTS,
    Placement,
    address_lines,
    game_native_blocks,
    own_address_lines,
    place_natives,
    same_letters,
    statement_at,
)
from function_finder import find_small_data_bases  # noqa: E402
from project import EUROPE_GAME_ID, GAME_ID, symbols_path  # noqa: E402
from symbols import Symbol, SymbolTable  # noqa: E402
from wiicompiled_coverage import Replacement, name_from_function  # noqa: E402


def native(address: int, function: str, name_in_map: str | None, statement: str = "") -> Replacement:
    return Replacement(address, function, Path("x.cpp"), statement, name_in_map, name_from_function(function))


def table(*named: tuple[str, int]) -> SymbolTable:
    return SymbolTable([Symbol(name, ".text", address, "function", 0x10) for name, address in named])


def test_the_letters_ignore_underscores_inside_but_not_in_front():
    assert same_letters("IOS_Open") == same_letters("IOSOpen")
    assert same_letters("__VIInit") != same_letters("VIInit")


def test_a_native_goes_where_this_game_has_the_function_of_that_name():
    symbols = table(("OSSleepThread", 0x8025B8A0), ("IOS_Open", 0x8029E000))
    sleep = native(0x801AA9B8, "OSSleepThread_HLE_801aa9b8", "OSSleepThread")
    opening = native(0x80193000, "IOS_Open_HLE", "IOSOpen")  # the map spells it without the underscore
    unknown = native(0x80500000, "Kart__Move_80500000", None)
    placed, missing, clashes = place_natives([sleep, opening, unknown], symbols)
    assert [(item.replacement, item.here) for item in placed] == [(sleep, 0x8025B8A0), (opening, 0x8029E000)]
    assert missing == [unknown]
    assert clashes == []


def test_the_map_s_name_wins_over_a_cpp_name_that_dropped_its_underscores():
    symbols = table(("VIInit", 0x80269020))
    vi_init = native(0x801B94A4, "VIInit_HLE_801b94a4", "VIInit")
    internal = native(0x801B9294, "__VIInit_HLE_801b9294", "__VIInit")  # this game has no __VIInit
    placed, missing, clashes = place_natives([vi_init, internal], symbols)
    assert [item.replacement for item in placed] == [vi_init]
    assert missing == [internal]
    assert clashes == []


def test_two_natives_just_as_sure_of_one_address_get_neither():
    symbols = table(("GXSetArray", 0x80278B20))
    one = native(0x8016E32C, "GX__SetArray_8016e32c", None)
    other = native(0x8016E1C4, "GX__SetArray_8016e1c4", None)
    placed, _, clashes = place_natives([one, other], symbols)
    assert placed == []
    assert clashes == [(0x80278B20, [one, other])]


def test_nand_init_stays_the_game_s_own():
    # Its NAND calls read the current directory, which only the original NANDInit sets.
    symbols = table(("NANDInit", 0x802A24F0), ("ESP_GetDataDir", 0x802EE040))
    nand_init = native(0x8019E18C, "NANDInit_HLE", "NANDInit")
    data_dir = native(0x80167904, "ESP_GetDataDir_stub", "ESP_GetDataDir")
    placed, missing, _ = place_natives([nand_init, data_dir], symbols)
    assert [(item.replacement, item.here) for item in placed] == [(data_dir, 0x802EE040)]
    assert missing == []


def test_the_registration_is_copied_with_this_game_s_address():
    override = native(
        0x801AA9B8,
        "OSSleepThread_HLE_801aa9b8",
        "OSSleepThread",
        "PPC_NATIVE_OVERRIDE_VOID(801AA9B8, OSSleepThread_HLE_801aa9b8, (CpuContext* ctx), (ctx));",
    )
    assert statement_at(override, 0x8025B8A0) == (
        "PPC_NATIVE_OVERRIDE_VOID(8025B8A0, OSSleepThread_HLE_801aa9b8, (CpuContext* ctx), (ctx));"
    )
    registration = native(
        0x801A735C,
        "OS__SendMessage_HLE_801a735c",
        "OSSendMessage",
        "REGISTER_NATIVE_FUNCTION(0x801A735C, X);",
    )
    assert statement_at(registration, 0x80258100) == "REGISTER_NATIVE_FUNCTION(0x80258100, X);"


def test_the_address_lines_are_sorted_and_must_agree():
    symbols = table(("OSSleepThread", 0x8025B8A0))
    placed, _, _ = place_natives([native(0x801AA9B8, "OSSleepThread_HLE_801aa9b8", "OSSleepThread")], symbols)
    lines = address_lines(placed, [Placement(0x80347498, 0x8060D878, "DefaultThread")])
    assert lines == [
        "MKW_FOREIGN_ADDRESS(801AA9B8, 8025B8A0)  // OSSleepThread",
        "MKW_FOREIGN_ADDRESS(80347498, 8060D878)  // DefaultThread",
    ]
    with pytest.raises(ValueError):
        address_lines(placed, [Placement(0x801AA9B8, 0x80000000, "something else")])


def test_the_game_boots_under_ios53_with_the_number_in_the_high_half():
    # OSInit compares the high half with the IOS the apploader asked for (0x80003188).
    assert IOS_VERSION >> 16 == 53
    assert IOS_VERSION & 0xFFFF == 5663


def test_the_facts_rows_say_each_release_s_region():
    assert RELEASE_FACTS[GAME_ID].row() == (
        "    {\"RBIEE9\", 'E', 0x52424945u /* RBIE */, 0u /* NTSC */, 0x806CC680u, "
        '"USA", "RVL-001(USA)", "LU", "NTSC", "US"},'
    )
    europe = RELEASE_FACTS[EUROPE_GAME_ID].row()
    assert "0x52424950u /* RBIP */, 1u /* PAL */" in europe
    assert '"EUR", "RVL-001(EUR)", "LEH", "PAL", "EU"' in europe


def test_the_game_s_own_natives_take_the_release_s_address(tmp_path):
    source = tmp_path / "runtime" / "src" / "mod.cpp"
    source.parent.mkdir(parents=True)
    source.write_text(
        "FOREIGN_GAME_WRAPPER(RBIEE9, 801259F4, AreaChange);\n"
        "FOREIGN_GAME_NATIVE(RBIEE9, 8010FF04, Language, uint32_t, (), ());\n",
        encoding="utf-8",
    )
    reference = game_native_blocks(tmp_path)
    assert 'REGISTER_NATIVE_WRAPPER_AS(0x801259F4, AreaChange, "AreaChange");' in reference[1]
    europe = game_native_blocks(tmp_path, {0x801259F4: 0x80125AD4, 0x8010FF04: 0x8010FF64})
    assert "PPC_NATIVE_OVERRIDE(8010FF64, Language, uint32_t, (), ());" in europe[0]
    assert 'REGISTER_NATIVE_WRAPPER_AS(0x80125AD4, AreaChange, "AreaChange");' in europe[1]
    with pytest.raises(ValueError):
        game_native_blocks(tmp_path, {0x801259F4: 0x80125AD4})


def test_the_own_address_lines_are_sorted():
    assert own_address_lines({0x8050C590: 0x80507310, 0x801259F4: 0x80125AD4}) == [
        "FOREIGN_GAME_OWN_ADDRESS(801259F4, 80125AD4)",
        "FOREIGN_GAME_OWN_ADDRESS(8050C590, 80507310)",
    ]


DOL_PATHS = {GAME_ID: os.environ.get("HM_AP_DOL"), EUROPE_GAME_ID: os.environ.get("HM_AP_EUROPE_DOL")}


@pytest.mark.parametrize(
    "game_id",
    [
        pytest.param(
            game_id,
            marks=pytest.mark.skipif(
                not path or not Path(path).is_file(),
                reason=f"set the main.dol of {game_id} (HM_AP_DOL, HM_AP_EUROPE_DOL)",
            ),
        )
        for game_id, path in DOL_PATHS.items()
    ],
)
def test_the_arena_this_game_starts_with_is_the_one_osinit_builds(game_id):
    dol = Dol(Path(DOL_PATHS[game_id]))
    symbols = SymbolTable.read(symbols_path(game_id))
    facts = read_code_facts(dol, symbols.by_name("OSInit"), symbols, find_small_data_bases(dol))
    assert RELEASE_FACTS[game_id].arena_lo in facts.addresses
