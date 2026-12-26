"""Bounded read-only workspace checks. Only counts and reviewed card IDs reach stdout."""
from __future__ import annotations

import argparse
import json
import os
import re
import stat
import time
from collections import defaultdict
from datetime import datetime
from pathlib import Path

if __package__:
    from .index_cards import LIMIT, MARKER, SKIP, parse_card
else:
    from index_cards import LIMIT, MARKER, SKIP, parse_card

METRICS = ("projects missing_prd missing_progress unrecorded indexed legacy invalid stale "
           "pending candidates skipped_links temporary broken_links duplicate_ids").split()
DATE = re.compile(r"^(?:20\d\d-)?\d\d-\d\d-")
PHASE = re.compile(r"^\d\d-")
IGNORE = SKIP | {"discard", "outputs", "docs", "cache", "backup", "runtime", "tmp", "__pycache__"}
SENSITIVE = re.compile(r"auth|pass|token|session|secret|cred|key|env|config|cert|cookie|backup|runtime|[.]db", re.I)
DIR_FLAGS = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW
MAX_DIRS, MAX_ENTRIES = 10000, 120000


def inspect_workspace(root: Path, machine: str, details: list | None = None) -> dict:
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,31}", machine):
        raise ValueError("invalid machine label")
    counts = dict.fromkeys(METRICS, 0)
    issues = set()
    found = defaultdict(list)
    now = time.time()
    directories = entries = 0

    def flag(kind, path, card_id=None, issue=None):
        counts[kind] += 1
        if details is not None:
            details.append({"kind": kind, "path": path.as_posix()})
        if card_id and issue:
            issues.add((card_id, issue))

    def read_card(fd, path, files):
        try:
            handle = os.open("card.md", os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=fd)
            with os.fdopen(handle, "rb") as f:
                info = os.fstat(f.fileno())
                if not stat.S_ISREG(info.st_mode):
                    raise ValueError("not a card")
                data = f.read(LIMIT + 1)
            if not MARKER.search(data):
                counts["legacy"] += 1
                return
            if len(data) > LIMIT:
                raise ValueError("oversized")
            item = parse_card(data.decode("utf-8"))
        except (OSError, ValueError, TypeError, OverflowError, RecursionError):
            # No unvalidated tree_id, parser text or filename is safe to share.
            flag("invalid", path)
            return
        if not item:
            return
        key = item["id"]
        found[key].append((path, item))
        counts["indexed"] += 1
        if item["acceptance"] in ("待验收", "未到验收", "未通过"):
            flag("pending", path, key, "pending")
        if item.get("candidate"):
            flag("candidates", path, key, "candidate")
        if "progress.md" in files and files["progress.md"].st_mtime_ns > info.st_mtime_ns:
            flag("stale", path, key, "stale")

    def walk(fd, path, depth):
        nonlocal directories, entries
        directories += 1
        if directories > MAX_DIRS:
            raise ValueError("directory limit exceeded")
        files, children, temps = {}, [], []
        git = False
        with os.scandir(fd) as stream:
            for entry in stream:
                entries += 1
                if entries > MAX_ENTRIES:
                    raise ValueError("entry limit exceeded")
                name = entry.name
                if name == ".git":
                    git = True
                if entry.is_symlink():
                    counts["skipped_links"] += 1
                    continue
                if name.startswith(".") or name in IGNORE:
                    continue
                if entry.is_dir(follow_symlinks=False):
                    children.append(name)
                elif entry.is_file(follow_symlinks=False):
                    if name in ("PRD.md", "progress.md", "card.md"):
                        files[name] = entry.stat(follow_symlinks=False)
                    elif name.lower().endswith((".tmp", ".temp", ".swp")) and not SENSITIVE.search(name):
                        info = entry.stat(follow_symlinks=False)
                        if info.st_nlink == 1 and now - info.st_mtime >= 72 * 3600:
                            temps.append(name)
        dated = bool(DATE.match(path.name))
        if depth and (files or dated):
            counts["projects"] += 1
            if not files:
                flag("unrecorded", path)
            if "PRD.md" not in files:
                flag("missing_prd", path)
            if "progress.md" not in files:
                flag("missing_progress", path)
            if "card.md" in files:
                read_card(fd, path, files)
        if git:
            return
        for name in sorted(temps):
            flag("temporary", path / name)
        if depth >= 3 or (dated and not files):
            return
        for name in sorted(children):
            if files and not PHASE.match(name):
                continue
            child = os.open(name, DIR_FLAGS, dir_fd=fd)
            try:
                walk(child, path / name, depth+1)
            finally:
                os.close(child)

    root_fd = os.open(root, DIR_FLAGS)
    try:
        projects_fd = os.open("projects", DIR_FLAGS, dir_fd=root_fd)
        try:
            walk(projects_fd, Path("projects"), 0)
        finally:
            os.close(projects_fd)
    finally:
        os.close(root_fd)
    for key, rows in found.items():
        if len(rows) > 1:
            flag("duplicate_ids", rows[0][0], key, "duplicate")
        for path, item in rows:
            for ref in item["related"]:
                if ref not in found:
                    flag("broken_links", path, key, "missing_link")
    return {"machine": machine, "checked_at": datetime.now().astimezone().isoformat(timespec="seconds"),
            "counts": counts, "issues": [{"id": key, "kind": kind} for key, kind in sorted(issues)]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--machine", required=True)
    parser.add_argument("--detail", type=Path, help="New local-only file for relative paths and finding types")
    args = parser.parse_args()
    details = [] if args.detail else None
    try:
        result = inspect_workspace(args.root.expanduser(), args.machine, details)
        if args.detail:
            descriptor = os.open(args.detail, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(descriptor, "w") as out:
                json.dump(details, out, ensure_ascii=False, indent=2)
    except (OSError, ValueError) as error:
        parser.error("check failed: " + type(error).__name__)
    print(json.dumps(result, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
