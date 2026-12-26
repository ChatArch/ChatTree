# ChatTree

Open the inspection view at `#view/checks` to compare per-machine project coverage, validation findings and recorded schedules.

ChatTree opens reviewed workspace records in a virtualized directory tree with a reading pane and an evidence-based Today candidates panel. Candidate choices remain in page memory and never dispatch work. The same authorized records can be scoped by machine, browsed as a growing tree or mind map, searched, or replayed over time.

The task pool displays a project, status, goal and outcome for each task. Search or combine tag, month, topic and status filters. Use the palette button to change the reading colors and illustrated backdrop.

Keep one concise `card.md` per project. Work stage and acceptance are separate; a confirmed next step is distinct from an optional candidate, and legacy `follow_up: true` does not establish a commitment. Run `python3 web/index_cards.py /path/to/projects -o build/memories.json` to index reviewed cards. Install the build dependency from `web/requirements.txt`.

The standalone web viewer in the repository’s `web/` folder reads a curated event file. The Python package’s existing `chattree --tree` option lists its CLI commands.

<div class="grid cards" markdown>

-   :material-console-line: **CLI Tree**

    ---

    Inspect the current real command surface: [`chattree --tree`](cli-tree.md).

-   :material-file-tree: **Tree Boundary**

    ---

    The viewer reads the adjacent `memories.json` file. It does not scan or change the workspace.

-   :material-shield-check: **Verification Contract**

    ---

    `--tree`, README, MkDocs, and tests must stay synchronized.

</div>

## Quick Start

```bash
pip install ChatTree
chattree --version
chattree --tree
```

## Development Verification

```bash
pip install -e ".[dev,docs]"
python -m pytest -q
mkdocs build --strict
python -m build
```
