# ChatTree Web

A static, dependency-free viewer for reviewed workspace tasks. The year opens a canopy of months or topics. Each branch reveals dates, then titles. Select a task to read its factual summary, progress and acceptance evidence. The bottom timeline replays the year. Search matches reviewed text, tags, date, machine and topic. A fragment such as `#first-note` opens a specific entry.

## Browse the journal

- **Directory tree** is the default view at `#view/outline`. Filter the tree by date, title, topic or keyword. Select a file to read it alongside the directory. On a phone, use the return button to keep your place. Use Up and Down to move between rows, Right to expand, Left to collapse, Enter to activate, and Home, End or Page Up/Down for long lists.
- Choose **all machines** or one reviewed source at the top of the directory. The same scope applies to the directory, pool, search, map and painted tree. Records without `machine` appear under `本机`; IDs remain the identity and equal titles are never merged.
- **Today candidates** opens beside the reader on a wide screen and as a drawer on smaller screens. It includes only explicit committed next steps or candidates with a direction, basis and precondition. “今天做”, “自己做” and “交给 Agent” are page-memory intentions only: reload clears them, and the viewer never writes, dispatches or executes work.
- Each candidate title can start with a short action label, such as `【视频创作】剪一段样片`. Add it directly to the direction or committed next step in the project card. The viewer also accepts `[Infra 更新]` and uses up to 12 characters per label. For older cards it checks the proposed action for common patterns, then tries a short task type or topic. The source card and search tags stay unchanged.
- **Task pool** opens at `#view/pool`. Choose cards for objectives and outcomes, or the list to scan dates and project names. Search across text and metadata, combine filters by month, status and topic, and select tags to require all of them. Select an entry to read its details or locate it in the directory. Twelve matches are shown per page.
- **Tree** opens at `#view/tree` and replays the current year month by month.
- **Mind map** opens at `#view/map`. Follow the colored branches from left to right. Click a branch to toggle its children. Drag or scroll the canvas and zoom with the controls.


The directory and mind map share expansion state. Only the visible directory rows and a small buffer are mounted, even with thousands of entries. Expanding all nodes from a map with over 500 nodes opens the directory. The initial path ends at the latest entry. Use the locate button to keep only the selected path open. Switching from dates to topics or changing machine scope rebuilds the same reviewed records without merging identities. A link such as `#view/map/index-test` opens a specific detail in the map.

Use the palette icon to switch between cool daylight, warm paper and a night landscape. The browser saves only the theme and pool layout preferences locally. Machine scope, candidate selections and execution intentions stay only in page memory.

Run `node --test tests/*.test.cjs` from the repository root to check filtering, ordering, multi-event days, topic grouping and row windowing for large archives.

## Preview

From the repository root, put only the viewer and its example into a new staging folder. Bind to loopback for local review.

```sh
mkdir -p build/chattree-web
cp web/index.html web/style.css web/app.js web/markdown.js web/checks.js web/pool.js web/today.js web/tree.js web/ginkgo*.webp build/chattree-web/
cp web/memories.example.json build/chattree-web/memories.json
python3 -m http.server 8080 --bind 127.0.0.1 --directory build/chattree-web
```

Open <http://127.0.0.1:8080/>. Stop the preview with Ctrl+C.

## Build from project cards

Use one concise `card.md` in each project. Start with a [three-field draft](card.minimal.example.md), an [example with expandable notes](card.example.md), or the [delivery and candidate example](card.acceptance.example.md) when acceptance evidence or a possible extension matters. The card is an index of facts already held in the PRD, progress record and deliverables, not a duplicate process log. Run the compiler on the machine holding the projects. The browser and the server need only the derived JSON and viewer assets. Keep the editable cards on the local machine.

```sh
python3 -m pip install -r web/requirements.txt
python3 web/index_cards.py /path/to/projects -o build/chattree-web/memories.json
```

The compiler visits project folders up to three levels below the given root. It stops at an existing project except for its direct numbered phases (e.g. `01-setup`) with a regular `progress.md` and `card.md`. It skips hidden folders, common build and source directories and symbolic links, and ignores cards without a top-level `tree_id`. This stable identifier preserves links across project moves. Existing task systems can retain their own `id`, `type` and `assets` metadata. Use `task_type` for the activity label, with a YAML block list for `tags` when interoperating with simple readers.

