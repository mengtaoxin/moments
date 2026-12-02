/** Parsed `YYYY-MM-DD HH:mm:ss` as local civil time, with no timezone. */
export type WhisperInstant = {
  readonly raw: string;
  readonly day: string;
  readonly epochMs: number;
};

const WHISPER_DATE_RE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

/**
 * Parse a whisper front-matter date as local civil time.
 * Invalid calendar values return null so the card can keep the raw string.
 */
export function parseWhisperDate(date: string): WhisperInstant | null {
  const match = WHISPER_DATE_RE.exec(date);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  if (month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59) {
    return null;
  }

  const epochMs = new Date(year, month - 1, day, hour, minute, second).getTime();
  if (Number.isNaN(epochMs)) {
    return null;
  }

  const check = new Date(epochMs);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day ||
    check.getHours() !== hour ||
    check.getMinutes() !== minute ||
    check.getSeconds() !== second
  ) {
    return null;
  }

  return {
    raw: date,
    day: date.slice(0, 10),
    epochMs,
  };
}

/** Server HTML and the hydration render: `YYYY-MM-DD`, or the raw string. */
export function whisperServerLabel(date: string): string {
  return parseWhisperDate(date)?.day ?? date;
}

/** Smart label from elapsed local time. `now` is the reader's current moment. */
export function whisperSmartLabel(date: string, now: Date): string {
  const parsed = parseWhisperDate(date);
  if (!parsed) {
    return date;
  }

  const elapsed = now.getTime() - parsed.epochMs;
  if (elapsed < 0 || elapsed >= WEEK_MS) {
    return parsed.day;
  }
  if (elapsed < HOUR_MS) {
    return "just now";
  }
  if (elapsed < DAY_MS) {
    const hours = Math.floor(elapsed / HOUR_MS);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }

  const days = Math.floor(elapsed / DAY_MS);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

/** `YYYY-MM-DD HH:mm:ss` → HTML datetime-local shape (no timezone). */
export function whisperDateTimeValue(date: string): string {
  return date.replace(" ", "T");
}
