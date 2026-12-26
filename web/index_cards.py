"""Compile reviewed project cards into the static ChatTree viewer's data file."""
from __future__ import annotations

import argparse
import json
import os
import re
import tempfile
from datetime import date
from pathlib import Path

import yaml

STATUS = {
    "planned": "已计划", "in_progress": "进行中", "delivered": "已交付",
    "completed": "已完成", "published": "已发布",
    "pending_review": "待验收", "paused": "已暂停", "blocked": "受阻",
    "closed": "已终止", "discarded": "已废弃",
}
ACCEPTANCE = {
    "not_ready": "未到验收", "pending": "待验收", "accepted": "已验收",
    "rejected": "未通过", "not_required": "无需验收",
}
SLUG = re.compile(r"[a-z0-9][a-z0-9_-]{0,79}")
MARKER = re.compile(rb"(?m)^tree_id[ \t]*:")
SKIP = {"scripts", "reports", "playground", "reference", "reference-repos",
        "core", "worktrees", "worktree", "node_modules", "assets", "site",
        "src", "build", "dist", "archive", "venv", "data", "vendor", "tests"}
LIMIT = 65536


class CardError(ValueError):
    pass


class CardLoader(yaml.SafeLoader):
    """Reject duplicate properties and aliases rather than silently resolving them."""

    def compose_node(self, parent, index):
        if self.check_event(yaml.AliasEvent):
            raise CardError("YAML aliases are not supported")
        return super().compose_node(parent, index)

    def construct_mapping(self, node, deep=False):
        result = {}
        for key_node, value_node in node.value:
            key = self.construct_object(key_node, deep=deep)
            if not isinstance(key, str) or key in result:
                raise CardError("invalid or duplicate property")
            result[key] = self.construct_object(value_node, deep=deep)
        return result


def _day(value, name):
    value = str(value)
    try:
        if date.fromisoformat(value).isoformat() == value:
            return value
    except ValueError:
        pass
    raise CardError(f"{name} must be YYYY-MM-DD")


def _text(value, name, limit=250):
    if not isinstance(value, str) or not value.strip() or not value.isprintable() or len(value) > limit:
        raise CardError(f"invalid or missing {name}")
    return value.strip()


def _slug(value):
    if not isinstance(value, str) or not SLUG.fullmatch(value):
        raise CardError("invalid tree_id or related id")
    return value


def _has_label(value, label):
    # Split before consuming spaces so the next field cannot serve as evidence.
    fields = re.split(r"(?<!\S)(方向|依据|条件|不足|证据)[：:]", value)
    return any(k == label and v.strip() for k, v in zip(fields[1::2], fields[2::2]))


def _sections(body):
    """Export plain preview fields and only the explicitly designated Markdown."""
    sections = {}
    active = fence = None
    for line in body.splitlines():
        if fence:
            if active == "正文":
                sections[active].append(line)
            if re.fullmatch(r" {0,3}" + fence[0] + "{" + str(len(fence)) + r",}[ \t]*", line):
                fence = None
            continue
        start = re.match(r" {0,3}(`{3,}|~{3,})", line)
        if start:
            fence = start[1]
            if active != "正文":
                active = None
                continue
        if re.match(r"^\s*#", line) and not (active == "正文" and line.lstrip().startswith("###")):
            active = None
            match = re.fullmatch(r"##[ \t]+(关键成果|验收|下一步|候选|后续|正文)[ \t]*", line)
            if match:
                active = match[1]
                if active in sections:
                    raise CardError(f"duplicate {active} section")
                sections[active] = []
        elif active == "正文":
            sections[active].append(line)
        elif active and line.strip():
            sections[active].append(re.sub(r"^[-*+]\s+", "", line.strip()))
    if fence and active == "正文":
        raise CardError("unclosed code fence in 正文")
    return {k: "\n".join(lines).strip("\n") if k == "正文" else " ".join(lines)
            for k, lines in sections.items()}