- Write `title`, `date` and `summary`. Add `tree_id` and `reviewed` only after checking the entire display projection. Missing `category`, `tags` and `status` default to `未分类`, an empty list and `未标注`. Use ISO dates. `date` is the task's original record date. The optional `updated` is the last substantive activity and defaults to `date`; `reviewed` is the editorial review date, not acceptance.
- Work status values are `planned`, `in_progress`, `blocked`, `paused`, `delivered`, `completed`, `closed` and `discarded`. `published` and `pending_review` remain valid for old cards. No work status, including delivered, completed or published, implies acceptance.
- Use a separate `acceptance`: `not_ready`, `pending`, `accepted`, `rejected` or `not_required`. Old cards may omit it and compile to `未标注`; unknown acceptance is never promoted to accepted. Except for `not_required`, an explicit acceptance value requires `## 验收`.
- Only `## 关键成果`, `## 验收`, `## 下一步`, `## 候选` and the legacy `## 后续` contribute plain text. Keep results under `关键成果`; `验收` must label `条件` and at least one of `证据` or `不足` (`accepted`/`rejected` require evidence, `not_ready` requires a gap); reserve `下一步` for confirmed work; `候选` must label its `方向`, `依据` and `条件`. `认知` is no longer read or exported.
- `follow_up` is a compatibility discovery flag. It is derived when omitted, but `follow_up: true` does not mean that work was committed. A new `下一步` exports `next_kind: committed`; old `后续` exports `next_kind: legacy`; a `候选` remains a proposal and must not be started without confirmation.
- A YAML-only card is valid. When a summary needs more context, put up to 16,000 characters of Markdown under `## 正文`. The compiler exports this section as optional `body`, preserving paragraphs, subheadings (`###` or deeper), lists, quotes, code, simple tables and HTTPS links. A new level-one or level-two heading outside a code fence ends it. Keep local notes under a separate `## 本地备注` heading. Review the Markdown, including any URLs, before sharing. Do not put credentials, internal paths, private comments or logs in a display section.
- The reader and the detail dialog show a collapsed disclosure only when there is a body. Edit the card at its source. The read-only viewer never saves changes.
- The optional `related` list contains identifiers of other selected cards. The reader prioritizes these links. Duplicated identifiers and missing related cards stop the build before replacing the previous JSON.
- Cards marked `retention: review` or `retention: trash` are skipped. The compiler never changes project files or moves a project.

Rerun the compiler after edits. Review the result before deploying it under the same access controls. The viewer polls for a changed index on focus and every five minutes while visible.

## Event contract

`memories.json` is a UTF-8 array. Existing fields remain: stable `id`, local `date`, `updated`, `reviewed`, `title`, `topic`, factual `summary`, `tags`, `status`, `follow_up`, `related`, plus optional `project`, `task_type`, `goal`, `outcome` and `next`. The compiler no longer emits `insight`.

The task contract adds `acceptance` (always present, possibly `未标注`), optional `acceptance_note`, `candidate`, and `next_kind`. `next_kind` is present only when `next` came from a committed `下一步` or legacy `后续`. The optional `machine` is a short reviewed source label; the viewer uses `本机` when it is absent. These fields separate work stage, acceptance evidence, confirmed action and a merely possible extension without creating another file. Entries can share a day; keep the number of topics small. See the fictitious two-machine [JSON example](memories.example.json).

Keep private data outside the repository. The browser requests only its own files and the adjacent JSON. It does not scan directories. Serve the viewer and its data under the same access controls, with the directory URL ending in a slash. Only use reviewed summaries. Do not expose source logs, credentials or paths. Replace the JSON atomically after each update. A visible tab checks every five minutes and on return to the tab. In a private host, a 401 or 403 sends the user back to the login page. On hosts without the personal portal, adapt the login destination in app.js.

## Multiple workspaces

Each machine owns its project directories. Export locally, review each projection, and copy only the approved JSON files into a private build directory. Never serve a checkout or an original log. To combine approved trees, keep one primary source for existing links and label each other source explicitly.

```sh
python3 web/compose_trees.py --primary Studio \
  --tree Studio build/studio.json --tree Notebook build/notebook.json \
  -o build/chattree-web/memories.json
```

The composer rejects ambiguous labels, duplicate IDs, broken references, unknown fields and output paths that would replace an input. A remote task and its links use the same source prefix. The selector filters the authorized records in the page. It is not an authorization mechanism. Keep the page, assets and JSON behind the same sign-in.

Use the [update skill](../skills/chattree-update/SKILL.md) to maintain the current task card. Today's selections are page-local and reset on reload. They create no assignment, execution job or write request.

## Workspace inspection preview

Open `#view/checks` to compare the most recent read-only inspections. An older array of task records remains valid and has no inspection results. A private publisher can instead serve a JSON object with `entries` (the reviewed task array) and `checks` (one aggregate per machine).

```sh
python3 web/workspace_check.py --root /path/to/workspace --machine Studio
```

An inspection may include a separate `maintenance` receipt with nonnegative integer counts `moved` and `verified` and an ISO timestamp `checked_at`. The first count records entries moved to that machine’s `.trash`. The second counts entries verified at their destinations. The viewer totals only receipts from the selected machines and never infers moves from temporary-file counts. A report without a receipt remains a read-only inspection. Keep filenames and recovery details on the source machine.

The checker inspects shallow project directories and selected cards. It skips symbolic links and does not descend into repository contents, dependency trees, build folders or existing trash. Missing documents can overlap. A newer progress file prompts review without changing the card. Old temporary files are counted only. The optional `--detail` argument writes an exclusive, local-only audit file. Keep that file off the server. Before sharing, qualify issue IDs the same way as the task index and include only IDs present in the approved export. The checker does not move files or install a schedule.
