import assert from "node:assert/strict";
import { test as registerTest } from "node:test";
import { paginateWhispers, WHISPERS_PER_PAGE, whisperListPagePath } from "./whisper-pagination.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => void): void {
  void registerTest(name, body);
}

test("date-descending index 0 is the base page and index 20 is page 2", () => {
  const base = "/pages/whispers";
  assert.equal(WHISPERS_PER_PAGE, 20);
  assert.equal(whisperListPagePath(0, base), "/pages/whispers");
  assert.equal(whisperListPagePath(19, base), "/pages/whispers");
  assert.equal(whisperListPagePath(20, base), "/pages/whispers/page/2");
  assert.equal(whisperListPagePath(40, base), "/pages/whispers/page/3");

  const entries = Array.from({ length: 21 }, (_, index) => index);
  const pages = paginateWhispers({ entries, basePageUrl: base });
  const first = pages[0];
  const second = pages[1];
  assert.ok(first);
  assert.ok(second);
  assert.equal(pages.length, 2);
  assert.equal(first.metadata.permalink, "/pages/whispers");
  assert.equal(first.metadata.page, 1);
  assert.equal(first.metadata.postsPerPage, 20);
  assert.equal(first.metadata.totalPages, 2);
  assert.equal(first.metadata.totalCount, 21);
  assert.equal(first.metadata.previousPage, undefined);
  assert.equal(first.metadata.nextPage, "/pages/whispers/page/2");
  assert.deepEqual(
    first.entries,
    Array.from({ length: 20 }, (_, index) => index),
  );
  assert.equal(second.metadata.permalink, "/pages/whispers/page/2");
  assert.equal(second.metadata.page, 2);
  assert.equal(second.metadata.previousPage, "/pages/whispers");
  assert.equal(second.metadata.nextPage, undefined);
  assert.deepEqual(second.entries, [20]);
});

test("list page paths keep a site base prefix on the page-1 base", () => {
  const base = "/moments/pages/whispers";
  assert.equal(whisperListPagePath(0, base), "/moments/pages/whispers");
  assert.equal(whisperListPagePath(20, base), "/moments/pages/whispers/page/2");

  const entries = Array.from({ length: 21 }, (_, index) => index);
  const pages = paginateWhispers({ entries, basePageUrl: base });
  const first = pages[0];
  const second = pages[1];
  assert.ok(first);
  assert.ok(second);
  assert.equal(first.metadata.permalink, "/moments/pages/whispers");
  assert.equal(second.metadata.permalink, "/moments/pages/whispers/page/2");
});
