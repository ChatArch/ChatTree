# ChatTree Web

A static, dependency-free viewer for a curated workspace journal. The year opens a canopy of months or topics. Each branch reveals dates, then titles. Select a task to read the event and its takeaway. The bottom timeline replays the year. Search matches text, tags, ISO date and topic. A fragment such as `#first-note` opens a specific entry.

## Browse the journal

- **Directory tree** is the default view at `#view/outline`. Filter the tree by date, title, topic or keyword. Select a file to read it alongside the directory. On a phone, use the return button to keep your place. Use Up and Down to move between rows, Right to expand, Left to collapse, Enter to activate, and Home, End or Page Up/Down for long lists.
- **Task pool** opens at `#view/pool`. Choose cards for objectives and outcomes, or the list to scan dates and project names. Search across text and metadata, combine filters by month, status and topic, and select tags to require all of them. Select an entry to read its details or locate it in the directory. Twelve matches are shown per page.
- **Tree** opens at `#view/tree` and replays the current year month by month.
- **Mind map** opens at `#view/map`. Follow the colored branches from left to right. Click a branch to toggle its children. Drag or scroll the canvas and zoom with the controls.


The directory and mind map share expansion state. Only the visible directory rows and a small buffer are mounted, even with thousands of entries. Expanding all nodes from a map with over 500 nodes opens the directory. The initial path ends at the latest entry. Use the locate button to keep only the selected path open. Switching from dates to topics regroups the same entries without duplicating data. A link such as `#view/map/index-test` opens a specific detail in the map.

Use the palette icon to switch between cool daylight, warm paper and a night landscape. The browser saves only the theme and pool layout preferences locally.

Run `node --test tests/*.test.cjs` from the repository root to check filtering, ordering, multi-event days, topic grouping and row windowing for large archives.

## Preview

From the repository root, put only the viewer and its example into a new staging folder. Bind to loopback for local review.

```sh
mkdir -p build/chattree-web
cp web/index.html web/style.css web/app.js web/pool.js web/tree.js web/ginkgo*.webp build/chattree-web/
cp web/memories.example.json build/chattree-web/memories.json
python3 -m http.server 8080 --bind 127.0.0.1 --directory build/chattree-web
```

Open <http://127.0.0.1:8080/>. Stop the preview with Ctrl+C.

## Build from project cards

Use one [card.md](card.example.md) in each project. Run the compiler on the machine holding the projects. The browser and the server need only the derived JSON and viewer assets. Keep the editable cards on the local machine.

```sh
python3 -m pip install -r web/requirements.txt
python3 web/index_cards.py /path/to/projects -o build/chattree-web/memories.json
```

The compiler visits project folders up to three levels below the given root. It stops at an existing project, skips hidden folders, common build and source directories and symbolic links, and ignores cards without a top-level `tree_id`. This stable identifier preserves links across project moves. Existing task systems can retain their own `id`, `type` and `assets` metadata. Use `task_type` for the activity label, with a YAML block list for `tags` when interoperating with simple readers.

- Include `tree_id`, `title`, `date`, `reviewed`, `category`, `tags`, `status` and `summary`. Use ISO dates. The optional `updated` date is the last substantive activity, independent of review time.
- Status values are `completed`, `published`, `in_progress`, `pending_review`, `paused`, `blocked`, `closed` and `discarded`. A completed task can still have `follow_up: true`. Use the follow-up filter in the pool to find it.
- Only the named Markdown sections `## 关键成果`, `## 认知` and `## 后续` contribute plain text to the page. A YAML-only card is also valid. Put other notes under separate headings. No raw Markdown or arbitrary YAML fields are sent. Keep all display text free of private credentials and internal paths.
- The optional `related` list contains identifiers of other selected cards. The reader prioritizes these links. Duplicated identifiers and missing related cards stop the build before replacing the previous JSON.
- Cards marked `retention: review` or `retention: trash` are skipped. The compiler never changes project files or moves a project.

Rerun the compiler after edits. Review the result before deploying it under the same access controls. The viewer polls for a changed index on focus and every five minutes while visible.

## Event contract

`memories.json` is a UTF-8 array. Each entry needs a stable unique string `id`, a local calendar `date` in YYYY-MM-DD format, a short `title`, a `topic`, a factual `summary`, an `insight` and an array of string `tags`. Optional string fields are `project` (short display name), `status` (at the time of the event), `goal` and `outcome`. Legacy records still render, with missing status shown as 未标注. Entries can share a day. Keep the number of topics small. See [the example](memories.example.json).

Keep private data outside the repository. The browser requests only its own files and the adjacent JSON. It does not scan directories. Serve the viewer and its data under the same access controls, with the directory URL ending in a slash. Only use reviewed summaries. Do not expose source logs, credentials or paths. Replace the JSON atomically after each update. A visible tab checks every five minutes and on return to the tab. In a private host, a 401 or 403 sends the user back to the login page. On hosts without the personal portal, adapt the login destination in app.js.
