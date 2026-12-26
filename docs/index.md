# ChatTree

ChatTree 默认以目录树展示工作记录。左侧逐级展开，右侧直接阅读。长目录只绘制可视区域附近的行。也可切换到记忆树和思维导图。网页按年份、月份、日期和任务标题组织记忆，也可以按主题回看、检索关键词，或回放一年的生长过程。

网页位于源码仓库的 `web/` 目录，读取经过整理的事件摘要。Python 包现有的 `chattree --tree` 显示命令行选项。

<div class="grid cards" markdown>

-   :material-console-line: **CLI 树**

    ---

    查看当前真实命令面：[`chattree --tree`](cli-tree.md)。

-   :material-file-tree: **Tree 边界**

    ---

    网页只读取同目录的 `memories.json`，不会扫描或改写项目目录。

-   :material-shield-check: **验证契约**

    ---

    `--tree`、README、MkDocs 和测试必须同步更新。

</div>

## 快速开始

```bash
pip install ChatTree
chattree --version
chattree --tree
```

## 开发验证

```bash
pip install -e ".[dev,docs]"
python -m pytest -q
mkdocs build --strict
python -m build
```
