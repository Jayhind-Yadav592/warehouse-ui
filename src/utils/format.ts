const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

const SHORT_DATE_UTC_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/**
 * Format an ISO-8601 timestamp for operator readability, returning a fallback when empty.
 */
export function formatDateTime(
  isoString: string | null | undefined,
  emptyLabel = '—',
): string {
  if (!isoString) {
    return emptyLabel;
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }
  return DATE_TIME_FORMATTER.format(parsed);
}

/**
 * Format a Date instance into a compact local wall-clock time string.
 */
export function formatTimeOnly(date: Date): string {
  return TIME_FORMATTER.format(date);
}

/**
 * Format a YYYY-MM-DD snapshot date in UTC so local timezones never shift the day.
 */
export function formatShortDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return isoDate;
  }
  const utcDate = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  if (Number.isNaN(utcDate.getTime())) {
    return isoDate;
  }
  return SHORT_DATE_UTC_FORMATTER.format(utcDate);
}

/**
 * Identify AbortController cancellations cleanly across async handlers.
 */
export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}
