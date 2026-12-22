---
title: Optimize docs
sidebar_position: 5
---

Problems include (but are not limited to):

- Docs do not match the actual code.

Guidelines (not absolute):

- Docs need not be exhaustive—say what matters. Do not restate code logic in natural language.
- When describing a feature, do not list missing sub-features. Unsupported features are endless; state what is supported.
- Keep each document under 5000 characters.
- Don't Repeat Yourself.
- `docs/file-structure.md`: describe the project layout. Do not list every file. If it grows too large, split into `file-structure-{moduleName}.md`.
- `docs/commands.md`: common commands for this project. For testing, link to `docs/testing.md` instead of repeating it.
- `docs/testing.md`: how this project runs tests.
- `docs/tech-stack.md`: the tech stack in use.

Scope:

- `docs/**`
