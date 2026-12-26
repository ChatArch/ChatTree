"""Exercise project boundaries, privacy and failure handling of the read-only scan."""
import json
import os
from datetime import datetime
from pathlib import Path
import stat
import subprocess
import sys
import time

import pytest

WEB = Path(__file__).resolve().parents[1] / "web"
sys.path.insert(0, str(WEB))
import workspace_check as checker


CARD = """---
tree_id: example
title: private-title
date: 2026-10-03
reviewed: 2026-10-05
category: work
tags: [example]
status: delivered
summary: private-summary
acceptance: pending
related: [unavailable]
---
## 验收
- 条件：核对文件。
- 不足：尚未确认。
## 候选
- 方向：尝试另一种格式。
- 依据：两种读者。
- 条件：确定输出范围。
"""


def project(root, name, card=None):
    d = root / "projects" / name
    d.mkdir(parents=True, exist_ok=True)
    (d / "PRD.md").write_text("sensitive")
    (d / "progress.md").write_text("private")
    if card is not None:
        (d / "card.md").write_text(card)
    return d


def scan(root):
    return checker.inspect_workspace(root, "example.local")


def test_boundaries(tmp_path):
    parent = project(tmp_path, "2026-07/package")
    project(tmp_path, "2026-07/package/01-bootstrap")
    project(tmp_path, "theme/10-10-first")
    git = project(tmp_path, "07-05-git", CARD)
    (git / ".git").touch()
    project(tmp_path, "07-05-git/07-06-do-not-enter")
    project(tmp_path, "2026-07/package/playground")
    project(tmp_path, ".trash/todo")
    project(tmp_path, "node_modules/another")
    (tmp_path / "projects/compat").symlink_to(parent, target_is_directory=True)
    (tmp_path / "projects/10-21-old-assets").mkdir()
    (parent / "card.md").symlink_to(git / "card.md")
    (parent / ".card.md").write_text(CARD)
    counts = scan(tmp_path)["counts"]
    assert counts["projects"] == 5
    assert counts["missing_prd"] == counts["missing_progress"] == counts["unrecorded"] == 1
    assert counts["indexed"] == 1
    assert counts["legacy"] == 0
    assert counts["skipped_links"] == 2


def test_no_private_data_or_false_acceptance(tmp_path):
    one = project(tmp_path, "12-01-do-not-share", CARD)
    os.utime(one / "progress.md", (time.time()+10, time.time()+10))
    two = project(tmp_path, "12-02-another", CARD)
    os.utime(two / "progress.md", (1, 1))
    project(tmp_path, "12-03-obsolete", "---\nschema: old\n---\nprivate-notes")
    project(tmp_path, "12-04-discard", CARD.replace("status:", "retention: trash\nstatus:"))
    project(tmp_path, "12-05-invalid", CARD.replace("pending", "accepted").replace("example", "secret-id"))
    project(tmp_path, "12-06-invalid", "---\ntree_id: private\n---\n")
    result = scan(tmp_path)
    counts = result["counts"]
    assert counts["indexed"] == counts["candidates"] == counts["pending"] == 2
    assert counts["duplicate_ids"] == counts["legacy"] == counts["stale"] == 1
    assert counts["invalid"] == counts["broken_links"] == 2
    assert "private" not in json.dumps(result)
    assert "secret-id" not in json.dumps(result)
    assert "unavailable" not in json.dumps(result)
    assert "do-not-share" not in json.dumps(result)
    assert {i["kind"] for i in result["issues"]} == {"pending", "candidate", "duplicate", "missing_link", "stale"}
    assert all(i["id"] == "example" for i in result["issues"])
    assert datetime.fromisoformat(result["checked_at"]).tzinfo is not None
    again = scan(tmp_path)
    assert result["counts"] == again["counts"] and result["issues"] == again["issues"]


def test_temporary_is_narrow_and_never_moved(tmp_path):
    d = project(tmp_path, "10-20-project")
    for name in ["cache.tmp", "other.swp", "session.tmp", ".env.tmp", "password.temp", "old.bak"]:
        f = d / name
        f.write_text("local")
        os.utime(f, (1, 1))
    os.link(d/"other.swp", d/"alias.swp")
    (d/"fresh.tmp").touch()
    (d/"link.tmp").symlink_to(d/"cache.tmp")
    before = {n.name: n.lstat() for n in d.iterdir()}
    assert scan(tmp_path)["counts"]["temporary"] == 1
    assert {n.name: n.lstat() for n in d.iterdir()} == before


def test_cli_detail_is_local_only_and_exclusive(tmp_path):
    d = project(tmp_path, "10-20-project")
    (d / "progress.md").unlink()
    out = tmp_path / "local.json"
    cmd = [sys.executable, "-B", str(WEB/"workspace_check.py"), "--root", str(tmp_path),
           "--machine", "test", "--detail", str(out)]
    done = subprocess.run(cmd, capture_output=True, check=True, text=True)
    assert set(json.loads(done.stdout)) == {"machine", "counts", "issues", "checked_at"}
    assert "10-20-project" not in done.stdout
    assert not stat.S_IMODE(out.stat().st_mode) & 0o077
    assert json.loads(out.read_text()) == [{"kind":"missing_progress","path":"projects/10-20-project"}]
    assert subprocess.run(cmd, capture_output=True).returncode != 0


def test_symlink_project_root_and_limits_fail_closed(tmp_path, monkeypatch):
    target = tmp_path / "outside"
    target.mkdir()
    (tmp_path / "projects").symlink_to(target, target_is_directory=True)
    with pytest.raises(OSError):
        scan(tmp_path)
    real = tmp_path / "real"
    project(real, "example")
    monkeypatch.setattr(checker, "MAX_ENTRIES", 1)
    with pytest.raises(ValueError):
        scan(real)
