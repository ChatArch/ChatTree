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

[英文版](README.en.md) | 简体中文
</div>

# ChatTree

安装 `pip install "ChatTree[web]"` 后，运行 `python -m chattree.web.index_cards --help` 查看编译参数。网页资源随包安装，可用 `python -c "from importlib.resources import files; print(files('chattree.web'))"` 定位。请将资源复制到受保护的目录后再放入私人索引。

「巡检」视图 `#view/checks` 按机器展示项目文件缺项、验收提示、卡片状态和计划快照。检查过程只读。

ChatTree 默认以目录树展示工作记录。左侧逐级展开，中央直接阅读，右侧“今日候选”只收纳有依据的已确认下一步或可选延伸；页面选择刷新即清空，不会派发或执行。长目录只绘制可视区域附近的行。也可切换到记忆树和思维导图，并按已授权机器筛选同一批复核摘要。

任务池可在列表和卡片间切换，按项目、目标和成果检索。点击标签可查找同类任务，也可以叠加月份、主题和状态。右上角的调色盘可切换青瓷、暖纸和墨夜。

每个项目维护一份 `card.md`，只填 `title`、`date`、`summary` 就能起草。进度、验收依据、已确认的下一步和候选建议按需补充。需要详细笔记时另写 `## 正文`，网页默认折叠，只提供阅读。复核展示内容后补上稳定的 `tree_id` 和复核日期 `reviewed`。安装 `web/requirements.txt` 里的构建依赖后，用 `python3 web/index_cards.py /path/to/projects -o build/memories.json` 生成索引。 [卡片规范与示例](skills/chattree-update/SKILL.md)

网页位于源码仓库的 `web/` 目录，读取经过整理的事件摘要。Python 包现有的 `chattree --tree` 显示命令行选项。 [网页预览与数据格式](web/README.md)

## 快速开始

```bash
pip install ChatTree
chattree --help
chattree --version
chattree --tree
chattree --tree-brief
```

开发环境：

```bash
pip install -e ".[dev,docs]"
python -m pytest -q
mkdocs build --strict
python -m build
```

## CLI 树

ChatTree 使用共享的 `chatstyle.add_tree_option()` 从真实注册的 Click command surface 生成完整和简洁命令树。当前 CLI 是 root-only，因此两个视图的节点相同。

```text
chattree
├── --help  # Show this message and exit.
├── --version  # Show the version and exit.
├── --tree  # Print the registered CLI tree and exit.
└── --tree-brief  # Print the registered CLI tree without parameter signatures and exit.
```

`chattree hello` 不是公开 CLI；它属于脚手架示例残留，必须失败。

## CLI 规范

- 根命令显式命名为 `chattree`，并暴露 `--version`、`--tree` 和 `--tree-brief`。
- `--tree` / `--tree-brief` 由 `chatstyle>=0.2.0,<0.3.0` 从真实 Click 注册面生成，不维护包内 renderer。
- 当前包没有 env/profile/config 行为，因此不依赖 ChatEnv；未来需要配置时，应注册 typed provider，并使用 `chatenv>=0.2.10,<0.3.0` 与 ChatEnv 管理的存储路径。
- 当前 root-only 入口只输出包与命令元数据，不读取或修改项目树，也不处理敏感值。

## 文档

- 文档首页：https://arch.gh.wzhecnu.cn/ChatTree/
- CLI 树：https://arch.gh.wzhecnu.cn/ChatTree/cli-tree/
- 英文文档：https://arch.gh.wzhecnu.cn/ChatTree/en/

## 开发说明

扩展命令前先阅读 `DEVELOP.md` 和 `AGENTS.md`，并保持 `--tree`、`--tree-brief`、README、MkDocs、测试与 changelog 同步。
