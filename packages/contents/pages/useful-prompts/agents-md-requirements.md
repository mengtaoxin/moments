---
title: AGENTS.md requirements
sidebar_position: 1
---

Write or revise `AGENTS.md` for the current repo. It is the coding agent's entry point—included every turn—so keep only what matters most. Put details in `docs/` and link to them from here.

First read the existing `AGENTS.md`, `README.md`, and any structure, conventions, and testing docs already under `docs/`. Create `AGENTS.md` if missing; otherwise revise it to match the structure below. Write the file directly—do not draft first or wait for confirmation.

## Must include

Write these sections in order. Keep each short:

1. **What this project is**: One or two sentences on what the repo does and its main technical boundaries (e.g. frontend/backend directories). Do not list features.
2. **Core rules**: Only constraints that cause immediate mistakes if broken. Link to `docs/` when possible; do not expand steps here.
3. **Core file routing**: A shortest-path list of which docs to read before acting. Common entries: `docs/file-structure.md`, `docs/tech-stack.md`, `docs/commands.md`, `docs/testing.md`, `docs/conventions.md`. Do not invent docs that do not exist.
4. **When you need to**: When a certain need or situation arises, which doc to read first, which workflow to follow, which commands to use. Write executable triggers, not a wish list.

## When this repo has evolving

Detect: root `evolving.yml` and/or dependency `@mengtaoxin/evolving`. If absent, skip this section.

Treat evolving as the default change-finish entry. In **Core rules** (near the top), require:

- Before almost any task—and before editing—run `npx evolving explain` (or the repo's npm wrapper). Do not explore or change first and catch up later.
- After code edits: `evolving prepare`, then `evolving verify` (or repo wrappers). Prefer prepare / printed `fix` argv over hand-editing format/lint.
- Do not invent one-off scripts for gates already in `evolving.yml`. Do not head/tail/tee evolving stdout; read the full JSON.

In **Core file routing**, add one line pointing at `evolving.yml` (and `docs/commands.md` if it documents wrappers)—not the full gate list.

In **When you need to**, add only executable triggers: failed/lost run → `evolving status`; unclear step → `evolving explain <topic>`; guidance steps are agent-evaluated (`skip_when`); `finish` runs `kind: run` only after guidance is handled.

Do not paste `templates/AGENTS.evolving.md` wholesale or dump `evolving explain contract` into `AGENTS.md`. Progressive `explain` is the detail surface; `AGENTS.md` only pins the protocol.

## When this repo has a browser environment

If the current project has a browser environment, add this to **Core rules**: prefer automated tests (for example unit tests or E2E tests) over opening the browser to inspect the page, so that functional correctness is guaranteed.

## Constraints

- Under 70 lines and under 2000 characters.
- Only what matters most for this repo; keep wording tight.
- Do not repeat details already in `docs/`; do not list what is currently unsupported.
- Delete or fix sentences that no longer match the code.
- When the file is too large, do not treat shrinking as mainly compressing each sentence. Tighten wording where it helps, but first judge whether each constraint **must** live in `AGENTS.md`—or belongs under `docs/`. Everything that stays here must be essential. Core file routing already points agents at other files, so those docs can explain what something is, how it runs, and why it exists. Split oversized material out; leave only a link and a one-line purpose here.
