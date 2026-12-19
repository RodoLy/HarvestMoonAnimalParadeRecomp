"""Porting the US release's address files to the European release, on a hand-made address map.

Llevar los archivos de direcciones de la versión de EE. UU. a la europea, con un mapa hecho a mano.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from port_release import GAME_ADDRESS_USES, PATCH_DIRECTORY, Porter  # noqa: E402
from project import EUROPE_GAME_ID, REPOSITORY_ROOT  # noqa: E402
from region_map import Translation  # noqa: E402

SHIFT = -0x5280


class ShiftedMap:
    """Every address from 0x80400000 on moves by SHIFT; below that, nothing has a counterpart."""

    def translate(self, address: int) -> Translation | None:
        return Translation(address + SHIFT, "shifted") if address >= 0x80400000 else None


def porter() -> Porter:
    return Porter(ShiftedMap(), other_dol=None, other_id=EUROPE_GAME_ID)


def test_a_trigger_s_absolute_addresses_move_and_its_offsets_stay():
    port = porter()
    assert port.trigger("0xX006b3a24=5", "x") == "0xX006ae7a4=5"
    # After "I:" the address is an offset into what the pointer points to.
    assert port.trigger("I:0xX006b3a24_0xH0010=1", "x") == "I:0xX006ae7a4_0xH0010=1"
    # "S" starts another group, but not as a size (0xS, bit 6).
    assert port.trigger("0xS006b3a24=1S0xH006b3a25=2", "x") == "0xS006ae7a4=1S0xH006ae7a5=2"
    assert port.failures == []


def test_an_address_without_counterpart_is_a_failure():
    port = porter()
    port.trigger("0xH00001000=1", "low")
    assert port.failures == ["achievement 'low': 0x80001000 has no counterpart"]


def test_an_address_table_keeps_its_rows_and_moves_their_addresses(tmp_path):
    table = tmp_path / "RBIEE9-os-addresses.txt"
    table.write_text(
        "# A header that explains the US table.\n"
        "# covers: os\n"
        "\n"
        "0x80347498  0x8060D878  DefaultThread  read by 0x8060D900\n"
        "0x80347500  -           Missing        not in this game\n",
        encoding="utf-8",
    )
    lines = porter().address_table(table).splitlines()
    assert lines[lines.index("# covers: os") :] == [
        "# covers: os",
        "",
        "0x80347498  0x806085F8  DefaultThread  read by 0x80608680",
        "0x80347500  -           Missing        not in this game",
    ]


def test_the_patch_address_map_has_every_game_address_the_patches_use():
    """The European layer translates the runtime's own addresses through this map, and an address
    missing from it does not compile (FOREIGN_GAME_ADDR): run tools/port_release.py after a patch
    names a new one."""
    used = set()
    for patch in PATCH_DIRECTORY.glob("*.patch"):
        for line in patch.read_text(encoding="utf-8").splitlines():
            if line.startswith("+") and not line.startswith("+++"):
                used |= {
                    int(match["address"] or match["function"], 16)
                    for match in GAME_ADDRESS_USES.finditer(line)
                }
    mapped = set()
    for line in (
        (REPOSITORY_ROOT / "wiicompiled" / f"{EUROPE_GAME_ID}-patch-address-map.txt").read_text().splitlines()
    ):
        if line.startswith("0x"):
            mapped.add(int(line.split()[0], 16))
    assert used == mapped
