# ChatTree Web

A static, dependency-free viewer for a curated workspace journal. The year opens a canopy of months or topics. Each branch reveals dates, then titles. Select a task to read the event and its takeaway. The bottom timeline replays the year. Search matches text, tags, ISO date and topic. A fragment such as `#first-note` opens a specific entry.

## Browse the journal

- **Tree** shows the current year and can replay it month by month.
- **Mind map** opens at `#view/map`. Follow the colored branches from left to right. Click a branch to toggle its children. Drag or scroll the canvas and zoom with the controls.
- **Outline** opens at `#view/outline`. Use Up and Down to move between visible rows, Right to expand, Left to collapse or go to the parent, and Enter to activate a node.

Both structured views share expansion state. The initial path ends at the latest entry. Use the locate button to keep only the selected path open. Switching from dates to topics regroups the same entries without duplicating data. A link such as `#view/map/index-test` opens a specific detail in the map.

Run `node --test tests/tree.test.cjs` from the repository root to check multi-event days, topic grouping and large archives.

## Preview

From the repository root, put only the viewer and its example into a new staging folder. Bind to loopback for local review.

```sh
mkdir -p build/chattree-web
cp web/index.html web/style.css web/app.js web/tree.js build/chattree-web/
cp web/memories.example.json build/chattree-web/memories.json
python3 -m http.server 8080 --bind 127.0.0.1 --directory build/chattree-web
```

Open <http://127.0.0.1:8080/>. Stop the preview with Ctrl+C.

## Event contract

`memories.json` is a UTF-8 array. Each entry needs a stable unique string `id`, a local calendar `date` in YYYY-MM-DD format, a short `title`, a `topic`, a factual `summary`, an `insight` and an array of string `tags`. Entries can share a day. Keep the number of topics small. See [the example](memories.example.json).

Keep private data outside the repository. The browser requests only its own files and the adjacent JSON. It does not scan directories. Serve all five files under the same access controls, with the directory URL ending in a slash. Only use reviewed summaries. Do not expose source logs, credentials or paths. Replace the JSON atomically after each update. A visible tab checks every five minutes and on return to the tab. In a private host, a 401 or 403 sends the user back to the login page. On hosts without the personal portal, adapt the login destination in app.js.
