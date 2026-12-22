---
title: Check plugins, MCPs, and skills
sidebar_position: 2
---

Check only—do not change the repo. On failure, record results only in the tables below. Never print secrets, request headers, or environment variable values. Do not rotate keys, change config, or install/reinstall anything.

## Plugins and MCPs

Inspect plugins and MCPs already connected in this session. Always include a row for Context7 and Tavily, whether connected or not; if missing, write "Not configured". Add a row for each other connected tool.

For each row, make one read-only call through that tool's own API and confirm a result comes back. For Context7, look up docs for a public library. For Tavily, run a minimal search. For others, pick one read-only call. On failure, strip secrets and headers from the error summary.

| Name               | Read-only call  | Result                              | Error summary                               |
| ------------------ | --------------- | ----------------------------------- | ------------------------------------------- |
| Plugin or MCP name | What was called | Success, failure, or not configured | Failure summary without secrets; else blank |

This section's conclusion answers only: can the configured tools succeed at a read-only call?

## Skills

Read `skills-lock.json` and, for each entry, confirm `.agents/skills/<name>/SKILL.md` is readable. Do not call external APIs or check API keys here. If the repo has no `skills-lock.json`, mark this section "Not configured"—do not create it.

| Name                               | Check                          | Result                              | Error summary                                  |
| ---------------------------------- | ------------------------------ | ----------------------------------- | ---------------------------------------------- |
| Skill name from `skills-lock.json` | Whether `SKILL.md` is readable | Success, failure, or not configured | Missing/unreadable path on failure; else blank |

This section's conclusion answers only: can installed skills be read? Do not merge it with the previous section into a single pass/fail.
