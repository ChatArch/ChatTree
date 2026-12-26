"""Combine reviewed ChatTree exports without inspecting the original workspaces."""
from __future__ import annotations

import argparse
from datetime import date
import json
from pathlib import Path
import re
import tempfile
import os

LABEL = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,31}")
KEY = re.compile(r"[a-z0-9][a-z0-9_-]{0,79}")
TEXT = {"id", "title", "summary", "status", "date", "updated", "reviewed", "topic",
        "task_type", "goal", "project", "outcome", "acceptance", "acceptance_note",
        "candidate", "next", "next_kind", "body"}
FIELDS = TEXT | {"tags", "related", "follow_up"}


def compose(sources, primary):
    """Keep the primary source's existing links. Other IDs are machine-qualified."""
    if primary not in sources:
        raise ValueError("Primary tree missing")
    records, used, labels = [], set(), set()
    for label, raw in sources.items():
        if not LABEL.fullmatch(label):
            raise ValueError("Invalid machine label")
        normalized = label.lower().replace(".", "-")
        if normalized in labels:
            raise ValueError("Ambiguous machine labels")
        labels.add(normalized)
        rows = json.loads(raw)
        if not isinstance(rows, list) or not rows:
            raise ValueError("Expected a non-empty tree")
        prefix = "" if label == primary else normalized + "--"
        for row in rows:
            if not isinstance(row, dict) or not row.keys() <= FIELDS:
                raise ValueError("Unexpected private or unrecognized fields")
            if any(not isinstance(row[k], str) for k in row.keys() & TEXT):
                raise ValueError("Expected display text")
            if not all(row.get(k) for k in ("title", "id", "date", "summary", "topic")):
                raise ValueError("Incomplete event")
            if date.fromisoformat(row["date"]).isoformat() != row["date"]:
                raise ValueError("Expected YYYY-MM-DD")
            for k in ("related", "tags"):
                if not isinstance(row.get(k, []), list) or not all(isinstance(s, str) for s in row.get(k, [])):
                    raise ValueError(f"Invalid {k}")
            if "body" in row and (not row["body"].strip() or len(row["body"]) > 16000
                                  or not row["body"].replace("\n", "").replace("\t", "").isprintable()):
                raise ValueError("Invalid body")
            if "tags" not in row or type(row.get("follow_up", False)) is not bool:
                raise ValueError("Invalid tags or follow-up")
        ids = {row["id"] for row in rows}
        for row in rows:
            key = prefix + row["id"]
            if not KEY.fullmatch(row["id"]) or not KEY.fullmatch(key) or key in used:
                raise ValueError("Duplicate or invalid card ID")
            if not set(row.get("related", [])) <= ids:
                raise ValueError("Referenced card missing from source tree")
            used.add(key)
            records.append({**row, "id": key, "machine": label,
                            "related": [prefix + ref for ref in row.get("related", [])]})
    return sorted(records, key=lambda item: (item["date"], item["id"]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tree", nargs=2, metavar=("LABEL", "FILE"), action="append", required=True)
    parser.add_argument("--primary", required=True, help="Machine whose existing links should stay unchanged")
    parser.add_argument("-o", "--output", type=Path, required=True)
    args = parser.parse_args()
    dest = args.output
    paths = {name: Path(filename) for name, filename in args.tree}
    if len(paths) != len(args.tree):
        parser.error("Duplicate machine label")
    if dest.suffix != ".json" or dest.is_symlink() or any(p.resolve() == dest.resolve() for p in paths.values()):
        parser.error("Choose a separate JSON output")
    try:
        records = compose({label: path.read_bytes() for label, path in paths.items()}, args.primary)
        dest.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as f:
            f.write((json.dumps(records, ensure_ascii=False, indent=2)+"\n").encode())
        os.replace(f.name, dest)
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
    print(f"Combined {len(records)} tasks across {len(paths)} machines")


if __name__ == "__main__":
    main()
