"""The list of pipelines that the game builds as soon as it is opened, and the tool that makes it."""

import contextlib
import hashlib
import pathlib
import sqlite3
import sys

import pytest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import pipeline_list  # noqa: E402

GX = 1
CLEAR = 0
LIST = ROOT / "packaging" / "pipelines" / "initial_pipeline_cache.db"


def make(path, *rows):
    pipeline_list.write(path, {(kind, key): (version, config, first) for kind, key, version, config, first in rows})
    return path


def test_joins_lists_and_keeps_the_earliest_use(tmp_path):
    one = make(tmp_path / "one.db", (GX, 1, 14, b"a", 500), (GX, 2, 14, b"b", 30))
    other = make(tmp_path / "other.db", (GX, 1, 14, b"a", 20), (CLEAR, 9, 5, b"c", 4))
    out = tmp_path / "out.db"
    pipeline_list.main([str(out), str(one), str(other)])
    assert pipeline_list.read(out) == {
        (GX, 1): (14, b"a", 20),
        (GX, 2): (14, b"b", 30),
        (CLEAR, 9): (5, b"c", 4),
    }


def test_leaves_out_what_an_older_version_made(tmp_path):
    lists = [make(tmp_path / "a.db", (GX, 1, 13, b"old", 1), (GX, 2, 14, b"new", 2), (CLEAR, 3, 5, b"c", 3))]
    joined = pipeline_list.join([pipeline_list.read(path) for path in lists])
    assert set(joined) == {(GX, 2), (CLEAR, 3)}


def test_leaves_out_what_another_list_has(tmp_path):
    mine = make(tmp_path / "mine.db", (GX, 1, 14, b"a", 1), (GX, 2, 14, b"b", 2))
    theirs = make(tmp_path / "theirs.db", (GX, 2, 14, b"b", 9))
    out = tmp_path / "out.db"
    pipeline_list.main([str(out), str(mine), "--without", str(theirs)])
    assert set(pipeline_list.read(out)) == {(GX, 1)}


def test_reads_what_the_game_had_not_put_in_its_file_yet(tmp_path):
    path = tmp_path / "pipeline_cache.db"
    make(path, (GX, 1, 14, b"a", 1))
    with contextlib.closing(sqlite3.connect(path)) as game:
        game.execute("PRAGMA journal_mode = WAL")
        game.execute("INSERT INTO pipeline_cache VALUES (1, 2, 14, 1, x'62', 7)")
        game.commit()
        before = {file.name: hashlib.sha256(file.read_bytes()).hexdigest() for file in tmp_path.iterdir()}
        assert (tmp_path / "pipeline_cache.db-wal").stat().st_size > 0
        assert set(pipeline_list.read(path)) == {(GX, 1), (GX, 2)}
        after = {file.name: hashlib.sha256(file.read_bytes()).hexdigest() for file in tmp_path.iterdir()}
    assert after == before


def test_the_same_pipelines_give_the_same_file(tmp_path):
    rows = [(GX, 5, 14, b"e", 9), (GX, -3, 14, b"f", 9), (CLEAR, 1, 5, b"g", 2)]
    assert make(tmp_path / "a.db", *rows).read_bytes() == make(tmp_path / "b.db", *reversed(rows)).read_bytes()


def test_says_so_when_a_list_is_missing(tmp_path):
    with pytest.raises(FileNotFoundError):
        pipeline_list.read(tmp_path / "nothing.db")


def test_the_list_of_the_game():
    rows = pipeline_list.read(LIST)
    assert len(rows) > 100
    # One version of each kind, and every configuration of a kind as long as the others.
    for kind in (CLEAR, GX):
        of_kind = [row for (other, _), row in rows.items() if other == kind]
        assert of_kind and len({(version, len(config)) for version, config, _ in of_kind}) == 1
    with contextlib.closing(sqlite3.connect(f"file:{LIST}?mode=ro", uri=True)) as database:
        assert database.execute("SELECT value FROM aurora_schema").fetchall() == [(pipeline_list.SCHEMA,)]
        assert database.execute("PRAGMA integrity_check").fetchall() == [("ok",)]


def test_the_patch_expects_the_lists_that_the_tool_makes():
    patch = (ROOT / "patches" / "wiicompiled" / "aurora-own-pipeline-list.patch").read_text(encoding="utf-8")
    assert f"+constexpr int PipelineCacheSchema = {pipeline_list.SCHEMA};" in patch
