#!/usr/bin/env python3
"""Online SQLite backup or restore to a NEW database. Refuses to replace any file."""
import argparse
import os
from pathlib import Path
import sqlite3
import tempfile
from contextlib import closing
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("operation", choices=["backup", "restore"])
parser.add_argument("source", type=Path)
parser.add_argument("destination", type=Path)
args = parser.parse_args()
source, dest = args.source.resolve(strict=True), args.destination.absolute()
if dest.exists():
    parser.error("Destination already exists. Choose a new filename.")
fd, tmp = tempfile.mkstemp(dir=dest.parent, prefix=".biteflow-")
os.close(fd)
try:
    with closing(sqlite3.connect(source.as_uri()+"?mode=ro", uri=True)) as reader, closing(sqlite3.connect(tmp)) as writer:
        reader.backup(writer)
        if writer.execute("PRAGMA integrity_check").fetchone() != ("ok",) or writer.execute("PRAGMA foreign_key_check").fetchone():
            raise SystemExit("SQLite integrity check failed")
        if not writer.execute("SELECT 1 FROM sqlite_master WHERE name='orders'").fetchone():
            raise SystemExit("Missing BiteFlow order table")
    os.link(tmp, dest)
    print(f"{args.operation} verified: {dest.name}")
finally:
    Path(tmp).unlink(missing_ok=True)
