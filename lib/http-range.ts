export type ByteRange = {
  start: number;
  end: number;
  length: number;
};

function safeWholeNumber(value: string): number | null {
  if (!/^\d+$/u.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/** Parse one RFC 9110 byte range. Multiple ranges are intentionally unsupported. */
export function parseSingleByteRange(value: string, totalSize: number): ByteRange | null {
  if (!Number.isSafeInteger(totalSize) || totalSize <= 0) return null;

  const match = /^bytes=(\d*)-(\d*)$/iu.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return null;

  if (!match[1]) {
    const requestedLength = safeWholeNumber(match[2]);
    if (requestedLength === null || requestedLength <= 0) return null;
    const length = Math.min(requestedLength, totalSize);
    return { start: totalSize - length, end: totalSize - 1, length };
  }

  const start = safeWholeNumber(match[1]);
  if (start === null || start >= totalSize) return null;

  const requestedEnd = match[2] ? safeWholeNumber(match[2]) : totalSize - 1;
  if (requestedEnd === null || requestedEnd < start) return null;

  const end = Math.min(requestedEnd, totalSize - 1);
  return { start, end, length: end - start + 1 };
}
