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
    "completed": "已完成", "published": "已发布", "in_progress": "进行中",
    "pending_review": "待验收", "paused": "已暂停", "blocked": "受阻",
    "closed": "已终止", "discarded": "已废弃",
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


def _sections(body):
    """Only read explicitly supported sections. Other notes stay local."""
    sections = {}
    active = None
    for line in body.splitlines():
        if line.startswith("#"):
            active = None
            match = re.fullmatch(r"##\s+(关键成果|认知|后续)\s*", line)
            if match:
                active = match[1]
                if active in sections:
                    raise CardError(f"duplicate {active} section")
                sections[active] = []
        elif active and line.strip():
            sections[active].append(re.sub(r"^[-*+]\s+", "", line.strip()))
    return {k: " ".join(lines) for k, lines in sections.items()}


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
    tags = meta.get("tags")
    if not isinstance(tags, list) or not tags:
        raise CardError("tags must be a non-empty YAML list")
    tags = [_text(t, "tag", 32) for t in tags]
    if len({t.casefold() for t in tags}) != len(tags):
        raise CardError("duplicate tag")
    status = _text(meta.get("status"), "status")
    if status not in STATUS:
        raise CardError("unknown status")
    follow = meta.get("follow_up", bool(parts.get("后续")))
    if not isinstance(follow, bool) or (not follow and parts.get("后续")):
        raise CardError("inconsistent follow_up and 后续")
    related = meta.get("related", [])
    if not isinstance(related, list):
        raise CardError("related must be a list of tree_id values")
    # No project path, internal ID, repo, links, raw HTML, or arbitrary YAML is passed through.
    event = dict(
        id=_slug(meta.get("tree_id")), date=started, updated=updated, reviewed=reviewed,
        title=_text(meta.get("title"), "title", 120),
        topic=_text(meta.get("category"), "category", 40),
        summary=_text(meta.get("summary"), "summary", 400), tags=tags,
        status=STATUS[status], follow_up=follow, related=[_slug(v) for v in related],
        insight=_text(parts["认知"], "认知", 400) if parts.get("认知") else "",
    )
    if len(set(event["related"])) != len(related) or event["id"] in related:
        raise CardError("self-reference or repeated related id")
    for name, limit in (("project", 40), ("task_type", 24), ("goal", 100)):
        if name in meta:
            event[name] = _text(meta[name], name, limit)
    for section, name, limit in (("关键成果", "outcome", 240), ("后续", "next", 240)):
        if parts.get(section):
            event[name] = _text(parts[section], section, limit)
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
            # A project is a boundary, not a second workspace to crawl.
            if depth < 3 and not any((child/n).exists() for n in ("PRD.md", "progress.md", ".git", "card.md")):
                yield from walk(child, depth+1)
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
