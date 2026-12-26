# ChatTree

ChatTree presents a workspace journal as a growing tree, a collapsible mind map and an expandable outline. Follow a year down to a month, day and task, browse by topic, search the journal or replay its growth.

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
