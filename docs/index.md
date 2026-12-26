# ChatTree

「巡检」视图 `#view/checks` 按机器展示项目文件缺项、验收提示、卡片状态和计划快照。检查过程只读。

ChatTree 默认以目录树展示工作记录。左侧逐级展开，中央直接阅读，右侧“今日候选”只收纳有依据的已确认下一步或可选延伸；页面选择刷新即清空，不会派发或执行。长目录只绘制可视区域附近的行。也可切换到记忆树和思维导图，并按已授权机器筛选同一批复核摘要。

任务池可在列表和卡片间切换，按项目、目标和成果检索。点击标签可查找同类任务，也可以叠加月份、主题和状态。右上角的调色盘可切换青瓷、暖纸和墨夜。

每个项目维护一份 `card.md`，只填 `title`、`date`、`summary` 就能起草。进度、验收依据、已确认的下一步和候选建议按需补充。需要详细笔记时另写 `## 正文`，网页默认折叠，只提供阅读。复核展示内容后补上稳定的 `tree_id` 和复核日期 `reviewed`。安装 `web/requirements.txt` 里的构建依赖后，用 `python3 web/index_cards.py /path/to/projects -o build/memories.json` 生成索引。

网页位于源码仓库的 `web/` 目录，读取经过整理的事件摘要。Python 包现有的 `chattree --tree` 显示命令行选项。

<div class="grid cards" markdown>

-   :material-console-line: **CLI 树**

    ---

    查看当前真实命令面：[`chattree --tree`](cli-tree.md) / `chattree --tree-brief`。

-   :material-file-tree: **Tree 边界**

    ---

    网页只读取同目录的 `memories.json`，不会扫描或改写项目目录。

-   :material-shield-check: **验证契约**

    ---

    `--tree`、`--tree-brief`、README、MkDocs 和测试必须同步更新。

</div>

## 快速开始

```bash
pip install ChatTree
chattree --version
chattree --tree
chattree --tree-brief
```

## 开发验证

```bash
pip install -e ".[dev,docs]"
python -m pytest -q
mkdocs build --strict
python -m build
```
