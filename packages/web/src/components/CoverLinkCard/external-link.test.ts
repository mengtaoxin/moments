import assert from "node:assert/strict";
import { test as registerTest } from "node:test";
import { externalLinkMark } from "./external-link.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => void): void {
  void registerTest(name, body);
}

test("Steam store and community URLs open in Steam", () => {
  assert.deepEqual(externalLinkMark("https://store.steampowered.com/app/648100/Raging_Loop/"), {
    kind: "steam",
    label: "Open in Steam",
  });
  assert.deepEqual(externalLinkMark("https://steamcommunity.com/id/mengtaoxin/"), {
    kind: "steam",
    label: "Open in Steam",
  });
  assert.deepEqual(externalLinkMark("https://steampowered.com/"), {
    kind: "steam",
    label: "Open in Steam",
  });
});

test("IMDb title URLs open in IMDb", () => {
  assert.deepEqual(externalLinkMark("https://www.imdb.com/title/tt0108778/"), {
    kind: "imdb",
    label: "Open in IMDb",
  });
  assert.deepEqual(externalLinkMark("https://imdb.com/title/tt0108778/"), {
    kind: "imdb",
    label: "Open in IMDb",
  });
  assert.deepEqual(externalLinkMark("https://m.imdb.com/title/tt0108778/"), {
    kind: "imdb",
    label: "Open in IMDb",
  });
});

test("unrelated hosts stay a plain external link", () => {
  assert.deepEqual(externalLinkMark("https://example.com/show"), {
    kind: "external",
    label: "Open link",
  });
  assert.deepEqual(externalLinkMark("https://notimdb.com/title"), {
    kind: "external",
    label: "Open link",
  });
  assert.deepEqual(externalLinkMark("not a url"), {
    kind: "external",
    label: "Open link",
  });
});
