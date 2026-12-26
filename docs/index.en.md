# ChatTree

Open the inspection view at `#view/checks` to compare per-machine project coverage, validation findings and recorded schedules.

ChatTree opens reviewed workspace records in a virtualized directory tree with a reading pane and an evidence-based Today candidates panel. Candidate choices remain in page memory and never dispatch work. The same authorized records can be scoped by machine, browsed as a growing tree or mind map, searched, or replayed over time.

The task pool displays a project, status, goal and outcome for each task. Search or combine tag, month, topic and status filters. Use the palette button to change the reading colors and illustrated backdrop.

Start a project `card.md` with `title`, `date` and `summary`. Add optional progress, acceptance evidence and a confirmed next action or a proposal as needed. Put longer notes under `## 正文`. The viewer opens this Markdown on demand and is read-only. Check all display text before adding a stable `tree_id` and a `reviewed` date. Install the build dependency from `web/requirements.txt` and run `python3 web/index_cards.py /path/to/projects -o build/memories.json`.

The standalone web viewer in the repository’s `web/` folder reads a curated event file. The Python package’s existing `chattree --tree` option lists its CLI commands.

<div class="grid cards" markdown>

-   :material-console-line: **CLI Tree**

    ---

    Inspect the current real command surface: [`chattree --tree`](cli-tree.md) / `chattree --tree-brief`.

-   :material-file-tree: **Tree Boundary**

    ---

    The viewer reads the adjacent `memories.json` file. It does not scan or change the workspace.

-   :material-shield-check: **Verification Contract**

    ---

    `--tree`, `--tree-brief`, README, MkDocs, and tests must stay synchronized.

</div>

## Quick Start

```bash
pip install ChatTree
chattree --version
chattree --tree
chattree --tree-brief
```

## Development Verification

```bash
pip install -e ".[dev,docs]"
python -m pytest -q
mkdocs build --strict
python -m build
```
