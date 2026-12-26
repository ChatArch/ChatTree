"""The static viewer can build its event index from reviewed project cards."""
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "web"))
from index_cards import CardError, index_bytes, parse_card

CARD = """---
tree_id: journal
title: 阅读记录
date: 2026-06-20
updated: '2026-06-21'
reviewed: 2026-06-22
project: 阅读
category: 知识探索
task_type: 调研
tags: [笔记, 索引]
status: completed
follow_up: true
retention: keep
summary: 完成检索。
goal: 按问题找原文。
assets:
  progress: private-detail-a
---
## 关键成果
- 整理了两个例子。

## 认知
先记录问题。

## 后续
补上页码。

## 本地备注
private-detail-b
"""


def put(root, name, content=CARD):
    folder = root / name
    folder.mkdir(parents=True)
    path = folder / "card.md"
    path.write_text(content, encoding="utf-8")
    return path


def test_card_projection(tmp_path):
    src = put(tmp_path, "2026-06/06-20-journal")
    raw = index_bytes(tmp_path)
    assert raw == index_bytes(tmp_path)
    assert b"private-detail" not in raw and b"06-20-journal" not in raw
    event, = json.loads(raw)
    assert event["title"] == "阅读记录"
    assert event["outcome"] == "整理了两个例子。"
    assert event["insight"] == "先记录问题。"
    assert event["next"] == "补上页码。"
    assert event["status"] == "已完成"
    assert event["follow_up"] is True
    assert event["tags"] == ["笔记", "索引"]
    src.write_text(CARD.replace("完成检索。", "已经调整摘要。"), encoding="utf-8")
    assert json.loads(index_bytes(tmp_path))[0]["summary"] == "已经调整摘要。"


def test_opt_in_only_and_no_aliases(tmp_path):
    src = put(tmp_path, "topic/task")
    (src.parent / ".card.md").write_text(CARD, encoding="utf-8")
    (tmp_path / "shortcut").symlink_to(src.parent, target_is_directory=True)
    (tmp_path / "other").mkdir()
    (tmp_path / "other/card.md").symlink_to(src)
    for name in [".trash/old", "topic/task/reports", "scripts/other", "folder/playground"]:
        put(tmp_path, name)
    put(tmp_path, "skip", CARD.replace("retention: keep", "retention: trash"))
    put(tmp_path, "legacy", "---\nid: legacy\n---\nprivate")
    assert len(json.loads(index_bytes(tmp_path))) == 1


def test_duplicates_and_unknown_references(tmp_path):
    a = put(tmp_path, "one")
    put(tmp_path, "two")
    with pytest.raises(CardError, match="duplicate tree_id"):
        index_bytes(tmp_path)
    a.write_text(CARD.replace("tree_id: journal", "tree_id: other\nrelated: [missing]"), encoding="utf-8")
    with pytest.raises(CardError, match="related card"):
        index_bytes(tmp_path)


@pytest.mark.parametrize("bad", [
    "reviewed: 2026-06-19", "reviewed: not-a-date",
    "reviewed: 2026-06-22\ntitle: duplicate",
    "reviewed: 2026-06-22\nother: !!python/object/apply:int [1]",
    "reviewed: 2026-06-22\nx: &label text\ny: *label",
])
def test_invalid_review_or_yaml(bad):
    with pytest.raises(CardError):
        parse_card(CARD.replace("reviewed: 2026-06-22", bad))


def test_yaml_only():
    event = parse_card(CARD.split("##")[0].replace("follow_up: true", "follow_up: false"))
    assert event["summary"] == "完成检索。"
    assert event["insight"] == "" and "next" not in event
