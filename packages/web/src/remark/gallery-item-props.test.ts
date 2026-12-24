import assert from "node:assert/strict";
import { test as registerTest } from "node:test";
import { parseItemNums, takeFirstItems } from "./gallery-item-props.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => void): void {
  void registerTest(name, body);
}

const mdxFilePath = "/repo/packages/contents/home-page.mdx";

test("itemNums omitted means no limit; a positive integer is kept", () => {
  assert.equal(parseItemNums(undefined, mdxFilePath), undefined);
  assert.equal(parseItemNums(1, mdxFilePath), 1);
  assert.equal(parseItemNums(5, mdxFilePath), 5);
});

test("itemNums rejects zero, negatives, fractions, and non-numbers", () => {
  for (const value of [0, -1, 1.5, "3", true, null]) {
    assert.throws(() => parseItemNums(value, mdxFilePath), /itemNums/);
  }
});

test("takeFirstItems keeps the first itemNums entries", () => {
  const entries = ["first", "second", "third", "fourth"];
  assert.deepEqual(takeFirstItems(entries, 3), ["first", "second", "third"]);
  assert.deepEqual(takeFirstItems(entries, 10), entries);
  assert.deepEqual(takeFirstItems(entries, 1), ["first"]);
});
