---
title: Suggest refactors
sidebar_position: 8
---

Propose exactly **3** refactoring suggestions, then stop and wait for the user to confirm which ones to apply. For each suggestion, spell out:

1. Problem: where the current structure makes later changes harder
2. Change: what you plan to do
3. Benefit: what becomes easier afterward
4. Effort: how large the change is

After confirmation, implement only the approved suggestions. If a suggestion is large, split it with `task-divide-and-conquer`. After changes, run this repo's own tests; follow the repo docs for how to run them.

Refactoring principles (including but not limited to):

1. You may propose breaking the old design. The existing design is not automatically the right one.
