# ChatTree

「巡检」视图 `#view/checks` 按机器展示项目文件缺项、验收提示、卡片状态和计划快照。检查过程只读。

ChatTree 默认以目录树展示工作记录。左侧逐级展开，中央直接阅读，右侧“今日候选”只收纳有依据的已确认下一步或可选延伸；页面选择刷新即清空，不会派发或执行。长目录只绘制可视区域附近的行。也可切换到记忆树和思维导图，并按已授权机器筛选同一批复核摘要。

任务池可在列表和卡片间切换，按项目、目标和成果检索。点击标签可查找同类任务，也可以叠加月份、主题和状态。右上角的调色盘可切换青瓷、暖纸和墨夜。

在各项目根目录维护一份简明 `card.md`。工作状态与验收结论分别记录，`下一步` 只放已确认动作，`候选` 保留有依据、有前置条件的可能方向；旧 `follow_up: true` 不代表已经承诺。安装 `web/requirements.txt` 里的构建依赖后，用 `python3 web/index_cards.py /path/to/projects -o build/memories.json` 生成索引。只有带 `tree_id` 且完成内容复核的卡片会被收录。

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
