---
title: Upgrade dependencies
sidebar_position: 9
---

Do both of the following, in order. When finished, provide a summary.

## skills

Skills live under `.agents/skills` and are version-locked in `skills-lock.json`. Update them with `npx skills update`. Do not hand-edit files under `.agents/skills` or `skills-lock.json`. If the repo has neither this directory nor the lock file, skip this section and note that in the summary.

## package.json

From the repo root, use this repo's package manager to update direct dependencies. With workspaces, handle the root and each workspace together; keep a single lock file. Target the latest stable versions—no prereleases.

Core dependencies means: runtime, framework, database drivers, and build tools. Treat each core dependency as its own group. Group the remaining direct dependencies by purpose (e.g. testing, UI, tooling).

Before upgrading a package, use Context7 to review breaking changes across the version span, then decide whether to upgrade.

- For core dependencies that need a semver major bump, list them once and ask the user before upgrading. Upgrade only after confirmation.
- Upgrade one group at a time. A group is done only when install succeeds, the lock file is updated, and this repo's own tests pass. Follow the repo docs for how to run tests.
- If direct and transitive dependencies conflict, or the group's tests fail: roll the whole group back, record the reason in the summary, then continue with the next group.

## Summary

- skills: which ones moved from which version to which; or note that this section was skipped
- Dependency groups that were upgraded
- Groups that were rolled back or skipped, and why
- Core dependency majors still waiting on confirmation
