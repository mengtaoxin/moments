import assert from "node:assert/strict";
import { test as registerTest } from "node:test";
import { formatImageCardDate } from "./image-card-date.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => void): void {
  void registerTest(name, body);
}

test("gallery dates read as an English calendar day", () => {
  assert.equal(formatImageCardDate("2026-11-26 18:00:00"), "November 26, 2026");
  assert.equal(formatImageCardDate("2026-11-26 12:00:00"), "November 26, 2026");
  assert.equal(formatImageCardDate("2024-02-29 00:00:00"), "February 29, 2024");
  assert.equal(formatImageCardDate("2026-01-05 08:00:00"), "January 5, 2026");
});

test("unparseable gallery dates stay the raw string", () => {
  assert.equal(formatImageCardDate("nope"), "nope");
  assert.equal(formatImageCardDate(""), "");
});
