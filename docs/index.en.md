# ChatTree

ChatTree opens a workspace journal in a virtualized directory tree with a reading pane. A growing tree and a mind map offer two other ways to browse the same entries. Follow a year down to a month, day and task, browse by topic, search the journal or replay its growth.

The task pool displays a project, status, goal and outcome for each task. Search or combine tag, month, topic and status filters. Use the palette button to change the reading colors and illustrated backdrop.

Run `python3 web/index_cards.py /path/to/projects -o build/memories.json` to index reviewed `card.md` files. Choose the follow-up filter to find tasks with another step. Install the build dependency from `web/requirements.txt`.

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
