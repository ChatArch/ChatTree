# Changelog

## 0.2.0 - 2026-12-27

- Ship the static viewer and card tools in chattree.web with an optional web dependency group.

- Wrap machine filters on narrow screens. Show recorded moves to `.trash` and verified counts for each selected workspace and their combined total.

- Show a short work label at the start of each Today suggestion. Authors can specify it independently for proposed and committed actions.

- Start a draft with a title, date and summary. Reviewed cards can include a separate Markdown body that opens on demand in the directory and detail dialog.

- Add a read-only, per-machine workspace inspection and a private viewer for current check results and schedule snapshots.

- Added an in-memory Today candidates panel with explicit committed, optional and waiting-precondition cues. Choosing “do today”, self or Agent records intent only and never writes or dispatches work.
- Added reviewed machine scoping across the directory, pool, search, map and tree, with a legacy local-source fallback and clear source labels in aggregate views.
- Expanded the single-card contract without adding another project file: work stage, acceptance evidence, committed next actions and optional candidates now compile separately. Legacy cards and `follow_up` remain readable, while `insight` and the old `认知` projection are retired.
- Added concise and acceptance-focused card examples plus a reusable Chinese `chattree-update` skill for evidence-based milestone updates and non-executing suggestions.

- Build the web index from reviewed project cards. Display activity and review dates, explicit links and next steps, and filter the pool by follow-up independently of completion.

- Added a paginated task pool with searchable task metadata, tag intersections, list and card layouts, and navigation back to the reading pane.
- Added three saved color themes and original day and night ginkgo illustrations.

- Open the journal in a searchable, virtualized directory by default. The reading pane keeps the selected task beside the tree on desktop and returns to the same row on mobile.

- Added a standalone web viewer for curated workspace events with a growing tree, a collapsible mind map, an outline, time and topic grouping, search, keyboard navigation and growth playback. The Python distribution is unchanged.
## 0.1.2 - 2026-08-22

### Changed

- Replaced the package-local CLI tree renderer with ChatStyle's registered Click tree runtime.
- Added the top-level `chattree --tree-brief` contract alongside `--version` and `--tree`.
- Required bounded Click and `chatstyle>=0.2.0,<0.3.0`; ChatEnv remains absent because the package has no env/profile/config behavior.
- Expanded tests, bilingual docs, and CI to verify editable and built-wheel CLI contracts.

## 0.1.1 - 2026-08-12

### Changed

- Added generated root-only `chattree --tree` from the Click command surface.
- Added bilingual MkDocs docs, CLI tree pages, Preview Docs, Deploy Docs, CI docs gate, and workflow/docs contract tests.
- Removed unused direct ChatStyle/ChatEnv runtime dependencies; future config or interactive commands should add bounded dependencies when needed.

## 0.1.0 - 2026-07-05

### Added

- First real ChatTree release through GitHub Actions and PyPI Trusted Publisher.

## 0.0.1 - 2026-07-05

### Added

- Placeholder release to reserve the PyPI project name before Publisher setup.
