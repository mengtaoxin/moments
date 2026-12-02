import assert from "node:assert/strict";
import { test as registerTest } from "node:test";
import {
  parseWhisperDate,
  whisperDateTimeValue,
  whisperServerLabel,
  whisperSmartLabel,
} from "./whisper-date.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => void): void {
  void registerTest(name, body);
}

/** Local civil time. Month is 1-based. */
function civil(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): Date {
  return new Date(year, month - 1, day, hour, minute, second);
}

const now = civil(2026, 12, 3, 5, 30, 0);

test("under one hour is just now", () => {
  assert.equal(whisperSmartLabel("2026-12-03 05:30:00", now), "just now");
  assert.equal(whisperSmartLabel("2026-12-03 05:10:00", now), "just now");
  assert.equal(whisperSmartLabel("2026-12-03 04:30:01", now), "just now");
});

test("one hour through 23 hours uses hour counts", () => {
  assert.equal(whisperSmartLabel("2026-12-03 04:30:00", now), "1 hour ago");
  assert.equal(whisperSmartLabel("2026-12-03 04:00:00", now), "1 hour ago");
  assert.equal(whisperSmartLabel("2026-12-03 03:30:00", now), "2 hours ago");
  assert.equal(whisperSmartLabel("2026-12-02 06:30:00", now), "23 hours ago");
});

test("24 hours through 6 days uses day counts", () => {
  assert.equal(whisperSmartLabel("2026-12-02 05:30:00", now), "1 day ago");
  assert.equal(whisperSmartLabel("2026-12-01 22:16:54", now), "1 day ago");
  assert.equal(whisperSmartLabel("2026-12-01 05:30:00", now), "2 days ago");
  assert.equal(whisperSmartLabel("2026-11-27 05:30:00", now), "6 days ago");
  assert.equal(whisperSmartLabel("2026-11-26 05:31:00", now), "6 days ago");
});

test("seven days, the future, and the server label are the calendar day", () => {
  assert.equal(whisperSmartLabel("2026-11-26 05:30:00", now), "2026-11-26");
  assert.equal(whisperSmartLabel("2026-12-03 05:30:01", now), "2026-12-03");
  assert.equal(whisperSmartLabel("2026-12-04 00:00:00", now), "2026-12-04");
  assert.equal(whisperSmartLabel("2024-02-29 12:00:00", now), "2024-02-29");
  assert.equal(whisperServerLabel("2026-12-01 22:16:54"), "2026-12-01");
  assert.equal(whisperServerLabel("2026-11-26 05:30:00"), "2026-11-26");
  assert.equal(whisperServerLabel("2024-02-29 12:00:00"), "2024-02-29");
});

test("unparseable dates stay the raw string and do not parse", () => {
  for (const raw of [
    "nope",
    "",
    "2026-12-03",
    "2026-12-03T05:30:00",
    "2026-13-01 00:00:00",
    "2026-02-31 00:00:00",
    "2026-12-03 24:00:00",
    "2026-12-03 05:30:60",
    "2025-02-29 00:00:00",
  ]) {
    assert.equal(parseWhisperDate(raw), null);
    assert.equal(whisperSmartLabel(raw, now), raw);
    assert.equal(whisperServerLabel(raw), raw);
  }
});

test("dateTime keeps the civil timestamp and only swaps the separator", () => {
  assert.equal(whisperDateTimeValue("2026-12-01 22:16:54"), "2026-12-01T22:16:54");
});
