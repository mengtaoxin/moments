import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test as registerTest } from "node:test";
import { fileURLToPath } from "node:url";
import type { ParseFrontMatter } from "@docusaurus/types";
import { loadWhisperCardWorkspace } from "./gallery-workspace.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => Promise<void>): void {
  void registerTest(name, body);
}

const parseFrontMatter: ParseFrontMatter = async (params) => params.defaultParseFrontMatter(params);

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");

const YEAR = "2026";
const STAMP = "20261204-120000";
const DATE_LINE = "date: 2026-12-04 12:00:00";
const INDEX_RELATIVE_PATH = `${YEAR}/${STAMP}/index.md`;

async function writeWhisperIndex(
  workspace: string,
  year: string,
  stamp: string,
  frontMatterBody: string,
  markdown = "",
): Promise<void> {
  const entryDir = path.join(workspace, year, stamp);
  await fs.mkdir(entryDir, { recursive: true });
  const markdownBody = markdown === "" ? "" : `\n${markdown}\n`;
  await fs.writeFile(
    path.join(entryDir, "index.md"),
    `---\n${frontMatterBody.trim()}\n---${markdownBody}`,
    "utf8",
  );
}

async function withWhisperWorkspace(run: (workspace: string) => Promise<void>): Promise<void> {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "whisper-"));
  try {
    await run(workspace);
  } finally {
    await fs.rm(workspace, { recursive: true, force: true });
  }
}

function assertAboutError(error: unknown, valuePattern: RegExp): void {
  assert.ok(error instanceof Error);
  assert.match(error.message, /2026\/20261204-120000\/index\.md/);
  assert.match(error.message, /"about"/);
  assert.match(error.message, valuePattern);
}

test("whisper entry without about omits aboutRefs and keeps the index path", async () => {
  await withWhisperWorkspace(async (workspace) => {
    await writeWhisperIndex(workspace, YEAR, STAMP, DATE_LINE);

    const entries = await loadWhisperCardWorkspace(workspace, parseFrontMatter);

    assert.equal(entries.length, 1);
    const entry = entries[0];
    assert.ok(entry);
    assert.equal(entry.date, "2026-12-04 12:00:00");
    assert.equal(entry.indexRelativePath, INDEX_RELATIVE_PATH);
    assert.equal(Object.hasOwn(entry, "aboutRefs"), false);
    assert.equal(entry.bodySource, undefined);
  });
});

test("whisper about null is omitted", async () => {
  await withWhisperWorkspace(async (workspace) => {
    await writeWhisperIndex(workspace, YEAR, STAMP, `${DATE_LINE}\nabout: null\n`);

    const entries = await loadWhisperCardWorkspace(workspace, parseFrontMatter);

    assert.equal(entries.length, 1);
    const entry = entries[0];
    assert.ok(entry);
    assert.equal(entry.indexRelativePath, INDEX_RELATIVE_PATH);
    assert.equal(Object.hasOwn(entry, "aboutRefs"), false);
  });
});

test("whisper about keeps string refs in order after trim", async () => {
  await withWhisperWorkspace(async (workspace) => {
    await writeWhisperIndex(
      workspace,
      YEAR,
      STAMP,
      `${DATE_LINE}\nabout:\n  - "  tv-anime/your-lie-in-april  "\n  - games/raging-loop\n`,
      "今天又看了一遍。",
    );

    const entries = await loadWhisperCardWorkspace(workspace, parseFrontMatter);

    assert.equal(entries.length, 1);
    const entry = entries[0];
    assert.ok(entry);
    assert.equal(entry.indexRelativePath, INDEX_RELATIVE_PATH);
    assert.deepEqual(entry.aboutRefs, ["tv-anime/your-lie-in-april", "games/raging-loop"]);
    assert.equal(Object.hasOwn(entry, "about"), false);
    assert.equal(entry.bodySource?.indexRelativePath, INDEX_RELATIVE_PATH);
  });
});

