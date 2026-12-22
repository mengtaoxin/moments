---
title: README.md requirements
sidebar_position: 7
---

Write or revise the `README.md` at the root of the current repo. It is for someone seeing this project for the first time. Their only job here is to learn what the project is for—nothing more.

This prompt covers one file only: the root `README.md`. Subfolder READMEs are out of scope—do not read, create, edit, or describe them. Every requirement below applies only to the root-level `README.md`.

First read the existing root `README.md`, `AGENTS.md`, and any high-level project description already under `docs/`. Create the root `README.md` if missing; otherwise revise it to match the rules below. Write the file directly—do not draft first or wait for confirmation.

## Must include

- **What this project is**: A short, plain-language introduction. Say what problem it solves or what it is used for. A first-time reader should understand the purpose without opening any other file.

That is the main content. Keep the whole README focused on this introduction.

## Do not include

- How to install, run `dev`, build, test, deploy, or other command walkthroughs.
- Tech stack, architecture, file structure, API details, or implementation notes.
- Feature inventories, roadmaps, or lists of what is not supported.
- Contributor / agent workflow instructions (those belong in `AGENTS.md` or `docs/`).

Put anything deeper in `docs/` (or `AGENTS.md` when it is for agents). Do not duplicate it here.

## Constraints

- Keep it short enough that a first-time reader will finish it. Prefer a few short paragraphs over sections and lists.
- No technical jargon unless the product name itself requires it; still explain in plain language.
- Match what the project actually does; delete or fix drift.
- If something feels necessary but it is not "what this project is," it does not belong in the root `README.md`.
