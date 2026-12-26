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

Install `pip install "ChatTree[web]"` and run `python -m chattree.web.index_cards --help`. Locate bundled assets with `python -c "from importlib.resources import files; print(files('chattree.web'))"`. Copy them to an access-controlled directory before adding a private index.

Open the inspection view at `#view/checks` to compare per-machine project coverage, validation findings and recorded schedules.

ChatTree opens reviewed workspace records in a virtualized directory tree with a reading pane and an evidence-based Today candidates panel. Candidate choices remain in page memory and never dispatch work. The same authorized records can be scoped by machine, browsed as a growing tree or mind map, searched, or replayed over time.

The task pool displays a project, status, goal and outcome for each task. Search or combine tag, month, topic and status filters. Use the palette button to change the reading colors and illustrated backdrop.

Start a project `card.md` with `title`, `date` and `summary`. Add optional progress, acceptance evidence and a confirmed next action or a proposal as needed. Put longer notes under `## 正文`. The viewer opens this Markdown on demand and is read-only. Check all display text before adding a stable `tree_id` and a `reviewed` date. Install the build dependency from `web/requirements.txt` and run `python3 web/index_cards.py /path/to/projects -o build/memories.json`. [Card guide](skills/chattree-update/SKILL.md)

The standalone web viewer in the repository’s `web/` folder reads a curated event file. The Python package’s existing `chattree --tree` option lists its CLI commands. [Web preview](web/README.md)

## Quick Start

```bash
pip install ChatTree
chattree --help
chattree --version
chattree --tree
chattree --tree-brief
```

Development environment:

```bash
pip install -e ".[dev,docs]"
python -m pytest -q
mkdocs build --strict
python -m build
```

## CLI Tree

ChatTree uses the shared `chatstyle.add_tree_option()` integration to generate full and brief trees from the registered Click command surface. The current CLI is root-only, so both views contain the same nodes.

```text
chattree
├── --help  # Show this message and exit.
├── --version  # Show the version and exit.
├── --tree  # Print the registered CLI tree and exit.
└── --tree-brief  # Print the registered CLI tree without parameter signatures and exit.
```

`chattree hello` is not public CLI; it is a scaffold example leftover and must fail.

## CLI Contract

- The root command is explicitly named `chattree` and exposes `--version`, `--tree`, and `--tree-brief`.
- `chatstyle>=0.2.0,<0.3.0` renders both trees from the registered Click surface; the package does not maintain a local renderer.
- The package currently has no env/profile/config behavior, so it does not depend on ChatEnv. Future configuration must register a typed provider and use `chatenv>=0.2.10,<0.3.0` with ChatEnv-managed storage paths.
- The current root-only entrypoint only prints package and command metadata. It does not read or mutate project trees or handle sensitive values.

## Documentation

- Documentation home: https://arch.gh.wzhecnu.cn/ChatTree/
- CLI tree: https://arch.gh.wzhecnu.cn/ChatTree/cli-tree/
- English docs: https://arch.gh.wzhecnu.cn/ChatTree/en/

## Development Notes

Read `DEVELOP.md` and `AGENTS.md` before expanding commands, and keep `--tree`, `--tree-brief`, README, MkDocs, tests, and changelog synchronized.
