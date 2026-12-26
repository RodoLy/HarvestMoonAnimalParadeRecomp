#!/usr/bin/env python3
"""Makes the list of pipelines that the game builds as soon as it is opened.

Every way of drawing something needs a pipeline, and the graphics driver takes a moment to build one. Until
it is ready, what it draws is missing: a tree or a wall that comes out late the first time a place is
visited. The game writes down each one it meets in UserData/Cache/pipeline_cache.db and builds them all
the next time it is opened. This joins one or more of those files into the list that comes with the game,
packaging/pipelines/initial_pipeline_cache.db, so that nobody has to meet them first.

    python3 tools/pipeline_list.py packaging/pipelines/initial_pipeline_cache.db \\
        packaging/pipelines/initial_pipeline_cache.db path/to/UserData/Cache/pipeline_cache.db

The first path is the list to write, and it can be one of the lists to join too. Close the game before
copying its file, and copy pipeline_cache.db-wal along with it if there is one: the latest are in there.
With --without other.db, what another list has is left out.
"""

import argparse
import contextlib
import pathlib
import shutil
import sqlite3
import sys
import tempfile

# The same as in aurora's lib/gfx/pipeline_cache.cpp, with this project's patches.
SCHEMA = 2
TABLE = """
CREATE TABLE aurora_schema (value INTEGER);
CREATE TABLE pipeline_cache (
  type INTEGER NOT NULL,
  hash INTEGER NOT NULL,
  config_version INTEGER NOT NULL,
  config_size INTEGER NOT NULL,
  config BLOB NOT NULL,
  first_frame_used INTEGER NOT NULL,
  PRIMARY KEY (type, hash)
);
"""


def read(path):
    """The rows of a list, by what they are: {(type, hash): (version, config, first frame used)}."""
    path = pathlib.Path(path)
    if not path.is_file():
        raise FileNotFoundError(path)
    # A copy, because opening a list that still has its -wal file would change both.
    with tempfile.TemporaryDirectory() as folder:
        copy = pathlib.Path(folder) / path.name
        shutil.copyfile(path, copy)
        wal = path.with_name(path.name + "-wal")
        if wal.is_file():
            shutil.copyfile(wal, copy.with_name(copy.name + "-wal"))
        with contextlib.closing(sqlite3.connect(copy)) as database:
            rows = database.execute(
                "SELECT type, hash, config_version, config_size, config, first_frame_used FROM pipeline_cache"
            ).fetchall()
    return {
        (kind, key): (version, config, first)
        for kind, key, version, size, config, first in rows
        if size == len(config)
    }


def join(lists):
    """All of them together: the newest version of each kind, and the earliest frame each was used in."""
    joined = {}
    for rows in lists:
        for key, (version, config, first) in rows.items():
            if key in joined:
                first = min(first, joined[key][2])
            joined[key] = (version, config, first)
    newest = {}
    for (kind, _), (version, _, _) in joined.items():
        newest[kind] = max(version, newest.get(kind, 0))
    return {key: row for key, row in joined.items() if row[0] == newest[key[0]]}


def write(path, rows):
    """Writes the list with the ones that are used first at the beginning, so the same rows give the same file."""
    path = pathlib.Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fresh = path.with_name(path.name + ".new")
    fresh.unlink(missing_ok=True)
    ordered = sorted(rows.items(), key=lambda row: (row[1][2], row[0]))
    with contextlib.closing(sqlite3.connect(fresh)) as database:
        database.execute("PRAGMA page_size = 4096")
        database.executescript(TABLE)
        database.execute("INSERT INTO aurora_schema VALUES (?)", (SCHEMA,))
        database.executemany(
            "INSERT INTO pipeline_cache VALUES (?, ?, ?, ?, ?, ?)",
            [
                (kind, key, version, len(config), config, first)
                for (kind, key), (version, config, first) in ordered
            ],
        )
        database.commit()
        database.execute("VACUUM")
    fresh.replace(path)


def main(arguments=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("list", help="the list to write")
    parser.add_argument("lists", nargs="+", help="the lists to join")
    parser.add_argument("--without", action="append", default=[], help="a list whose pipelines are left out")
    options = parser.parse_args(arguments)
    rows = join([read(path) for path in options.lists])
    for path in options.without:
        for key in read(path):
            rows.pop(key, None)
    write(options.list, rows)
    print(f"{options.list}: {len(rows)} pipelines, {pathlib.Path(options.list).stat().st_size // 1024} KB")


if __name__ == "__main__":
    sys.exit(main())