def parse_card(text):
    """Return the display projection of a single opted-in card, or None."""
    lines = text.lstrip("\ufeff").splitlines()
    if not lines or lines[0].strip() != "---":
        return None
    try:
        end = lines.index("---", 1)
    except ValueError:
        if any(line.startswith("tree_id:") for line in lines):
            raise CardError("missing closing front matter delimiter") from None
        return None
    header = "\n".join(lines[1:end])
    if not MARKER.search(header.encode("utf-8")):
        return None
    try:
        meta = yaml.load(header, Loader=CardLoader)
    except (yaml.YAMLError, RecursionError, ValueError) as error:
        raise CardError("invalid front matter") from error
    if not isinstance(meta, dict):
        raise CardError("expected a mapping")
    if meta.get("retention") in {"trash", "review"}:
        return None
    if meta.get("retention", "keep") not in {"keep", "archive", "merge"}:
        raise CardError("invalid retention")
    parts = _sections("\n".join(lines[end+1:]))
    started = _day(meta.get("date"), "date")
    updated = _day(meta.get("updated", started), "updated")
    reviewed = _day(meta.get("reviewed"), "reviewed")
    if not started <= updated <= reviewed:
        raise CardError("check date, updated and reviewed order")
    tags = meta.get("tags", [])
    if not isinstance(tags, list):
        raise CardError("tags must be a YAML list")
    tags = [_text(t, "tag", 32) for t in tags]
    if len({t.casefold() for t in tags}) != len(tags):
        raise CardError("duplicate tag")
    status = _text(meta["status"], "status") if "status" in meta else None
    if status is not None and status not in STATUS:
        raise CardError("unknown status")
    acceptance = meta.get("acceptance")
    if acceptance is not None:
        acceptance = _text(acceptance, "acceptance")
        if acceptance not in ACCEPTANCE:
            raise CardError("unknown acceptance")
    if bool(acceptance) != bool(parts.get("验收")) and acceptance != "not_required":
        raise CardError("acceptance and 验收 section must appear together")
    if acceptance and acceptance != "not_required":
        note = parts.get("验收", "")
        if not _has_label(note, "条件") or not any(_has_label(note, label) for label in ("证据", "不足")):
            raise CardError("验收 must include 条件 and 证据 or 不足")
        if acceptance in {"accepted", "rejected"} and not _has_label(note, "证据"):
            raise CardError("accepted or rejected 验收 must include 证据")
        if acceptance == "not_ready" and not _has_label(note, "不足"):
            raise CardError("not_ready 验收 must include 不足")
    candidate = parts.get("候选", "")
    if candidate and not all(_has_label(candidate, label) for label in ("方向", "依据", "条件")):
        raise CardError("候选 must include 方向, 依据 and 条件")
    if parts.get("下一步") and parts.get("后续"):
        raise CardError("use 下一步 or legacy 后续, not both")
    continuation = any(parts.get(name) for name in ("下一步", "候选", "后续"))
    follow = meta.get("follow_up", continuation)
    if not isinstance(follow, bool) or (not follow and continuation):
        raise CardError("inconsistent follow_up and continuation sections")
    related = meta.get("related", [])
    if not isinstance(related, list):
        raise CardError("related must be a list of tree_id values")
    # Project assets, logs, private sections and arbitrary YAML stay on the source machine.
    event = dict(
        id=_slug(meta.get("tree_id")), date=started, updated=updated, reviewed=reviewed,
        title=_text(meta.get("title"), "title", 120),
        topic=_text(meta.get("category", "未分类"), "category", 40),
        summary=_text(meta.get("summary"), "summary", 400), tags=tags,
        status=STATUS.get(status, "未标注"), follow_up=follow, related=[_slug(v) for v in related],
        acceptance=ACCEPTANCE[acceptance] if acceptance else "未标注",
    )
    if len(set(event["related"])) != len(related) or event["id"] in related:
        raise CardError("self-reference or repeated related id")
    for name, limit in (("project", 40), ("task_type", 24), ("goal", 100)):
        if name in meta:
            event[name] = _text(meta[name], name, limit)
    for section, name, limit in (("关键成果", "outcome", 240),
                                 ("验收", "acceptance_note", 400),
                                 ("候选", "candidate", 400)):
        if parts.get(section):
            event[name] = _text(parts[section], section, limit)
    if parts.get("下一步"):
        event["next"] = _text(parts["下一步"], "下一步", 240)
        event["next_kind"] = "committed"
    elif parts.get("后续"):
        event["next"] = _text(parts["后续"], "后续", 240)
        event["next_kind"] = "legacy"
    body = parts.get("正文", "")
    if body.strip():
        if len(body) > 16000 or not body.replace("\n", "").replace("\t", "").isprintable():
            raise CardError("invalid 正文 or more than 16000 characters")
        event["body"] = body
    return event


def discover(projects):
    """Inspect the shallow project hierarchy only, never archives, links or source trees."""
    def walk(parent, depth):
        for child in sorted(parent.iterdir()):
            if child.name.startswith(".") or child.name in SKIP or child.is_symlink() or not child.is_dir():
                continue
            path = child/"card.md"
            if not path.is_symlink() and path.is_file():
                yield path
            if depth >= 3 or (child/".git").exists():
                continue
            if not any((child/n).exists() for n in ("PRD.md", "progress.md", "card.md")):
                yield from walk(child, depth+1)
            else:
                # A project may own numbered phases. Inspect only direct, documented phases.
                for phase in sorted(child.iterdir()):
                    if (not re.match(r"^\d{2}-", phase.name) or phase.is_symlink()
                            or not phase.is_dir() or (phase/".git").exists()):
                        continue
                    doc = phase/"progress.md"
                    card = phase/"card.md"
                    if all(not p.is_symlink() and p.is_file() for p in (doc, card)):
                        yield card
    yield from walk(Path(projects).resolve(strict=True), 1)


def collect(projects):
    by_id = {}
    for path in discover(projects):
        try:
            with path.open("rb") as f:
                raw = f.read(LIMIT+1)
            if not MARKER.search(raw):
                continue
            if len(raw) > LIMIT:
                raise CardError("card exceeds 64 KiB")
            event = parse_card(raw.decode("utf-8"))
            if event is None:
                continue
            if event["id"] in by_id:
                raise CardError("duplicate tree_id")
            by_id[event["id"]] = (path, event)
        except (ValueError, OSError) as error:
            raise CardError(f"{path}: {error}") from None
    if not by_id:
        raise CardError("no reviewed cards selected")
    for path, event in by_id.values():
        for key in event["related"]:
            if key not in by_id:
                raise CardError(f"{path}: related card not in index: {key}")
    return sorted(by_id.values(), key=lambda pair: (pair[1]["date"], pair[1]["id"]))


def index_bytes(projects):
    records = [entry for _, entry in collect(projects)]
    return (json.dumps(records, indent=2, ensure_ascii=False)+"\n").encode("utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("projects", type=Path, help="Local projects directory")
    parser.add_argument("-o", "--output", type=Path, required=True, help="Generated .json file")
    args = parser.parse_args()
    target = args.output
    if target.suffix != ".json" or target.is_symlink():
        parser.error("choose a regular .json output")
    try:
        data = index_bytes(args.projects)
        target.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as f:
            f.write(data)
        os.replace(f.name, target)
    except (OSError, CardError) as error:
        parser.error(str(error))
    print(f"Indexed {len(json.loads(data))} cards into {target}")


if __name__ == "__main__":
    main()
