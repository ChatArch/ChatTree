<div align="center">
    <a href="https://pypi.python.org/pypi/ChatTree">
        <img src="https://img.shields.io/pypi/v/ChatTree.svg" alt="PyPI version" />
    </a>
    <a href="https://github.com/ChatArch/ChatTree/actions/workflows/ci.yml">
        <img src="https://github.com/ChatArch/ChatTree/actions/workflows/ci.yml/badge.svg" alt="Tests" />
    </a>
    <a href="https://arch.gh.wzhecnu.cn/ChatTree/">
        <img src="https://img.shields.io/badge/docs-mkdocs-blue.svg" alt="Documentation" />
    </a>
</div>

<div align="center">

English | [简体中文](README.md)
</div>

# ChatTree

Open the inspection view at `#view/checks` to compare per-machine project coverage, validation findings and recorded schedules.

ChatTree opens reviewed workspace records in a virtualized directory tree with a reading pane and an evidence-based Today candidates panel. Candidate choices remain in page memory and never dispatch work. The same authorized records can be scoped by machine, browsed as a growing tree or mind map, searched, or replayed over time.

The task pool displays a project, status, goal and outcome for each task. Search or combine tag, month, topic and status filters. Use the palette button to change the reading colors and illustrated backdrop.

Start a project `card.md` with `title`, `date` and `summary`. Add optional progress, acceptance evidence and a confirmed next action or a proposal as needed. Put longer notes under `## 正文`. The viewer opens this Markdown on demand and is read-only. Check all display text before adding a stable `tree_id` and a `reviewed` date. Install the build dependency from `web/requirements.txt` and run `python3 web/index_cards.py /path/to/projects -o build/memories.json`. [Card guide](skills/chattree-update/SKILL.md)

The standalone web viewer in the repository’s `web/` folder reads a curated event file. The Python package’s existing `chattree --tree` option lists its CLI commands. [Web preview](web/README.md)

## Quick Start

```bash
pip install ChatTree
chattree --version
chattree --tree
```

Development environment:

```bash
pip install -e ".[dev,docs]"
python -m pytest -q
mkdocs build --strict
python -m build
```

## CLI Tree

```text
chattree  # ChatTree placeholder package for tree-oriented workflows
├── --help  # show command help
├── --version  # show the installed package version
└── --tree  # show this CLI tree
```

`chattree hello` is not public CLI; it is a scaffold example leftover and must fail.

## Documentation

- Documentation home: https://arch.gh.wzhecnu.cn/ChatTree/
- CLI tree: https://arch.gh.wzhecnu.cn/ChatTree/cli-tree/
- English docs: https://arch.gh.wzhecnu.cn/ChatTree/en/

## Development Notes

Read `DEVELOP.md` and `AGENTS.md` before expanding commands, and keep `--tree`, README, MkDocs, tests, and changelog synchronized.
