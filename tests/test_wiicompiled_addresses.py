"""The tables wiicompiled/<game ID>-*-addresses.txt, checked against the real main.dol and
WiiCompiled's sources.

Las tablas de direcciones para el código nativo de WiiCompiled, comprobadas contra el main.dol real y el
código de WiiCompiled.

- Every function row: symbols.txt gives this game's address the function's name.
- Every variable row: the function named as evidence loads, stores or builds the address; or, for
  "held at 0x...", main.dol holds the address in that word.
- An "entry point" row: main.dol's header starts the game there.
- With a WiiCompiled clone (HM_AP_WIICOMPILED), each table holds exactly the addresses that the
  WiiCompiled sources on its `# covers:` line name with MKW_GADDR(), no more and no fewer.

The US tables are checked against HM_AP_DOL, the European ones (written by tools/port_release.py)
against HM_AP_EUROPE_DOL.
"""

import os
import re
import sys
from dataclasses import dataclass
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from code_facts import read_code_facts  # noqa: E402
from dol import Dol  # noqa: E402
from function_finder import find_small_data_bases  # noqa: E402
from project import EUROPE_GAME_ID, GAME_ID, symbols_path  # noqa: E402
from symbols import SymbolTable  # noqa: E402

WIICOMPILED_TABLES = Path(__file__).resolve().parent.parent / "wiicompiled"
TABLES = sorted(WIICOMPILED_TABLES.glob(f"{GAME_ID}-*-addresses.txt")) + sorted(
    WIICOMPILED_TABLES.glob(f"{EUROPE_GAME_ID}-*-addresses.txt")
)
COLUMNS = re.compile(r"\s{2,}")
COVERS = "# covers:"
FUNCTION_EVIDENCE = "name"
HELD_AT = "held at "
ENTRY_POINT = "entry point"
NOTHING = "-"
# MKW_GUEST_FUNC and MKW_GUEST_NEXT call a translated function at its PAL address, so they need it too.
GUEST_ADDRESS = re.compile(
    r"MKW_(?:GADDR(?:_CT|_LAZY|_IF_PRESENT|_IS)?|GUEST_FUNC|GUEST_NEXT)\((?P<address>[0-9A-Fa-f]{8})[,)]"
)

DOL_VARIABLES = {GAME_ID: "HM_AP_DOL", EUROPE_GAME_ID: "HM_AP_EUROPE_DOL"}
DOL_PATHS = {game_id: os.environ.get(variable) for game_id, variable in DOL_VARIABLES.items()}
WIICOMPILED = os.environ.get("HM_AP_WIICOMPILED")
needs_wiicompiled = pytest.mark.skipif(
    not WIICOMPILED or not (Path(WIICOMPILED) / "runtime/src/hle").is_dir(),
    reason="set HM_AP_WIICOMPILED to a clone of WiiCompiled",
)


@dataclass(frozen=True)
class Row:
    table: str
    game_id: str
    reference_address: int
    address: int | None
    what: str
    evidence: str


@dataclass(frozen=True)
class Table:
    name: str
    covers: list[str]
    rows: list[Row]


def read_table(path: Path) -> Table:
    covers, rows = [], []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith(COVERS):
            covers += line[len(COVERS) :].split()
        if not line.strip() or line.startswith("#"):
            continue
        reference, address, what, evidence = COLUMNS.split(line.strip())
        address_or_none = None if address == NOTHING else int(address, 16)
        rows.append(
            Row(path.name, path.name.split("-")[0], int(reference, 16), address_or_none, what, evidence)
        )
    return Table(path.name, covers, rows)


ALL_TABLES = [read_table(path) for path in TABLES]
ALL_ROWS = [row for table in ALL_TABLES for row in table.rows]


def row_id(row: Row) -> str:
    return f"{row.game_id}-{row.table.split('-')[1]}-0x{row.reference_address:08X}"


def with_game_files(rows: list[Row]) -> list:
    """Each row as a test case, skipped unless the main.dol of its release is given."""
    return [
        pytest.param(
            row,
            marks=pytest.mark.skipif(
                not DOL_PATHS[row.game_id] or not Path(DOL_PATHS[row.game_id]).is_file(),
                reason=f"set {DOL_VARIABLES[row.game_id]} to the main.dol of {row.game_id}",
            ),
            id=row_id(row),
        )
        for row in rows
    ]


@pytest.mark.parametrize("table", ALL_TABLES, ids=lambda table: table.name)
def test_a_table_says_what_it_covers_and_each_row_says_how_it_was_found(table):
    assert table.covers, "a table needs a '# covers:' line"
    references = [row.reference_address for row in table.rows]
    assert len(references) == len(set(references))
    for row in table.rows:
        assert (row.address is None) == (row.evidence == NOTHING), row.what


GAMES: dict[str, tuple] = {}


def game_of(row: Row) -> tuple:
    """The release's main.dol, symbols.txt and small data bases, read once."""
    if row.game_id not in GAMES:
        dol = Dol(Path(DOL_PATHS[row.game_id]))
        GAMES[row.game_id] = dol, SymbolTable.read(symbols_path(row.game_id)), find_small_data_bases(dol)
    return GAMES[row.game_id]


@pytest.mark.parametrize(
    "row", with_game_files([row for row in ALL_ROWS if row.evidence == FUNCTION_EVIDENCE])
)
def test_a_function_row_is_the_function_of_that_name(row):
    _, symbols, _ = game_of(row)
    assert symbols.by_address[row.address].name == row.what.split()[0]


@pytest.mark.parametrize(
    "row", with_game_files([row for row in ALL_ROWS if row.evidence.startswith(HELD_AT)])
)
def test_a_variable_row_is_held_where_it_says(row):
    dol, _, _ = game_of(row)
    assert dol.u32(int(row.evidence[len(HELD_AT) :], 16)) == row.address


@pytest.mark.parametrize("row", with_game_files([row for row in ALL_ROWS if row.evidence == ENTRY_POINT]))
def test_an_entry_point_row_is_where_main_dol_starts(row):
    dol, _, _ = game_of(row)
    assert dol.entry == row.address


@pytest.mark.parametrize(
    "row",
    with_game_files(
        [
            row
            for row in ALL_ROWS
            if row.evidence not in (FUNCTION_EVIDENCE, NOTHING, ENTRY_POINT)
            and not row.evidence.startswith(HELD_AT)
        ]
    ),
)
def test_a_variable_row_is_touched_by_its_evidence_function(row):
    dol, symbols, bases = game_of(row)
    if row.evidence.startswith("0x"):
        function = symbols.by_address[int(row.evidence, 16)]
    else:
        function = symbols.by_name(row.evidence)
    facts = read_code_facts(dol, function, symbols, bases)
    assert row.address in facts.addresses | facts.accessed_addresses


@needs_wiicompiled
@pytest.mark.parametrize("table", ALL_TABLES, ids=lambda table: table.name)
def test_the_table_holds_every_address_the_sources_it_covers_name(table):
    named = set()
    for covered in table.covers:
        path = Path(WIICOMPILED) / covered
        sources = [path] if path.is_file() else sorted(path.rglob("*"))
        for source in sources:
            if source.suffix not in (".cpp", ".h", ".inc"):
                continue
            for match in GUEST_ADDRESS.finditer(source.read_text(encoding="utf-8", errors="replace")):
                named.add(int(match["address"], 16))
    assert {row.reference_address for row in table.rows} == named
