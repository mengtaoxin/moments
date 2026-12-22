---
title: Local Scratch Commit
sidebar_position: 4
---

Squash everything that exists only on this machine and is not yet on the remote tracking branch into **one local commit**. Do **not** push.

Treat this like a local scratch / stash snapshot of all unpushed work. Include all of the following in that single commit:

1. Untracked files and unstaged working-tree changes (not yet added to the Git index)
2. Staged changes that have not been committed yet
3. Existing local commits that have not been pushed to the remote branch

Steps:

- Inspect `git status`, the diff against the remote tracking branch, and unpushed commits.
- If the repository contains Git submodules, handle them before committing in the parent repository. A commit in the parent cannot include uncommitted files inside a submodule: it only records the commit that each submodule currently has checked out.
  - Find the submodules, including nested ones, and work from the innermost submodule outward.
  - Inspect each submodule as its own repository: its `git status`, including untracked files, and the commits reachable from its `HEAD` that are not on any of its remote-tracking branches. A submodule is often checked out at a detached `HEAD`; that does not change these rules.
  - If a submodule has local-only work (untracked files, unstaged changes, staged changes, or unpushed commits), collapse that work into exactly one local commit inside that submodule, with the same commit-message rules. If it has no local-only work, do not create a commit there. A submodule change the parent should keep, such as moving the submodule to a different commit that is already on its remote, is recorded by the parent and needs no commit inside the submodule.
  - In the parent repository, stage each submodule path so the parent records the submodule commit that should be kept, and include any changes to `.gitmodules`.
  - Do not run `git submodule update`, or anything else that checks a submodule out to the commit previously recorded by the parent, after committing inside a submodule and before the parent has recorded that new commit.
- Stage everything that should be kept (including previously untracked files).
- Collapse the unpushed commits plus all staged/unstaged/untracked changes into exactly one new local commit.
- Write the commit message with [Conventional Commits](https://www.conventionalcommits.org/) (`type(scope): summary`). Summarize the actual code/content changes only — do **not** mention squash, rebase, stash, or that this is a local scratch snapshot.
- Stop after the local commit in the parent repository succeeds. The finished state is one local commit in the parent, plus at most one new local commit in each submodule that had local-only work. Do not copy submodule files into the parent repository. Do not push, force-push, or otherwise update the remote of the parent or of any submodule.
