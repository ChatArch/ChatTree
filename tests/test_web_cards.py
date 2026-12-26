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

MODERN_CARD = """---
tree_id: minimind-plan
title: MiniMind 学习计划
date: 2026-12-20
updated: 2026-12-21
reviewed: 2026-12-22
project: MiniMind
category: 知识探索
task_type: 规划
tags: [学习计划, 源码]
status: delivered
acceptance: pending
retention: keep
summary: 6 阶段 15 单元学习计划已经交付，尚未确认是否进入训练实操。
goal: 形成可按阶段执行的 MiniMind 学习路线。
---
## 关键成果
- 交付 6 阶段 15 单元学习计划，并按源码核对学习范围。

## 验收
- 条件：阶段与单元覆盖约定范围，内容可由源码定位。
- 证据：计划已完成源码核对。
- 不足：尚无用户验收结论。

## 候选
- 方向：训练一个最小模型。
- 依据：学习计划已经覆盖训练阶段。
- 条件：先确定硬件和时间预算。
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
    assert "insight" not in event and "先记录问题" not in raw.decode()
    assert event["next"] == "补上页码。"
    assert event["next_kind"] == "legacy"
    assert event["acceptance"] == "未标注"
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
    assert "insight" not in event and "next" not in event


def test_legacy_follow_up_alone_is_not_a_commitment():
    event = parse_card(CARD.split("##")[0])
    assert event["follow_up"] is True
    assert "next" not in event and "next_kind" not in event


def test_legacy_completion_or_publication_does_not_imply_acceptance():
    completed = parse_card(CARD)
    published = parse_card(CARD.replace("status: completed", "status: published"))
    assert completed["acceptance"] == published["acceptance"] == "未标注"


def test_modern_card_separates_acceptance_commitment_and_candidate():
    event = parse_card(MODERN_CARD)
    assert event["status"] == "已交付"
    assert event["acceptance"] == "待验收"
    assert event["acceptance_note"].startswith("条件：")
    assert "next" not in event and "next_kind" not in event
    assert event["candidate"].endswith("条件：先确定硬件和时间预算。")
    assert event["follow_up"] is True


def test_committed_next_step_is_explicit():
    card = MODERN_CARD.replace("## 候选\n", "## 下一步\n- 取得用户对学习计划的验收结论。\n\n## 候选\n")
    event = parse_card(card)
    assert event["next"] == "取得用户对学习计划的验收结论。"
    assert event["next_kind"] == "committed"


def test_updated_defaults_to_task_date():
    event = parse_card(MODERN_CARD.replace("updated: 2026-12-21\n", ""))
    assert event["updated"] == "2026-12-20"


@pytest.mark.parametrize("bad", [
    "acceptance: unknown",
    "acceptance: accepted\n",
])
def test_acceptance_requires_known_value_and_note(bad):
    header_only = MODERN_CARD.replace("acceptance: pending", bad).split("## 验收")[0]
    with pytest.raises(CardError):
        parse_card(header_only)


def test_new_and_legacy_next_sections_cannot_mix():
    with pytest.raises(CardError, match="下一步 or legacy 后续"):
        parse_card(MODERN_CARD + "\n## 下一步\n确认验收。\n\n## 后续\n旧待办。\n")


def test_acceptance_and_candidate_require_verifiable_labels():
    with pytest.raises(CardError, match="验收 must include"):
        parse_card(MODERN_CARD.replace("- 条件：阶段与单元覆盖约定范围，内容可由源码定位。\n", ""))
    with pytest.raises(CardError, match="候选 must include"):
        parse_card(MODERN_CARD.replace("- 依据：学习计划已经覆盖训练阶段。\n", ""))


def test_repository_examples_are_valid_cards():
    root = Path(__file__).resolve().parents[1]
    simple = parse_card((root / "web/card.example.md").read_text(encoding="utf-8"))
    detailed = parse_card((root / "web/card.acceptance.example.md").read_text(encoding="utf-8"))
    assert simple["acceptance"] == "已验收"
    assert detailed["status"] == "已交付" and "candidate" in detailed


@pytest.mark.parametrize("empty_label", ["方向", "依据", "条件"])
def test_empty_candidate_value_not_treated_as_evidence(empty_label):
    header, idea = MODERN_CARD.split('## 候选')
    broken = '\n'.join('- '+empty_label+'：' if s.startswith('- '+empty_label+'：') else s
                       for s in idea.splitlines())
    with pytest.raises(CardError, match='候选'):
        parse_card(header+'## 候选'+broken)


def test_minimal_draft_and_reviewed_card():
    draft = (Path(__file__).resolve().parents[1] / "web/card.minimal.example.md").read_text()
    assert parse_card(draft) is None
    card = draft.replace("---\n", "---\ntree_id: small\n", 1)
    with pytest.raises(CardError, match="reviewed"):
        parse_card(card)
    reviewed = card.replace("tree_id: small", "tree_id: small\nreviewed: 2026-12-22")
    event = parse_card(reviewed)
    assert event["tags"] == [] and event["topic"] == "未分类"
    assert event["status"] == event["acceptance"] == "未标注"
    assert not event["follow_up"] and "body" not in event
    assert "body" not in parse_card(reviewed + "\n## 正文\n  \n")
    with pytest.raises(CardError):
        parse_card(reviewed.replace("tree_id:", "tags: invalid\ntree_id:"))


def test_reviewed_body_boundaries():
    markdown = "### 复核\n\n1. 检查\n2. 确认\n\n```md\n## 验收\n```\n\n> 按章节复核"
    notes = "\n~~~\n## 正文\nprivate\n~~~\n## 正文\n\n" + markdown
    for end in ("## 备注", "  ## 本地备注", "# 其他", "## 认知"):
        event = parse_card(CARD + notes + "\n\n" + end + "\nprivate\n")
        assert event["body"] == markdown
        assert "private" not in str(event)
    example = (Path(__file__).resolve().parents[1] / "web/card.example.md").read_text()
    assert parse_card(example)["body"].startswith("### ")


@pytest.mark.parametrize("notes", ["```\n## 本地备注", "x" * 16001, "a\x00b", "text\n## 正文"])
def test_invalid_body(notes):
    with pytest.raises(CardError, match="正文"):
        parse_card(CARD + "\n## 正文\n" + notes)


def test_documented_numbered_phases_only(tmp_path):
    group = put(tmp_path, '2026-06/setup', 'old local card').parent
    for i, name in enumerate(('01-plan', '06-08-build', 'notes', '02-wip', '03-repo')):
        p = put(group, name, CARD.replace('tree_id: journal', 'tree_id: entry-' + str(i)))
        if name != '02-wip':
            (p.parent / 'progress.md').touch()
        if name == '03-repo':
            (p.parent / '.git').mkdir()
    (group / '04-alias').symlink_to(group / '01-plan')
    put(group, '01-plan/05-inner')
    assert {e['id'] for e in json.loads(index_bytes(tmp_path))} == {'entry-0', 'entry-1'}