test("whisper about rejects a scalar", async () => {
  await withWhisperWorkspace(async (workspace) => {
    await writeWhisperIndex(
      workspace,
      YEAR,
      STAMP,
      `${DATE_LINE}\nabout: tv-anime/your-lie-in-april\n`,
    );

    await assert.rejects(
      () => loadWhisperCardWorkspace(workspace, parseFrontMatter),
      (error: unknown) => {
        assertAboutError(error, /tv-anime\/your-lie-in-april/);
        return true;
      },
    );
  });
});

test("whisper about rejects an empty list", async () => {
  await withWhisperWorkspace(async (workspace) => {
    await writeWhisperIndex(workspace, YEAR, STAMP, `${DATE_LINE}\nabout: []\n`);

    await assert.rejects(
      () => loadWhisperCardWorkspace(workspace, parseFrontMatter),
      (error: unknown) => {
        assertAboutError(error, /\[\]/);
        return true;
      },
    );
  });
});

test("whisper about rejects an empty string", async () => {
  await withWhisperWorkspace(async (workspace) => {
    await writeWhisperIndex(workspace, YEAR, STAMP, `${DATE_LINE}\nabout:\n  - ""\n`);

    await assert.rejects(
      () => loadWhisperCardWorkspace(workspace, parseFrontMatter),
      (error: unknown) => {
        assertAboutError(error, /""/);
        return true;
      },
    );
  });
});

test("whisper about rejects a blank string", async () => {
  await withWhisperWorkspace(async (workspace) => {
    await writeWhisperIndex(workspace, YEAR, STAMP, `${DATE_LINE}\nabout:\n  - "   "\n`);

    await assert.rejects(
      () => loadWhisperCardWorkspace(workspace, parseFrontMatter),
      (error: unknown) => {
        assertAboutError(error, /" {3}"/);
        return true;
      },
    );
  });
});

test("whisper about rejects a non-string", async () => {
  await withWhisperWorkspace(async (workspace) => {
    await writeWhisperIndex(workspace, YEAR, STAMP, `${DATE_LINE}\nabout:\n  - 1\n`);

    await assert.rejects(
      () => loadWhisperCardWorkspace(workspace, parseFrontMatter),
      (error: unknown) => {
        assertAboutError(error, /\b1\b/);
        return true;
      },
    );
  });
});

test("whisper about rejects a duplicate ref", async () => {
  await withWhisperWorkspace(async (workspace) => {
    await writeWhisperIndex(
      workspace,
      YEAR,
      STAMP,
      `${DATE_LINE}\nabout:\n  - tv-anime/your-lie-in-april\n  - games/raging-loop\n  - tv-anime/your-lie-in-april\n`,
    );

    await assert.rejects(
      () => loadWhisperCardWorkspace(workspace, parseFrontMatter),
      (error: unknown) => {
        assertAboutError(error, /tv-anime\/your-lie-in-april/);
        return true;
      },
    );
  });
});

test("whisper about rejects refs that are identical after trim", async () => {
  await withWhisperWorkspace(async (workspace) => {
    await writeWhisperIndex(
      workspace,
      YEAR,
      STAMP,
      `${DATE_LINE}\nabout:\n  - "  games/raging-loop  "\n  - games/raging-loop\n`,
    );

    await assert.rejects(
      () => loadWhisperCardWorkspace(workspace, parseFrontMatter),
      (error: unknown) => {
        assertAboutError(error, /games\/raging-loop/);
        return true;
      },
    );
  });
});

test("content whispers load the sample about refs without resolving them", async () => {
  const entries = await loadWhisperCardWorkspace(
    path.join(repoRoot, "packages/contents/pages/whispers"),
    parseFrontMatter,
  );
  const sample = entries.find((entry) => entry.date === "2026-12-04 05:35:03");
  const older = entries.find((entry) => entry.date === "2026-12-01 22:16:54");

  assert.ok(sample);
  assert.equal(sample.indexRelativePath, "2026/20261204-053503/index.md");
  assert.deepEqual(sample.aboutRefs, ["tv-anime/your-lie-in-april"]);
  assert.equal(Object.hasOwn(sample, "about"), false);

  assert.ok(older);
  assert.equal(older.indexRelativePath, "2026/20261201-221654/index.md");
  assert.equal(Object.hasOwn(older, "aboutRefs"), false);
});
